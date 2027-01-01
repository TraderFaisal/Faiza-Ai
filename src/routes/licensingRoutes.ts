import express, { type Response } from 'express';
import { and, asc, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { db, pool } from '../db/index.ts';
import {
  adminActivityLogs,
  adminRoles,
  licenses,
  notifications,
  paymentMethods,
  payments,
  planFeatures,
  plans,
  redeemActivations,
  redeemCodes,
  registeredDevices,
  userActivityLogs,
  userProfiles,
  users,
} from '../db/schema.ts';
import { requireAdmin, requireAuth, type AuthRequest } from '../middleware/auth.ts';
import {
  bindDeviceIfUnbound,
  createNotification,
  ensurePlansAndAdminSeeded,
  ensureUserProfile,
  generateBulkRedeemCodes,
  generatePaymentReference,
  getAllPlansWithFeatures,
  getPaymentMethods,
  getUserNotifications,
  grantLicenseAdmin,
  hashRedeemCode,
  normalizeRedeemCode,
  recordAdminAction,
  redeemCodeTransaction,
  registerOrVerifyDevice,
  resetDeviceBindingAdmin,
  resolveUserEntitlement,
  restoreLicenseAdmin,
  revokeLicenseAdmin,
  updatePaymentStatusAdmin,
} from '../services/licensing/licenseEngine.ts';
import { resolveUnifiedProviderKey } from '../services/gemini/apiKeyManager.ts';
import { getEffectiveAppUrlSync } from '../services/admin/runtimeSecretsVault.ts';
import {
  acquireTransactionIdLock,
  checkGlobalDuplicateTransactionId,
  verifyStripeSessionMatch,
} from '../services/books/orderFinalizer.ts';
import type { PaymentStatus, PlanLimits } from '../types/faiza.ts';

export function createLicensingRouter(checkRateLimit: (key: string, max?: number, windowMs?: number) => boolean) {
  const router = express.Router();

  // ---------------- DEVICE REGISTRATION & PROOF ----------------
  router.post('/devices/register', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const b = req.body || {};
      const headerProof =
        typeof req.headers['x-device-proof'] === 'string' ? req.headers['x-device-proof'] : null;

      const reg = await registerOrVerifyDevice({
        userId,
        requestedDeviceId: typeof b.deviceId === 'string' ? b.deviceId : null,
        existingProof: headerProof,
        deviceName: typeof b.deviceName === 'string' ? b.deviceName : null,
        devicePlatform: typeof b.devicePlatform === 'string' ? b.devicePlatform : null,
        userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : null,
        ipAddress: req.clientIp,
      });

      await bindDeviceIfUnbound({
        userId,
        deviceId: reg.deviceId,
        deviceName: reg.device.deviceName,
        devicePlatform: reg.device.devicePlatform,
      });

      // Emit HttpOnly; Secure; SameSite=None; Partitioned device proof cookie alongside token
      res.cookie('faiza_dev_proof', reg.deviceToken, {
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        partitioned: true,
        maxAge: 365 * 24 * 60 * 60 * 1000,
      });

      res.json({
        deviceId: reg.deviceId,
        deviceToken: reg.deviceToken,
        deviceName: reg.device.deviceName,
        devicePlatform: reg.device.devicePlatform,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Device registration failed' });
    }
  });

  // ---------------- SELF-SERVICE DEVICE RESET (ONCE EVERY 15 DAYS) ----------------
  const DEVICE_RESET_COOLDOWN_DAYS = 15;
  const DEVICE_RESET_COOLDOWN_MS = DEVICE_RESET_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;

  async function computeDeviceResetStatus(userId: number) {
    const [uRes, devRes] = await Promise.all([
      pool.query(
        `SELECT last_device_reset_at, device_reset_count FROM users WHERE id = $1 LIMIT 1`,
        [userId]
      ),
      db
        .select({
          id: registeredDevices.id,
          deviceId: registeredDevices.deviceId,
          deviceName: registeredDevices.deviceName,
          devicePlatform: registeredDevices.devicePlatform,
          status: registeredDevices.status,
          lastActivityAt: registeredDevices.lastActivityAt,
          createdAt: registeredDevices.createdAt,
        })
        .from(registeredDevices)
        .where(eq(registeredDevices.userId, userId))
        .orderBy(desc(registeredDevices.lastActivityAt))
        .limit(20),
    ]);

    const row = uRes.rows[0] as { last_device_reset_at?: string | Date | null; device_reset_count?: number } | undefined;
    const lastResetDate = row?.last_device_reset_at ? new Date(row.last_device_reset_at) : null;
    const lastResetMs = lastResetDate && Number.isFinite(lastResetDate.getTime()) ? lastResetDate.getTime() : null;
    const now = Date.now();
    const nextEligibleMs = lastResetMs !== null ? lastResetMs + DEVICE_RESET_COOLDOWN_MS : null;
    const remainingMs = nextEligibleMs !== null ? Math.max(0, nextEligibleMs - now) : 0;
    const canReset = remainingMs === 0;
    const remainingDays = Math.floor(remainingMs / (24 * 60 * 60 * 1000));
    const remainingHours = Math.ceil((remainingMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
    const activeDevicesCount = devRes.filter((d) => d.status === 'ACTIVE').length;

    return {
      cooldownDays: DEVICE_RESET_COOLDOWN_DAYS,
      canReset,
      lastResetAt: lastResetDate ? lastResetDate.toISOString() : null,
      nextEligibleAt: nextEligibleMs !== null ? new Date(nextEligibleMs).toISOString() : null,
      remainingMs,
      remainingDays,
      remainingHours,
      resetCount: Number(row?.device_reset_count || 0),
      activeDevicesCount,
      devices: devRes.map((d) => ({
        id: d.id,
        deviceId: d.deviceId,
        deviceName: d.deviceName,
        devicePlatform: d.devicePlatform,
        status: d.status as 'ACTIVE' | 'RESET' | 'BLOCKED',
        lastActivityAt: d.lastActivityAt.toISOString(),
        createdAt: d.createdAt.toISOString(),
      })),
    };
  }

  router.get('/devices/reset-status', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const status = await computeDeviceResetStatus(userId);
      const currentDeviceId =
        req.verifiedDevice?.verified
          ? req.verifiedDevice.deviceId
          : typeof req.headers['x-device-id'] === 'string'
            ? req.headers['x-device-id']
            : null;
      res.json({
        ...status,
        currentDeviceId,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load device reset status' });
    }
  });

  router.post('/devices/reset-self', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    const rateKey = `self-device-reset:${userId}`;
    if (!checkRateLimit(rateKey, 5, 60_000)) {
      return res.status(429).json({ error: 'Too many device reset attempts. Please wait a moment.' });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const lockRes = await client.query(
        `SELECT last_device_reset_at, device_reset_count FROM users WHERE id = $1 FOR UPDATE`,
        [userId]
      );
      if (lockRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Account not found.' });
      }

      const lastRaw = lockRes.rows[0].last_device_reset_at as string | Date | null;
      const lastDate = lastRaw ? new Date(lastRaw) : null;
      const now = Date.now();
      if (lastDate && Number.isFinite(lastDate.getTime())) {
        const nextEligibleMs = lastDate.getTime() + DEVICE_RESET_COOLDOWN_MS;
        if (now < nextEligibleMs) {
          const remMs = nextEligibleMs - now;
          const remDays = Math.floor(remMs / (24 * 60 * 60 * 1000));
          const remHours = Math.ceil((remMs % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
          await client.query('ROLLBACK');
          const status = await computeDeviceResetStatus(userId);
          return res.status(429).json({
            error: `You can reset your device once every ${DEVICE_RESET_COOLDOWN_DAYS} days. Try again in ${remDays}d ${remHours}h.`,
            status,
          });
        }
      }

      const licRes = await client.query(
        `SELECT id, redeem_code_id FROM licenses WHERE user_id = $1 AND status = 'ACTIVE'`,
        [userId]
      );
      const resetLicenses = licRes.rows.length;

      if (resetLicenses > 0) {
        await client.query(
          `UPDATE licenses
           SET bound_device_id = NULL, device_name = NULL, device_platform = NULL, updated_at = NOW()
           WHERE user_id = $1 AND status = 'ACTIVE'`,
          [userId]
        );
        const redeemIds = licRes.rows
          .map((r) => r.redeem_code_id as string | null)
          .filter((x): x is string => Boolean(x));
        if (redeemIds.length > 0) {
          await client.query(
            `UPDATE redeem_codes SET bound_device_id = NULL, updated_at = NOW() WHERE id = ANY($1::uuid[])`,
            [redeemIds]
          );
        }
      }

      const devUpdate = await client.query(
        `UPDATE registered_devices SET status = 'RESET' WHERE user_id = $1 AND status = 'ACTIVE'`,
        [userId]
      );
      const resetDevices = devUpdate.rowCount ?? 0;

      await client.query(
        `UPDATE users
         SET last_device_reset_at = NOW(), device_reset_count = COALESCE(device_reset_count, 0) + 1
         WHERE id = $1`,
        [userId]
      );

      await client.query(
        `INSERT INTO user_activity_logs (user_id, action, details, ip_address)
         VALUES ($1, $2, $3::jsonb, $4)`,
        [
          userId,
          'DEVICE_SELF_RESET',
          JSON.stringify({ resetLicenses, resetDevices, cooldownDays: DEVICE_RESET_COOLDOWN_DAYS }),
          req.clientIp || null,
        ]
      ).catch(() => {});

      await client.query('COMMIT');

      res.clearCookie('faiza_dev_proof', {
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        partitioned: true,
      });

      await createNotification({
        userId,
        title: 'Device Binding Reset',
        message: `You successfully reset your bound devices (${resetDevices} cleared). Your next sign-in will bind automatically. Next self-reset available in ${DEVICE_RESET_COOLDOWN_DAYS} days.`,
        category: 'SECURITY',
      }).catch(() => {});

      const status = await computeDeviceResetStatus(userId);
      res.json({
        ok: true,
        resetLicenses,
        resetDevices,
        message: `Device reset complete! You can bind a new device on your next sign-in. Next reset available in ${DEVICE_RESET_COOLDOWN_DAYS} days.`,
        status,
      });
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to reset devices' });
    } finally {
      client.release();
    }
  });

  // ---------------- PUBLIC / USER PLANS & LICENSE DASHBOARD ----------------
  router.get('/plans', requireAuth, async (_req: AuthRequest, res: Response) => {
    try {
      const all = await getAllPlansWithFeatures(false);
      res.json(all.filter((p) => p.isPublic));
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load plans' });
    }
  });

  router.get('/payment-methods', requireAuth, async (_req: AuthRequest, res: Response) => {
    try {
      const rows = await getPaymentMethods(false);
      res.json(rows);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load payment methods' });
    }
  });

  router.get('/license/dashboard', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const entitlement = await resolveUserEntitlement({
        userId,
        verifiedDeviceId: req.verifiedDevice?.verified ? req.verifiedDevice.deviceId : null,
        ipAddress: req.clientIp,
      });

      const [userLicenses, userPayments, userActivations, notifs] = await Promise.all([
        db
          .select({
            id: licenses.id,
            licenseNumber: licenses.licenseNumber,
            userId: licenses.userId,
            planId: licenses.planId,
            planCode: plans.code,
            planName: plans.name,
            licenseType: licenses.licenseType,
            isLifetime: licenses.isLifetime,
            status: licenses.status,
            activationDate: licenses.activationDate,
            redeemCodeId: licenses.redeemCodeId,
            paymentId: licenses.paymentId,
            boundDeviceId: licenses.boundDeviceId,
            deviceName: licenses.deviceName,
            devicePlatform: licenses.devicePlatform,
            lastDeviceActivity: licenses.lastDeviceActivity,
            activatedIp: licenses.activatedIp,
            createdBy: licenses.createdBy,
            revokedDate: licenses.revokedDate,
            revocationReason: licenses.revocationReason,
          })
          .from(licenses)
          .leftJoin(plans, eq(licenses.planId, plans.id))
          .where(eq(licenses.userId, userId))
          .orderBy(desc(licenses.activationDate))
          .limit(30),
        db
          .select({
            id: payments.id,
            userId: payments.userId,
            planId: payments.planId,
            planCode: plans.code,
            planName: plans.name,
            productType: payments.productType,
            productId: payments.productId,
            productTitle: payments.productTitle,
            externalOrderId: payments.externalOrderId,
            purchaseRef: payments.purchaseRef,
            senderNumber: payments.senderNumber,
            amountBdt: payments.amountBdt,
            amountCents: payments.amountCents,
            currency: payments.currency,
            paymentMethod: payments.paymentMethod,
            paymentProvider: payments.paymentProvider,
            paymentStatus: payments.paymentStatus,
            paymentReference: payments.paymentReference,
            gatewayTransactionId: payments.gatewayTransactionId,
            refundStatus: payments.refundStatus,
            paymentDate: payments.paymentDate,
            verifiedAt: payments.verifiedAt,
          })
          .from(payments)
          .leftJoin(plans, eq(payments.planId, plans.id))
          .where(eq(payments.userId, userId))
          .orderBy(desc(payments.createdAt))
          .limit(30),
        db
          .select({
            id: redeemActivations.id,
            planCode: plans.code,
            planName: plans.name,
            codeMasked: redeemCodes.codeMasked,
            deviceId: redeemActivations.deviceId,
            deviceName: redeemActivations.deviceName,
            status: redeemActivations.status,
            details: redeemActivations.details,
            createdAt: redeemActivations.createdAt,
          })
          .from(redeemActivations)
          .leftJoin(plans, eq(redeemActivations.planId, plans.id))
          .leftJoin(redeemCodes, eq(redeemActivations.redeemCodeId, redeemCodes.id))
          .where(eq(redeemActivations.userId, userId))
          .orderBy(desc(redeemActivations.createdAt))
          .limit(20),
        getUserNotifications(userId, entitlement.accountPlanCode),
      ]);

      res.json({
        entitlement,
        licenses: userLicenses,
        payments: userPayments,
        activations: userActivations,
        notifications: notifs,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load license dashboard' });
    }
  });

  // ---------------- TRANSACTIONAL REDEEM CODE ACTIVATION ----------------
  router.post('/license/redeem', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    const ip = req.clientIp || 'unknown';

    // Brute-force / enumeration rate limit: 6 attempts per 10 min per user & per IP
    if (
      !checkRateLimit(`redeem:user:${userId}`, 6, 10 * 60_000) ||
      !checkRateLimit(`redeem:ip:${ip}`, 12, 10 * 60_000)
    ) {
      return res.status(429).json({
        error: 'Too many code redemption attempts. Please wait a few minutes before trying again.',
      });
    }

    const rawCode = typeof req.body?.code === 'string' ? req.body.code : '';
    if (!rawCode.trim()) {
      return res.status(400).json({ error: 'Please enter a redeem code.' });
    }

    if (!req.verifiedDevice?.verified || !req.verifiedDevice.deviceId) {
      return res.status(400).json({
        error: 'Device verification required before redeeming. Please refresh the app and try again.',
      });
    }

    try {
      const result = await redeemCodeTransaction({
        userId,
        userEmail: req.dbUser!.email,
        rawCode,
        deviceId: req.verifiedDevice.deviceId,
        deviceName: req.verifiedDevice.deviceName,
        devicePlatform: req.verifiedDevice.devicePlatform,
        ipAddress: req.clientIp,
      });

      const entitlement = await resolveUserEntitlement({
        userId,
        verifiedDeviceId: req.verifiedDevice.deviceId,
        ipAddress: req.clientIp,
      });

      res.json({
        ...result,
        entitlement,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to redeem code.';
      const status = /another device/i.test(msg) ? 403 : 400;
      res.status(status).json({ error: msg });
    }
  });

  // ---------------- ONE-TIME PAYMENT CHECKOUT & SERVER VERIFICATION ----------------
  router.post('/payments/checkout', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const { planId, paymentMethod = 'CARD', gatewayTransactionId } = req.body || {};

      if (typeof planId !== 'string' || !planId) {
        return res.status(400).json({ error: 'Valid planId is required.' });
      }

      const [plan] = await db
        .select()
        .from(plans)
        .where(and(eq(plans.id, planId), eq(plans.isActive, true)))
        .limit(1);

      if (!plan || plan.priceCents <= 0) {
        return res.status(400).json({ error: 'Selected plan is not available for paid checkout.' });
      }

      const configuredMethods = await getPaymentMethods(false);
      const allowedMethods = new Set([
        'CARD',
        'BKASH',
        'NAGAD',
        'BINANCE',
        'USDT_TRC20',
        'STRIPE',
        'BANK',
        ...configuredMethods.map((m) => m.code.toUpperCase()),
      ]);
      const requestedMethod = String(paymentMethod || 'BKASH').trim().toUpperCase();
      const method = allowedMethods.has(requestedMethod) ? requestedMethod : 'CARD';

      const paymentRef = generatePaymentReference();
      const durationDays =
        typeof plan.limits?.durationDays === 'number' && plan.limits.durationDays > 0
          ? plan.limits.durationDays
          : null;
      const planDurationText = durationDays ? `${durationDays}-Day Plan` : 'Lifetime License';

      // If Stripe is enabled and configured (via Pro Admin Panel or ENV), create real Stripe Checkout Session
      const stripeSecretKey =
        method === 'STRIPE' ? await resolveUnifiedProviderKey('STRIPE', 'STRIPE_SECRET_KEY') : null;
      if (method === 'STRIPE' && stripeSecretKey) {
        const appUrl = getEffectiveAppUrlSync(`${req.protocol}://${req.get('host')}`);
        const params = new URLSearchParams({
          mode: 'payment',
          'success_url': `${appUrl}/?payment_verify={CHECKOUT_SESSION_ID}`,
          'cancel_url': `${appUrl}/`,
          'line_items[0][price_data][currency]': plan.currency.toLowerCase(),
          'line_items[0][price_data][unit_amount]': String(plan.priceCents),
          'line_items[0][price_data][product_data][name]': `${plan.name} (${planDurationText})`,
          'line_items[0][quantity]': '1',
          'client_reference_id': paymentRef,
          'customer_email': req.dbUser!.email,
        });

        const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${stripeSecretKey}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: params.toString(),
        });

        const stripeData = (await stripeRes.json()) as { id?: string; url?: string; error?: { message?: string } };
        if (!stripeRes.ok || !stripeData.id) {
          return res.status(502).json({
            error: stripeData.error?.message || 'Unable to initialize Stripe payment session.',
          });
        }

        const [created] = await db
          .insert(payments)
          .values({
            userId,
            planId: plan.id,
            productType: 'AI_PLAN',
            productId: plan.id,
            productTitle: plan.name,
            purchaseRef: paymentRef,
            amountBdt:
              typeof plan.limits?.priceBdt === 'number' && plan.limits.priceBdt > 0
                ? Math.round(plan.limits.priceBdt)
                : null,
            amountCents: plan.priceCents,
            currency: plan.currency,
            paymentMethod: 'STRIPE',
            paymentProvider: 'STRIPE',
            paymentStatus: 'PENDING',
            paymentReference: paymentRef,
            gatewayTransactionId: stripeData.id,
          })
          .returning();

        return res.status(201).json({
          payment: created,
          checkoutUrl: stripeData.url,
          message: `Stripe checkout initialized. ${planDurationText} activates automatically after payment verification.`,
        });
      }

      const trimmedTxId =
        typeof gatewayTransactionId === 'string' && gatewayTransactionId.trim()
          ? gatewayTransactionId.trim().slice(0, 120)
          : null;

      // Atomic advisory-locked check + insert prevents concurrent TrxID replay across AI Plans & Books
      const insertOutcome = await db.transaction(async (tx) => {
        if (trimmedTxId) {
          await acquireTransactionIdLock(tx, trimmedTxId);
          if (await checkGlobalDuplicateTransactionId(trimmedTxId, tx)) {
            return { kind: 'duplicate' as const };
          }
        }
        const [row] = await tx
          .insert(payments)
          .values({
            userId,
            planId: plan.id,
            productType: 'AI_PLAN',
            productId: plan.id,
            productTitle: plan.name,
            purchaseRef: paymentRef,
            amountBdt:
              typeof plan.limits?.priceBdt === 'number' && plan.limits.priceBdt > 0
                ? Math.round(plan.limits.priceBdt)
                : null,
            amountCents: plan.priceCents,
            currency: plan.currency,
            paymentMethod: method,
            paymentProvider: 'FAIZA_DIRECT_VERIFIED',
            paymentStatus: 'PENDING',
            paymentReference: paymentRef,
            gatewayTransactionId: trimmedTxId,
          })
          .returning();
        return { kind: 'created' as const, payment: row };
      });

      if (insertOutcome.kind === 'duplicate') {
        return res.status(409).json({
          error: 'This Transaction ID has already been submitted. Please verify your TrxID.',
        });
      }
      const created = insertOutcome.payment;

      const priceDisplay =
        typeof plan.limits?.priceBdt === 'number' && plan.limits.priceBdt > 0
          ? `৳${plan.limits.priceBdt.toLocaleString('en-US')} ($${(plan.priceCents / 100).toFixed(2)})`
          : `${plan.currency} ${(plan.priceCents / 100).toFixed(2)}`;

      await createNotification({
        userId,
        title: 'Payment Reference Created',
        message: `Order ${paymentRef} for ${plan.name} (${planDurationText} · ${priceDisplay}) is pending verification. Access activates once verified.`,
        category: 'PLAN',
      });

      res.status(201).json({
        payment: created,
        message: `Payment order ${paymentRef} submitted for server verification. ${planDurationText} unlocks immediately once verified.`,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Checkout failed' });
    }
  });

  router.post('/payments/:id/verify', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const id = String(req.params.id);
      const [payment] = await db
        .select()
        .from(payments)
        .where(and(eq(payments.id, id), eq(payments.userId, userId)))
        .limit(1);

      if (!payment) return res.status(404).json({ error: 'Payment transaction not found.' });
      if (payment.paymentStatus === 'PAID') {
        return res.json({ verified: true, payment });
      }

      const stripeSecretForVerify =
        payment.paymentProvider === 'STRIPE' && payment.gatewayTransactionId
          ? await resolveUnifiedProviderKey('STRIPE', 'STRIPE_SECRET_KEY')
          : null;
      if (payment.paymentProvider === 'STRIPE' && payment.gatewayTransactionId && stripeSecretForVerify) {
        const stripeRes = await fetch(
          `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(payment.gatewayTransactionId)}`,
          { headers: { Authorization: `Bearer ${stripeSecretForVerify}` } }
        );
        const session = (await stripeRes.json()) as {
          payment_status?: string;
          amount_total?: number | null;
          currency?: string | null;
          client_reference_id?: string | null;
        };
        if (stripeRes.ok) {
          const match = verifyStripeSessionMatch({
            session,
            expectedAmountCents: payment.amountCents,
            expectedCurrency: payment.currency,
            expectedReference: payment.paymentReference,
          });
          if (match.ok) {
            const updated = await updatePaymentStatusAdmin({
              paymentId: payment.id,
              paymentStatus: 'PAID',
              adminUserId: userId,
              adminEmail: 'STRIPE_VERIFIED_WEBHOOK',
              ipAddress: req.clientIp,
            });
            return res.json({ verified: true, payment: updated });
          }
          if (session.payment_status === 'paid' && !match.ok) {
            return res.status(409).json({
              verified: false,
              error: match.reason || 'Stripe payment details did not match this order.',
            });
          }
        }
      }

      res.status(402).json({
        verified: false,
        error: 'Payment is still awaiting server-side confirmation.',
        paymentStatus: payment.paymentStatus,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Verification failed' });
    }
  });

  // ---------------- NOTIFICATIONS ----------------
  router.get('/notifications', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const entitlement = await resolveUserEntitlement({
        userId: req.dbUser!.id,
        verifiedDeviceId: req.verifiedDevice?.verified ? req.verifiedDevice.deviceId : null,
      });
      const rows = await getUserNotifications(req.dbUser!.id, entitlement.accountPlanCode);
      res.json(rows);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load notifications' });
    }
  });

  router.patch('/notifications/:id/read', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id);
      await db
        .update(notifications)
        .set({ isRead: true })
        .where(and(eq(notifications.id, id), eq(notifications.userId, req.dbUser!.id)));
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to mark read' });
    }
  });

  router.post('/notifications/read-all', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      await db
        .update(notifications)
        .set({ isRead: true })
        .where(eq(notifications.userId, req.dbUser!.id));
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to mark all read' });
    }
  });

  // =========================================================================
  // ========================== ADMIN PANEL ROUTES ===========================
  // =========================================================================

  router.get('/admin/dashboard', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      await ensurePlansAndAdminSeeded();

      const [
        userStatsRows,
        planCountsRows,
        licenseStatsRow,
        codeStatsRow,
        paymentStatsRow,
        devicePlatformRows,
        recentActivations,
        recentTransactions,
        recentRegistrations,
        recentLogs,
      ] = await Promise.all([
        pool.query(`
          SELECT
            COUNT(*)::int AS total_users,
            COUNT(*) FILTER (WHERE COALESCE(up.account_status, 'ACTIVE') = 'ACTIVE')::int AS active_users,
            COUNT(*) FILTER (WHERE up.account_status = 'SUSPENDED')::int AS suspended_users,
            COUNT(*) FILTER (WHERE up.account_status = 'BANNED')::int AS banned_users
          FROM users u
          LEFT JOIN user_profiles up ON up.user_id = u.id
        `),
        pool.query(`
          SELECT COALESCE(p.code, 'FREE') AS plan_code, COALESCE(p.name, 'FAIZA Free') AS plan_name, p.color, COUNT(*)::int AS count
          FROM users u
          LEFT JOIN user_profiles up ON up.user_id = u.id
          LEFT JOIN plans p ON p.id = up.active_plan_id
          GROUP BY p.code, p.name, p.color, p.display_order
          ORDER BY COALESCE(p.display_order, 1)
        `),
        pool.query(`
          SELECT
            COUNT(*)::int AS total_licenses,
            COUNT(*) FILTER (WHERE is_lifetime = true AND status = 'ACTIVE')::int AS lifetime_licenses,
            COUNT(*) FILTER (WHERE status = 'ACTIVE')::int AS active_licenses,
            COUNT(*) FILTER (WHERE status = 'REVOKED')::int AS revoked_licenses
          FROM licenses
        `),
        pool.query(`
          SELECT
            COUNT(*)::int AS total_codes,
            COUNT(*) FILTER (WHERE status = 'AVAILABLE')::int AS available_codes,
            COUNT(*) FILTER (WHERE status = 'REDEEMED')::int AS redeemed_codes,
            COUNT(*) FILTER (WHERE status = 'DISABLED')::int AS disabled_codes,
            COUNT(*) FILTER (WHERE status = 'EXPIRED')::int AS expired_codes,
            COUNT(*) FILTER (WHERE status = 'REVOKED')::int AS revoked_codes
          FROM redeem_codes
        `),
        pool.query(`
          SELECT
            COALESCE(SUM(amount_cents) FILTER (WHERE payment_status = 'PAID'), 0)::int AS total_revenue_cents,
            COUNT(*) FILTER (WHERE payment_status = 'PAID')::int AS paid_count,
            COUNT(*) FILTER (WHERE payment_status = 'PENDING')::int AS pending_count
          FROM payments
        `),
        pool.query(`
          SELECT
            device_platform AS platform,
            COUNT(*)::int AS count,
            COUNT(*) FILTER (WHERE status = 'ACTIVE')::int AS active_count
          FROM registered_devices
          GROUP BY device_platform
          ORDER BY count DESC
        `),
        db
          .select({
            id: redeemActivations.id,
            userEmail: users.email,
            userName: users.displayName,
            planCode: plans.code,
            codeMasked: redeemCodes.codeMasked,
            deviceId: redeemActivations.deviceId,
            devicePlatform: redeemActivations.devicePlatform,
            createdAt: redeemActivations.createdAt,
          })
          .from(redeemActivations)
          .leftJoin(users, eq(redeemActivations.userId, users.id))
          .leftJoin(plans, eq(redeemActivations.planId, plans.id))
          .leftJoin(redeemCodes, eq(redeemActivations.redeemCodeId, redeemCodes.id))
          .orderBy(desc(redeemActivations.createdAt))
          .limit(10),
        db
          .select({
            id: payments.id,
            userEmail: users.email,
            planCode: plans.code,
            amountCents: payments.amountCents,
            currency: payments.currency,
            paymentMethod: payments.paymentMethod,
            paymentStatus: payments.paymentStatus,
            paymentReference: payments.paymentReference,
            paymentDate: payments.paymentDate,
          })
          .from(payments)
          .leftJoin(users, eq(payments.userId, users.id))
          .leftJoin(plans, eq(payments.planId, plans.id))
          .orderBy(desc(payments.createdAt))
          .limit(10),
        db
          .select({
            id: users.id,
            email: users.email,
            displayName: users.displayName,
            createdAt: users.createdAt,
          })
          .from(users)
          .orderBy(desc(users.createdAt))
          .limit(10),
        db
          .select()
          .from(adminActivityLogs)
          .orderBy(desc(adminActivityLogs.createdAt))
          .limit(12),
      ]);

      res.json({
        users: userStatsRows.rows[0] || {
          total_users: 0,
          active_users: 0,
          suspended_users: 0,
          banned_users: 0,
        },
        planDistribution: planCountsRows.rows,
        licenses: licenseStatsRow.rows[0] || {
          total_licenses: 0,
          lifetime_licenses: 0,
          active_licenses: 0,
          revoked_licenses: 0,
        },
        codes: codeStatsRow.rows[0] || {
          total_codes: 0,
          available_codes: 0,
          redeemed_codes: 0,
          disabled_codes: 0,
          expired_codes: 0,
          revoked_codes: 0,
        },
        revenue: paymentStatsRow.rows[0] || {
          total_revenue_cents: 0,
          paid_count: 0,
          pending_count: 0,
        },
        devicesByPlatform: devicePlatformRows.rows,
        recentActivations,
        recentTransactions,
        recentRegistrations,
        recentLogs,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load admin dashboard' });
    }
  });

  // ---------------- ADMIN USER MANAGEMENT ----------------
  router.get('/admin/users', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const planFilter = typeof req.query.plan === 'string' ? req.query.plan.trim() : '';
      const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim() : '';
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(100, Math.max(10, Number(req.query.limit) || 25));
      const offset = (page - 1) * limit;

      const conditions: string[] = ['1=1'];
      const params: unknown[] = [];

      if (q) {
        params.push(`%${q}%`);
        conditions.push(
          `(u.email ILIKE $${params.length} OR COALESCE(u.display_name,'') ILIKE $${params.length} OR u.uid ILIKE $${params.length})`
        );
      }
      if (planFilter && planFilter !== 'ALL') {
        params.push(planFilter);
        conditions.push(`COALESCE(p.code, 'FREE') = $${params.length}`);
      }
      if (statusFilter && statusFilter !== 'ALL') {
        params.push(statusFilter);
        conditions.push(`COALESCE(up.account_status, 'ACTIVE') = $${params.length}`);
      }

      const whereClause = conditions.join(' AND ');

      const countRes = await pool.query(
        `SELECT COUNT(*)::int AS total
         FROM users u
         LEFT JOIN user_profiles up ON up.user_id = u.id
         LEFT JOIN plans p ON p.id = up.active_plan_id
         WHERE ${whereClause}`,
        params
      );

      params.push(limit, offset);
      const rowsRes = await pool.query(
        `SELECT
           u.id, u.uid, u.email, u.display_name, u.created_at,
           COALESCE(up.account_status, 'ACTIVE') AS account_status,
           up.suspension_reason, up.last_seen_at, up.last_ip,
           p.id AS plan_id, COALESCE(p.code, 'FREE') AS plan_code, COALESCE(p.name, 'FAIZA Free') AS plan_name,
           ar.role AS admin_role,
           (SELECT l.license_number FROM licenses l WHERE l.user_id = u.id AND l.status = 'ACTIVE' ORDER BY l.activation_date DESC LIMIT 1) AS active_license_number,
           (SELECT l.is_lifetime FROM licenses l WHERE l.user_id = u.id AND l.status = 'ACTIVE' ORDER BY l.activation_date DESC LIMIT 1) AS is_lifetime,
           (SELECT l.bound_device_id FROM licenses l WHERE l.user_id = u.id AND l.status = 'ACTIVE' ORDER BY l.activation_date DESC LIMIT 1) AS bound_device_id,
           (SELECT COUNT(*)::int FROM registered_devices rd WHERE rd.user_id = u.id AND rd.status = 'ACTIVE') AS device_count
         FROM users u
         LEFT JOIN user_profiles up ON up.user_id = u.id
         LEFT JOIN plans p ON p.id = up.active_plan_id
         LEFT JOIN admin_roles ar ON ar.user_id = u.id AND ar.is_active = true
         WHERE ${whereClause}
         ORDER BY u.created_at DESC
         LIMIT $${params.length - 1} OFFSET $${params.length}`,
        params
      );

      res.json({
        users: rowsRes.rows,
        total: countRes.rows[0]?.total || 0,
        page,
        limit,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to list users' });
    }
  });

  router.get('/admin/users/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const targetUserId = Number(req.params.id);
      if (!Number.isFinite(targetUserId)) return res.status(400).json({ error: 'Invalid user ID.' });

      const [userRow] = await db.select().from(users).where(eq(users.id, targetUserId)).limit(1);
      if (!userRow) return res.status(404).json({ error: 'User not found.' });

      const profile = await ensureUserProfile(targetUserId);
      const [userLicenses, userDevices, userPayments, userActivations, userLogs, roleRow] =
        await Promise.all([
          db
            .select({
              id: licenses.id,
              licenseNumber: licenses.licenseNumber,
              planId: licenses.planId,
              planCode: plans.code,
              planName: plans.name,
              licenseType: licenses.licenseType,
              isLifetime: licenses.isLifetime,
              status: licenses.status,
              activationDate: licenses.activationDate,
              boundDeviceId: licenses.boundDeviceId,
              deviceName: licenses.deviceName,
              devicePlatform: licenses.devicePlatform,
              lastDeviceActivity: licenses.lastDeviceActivity,
              createdBy: licenses.createdBy,
              revokedDate: licenses.revokedDate,
              revocationReason: licenses.revocationReason,
            })
            .from(licenses)
            .leftJoin(plans, eq(licenses.planId, plans.id))
            .where(eq(licenses.userId, targetUserId))
            .orderBy(desc(licenses.activationDate)),
          db
            .select()
            .from(registeredDevices)
            .where(eq(registeredDevices.userId, targetUserId))
            .orderBy(desc(registeredDevices.lastActivityAt)),
          db
            .select({
              id: payments.id,
              planCode: plans.code,
              amountCents: payments.amountCents,
              currency: payments.currency,
              paymentMethod: payments.paymentMethod,
              paymentStatus: payments.paymentStatus,
              paymentReference: payments.paymentReference,
              paymentDate: payments.paymentDate,
            })
            .from(payments)
            .leftJoin(plans, eq(payments.planId, plans.id))
            .where(eq(payments.userId, targetUserId))
            .orderBy(desc(payments.createdAt)),
          db
            .select({
              id: redeemActivations.id,
              codeMasked: redeemCodes.codeMasked,
              planCode: plans.code,
              deviceId: redeemActivations.deviceId,
              deviceName: redeemActivations.deviceName,
              ipAddress: redeemActivations.ipAddress,
              createdAt: redeemActivations.createdAt,
            })
            .from(redeemActivations)
            .leftJoin(redeemCodes, eq(redeemActivations.redeemCodeId, redeemCodes.id))
            .leftJoin(plans, eq(redeemActivations.planId, plans.id))
            .where(eq(redeemActivations.userId, targetUserId))
            .orderBy(desc(redeemActivations.createdAt)),
          db
            .select()
            .from(userActivityLogs)
            .where(eq(userActivityLogs.userId, targetUserId))
            .orderBy(desc(userActivityLogs.createdAt))
            .limit(20),
          db.select().from(adminRoles).where(eq(adminRoles.userId, targetUserId)).limit(1),
        ]);

      res.json({
        user: userRow,
        profile,
        adminRole: roleRow[0] || null,
        licenses: userLicenses,
        devices: userDevices,
        payments: userPayments,
        activations: userActivations,
        activityLogs: userLogs,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load user details' });
    }
  });

  router.post('/admin/users/:id/plan', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const targetUserId = Number(req.params.id);
      const { planId, isLifetime = true, action = 'GRANT', reason } = req.body || {};

      if (action === 'REMOVE') {
        const [freePlan] = await db.select().from(plans).where(eq(plans.code, 'FREE')).limit(1);
        await db
          .update(licenses)
          .set({
            status: 'REVOKED',
            revokedDate: new Date(),
            revocationReason: reason || 'Removed by administrator',
            updatedAt: new Date(),
          })
          .where(and(eq(licenses.userId, targetUserId), eq(licenses.status, 'ACTIVE')));
        if (freePlan) {
          await db
            .update(userProfiles)
            .set({ activePlanId: freePlan.id, updatedAt: new Date() })
            .where(eq(userProfiles.userId, targetUserId));
        }
        await recordAdminAction({
          adminUserId: req.dbUser!.id,
          adminEmail: req.dbUser!.email,
          action: 'PLAN_REMOVED',
          targetUserId,
          ipAddress: req.clientIp,
          details: { reason },
        });
        await createNotification({
          userId: targetUserId,
          title: 'Plan Updated',
          message: 'Your account has been reverted to the Free plan by an administrator.',
          category: 'PLAN',
          createdByAdminId: req.dbUser!.id,
        });
        return res.json({ ok: true });
      }

      if (typeof planId !== 'string' || !planId) {
        return res.status(400).json({ error: 'planId is required.' });
      }

      const lic = await grantLicenseAdmin({
        userId: targetUserId,
        planId,
        isLifetime: Boolean(isLifetime),
        licenseType: 'ADMIN_GRANT',
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        ipAddress: req.clientIp,
        reason: typeof reason === 'string' ? reason : 'Assigned via Admin Panel',
      });

      res.json({ ok: true, license: lic });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update user plan' });
    }
  });

  router.post('/admin/users/:id/status', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const targetUserId = Number(req.params.id);
      if (targetUserId === req.dbUser!.id) {
        return res.status(400).json({ error: 'You cannot suspend or ban your own admin account.' });
      }
      const { accountStatus, reason } = req.body || {};
      if (!['ACTIVE', 'SUSPENDED', 'BANNED'].includes(accountStatus)) {
        return res.status(400).json({ error: 'Invalid accountStatus.' });
      }

      await ensureUserProfile(targetUserId);
      const [updated] = await db
        .update(userProfiles)
        .set({
          accountStatus,
          suspensionReason:
            accountStatus === 'ACTIVE' ? null : String(reason || '').slice(0, 300) || null,
          updatedAt: new Date(),
        })
        .where(eq(userProfiles.userId, targetUserId))
        .returning();

      await createNotification({
        userId: targetUserId,
        title: `Account Status: ${accountStatus}`,
        message:
          accountStatus === 'ACTIVE'
            ? 'Your FAIZA account access has been restored.'
            : `Your account status was set to ${accountStatus}.${reason ? ` Reason: ${reason}` : ''}`,
        category: 'SECURITY',
        createdByAdminId: req.dbUser!.id,
      });

      await recordAdminAction({
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        action:
          accountStatus === 'BANNED'
            ? 'USER_BANNED'
            : accountStatus === 'SUSPENDED'
              ? 'USER_SUSPENDED'
              : 'USER_RESTORED',
        targetUserId,
        ipAddress: req.clientIp,
        details: { accountStatus, reason },
      });

      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update account status' });
    }
  });

  router.post('/admin/users/:id/force-logout', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const targetUserId = Number(req.params.id);
      await ensureUserProfile(targetUserId);
      await db
        .update(userProfiles)
        .set({ forceLogoutAfter: new Date(), updatedAt: new Date() })
        .where(eq(userProfiles.userId, targetUserId));

      await recordAdminAction({
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        action: 'FORCE_LOGOUT',
        targetUserId,
        ipAddress: req.clientIp,
      });

      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to force logout' });
    }
  });

  router.post('/admin/users/:id/reset-device', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const targetUserId = Number(req.params.id);
      const result = await resetDeviceBindingAdmin({
        userId: targetUserId,
        licenseId: typeof req.body?.licenseId === 'string' ? req.body.licenseId : null,
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        ipAddress: req.clientIp,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to reset device binding' });
    }
  });

  router.post('/admin/users/:id/role', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      if (req.adminRole !== 'SUPER_ADMIN') {
        return res.status(403).json({ error: 'Only SUPER_ADMIN can modify admin roles.' });
      }
      const targetUserId = Number(req.params.id);
      const { role } = req.body || {};

      if (role === 'NONE') {
        await db
          .update(adminRoles)
          .set({ isActive: false, updatedAt: new Date() })
          .where(eq(adminRoles.userId, targetUserId));
      } else if (['SUPER_ADMIN', 'ADMIN', 'SUPPORT'].includes(role)) {
        await db
          .insert(adminRoles)
          .values({
            userId: targetUserId,
            role,
            isActive: true,
            assignedByUserId: req.dbUser!.id,
          })
          .onConflictDoUpdate({
            target: adminRoles.userId,
            set: {
              role,
              isActive: true,
              assignedByUserId: req.dbUser!.id,
              updatedAt: new Date(),
            },
          });
      } else {
        return res.status(400).json({ error: 'Invalid role.' });
      }

      await recordAdminAction({
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        action: 'ADMIN_ROLE_CHANGED',
        targetUserId,
        ipAddress: req.clientIp,
        details: { role },
      });

      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update admin role' });
    }
  });

  // ---------------- ADMIN DYNAMIC PLAN MANAGEMENT ----------------
  router.get('/admin/plans', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const all = await getAllPlansWithFeatures(true);
      res.json(all);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load plans' });
    }
  });

  router.post('/admin/plans', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const b = req.body || {};
      const code = String(b.code || '').trim().toUpperCase().replace(/[^A-Z0-9_]/g, '').slice(0, 24);
      const name = String(b.name || '').trim().slice(0, 80);
      if (!code || !name) {
        return res.status(400).json({ error: 'Plan code and name are required.' });
      }

      const defaultLimits: PlanLimits = {
        dailyMessages: Number(b.limits?.dailyMessages) || 200,
        dailyVoiceMinutes: Number(b.limits?.dailyVoiceMinutes) || 60,
        maxMemories: Number(b.limits?.maxMemories) || 100,
        allowedModelTier: ['FAST', 'SMART', 'DEEP'].includes(b.limits?.allowedModelTier)
          ? b.limits.allowedModelTier
          : 'SMART',
        voiceLiveAccess: Boolean(b.limits?.voiceLiveAccess ?? true),
        youtubeCommands: Boolean(b.limits?.youtubeCommands ?? true),
        advancedTools: Boolean(b.limits?.advancedTools ?? true),
        experimentalFeatures: Boolean(b.limits?.experimentalFeatures ?? false),
        priorityProcessing: Boolean(b.limits?.priorityProcessing ?? false),
        customPersonality: Boolean(b.limits?.customPersonality ?? true),
      };

      const [created] = await db
        .insert(plans)
        .values({
          code,
          name,
          description: String(b.description || '').slice(0, 500),
          priceCents: Math.max(0, Math.round(Number(b.priceCents) || 0)),
          currency: String(b.currency || 'USD').slice(0, 8),
          badge: String(b.badge || code).slice(0, 40),
          color: String(b.color || '#77DDF7').slice(0, 24),
          displayOrder: Number(b.displayOrder) || 10,
          isActive: b.isActive !== false,
          isPublic: b.isPublic !== false,
          lifetimeAvailable: b.lifetimeAvailable !== false,
          limits: defaultLimits,
        })
        .returning();

      if (Array.isArray(b.features)) {
        for (let i = 0; i < b.features.length; i++) {
          const f = b.features[i];
          if (!f?.label) continue;
          const fKey = String(f.featureKey || `feat_${i}`).toLowerCase().replace(/[^a-z0-9_]/g, '_');
          await db
            .insert(planFeatures)
            .values({
              planId: created.id,
              featureKey: fKey,
              label: String(f.label).slice(0, 140),
              enabled: f.enabled !== false,
              sortOrder: i,
            })
            .onConflictDoNothing();
        }
      }

      await recordAdminAction({
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        action: 'PLAN_CREATED',
        ipAddress: req.clientIp,
        details: { code, name },
      });

      const full = await getAllPlansWithFeatures(true);
      res.status(201).json(full.find((p) => p.id === created.id) || created);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create plan' });
    }
  });

  router.patch('/admin/plans/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id);
      const b = req.body || {};

      const [existing] = await db.select().from(plans).where(eq(plans.id, id)).limit(1);
      if (!existing) return res.status(404).json({ error: 'Plan not found.' });

      const patch: Partial<typeof plans.$inferInsert> = { updatedAt: new Date() };
      if (typeof b.name === 'string' && b.name.trim()) patch.name = b.name.trim().slice(0, 80);
      if (typeof b.description === 'string') patch.description = b.description.slice(0, 500);
      if (b.priceCents !== undefined) patch.priceCents = Math.max(0, Math.round(Number(b.priceCents) || 0));
      if (typeof b.badge === 'string') patch.badge = b.badge.slice(0, 40);
      if (typeof b.color === 'string') patch.color = b.color.slice(0, 24);
      if (b.displayOrder !== undefined) patch.displayOrder = Number(b.displayOrder) || 0;
      if (typeof b.isActive === 'boolean') patch.isActive = b.isActive;
      if (typeof b.isPublic === 'boolean') patch.isPublic = b.isPublic;
      if (typeof b.lifetimeAvailable === 'boolean') patch.lifetimeAvailable = b.lifetimeAvailable;
      if (b.limits && typeof b.limits === 'object') {
        patch.limits = { ...existing.limits, ...b.limits };
      }

      await db.update(plans).set(patch).where(eq(plans.id, id));

      if (Array.isArray(b.features)) {
        await db.delete(planFeatures).where(eq(planFeatures.planId, id));
        for (let i = 0; i < b.features.length; i++) {
          const f = b.features[i];
          if (!f?.label) continue;
          const fKey = String(f.featureKey || `feat_${i}`).toLowerCase().replace(/[^a-z0-9_]/g, '_');
          await db.insert(planFeatures).values({
            planId: id,
            featureKey: fKey,
            label: String(f.label).slice(0, 140),
            enabled: f.enabled !== false,
            sortOrder: i,
          });
        }
      }

      await recordAdminAction({
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        action: 'PLAN_UPDATED',
        ipAddress: req.clientIp,
        details: { planId: id, code: existing.code },
      });

      const all = await getAllPlansWithFeatures(true);
      res.json(all.find((p) => p.id === id));
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update plan' });
    }
  });

  router.delete('/admin/plans/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id);
      const [plan] = await db.select().from(plans).where(eq(plans.id, id)).limit(1);
      if (!plan) return res.status(404).json({ error: 'Plan not found.' });
      if (['FREE', 'PLUS', 'PRO'].includes(plan.code)) {
        return res.status(400).json({ error: 'Core system plans (FREE, PLUS, PRO) cannot be deleted; you can hide or disable them.' });
      }

      const [inUse] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(licenses)
        .where(eq(licenses.planId, id));
      if ((inUse?.count || 0) > 0) {
        return res.status(400).json({ error: 'Cannot delete a plan with issued licenses.' });
      }

      await db.delete(plans).where(eq(plans.id, id));
      await recordAdminAction({
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        action: 'PLAN_DELETED',
        ipAddress: req.clientIp,
        details: { planId: id, code: plan.code },
      });

      res.json({ deleted: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to delete plan' });
    }
  });

  // ---------------- ADMIN REDEEM CODE MANAGEMENT ----------------
  router.get('/admin/redeem-codes', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      // Automatically mark overdue unused codes as EXPIRED so inventory & counts remain accurate
      await pool.query(
        `UPDATE redeem_codes
         SET status = 'EXPIRED', updated_at = NOW()
         WHERE status = 'AVAILABLE'
           AND ((expires_at IS NOT NULL AND expires_at < NOW())
             OR (activation_deadline IS NOT NULL AND activation_deadline < NOW()))`
      );

      const status = typeof req.query.status === 'string' ? req.query.status.trim() : 'ALL';
      const planId = typeof req.query.planId === 'string' ? req.query.planId.trim() : '';
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(100, Math.max(10, Number(req.query.limit) || 25));
      const offset = (page - 1) * limit;

      const conditions: string[] = ['1=1'];
      const params: unknown[] = [];

      if (status && status !== 'ALL') {
        params.push(status);
        conditions.push(`rc.status = $${params.length}`);
      }
      if (planId && planId !== 'ALL') {
        params.push(planId);
        conditions.push(`rc.plan_id = $${params.length}`);
      }
      if (q) {
        const possibleHash = hashRedeemCode(normalizeRedeemCode(q));
        params.push(possibleHash);
        const hashIdx = params.length;
        params.push(`%${q}%`);
        const likeIdx = params.length;
        conditions.push(
          `(rc.code_hash = $${hashIdx} OR rc.code_masked ILIKE $${likeIdx} OR COALESCE(rc.notes,'') ILIKE $${likeIdx} OR COALESCE(ru.email,'') ILIKE $${likeIdx} OR COALESCE(rc.assigned_email,'') ILIKE $${likeIdx} OR COALESCE(l.license_number,'') ILIKE $${likeIdx})`
        );
      }

      const whereClause = conditions.join(' AND ');

      const countRes = await pool.query(
        `SELECT COUNT(*)::int AS total
         FROM redeem_codes rc
         LEFT JOIN users ru ON ru.id = rc.redeemed_by_user_id
         LEFT JOIN licenses l ON l.redeem_code_id = rc.id
         WHERE ${whereClause}`,
        params
      );

      params.push(limit, offset);
      const rowsRes = await pool.query(
        `SELECT
           rc.*,
           p.code AS plan_code, p.name AS plan_name,
           ca.email AS created_by_email,
           ru.email AS redeemed_by_email, ru.display_name AS redeemed_by_name,
           l.license_number AS license_number,
           l.device_name AS device_name,
           l.device_platform AS device_platform
         FROM redeem_codes rc
         LEFT JOIN plans p ON p.id = rc.plan_id
         LEFT JOIN users ca ON ca.id = rc.created_by_admin_id
         LEFT JOIN users ru ON ru.id = rc.redeemed_by_user_id
         LEFT JOIN LATERAL (
           SELECT license_number, device_name, device_platform
           FROM licenses
           WHERE redeem_code_id = rc.id
           ORDER BY created_at DESC
           LIMIT 1
         ) l ON TRUE
         WHERE ${whereClause}
         ORDER BY rc.created_at DESC
         LIMIT $${params.length - 1} OFFSET $${params.length}`,
        params
      );

      const historyRes = await db
        .select({
          id: redeemActivations.id,
          codeMasked: redeemCodes.codeMasked,
          planCode: plans.code,
          userEmail: users.email,
          licenseNumber: licenses.licenseNumber,
          deviceId: redeemActivations.deviceId,
          deviceName: redeemActivations.deviceName,
          devicePlatform: redeemActivations.devicePlatform,
          ipAddress: redeemActivations.ipAddress,
          status: redeemActivations.status,
          createdAt: redeemActivations.createdAt,
        })
        .from(redeemActivations)
        .leftJoin(redeemCodes, eq(redeemActivations.redeemCodeId, redeemCodes.id))
        .leftJoin(plans, eq(redeemActivations.planId, plans.id))
        .leftJoin(users, eq(redeemActivations.userId, users.id))
        .leftJoin(licenses, eq(redeemActivations.licenseId, licenses.id))
        .orderBy(desc(redeemActivations.createdAt))
        .limit(50);

      res.json({
        codes: rowsRes.rows,
        total: countRes.rows[0]?.total || 0,
        page,
        limit,
        activationHistory: historyRes,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load redeem codes' });
    }
  });

  router.post('/admin/redeem-codes/generate', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const b = req.body || {};
      const parseOptionalDate = (raw: unknown, label: string): Date | null => {
        if (!raw) return null;
        const d = new Date(String(raw));
        if (Number.isNaN(d.getTime())) {
          throw new Error(`Invalid ${label} date.`);
        }
        return d;
      };

      const expiresAt = parseOptionalDate(b.expiresAt, 'expiration');
      const activationDeadline = parseOptionalDate(b.activationDeadline, 'activation deadline');

      const generated = await generateBulkRedeemCodes({
        planId: String(b.planId || ''),
        quantity: Number(b.quantity) || 1,
        prefix: typeof b.prefix === 'string' ? b.prefix : 'FAIZA',
        isLifetime: b.isLifetime !== false,
        expiresAt,
        activationDeadline,
        assignedUserId: b.assignedUserId ? Number(b.assignedUserId) : null,
        assignedEmail: typeof b.assignedEmail === 'string' ? b.assignedEmail : null,
        useCustomCodes: Boolean(b.useCustomCodes),
        customCodes: Array.isArray(b.customCodes) ? b.customCodes : undefined,
        notes: typeof b.notes === 'string' ? b.notes : null,
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        ipAddress: req.clientIp,
      });

      res.status(201).json({ codes: generated, count: generated.length });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to generate codes' });
    }
  });

  router.patch('/admin/redeem-codes/:id/status', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id);
      const { status, reason } = req.body || {};
      const [code] = await db.select().from(redeemCodes).where(eq(redeemCodes.id, id)).limit(1);
      if (!code) return res.status(404).json({ error: 'Redeem code not found.' });

      if (status === 'DISABLED' && code.status === 'AVAILABLE') {
        await db.update(redeemCodes).set({ status: 'DISABLED', updatedAt: new Date() }).where(eq(redeemCodes.id, id));
        await recordAdminAction({
          adminUserId: req.dbUser!.id,
          adminEmail: req.dbUser!.email,
          action: 'CODE_DISABLED',
          targetCodeId: id,
          ipAddress: req.clientIp,
        });
      } else if (status === 'AVAILABLE' && code.status === 'DISABLED') {
        await db.update(redeemCodes).set({ status: 'AVAILABLE', updatedAt: new Date() }).where(eq(redeemCodes.id, id));
        await recordAdminAction({
          adminUserId: req.dbUser!.id,
          adminEmail: req.dbUser!.email,
          action: 'CODE_ENABLED',
          targetCodeId: id,
          ipAddress: req.clientIp,
        });
      } else if (status === 'REVOKED') {
        const [linkedLic] = await db.select().from(licenses).where(eq(licenses.redeemCodeId, id)).limit(1);
        if (linkedLic && linkedLic.status === 'ACTIVE') {
          await revokeLicenseAdmin({
            licenseId: linkedLic.id,
            adminUserId: req.dbUser!.id,
            adminEmail: req.dbUser!.email,
            reason: reason || 'Code revoked by administrator',
            ipAddress: req.clientIp,
          });
        } else {
          await db.update(redeemCodes).set({ status: 'REVOKED', updatedAt: new Date() }).where(eq(redeemCodes.id, id));
        }
      } else {
        return res.status(400).json({ error: `Cannot transition code from ${code.status} to ${status}.` });
      }

      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update code status' });
    }
  });

  router.delete('/admin/redeem-codes/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id);
      const [code] = await db.select().from(redeemCodes).where(eq(redeemCodes.id, id)).limit(1);
      if (!code) return res.status(404).json({ error: 'Code not found.' });
      if (code.status === 'REDEEMED') {
        return res.status(400).json({ error: 'Redeemed codes cannot be deleted to preserve audit integrity. Revoke the license instead.' });
      }

      await db.delete(redeemCodes).where(eq(redeemCodes.id, id));
      await recordAdminAction({
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        action: 'CODE_DELETED',
        targetCodeId: id,
        ipAddress: req.clientIp,
        details: { codeMasked: code.codeMasked },
      });

      res.json({ deleted: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to delete code' });
    }
  });

  // ---------------- ADMIN LICENSES ----------------
  router.get('/admin/licenses', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select({
          id: licenses.id,
          licenseNumber: licenses.licenseNumber,
          userId: licenses.userId,
          userEmail: users.email,
          userName: users.displayName,
          planId: licenses.planId,
          planCode: plans.code,
          planName: plans.name,
          licenseType: licenses.licenseType,
          isLifetime: licenses.isLifetime,
          status: licenses.status,
          activationDate: licenses.activationDate,
          boundDeviceId: licenses.boundDeviceId,
          deviceName: licenses.deviceName,
          devicePlatform: licenses.devicePlatform,
          lastDeviceActivity: licenses.lastDeviceActivity,
          createdBy: licenses.createdBy,
          revokedDate: licenses.revokedDate,
          revocationReason: licenses.revocationReason,
        })
        .from(licenses)
        .leftJoin(users, eq(licenses.userId, users.id))
        .leftJoin(plans, eq(licenses.planId, plans.id))
        .orderBy(desc(licenses.createdAt))
        .limit(100);
      res.json(rows);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load licenses' });
    }
  });

  router.post('/admin/licenses/:id/revoke', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const updated = await revokeLicenseAdmin({
        licenseId: String(req.params.id),
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        reason: typeof req.body?.reason === 'string' ? req.body.reason : undefined,
        ipAddress: req.clientIp,
      });
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to revoke license' });
    }
  });

  router.post('/admin/licenses/:id/restore', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const updated = await restoreLicenseAdmin({
        licenseId: String(req.params.id),
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        ipAddress: req.clientIp,
      });
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to restore license' });
    }
  });

  router.post('/admin/licenses/:id/reset-device', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const [lic] = await db
        .select()
        .from(licenses)
        .where(eq(licenses.id, String(req.params.id)))
        .limit(1);
      if (!lic) return res.status(404).json({ error: 'License not found.' });
      const result = await resetDeviceBindingAdmin({
        userId: lic.userId,
        licenseId: lic.id,
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        ipAddress: req.clientIp,
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to reset device binding' });
    }
  });

  // ---------------- ADMIN PAYMENTS ----------------
  router.get('/admin/payments', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const productTypeFilter = String(req.query.productType || 'ALL').trim().toUpperCase();
      const allowedTypes = ['AI_PLAN', 'BOOK', 'BUNDLE', 'MEMBERSHIP', 'GIFT'];
      const baseQuery = db
        .select({
          id: payments.id,
          userId: payments.userId,
          userEmail: users.email,
          userName: users.displayName,
          planId: payments.planId,
          planCode: plans.code,
          planName: plans.name,
          productType: payments.productType,
          productId: payments.productId,
          productTitle: payments.productTitle,
          externalOrderId: payments.externalOrderId,
          purchaseRef: payments.purchaseRef,
          senderNumber: payments.senderNumber,
          amountBdt: payments.amountBdt,
          amountCents: payments.amountCents,
          currency: payments.currency,
          paymentMethod: payments.paymentMethod,
          paymentProvider: payments.paymentProvider,
          paymentStatus: payments.paymentStatus,
          paymentReference: payments.paymentReference,
          gatewayTransactionId: payments.gatewayTransactionId,
          refundStatus: payments.refundStatus,
          paymentDate: payments.paymentDate,
          verifiedAt: payments.verifiedAt,
        })
        .from(payments)
        .leftJoin(users, eq(payments.userId, users.id))
        .leftJoin(plans, eq(payments.planId, plans.id));

      const rows = allowedTypes.includes(productTypeFilter)
        ? await baseQuery
            .where(eq(payments.productType, productTypeFilter))
            .orderBy(desc(payments.createdAt))
            .limit(200)
        : await baseQuery.orderBy(desc(payments.createdAt)).limit(200);
      res.json(rows);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load payments' });
    }
  });

  router.patch('/admin/payments/:id/status', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const status = req.body?.paymentStatus as PaymentStatus;
      if (!['PENDING', 'PAID', 'FAILED', 'CANCELLED', 'REFUNDED'].includes(status)) {
        return res.status(400).json({ error: 'Invalid paymentStatus.' });
      }
      const updated = await updatePaymentStatusAdmin({
        paymentId: String(req.params.id),
        paymentStatus: status,
        gatewayTransactionId:
          typeof req.body?.gatewayTransactionId === 'string' ? req.body.gatewayTransactionId : null,
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        ipAddress: req.clientIp,
      });
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update payment status' });
    }
  });

  // ---------------- ADMIN EDITABLE PAYMENT METHODS ----------------
  router.get('/admin/payment-methods', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const rows = await getPaymentMethods(true);
      res.json(rows);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load payment methods' });
    }
  });

  router.post('/admin/payment-methods', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const b = req.body || {};
      const cleanCode = String(b.code || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_]/g, '_')
        .slice(0, 32);
      const cleanLabel = String(b.label || '').trim().slice(0, 60);
      const cleanValue = String(b.accountValue || '').trim().slice(0, 180);
      const cleanType = String(b.accountType || 'Direct Transfer').trim().slice(0, 80);
      const cleanInstructions = String(b.instructions || '').trim().slice(0, 400);
      const rawColor = String(b.accentColor || '#77DDF7').trim();
      const cleanColor = /^#[0-9A-Fa-f]{6}$/.test(rawColor) ? rawColor : '#77DDF7';

      if (!cleanCode || !cleanLabel || !cleanValue) {
        return res.status(400).json({ error: 'Code, label, and account number/address are required.' });
      }

      const [created] = await db
        .insert(paymentMethods)
        .values({
          code: cleanCode,
          label: cleanLabel,
          accountValue: cleanValue,
          accountType: cleanType,
          instructions: cleanInstructions,
          accentColor: cleanColor,
          isActive: b.isActive !== false,
          displayOrder: Number.isFinite(Number(b.displayOrder)) ? Number(b.displayOrder) : 10,
        })
        .returning();

      await recordAdminAction({
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        action: 'PAYMENT_METHOD_CREATED',
        ipAddress: req.clientIp,
        details: { code: cleanCode, label: cleanLabel },
      });

      res.status(201).json(created);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create payment method' });
    }
  });

  router.patch('/admin/payment-methods/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id);
      const b = req.body || {};
      const patch: Partial<typeof paymentMethods.$inferInsert> = { updatedAt: new Date() };

      if (typeof b.label === 'string' && b.label.trim()) patch.label = b.label.trim().slice(0, 60);
      if (typeof b.accountValue === 'string' && b.accountValue.trim()) {
        patch.accountValue = b.accountValue.trim().slice(0, 180);
      }
      if (typeof b.accountType === 'string') patch.accountType = b.accountType.trim().slice(0, 80);
      if (typeof b.instructions === 'string') patch.instructions = b.instructions.trim().slice(0, 400);
      if (typeof b.accentColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(b.accentColor.trim())) {
        patch.accentColor = b.accentColor.trim();
      }
      if (typeof b.isActive === 'boolean') patch.isActive = b.isActive;
      if (Number.isFinite(Number(b.displayOrder))) patch.displayOrder = Number(b.displayOrder);

      const [updated] = await db
        .update(paymentMethods)
        .set(patch)
        .where(eq(paymentMethods.id, id))
        .returning();

      if (!updated) return res.status(404).json({ error: 'Payment method not found.' });

      await recordAdminAction({
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        action: 'PAYMENT_METHOD_UPDATED',
        ipAddress: req.clientIp,
        details: { code: updated.code, label: updated.label },
      });

      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update payment method' });
    }
  });

  router.delete('/admin/payment-methods/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id);
      const [deleted] = await db
        .delete(paymentMethods)
        .where(eq(paymentMethods.id, id))
        .returning();
      if (!deleted) return res.status(404).json({ error: 'Payment method not found.' });

      await recordAdminAction({
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        action: 'PAYMENT_METHOD_DELETED',
        ipAddress: req.clientIp,
        details: { code: deleted.code },
      });

      res.json({ deleted: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to delete payment method' });
    }
  });

  // ---------------- ADMIN NOTIFICATIONS & IMMUTABLE ACTIVITY LOGS ----------------
  router.post('/admin/notifications', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const { scope = 'ALL', userId, targetPlanCode, title, message, category = 'ANNOUNCEMENT' } =
        req.body || {};
      if (!title || !message) {
        return res.status(400).json({ error: 'Notification title and message are required.' });
      }

      const created = await createNotification({
        userId: scope === 'USER' && userId ? Number(userId) : null,
        targetPlanCode: scope === 'PLAN' && targetPlanCode ? String(targetPlanCode) : null,
        title: String(title),
        message: String(message),
        category,
        createdByAdminId: req.dbUser!.id,
      });

      await recordAdminAction({
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        action: 'NOTIFICATION_SENT',
        targetUserId: scope === 'USER' && userId ? Number(userId) : null,
        ipAddress: req.clientIp,
        details: { scope, targetPlanCode, title },
      });

      res.status(201).json(created);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to send announcement' });
    }
  });

  router.get('/admin/logs', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const actionFilter = typeof req.query.action === 'string' ? req.query.action.trim() : '';
      const rows = actionFilter && actionFilter !== 'ALL'
        ? await db
            .select()
            .from(adminActivityLogs)
            .where(eq(adminActivityLogs.action, actionFilter))
            .orderBy(desc(adminActivityLogs.createdAt))
            .limit(150)
        : await db
            .select()
            .from(adminActivityLogs)
            .orderBy(desc(adminActivityLogs.createdAt))
            .limit(150);
      res.json(rows);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load activity logs' });
    }
  });

  return router;
}
