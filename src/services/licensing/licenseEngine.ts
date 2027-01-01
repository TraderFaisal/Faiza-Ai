import crypto from 'node:crypto';
import { and, asc, desc, eq, gte, sql } from 'drizzle-orm';
import { db, pool } from '../../db/index.ts';
import {
  adminActivityLogs,
  adminRoles,
  licenses,
  memories,
  messages,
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
} from '../../db/schema.ts';
import type {
  AdminRoleType,
  PlanLimits,
  UserEntitlement,
} from '../../types/faiza.ts';
import { STUDIO_PLAN_CATALOG, computeLicenseExpiry } from './planAccess.ts';
import { getEffectiveExtraAdminEmailsSync } from '../admin/runtimeSecretsVault.ts';
import {
  finalizeOrderPaidAndGrantAccess,
  rejectOrRefundBookOrderTx,
} from '../books/orderFinalizer.ts';

const EPHEMERAL_FALLBACK = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): Buffer {
  const raw =
    process.env.LICENSE_SIGNING_SECRET ||
    process.env.SQL_PASSWORD ||
    process.env.GEMINI_API_KEY ||
    EPHEMERAL_FALLBACK;
  return crypto.createHash('sha256').update(raw).digest();
}

export function normalizeRedeemCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

export function hashRedeemCode(raw: string): string {
  const normalized = normalizeRedeemCode(raw);
  return crypto.createHmac('sha256', getSigningSecret()).update(`code:${normalized}`).digest('hex');
}

export function maskRedeemCode(raw: string): string {
  const norm = normalizeRedeemCode(raw);
  const parts = norm.split('-');
  if (parts.length >= 3) {
    const head = parts.slice(0, parts.length - 2).join('-');
    const tail = parts[parts.length - 1];
    return `${head}-••••-${tail}`;
  }
  if (norm.length <= 6) return '••••••';
  return `${norm.slice(0, 4)}••••${norm.slice(-4)}`;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomSegment(length: number): string {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return out;
}

export function generateSecureRedeemCode(prefix: string, planCode: string): string {
  const cleanPrefix = (prefix || 'FAIZA')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 10) || 'FAIZA';
  const cleanPlan = (planCode || 'PLUS')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8) || 'PLUS';
  return `${cleanPrefix}-${cleanPlan}-${randomSegment(4)}-${randomSegment(4)}`;
}

export function generateLicenseNumber(): string {
  return `LIC-FAIZA-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
}

export function generatePaymentReference(): string {
  return `PAY-FAIZA-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
}

export function signDeviceToken(userId: number, deviceId: string, salt: string): string {
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(`dev:${userId}:${deviceId}:${salt}`)
    .digest('hex');
  return `${salt}.${sig}`;
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function timingSafeHashEquals(a: string, b: string): boolean {
  const ba = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

export const DEVICE_LOCKED_MESSAGE =
  'This lifetime license is already activated on another device. Please contact FAIZA support if you need assistance.';

const DEFAULT_PLANS: Array<{
  code: string;
  name: string;
  description: string;
  priceCents: number;
  badge: string;
  color: string;
  displayOrder: number;
  lifetimeAvailable: boolean;
  limits: PlanLimits;
  features: Array<{ key: string; label: string; enabled: boolean }>;
}> = STUDIO_PLAN_CATALOG.map((p) => ({
  code: p.code,
  name: p.name,
  description: p.description,
  priceCents: p.priceCents,
  badge: p.badge,
  color: p.color,
  displayOrder: p.displayOrder,
  lifetimeAvailable: p.lifetimeAvailable,
  limits: p.limits,
  features: p.features,
}));

const DEFAULT_PAYMENT_METHODS = [
  {
    code: 'BKASH',
    label: 'bKash',
    accountValue: '01603854711',
    accountType: 'Personal · Send Money',
    instructions: 'Open bKash app -> Send Money to 01603854711 -> Paste your TrxID below.',
    accentColor: '#FF2E93',
    displayOrder: 1,
  },
  {
    code: 'NAGAD',
    label: 'Nagad',
    accountValue: '01603854711',
    accountType: 'Personal · Send Money',
    instructions: 'Open Nagad app -> Send Money to 01603854711 -> Paste your TrxID below.',
    accentColor: '#FF7A18',
    displayOrder: 2,
  },
  {
    code: 'BINANCE',
    label: 'Binance Pay',
    accountValue: '910160514',
    accountType: 'Binance Pay ID',
    instructions: 'Open Binance -> Pay -> Send to Pay ID 910160514 -> Paste your Order/Tx ID below.',
    accentColor: '#FACC15',
    displayOrder: 3,
  },
  {
    code: 'USDT_TRC20',
    label: 'USDT (TRC-20)',
    accountValue: 'TLG7F7u3TAMGt55royMe7BYgogNhViw3K3',
    accountType: 'TRON (TRC-20) Network Only',
    instructions: 'Send USDT via TRC-20 network only to TLG7F7u3TAMGt55royMe7BYgogNhViw3K3 -> Paste TxHash below.',
    accentColor: '#00F5D4',
    displayOrder: 4,
  },
];

let paymentMethodsSeeded = false;

export async function ensurePaymentMethodsSeeded() {
  if (paymentMethodsSeeded) return;
  try {
    const existing = await db.select({ id: paymentMethods.id }).from(paymentMethods).limit(1);
    if (existing.length === 0) {
      for (const pm of DEFAULT_PAYMENT_METHODS) {
        await db
          .insert(paymentMethods)
          .values({
            code: pm.code,
            label: pm.label,
            accountValue: pm.accountValue,
            accountType: pm.accountType,
            instructions: pm.instructions,
            accentColor: pm.accentColor,
            isActive: true,
            displayOrder: pm.displayOrder,
          })
          .onConflictDoNothing({ target: paymentMethods.code });
      }
    }
    paymentMethodsSeeded = true;
  } catch (err) {
    console.error('Failed seeding payment methods:', err);
  }
}

export async function getPaymentMethods(includeInactive = false) {
  await ensurePaymentMethodsSeeded();
  return includeInactive
    ? db.select().from(paymentMethods).orderBy(asc(paymentMethods.displayOrder))
    : db
        .select()
        .from(paymentMethods)
        .where(eq(paymentMethods.isActive, true))
        .orderBy(asc(paymentMethods.displayOrder));
}

let seededOnce = false;
let seedingPromise: Promise<void> | null = null;

export async function ensurePlansAndAdminSeeded() {
  await ensurePaymentMethodsSeeded();
  if (seededOnce) return;
  if (seedingPromise) return seedingPromise;

  seedingPromise = (async () => {
    try {
      for (const p of DEFAULT_PLANS) {
        const existing = await db
          .select()
          .from(plans)
          .where(eq(plans.code, p.code))
          .limit(1);

        let planId = existing[0]?.id;
        if (!planId) {
          const [inserted] = await db
            .insert(plans)
            .values({
              code: p.code,
              name: p.name,
              description: p.description,
              priceCents: p.priceCents,
              currency: 'USD',
              badge: p.badge,
              color: p.color,
              displayOrder: p.displayOrder,
              isActive: true,
              isPublic: true,
              lifetimeAvailable: p.lifetimeAvailable,
              limits: p.limits,
            })
            .onConflictDoNothing({ target: plans.code })
            .returning();
          planId = inserted?.id;
          if (!planId) {
            const retry = await db.select().from(plans).where(eq(plans.code, p.code)).limit(1);
            planId = retry[0]?.id;
          }
        } else if (existing[0] && typeof existing[0].limits?.newsCardMaxTemplates !== 'number') {
          // Backfill studio gating limits & display ordering on pre-existing seeded plans without overwriting custom admin pricing
          await db
            .update(plans)
            .set({
              limits: {
                ...p.limits,
                ...existing[0].limits,
                durationDays: existing[0].limits?.durationDays ?? p.limits.durationDays,
                priceBdt: existing[0].limits?.priceBdt ?? p.limits.priceBdt,
                billingGroup: existing[0].limits?.billingGroup ?? p.limits.billingGroup,
                newsCardMaxTemplates: p.limits.newsCardMaxTemplates,
                posterMaxTemplates: p.limits.posterMaxTemplates,
                logoMaxTemplates: p.limits.logoMaxTemplates,
                logoDailyGenerations: p.limits.logoDailyGenerations,
                logoMultiReference: p.limits.logoMultiReference,
                logoVariationsMax: p.limits.logoVariationsMax,
                aiDesignAccess: p.limits.aiDesignAccess,
                photoToolsAccess: p.limits.photoToolsAccess,
                hdExport: p.limits.hdExport,
                watermarkFree: p.limits.watermarkFree,
                svgExport: p.limits.svgExport,
              },
              displayOrder: p.displayOrder,
              updatedAt: new Date(),
            })
            .where(eq(plans.id, planId));
        }

        if (planId) {
          for (let i = 0; i < p.features.length; i++) {
            const feat = p.features[i];
            await db
              .insert(planFeatures)
              .values({
                planId,
                featureKey: feat.key,
                label: feat.label,
                enabled: feat.enabled,
                sortOrder: i,
              })
              .onConflictDoNothing();
          }
        }
      }

      const [freePlan] = await db.select().from(plans).where(eq(plans.code, 'FREE')).limit(1);
      if (freePlan) {
        // Ensure all existing users have user_profiles
        const allUsers = await db.select({ id: users.id, email: users.email }).from(users);
        const adminEmailList = getEffectiveExtraAdminEmailsSync();

        for (const u of allUsers) {
          await db
            .insert(userProfiles)
            .values({
              userId: u.id,
              activePlanId: freePlan.id,
              accountStatus: 'ACTIVE',
            })
            .onConflictDoNothing({ target: userProfiles.userId });

          if (adminEmailList.includes(u.email.toLowerCase())) {
            await db
              .insert(adminRoles)
              .values({
                userId: u.id,
                role: 'SUPER_ADMIN',
                isActive: true,
              })
              .onConflictDoNothing({ target: adminRoles.userId });
          }
        }
      }

      seededOnce = true;
    } catch (err) {
      console.error('Failed seeding plans/admin roles:', err);
    } finally {
      seedingPromise = null;
    }
  })();

  return seedingPromise;
}

export async function getAdminRoleForUser(userId: number, email?: string | null): Promise<AdminRoleType | null> {
  await ensurePlansAndAdminSeeded();
  const [roleRow] = await db
    .select()
    .from(adminRoles)
    .where(and(eq(adminRoles.userId, userId), eq(adminRoles.isActive, true)))
    .limit(1);
  if (roleRow) {
    return roleRow.role as AdminRoleType;
  }

  const configured = getEffectiveExtraAdminEmailsSync();

  if (email && configured.includes(email.toLowerCase())) {
    await db
      .insert(adminRoles)
      .values({ userId, role: 'SUPER_ADMIN', isActive: true })
      .onConflictDoNothing({ target: adminRoles.userId });
    return 'SUPER_ADMIN';
  }
  return null;
}

export async function recordAdminAction(params: {
  adminUserId: number;
  adminEmail: string;
  action: string;
  targetUserId?: number | null;
  targetLicenseId?: string | null;
  targetCodeId?: string | null;
  ipAddress?: string | null;
  details?: Record<string, unknown>;
}) {
  try {
    await db.insert(adminActivityLogs).values({
      adminUserId: params.adminUserId,
      adminEmail: params.adminEmail,
      action: params.action,
      targetUserId: params.targetUserId ?? null,
      targetLicenseId: params.targetLicenseId ?? null,
      targetCodeId: params.targetCodeId ?? null,
      ipAddress: params.ipAddress ?? null,
      details: params.details || {},
    });
  } catch (err) {
    console.error('Failed to write admin activity log:', err);
  }
}

export async function recordUserActivity(params: {
  userId: number;
  action: string;
  deviceId?: string | null;
  ipAddress?: string | null;
  details?: Record<string, unknown>;
}) {
  try {
    await db.insert(userActivityLogs).values({
      userId: params.userId,
      action: params.action,
      deviceId: params.deviceId ?? null,
      ipAddress: params.ipAddress ?? null,
      details: params.details || {},
    });
  } catch (err) {
    console.error('Failed to write user activity log:', err);
  }
}

export async function createNotification(params: {
  userId?: number | null;
  targetPlanCode?: string | null;
  title: string;
  message: string;
  category?: 'LICENSE' | 'PLAN' | 'SECURITY' | 'ANNOUNCEMENT' | 'SYSTEM';
  createdByAdminId?: number | null;
}) {
  const [created] = await db
    .insert(notifications)
    .values({
      userId: params.userId ?? null,
      targetPlanCode: params.targetPlanCode ?? null,
      title: params.title.slice(0, 140),
      message: params.message.slice(0, 1200),
      category: params.category || 'SYSTEM',
      createdByAdminId: params.createdByAdminId ?? null,
    })
    .returning();
  return created;
}

export async function ensureUserProfile(userId: number) {
  await ensurePlansAndAdminSeeded();
  const existing = await db
    .select()
    .from(userProfiles)
    .where(eq(userProfiles.userId, userId))
    .limit(1);
  if (existing[0]) return existing[0];

  const [freePlan] = await db.select().from(plans).where(eq(plans.code, 'FREE')).limit(1);
  const [inserted] = await db
    .insert(userProfiles)
    .values({
      userId,
      activePlanId: freePlan?.id ?? null,
      accountStatus: 'ACTIVE',
    })
    .onConflictDoNothing({ target: userProfiles.userId })
    .returning();

  if (inserted) return inserted;
  const retry = await db.select().from(userProfiles).where(eq(userProfiles.userId, userId)).limit(1);
  return retry[0];
}

export async function registerOrVerifyDevice(params: {
  userId: number;
  requestedDeviceId?: string | null;
  existingProof?: string | null;
  deviceName?: string | null;
  devicePlatform?: string | null;
  userAgent?: string | null;
  ipAddress?: string | null;
}) {
  const safeName = (params.deviceName || 'Web Browser').slice(0, 100);
  const safePlatform = (params.devicePlatform || 'Web').slice(0, 60);
  const cleanRequestedId =
    typeof params.requestedDeviceId === 'string' && /^[A-Za-z0-9_-]{8,80}$/.test(params.requestedDeviceId.trim())
      ? params.requestedDeviceId.trim()
      : '';

  if (cleanRequestedId) {
    const [existing] = await db
      .select()
      .from(registeredDevices)
      .where(
        and(
          eq(registeredDevices.userId, params.userId),
          eq(registeredDevices.deviceId, cleanRequestedId)
        )
      )
      .limit(1);

    if (existing) {
      // Only allow reusing an existing deviceId if caller holds the valid cryptographic device proof
      if (
        params.existingProof &&
        timingSafeHashEquals(hashToken(params.existingProof), existing.deviceTokenHash) &&
        existing.status !== 'BLOCKED'
      ) {
        const [updated] = await db
          .update(registeredDevices)
          .set({
            deviceName: safeName,
            devicePlatform: safePlatform,
            userAgent: params.userAgent?.slice(0, 300) ?? existing.userAgent,
            status: 'ACTIVE',
            lastActivityAt: new Date(),
            lastIp: params.ipAddress ?? existing.lastIp,
          })
          .where(eq(registeredDevices.id, existing.id))
          .returning();
        return {
          device: updated,
          deviceId: updated.deviceId,
          deviceToken: params.existingProof,
        };
      }
      // If proof is invalid or missing for an already-registered deviceId, issue a NEW distinct server-generated deviceId
      // so copying localStorage deviceId across devices cannot hijack an existing bound license!
    }
  }

  const newDeviceId = `DEV-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
  const salt = crypto.randomBytes(12).toString('hex');
  const newToken = signDeviceToken(params.userId, newDeviceId, salt);
  const tokenHash = hashToken(newToken);

  const [created] = await db
    .insert(registeredDevices)
    .values({
      userId: params.userId,
      deviceId: newDeviceId,
      deviceTokenHash: tokenHash,
      deviceName: safeName,
      devicePlatform: safePlatform,
      userAgent: params.userAgent?.slice(0, 300) ?? null,
      status: 'ACTIVE',
      lastActivityAt: new Date(),
      lastIp: params.ipAddress ?? null,
    })
    .returning();

  await recordUserActivity({
    userId: params.userId,
    action: 'DEVICE_REGISTERED',
    deviceId: newDeviceId,
    ipAddress: params.ipAddress,
    details: { deviceName: safeName, devicePlatform: safePlatform },
  });

  return {
    device: created,
    deviceId: newDeviceId,
    deviceToken: newToken,
  };
}

export async function verifyRequestDevice(params: {
  userId: number;
  deviceId?: string | null;
  deviceProof?: string | null;
}): Promise<{ verified: boolean; deviceId: string | null; deviceName: string | null; devicePlatform: string | null }> {
  const devId = typeof params.deviceId === 'string' ? params.deviceId.trim() : '';
  const proof = typeof params.deviceProof === 'string' ? params.deviceProof.trim() : '';
  if (!devId || !proof) {
    return { verified: false, deviceId: null, deviceName: null, devicePlatform: null };
  }

  const [row] = await db
    .select()
    .from(registeredDevices)
    .where(and(eq(registeredDevices.userId, params.userId), eq(registeredDevices.deviceId, devId)))
    .limit(1);

  if (!row || row.status === 'BLOCKED') {
    return { verified: false, deviceId: null, deviceName: null, devicePlatform: null };
  }

  if (!timingSafeHashEquals(hashToken(proof), row.deviceTokenHash)) {
    return { verified: false, deviceId: null, deviceName: null, devicePlatform: null };
  }

  return {
    verified: true,
    deviceId: row.deviceId,
    deviceName: row.deviceName,
    devicePlatform: row.devicePlatform,
  };
}

export async function getAllPlansWithFeatures(includeInactive = false) {
  await ensurePlansAndAdminSeeded();
  const planRows = includeInactive
    ? await db.select().from(plans).orderBy(asc(plans.displayOrder))
    : await db.select().from(plans).where(eq(plans.isActive, true)).orderBy(asc(plans.displayOrder));

  const featureRows = await db.select().from(planFeatures).orderBy(asc(planFeatures.sortOrder));
  return planRows.map((p) => ({
    ...p,
    features: featureRows.filter((f) => f.planId === p.id),
  }));
}

export async function resolveUserEntitlement(params: {
  userId: number;
  verifiedDeviceId?: string | null;
  ipAddress?: string | null;
}): Promise<UserEntitlement> {
  await ensurePlansAndAdminSeeded();
  const profile = await ensureUserProfile(params.userId);
  const allPlans = await getAllPlansWithFeatures(true);
  const freePlan = allPlans.find((p) => p.code === 'FREE') || allPlans[0];

  const [activeLicRow] = await db
    .select()
    .from(licenses)
    .where(and(eq(licenses.userId, params.userId), eq(licenses.status, 'ACTIVE')))
    .orderBy(desc(licenses.activationDate))
    .limit(1);

  const accountPlan =
    (activeLicRow ? allPlans.find((p) => p.id === activeLicRow.planId) : null) ||
    allPlans.find((p) => p.id === profile.activePlanId) ||
    freePlan;

  const userDevices = await db
    .select({
      id: registeredDevices.id,
      userId: registeredDevices.userId,
      deviceId: registeredDevices.deviceId,
      deviceName: registeredDevices.deviceName,
      devicePlatform: registeredDevices.devicePlatform,
      status: registeredDevices.status,
      lastActivityAt: registeredDevices.lastActivityAt,
      lastIp: registeredDevices.lastIp,
      createdAt: registeredDevices.createdAt,
    })
    .from(registeredDevices)
    .where(eq(registeredDevices.userId, params.userId))
    .orderBy(desc(registeredDevices.lastActivityAt));

  let deviceAuthorized = true;
  let deviceMismatchMessage: string | null = null;

  if (activeLicRow && activeLicRow.boundDeviceId) {
    if (!params.verifiedDeviceId || params.verifiedDeviceId !== activeLicRow.boundDeviceId) {
      deviceAuthorized = false;
      deviceMismatchMessage = DEVICE_LOCKED_MESSAGE;
    } else {
      await db
        .update(licenses)
        .set({ lastDeviceActivity: new Date() })
        .where(eq(licenses.id, activeLicRow.id));
      await db
        .update(registeredDevices)
        .set({ lastActivityAt: new Date(), lastIp: params.ipAddress ?? undefined })
        .where(
          and(
            eq(registeredDevices.userId, params.userId),
            eq(registeredDevices.deviceId, params.verifiedDeviceId)
          )
        );
    }
  }

  const planDurationDays =
    typeof accountPlan.limits?.durationDays === 'number' && accountPlan.limits.durationDays > 0
      ? accountPlan.limits.durationDays
      : null;
  const expiryInfo = activeLicRow
    ? computeLicenseExpiry({
        activationDate: activeLicRow.activationDate,
        isLifetime: Boolean(activeLicRow.isLifetime) && !planDurationDays,
        durationDays: planDurationDays,
      })
    : { expiresAt: null, daysRemaining: null, isExpired: false };

  const effectivePlan = deviceAuthorized && !expiryInfo.isExpired ? accountPlan : freePlan;

  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);

  const [usageCountRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(messages)
    .where(
      and(
        eq(messages.userId, params.userId),
        eq(messages.role, 'user'),
        gte(messages.createdAt, startOfDay)
      )
    );

  const [memCountRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(memories)
    .where(eq(memories.userId, params.userId));

  return {
    effectivePlanCode: effectivePlan.code,
    effectivePlanName: effectivePlan.name,
    accountPlanCode: accountPlan.code,
    accountPlanName: accountPlan.name,
    badge: effectivePlan.badge,
    color: effectivePlan.color,
    isLifetime: Boolean(activeLicRow?.isLifetime) && !planDurationDays && !expiryInfo.isExpired,
    expiresAt: expiryInfo.expiresAt,
    daysRemaining: expiryInfo.daysRemaining,
    isExpired: expiryInfo.isExpired,
    durationDays: planDurationDays,
    limits: effectivePlan.limits,
    dailyMessagesUsed: usageCountRow?.count ?? 0,
    memoryCount: memCountRow?.count ?? 0,
    activeLicense: activeLicRow
      ? {
          id: activeLicRow.id,
          licenseNumber: activeLicRow.licenseNumber,
          userId: activeLicRow.userId,
          planId: activeLicRow.planId,
          planCode: accountPlan.code,
          planName: accountPlan.name,
          licenseType: activeLicRow.licenseType as 'REDEEM' | 'PAYMENT' | 'ADMIN_GRANT',
          isLifetime: activeLicRow.isLifetime,
          status: activeLicRow.status as 'ACTIVE' | 'REVOKED' | 'SUPERSEDED',
          activationDate: activeLicRow.activationDate.toISOString(),
          redeemCodeId: activeLicRow.redeemCodeId,
          paymentId: activeLicRow.paymentId,
          boundDeviceId: activeLicRow.boundDeviceId,
          deviceName: activeLicRow.deviceName,
          devicePlatform: activeLicRow.devicePlatform,
          lastDeviceActivity: activeLicRow.lastDeviceActivity?.toISOString() ?? null,
          activatedIp: activeLicRow.activatedIp,
          createdBy: activeLicRow.createdBy,
          revokedDate: activeLicRow.revokedDate?.toISOString() ?? null,
          revocationReason: activeLicRow.revocationReason,
        }
      : null,
    deviceAuthorized,
    deviceMismatchMessage,
    currentDeviceId: params.verifiedDeviceId ?? null,
    registeredDevices: userDevices.map((d) => ({
      ...d,
      status: d.status as 'ACTIVE' | 'RESET' | 'BLOCKED',
      lastActivityAt: d.lastActivityAt.toISOString(),
      createdAt: d.createdAt.toISOString(),
    })),
  };
}

export async function redeemCodeTransaction(params: {
  userId: number;
  userEmail: string;
  rawCode: string;
  deviceId: string;
  deviceName?: string | null;
  devicePlatform?: string | null;
  ipAddress?: string | null;
}) {
  await ensurePlansAndAdminSeeded();
  const normalized = normalizeRedeemCode(params.rawCode);
  if (normalized.length < 6 || normalized.length > 64) {
    throw new Error('Invalid or unrecognized redeem code format.');
  }

  const codeHash = hashRedeemCode(normalized);
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Lock the redeem code row exclusively to prevent concurrent duplicate redemptions
    const codeRes = await client.query(
      `SELECT * FROM redeem_codes WHERE code_hash = $1 FOR UPDATE`,
      [codeHash]
    );
    const codeRow = codeRes.rows[0];

    if (!codeRow) {
      throw new Error('Redeem code is invalid or does not exist.');
    }

    if (codeRow.status === 'REDEEMED') {
      throw new Error('This redeem code has already been redeemed.');
    }
    if (codeRow.status === 'DISABLED') {
      throw new Error('This redeem code has been disabled by an administrator.');
    }
    if (codeRow.status === 'REVOKED') {
      throw new Error('This redeem code has been revoked.');
    }
    if (codeRow.status === 'EXPIRED') {
      throw new Error('This redeem code has expired.');
    }

    const now = new Date();
    if (codeRow.expires_at && new Date(codeRow.expires_at) < now) {
      await client.query(
        `UPDATE redeem_codes SET status = 'EXPIRED', updated_at = NOW() WHERE id = $1`,
        [codeRow.id]
      );
      await client.query('COMMIT');
      throw new Error('This redeem code has expired.');
    }
    if (codeRow.activation_deadline && new Date(codeRow.activation_deadline) < now) {
      await client.query(
        `UPDATE redeem_codes SET status = 'EXPIRED', updated_at = NOW() WHERE id = $1`,
        [codeRow.id]
      );
      await client.query('COMMIT');
      throw new Error('The activation deadline for this redeem code has passed.');
    }

    if (codeRow.assigned_user_id && Number(codeRow.assigned_user_id) !== params.userId) {
      throw new Error('This redeem code is assigned to a different user account.');
    }
    if (
      codeRow.assigned_email &&
      String(codeRow.assigned_email).toLowerCase() !== params.userEmail.toLowerCase()
    ) {
      throw new Error('This redeem code is assigned to a different email address.');
    }

    const planRes = await client.query(`SELECT * FROM plans WHERE id = $1 LIMIT 1`, [codeRow.plan_id]);
    const targetPlan = planRes.rows[0];
    if (!targetPlan || !targetPlan.is_active) {
      throw new Error('The plan associated with this code is not currently active.');
    }

    // Check existing active license and device binding rules
    const activeLicRes = await client.query(
      `SELECT l.*, p.code AS plan_code, p.display_order AS plan_order
       FROM licenses l
       JOIN plans p ON p.id = l.plan_id
       WHERE l.user_id = $1 AND l.status = 'ACTIVE'
       ORDER BY l.activation_date DESC
       LIMIT 1`,
      [params.userId]
    );
    const existingLic = activeLicRes.rows[0];

    if (existingLic) {
      if (existingLic.bound_device_id && existingLic.bound_device_id !== params.deviceId) {
        throw new Error(DEVICE_LOCKED_MESSAGE);
      }
      if (Number(existingLic.plan_order) > Number(targetPlan.display_order)) {
        throw new Error(`Your account already holds a higher lifetime tier (${existingLic.plan_code}).`);
      }
      if (existingLic.plan_id === targetPlan.id && existingLic.is_lifetime) {
        throw new Error(`Your account already has an active ${targetPlan.name} Lifetime License.`);
      }
    }

    // Check if this device already holds an active redeemed license for a DIFFERENT account
    const deviceOtherRes = await client.query(
      `SELECT id FROM licenses
       WHERE bound_device_id = $1 AND status = 'ACTIVE' AND user_id <> $2
       LIMIT 1`,
      [params.deviceId, params.userId]
    );
    if (deviceOtherRes.rows[0]) {
      throw new Error(DEVICE_LOCKED_MESSAGE);
    }

    // Mark prior active license as SUPERSEDED on upgrade
    if (existingLic) {
      await client.query(
        `UPDATE licenses SET status = 'SUPERSEDED', updated_at = NOW() WHERE id = $1`,
        [existingLic.id]
      );
    }

    // Atomically lock redeem code as REDEEMED
    const updCodeRes = await client.query(
      `UPDATE redeem_codes
       SET status = 'REDEEMED',
           redeemed_by_user_id = $2,
           redeemed_at = NOW(),
           bound_device_id = $3,
           updated_at = NOW()
       WHERE id = $1 AND status = 'AVAILABLE'
       RETURNING id`,
      [codeRow.id, params.userId, params.deviceId]
    );
    if (!updCodeRes.rows[0]) {
      throw new Error('This redeem code was just claimed by another request.');
    }

    const licenseNumber = generateLicenseNumber();
    const safeDeviceName = (params.deviceName || 'Web Browser').slice(0, 100);
    const safePlatform = (params.devicePlatform || 'Web').slice(0, 60);

    const targetDurationDays =
      typeof targetPlan.limits?.durationDays === 'number' && targetPlan.limits.durationDays > 0
        ? targetPlan.limits.durationDays
        : null;
    const effectiveIsLifetime = targetDurationDays ? false : Boolean(codeRow.is_lifetime);

    const licInsert = await client.query(
      `INSERT INTO licenses (
        license_number, user_id, plan_id, license_type, is_lifetime, status,
        activation_date, redeem_code_id, bound_device_id, device_name, device_platform,
        last_device_activity, activated_ip, created_by
      ) VALUES ($1, $2, $3, 'REDEEM', $4, 'ACTIVE', NOW(), $5, $6, $7, $8, NOW(), $9, 'REDEEM')
      RETURNING *`,
      [
        licenseNumber,
        params.userId,
        targetPlan.id,
        effectiveIsLifetime,
        codeRow.id,
        params.deviceId,
        safeDeviceName,
        safePlatform,
        params.ipAddress || null,
      ]
    );
    const newLicense = licInsert.rows[0];

    await client.query(
      `INSERT INTO user_profiles (user_id, active_plan_id, account_status)
       VALUES ($1, $2, 'ACTIVE')
       ON CONFLICT (user_id)
       DO UPDATE SET active_plan_id = EXCLUDED.active_plan_id, updated_at = NOW()`,
      [params.userId, targetPlan.id]
    );

    const durationDesc = targetDurationDays
      ? `${targetDurationDays}-Day Plan`
      : 'Lifetime License';

    await client.query(
      `INSERT INTO redeem_activations (
        redeem_code_id, license_id, user_id, plan_id, device_id, device_name, device_platform, ip_address, status, details
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'SUCCESS', $9)`,
      [
        codeRow.id,
        newLicense.id,
        params.userId,
        targetPlan.id,
        params.deviceId,
        safeDeviceName,
        safePlatform,
        params.ipAddress || null,
        `Activated ${targetPlan.code} ${durationDesc}`,
      ]
    );

    const successTitle = `${targetPlan.name} Activated`;
    const successMsg = `Congratulations! Your FAIZA ${targetPlan.name} (${durationDesc}) has been activated successfully.`;

    await client.query(
      `INSERT INTO notifications (user_id, title, message, category) VALUES ($1, $2, $3, 'LICENSE')`,
      [params.userId, successTitle, successMsg]
    );

    await client.query(
      `INSERT INTO user_activity_logs (user_id, action, device_id, ip_address, details)
       VALUES ($1, 'REDEEM_ACTIVATED', $2, $3, $4::jsonb)`,
      [
        params.userId,
        params.deviceId,
        params.ipAddress || null,
        JSON.stringify({ planCode: targetPlan.code, licenseNumber }),
      ]
    );

    await client.query('COMMIT');

    return {
      success: true,
      message: successMsg,
      licenseNumber,
      planCode: targetPlan.code,
      planName: targetPlan.name,
    };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function generateBulkRedeemCodes(params: {
  planId: string;
  quantity: number;
  prefix?: string;
  isLifetime?: boolean;
  expiresAt?: Date | null;
  activationDeadline?: Date | null;
  assignedUserId?: number | null;
  assignedEmail?: string | null;
  useCustomCodes?: boolean;
  customCodes?: string[];
  notes?: string | null;
  adminUserId: number;
  adminEmail: string;
  ipAddress?: string | null;
}) {
  if (!params.planId) throw new Error('Target plan is required.');
  const [plan] = await db.select().from(plans).where(eq(plans.id, params.planId)).limit(1);
  if (!plan) throw new Error('Target plan not found.');

  if (params.expiresAt && Number.isNaN(params.expiresAt.getTime())) {
    throw new Error('Invalid expiration date.');
  }
  if (params.activationDeadline && Number.isNaN(params.activationDeadline.getTime())) {
    throw new Error('Invalid activation deadline.');
  }

  const assignedEmailClean = params.assignedEmail?.trim().toLowerCase() || null;
  if (assignedEmailClean && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(assignedEmailClean)) {
    throw new Error('Assigned user email address is invalid.');
  }

  const qty = Math.min(500, Math.max(1, Math.floor(params.quantity || 1)));
  const cleanPrefix =
    (params.prefix || 'FAIZA')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 10) || 'FAIZA';

  const isCustomMode =
    Boolean(params.useCustomCodes) || (Array.isArray(params.customCodes) && params.customCodes.length > 0);

  const generatedPlaintext: Array<{
    id: string;
    code: string;
    masked: string;
    codeMasked: string;
    planCode: string;
  }> = [];

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    if (isCustomMode) {
      const rawList = (params.customCodes || []).map((c) => c.trim()).filter(Boolean);
      if (rawList.length === 0) {
        throw new Error('Please enter at least one custom redeem code.');
      }
      if (rawList.length > 100) {
        throw new Error('Up to 100 custom codes can be created in a single batch.');
      }

      const prepared: Array<{ norm: string; codeHash: string; masked: string }> = [];
      const seenHashes = new Set<string>();
      for (const rawCustom of rawList) {
        const norm = normalizeRedeemCode(rawCustom);
        if (norm.length < 8) {
          throw new Error(`Custom code "${rawCustom}" must be at least 8 characters.`);
        }
        const codeHash = hashRedeemCode(norm);
        if (seenHashes.has(codeHash)) {
          throw new Error(`Duplicate custom code "${norm}" found in your input list.`);
        }
        seenHashes.add(codeHash);
        prepared.push({ norm, codeHash, masked: maskRedeemCode(norm) });
      }

      const existingRes = await client.query<{ code_masked: string; code_hash: string }>(
        `SELECT code_hash, code_masked FROM redeem_codes WHERE code_hash = ANY($1::text[])`,
        [prepared.map((p) => p.codeHash)]
      );
      if (existingRes.rows.length > 0) {
        const dup = prepared.find((p) => p.codeHash === existingRes.rows[0].code_hash);
        throw new Error(`Custom code "${dup?.norm || existingRes.rows[0].code_masked}" already exists.`);
      }

      for (const item of prepared) {
        const ins = await client.query<{ id: string }>(
          `INSERT INTO redeem_codes (
            code_hash, code_masked, prefix, plan_id, is_lifetime, status,
            assigned_user_id, assigned_email, expires_at, activation_deadline,
            notes, created_by_admin_id
          ) VALUES ($1,$2,$3,$4,$5,'AVAILABLE',$6,$7,$8,$9,$10,$11)
          RETURNING id`,
          [
            item.codeHash,
            item.masked,
            cleanPrefix,
            plan.id,
            params.isLifetime ?? true,
            params.assignedUserId ?? null,
            assignedEmailClean,
            params.expiresAt ?? null,
            params.activationDeadline ?? null,
            params.notes?.trim().slice(0, 400) || null,
            params.adminUserId,
          ]
        );
        generatedPlaintext.push({
          id: ins.rows[0].id,
          code: item.norm,
          masked: item.masked,
          codeMasked: item.masked,
          planCode: plan.code,
        });
      }
    } else {
      const seenBatchHashes = new Set<string>();
      let attempts = 0;
      while (generatedPlaintext.length < qty && attempts < qty * 5) {
        attempts++;
        const rawCode = generateSecureRedeemCode(cleanPrefix, plan.code);
        const codeHash = hashRedeemCode(rawCode);
        if (seenBatchHashes.has(codeHash)) continue;
        seenBatchHashes.add(codeHash);
        const masked = maskRedeemCode(rawCode);

        const ins = await client.query<{ id: string }>(
          `INSERT INTO redeem_codes (
            code_hash, code_masked, prefix, plan_id, is_lifetime, status,
            assigned_user_id, assigned_email, expires_at, activation_deadline,
            notes, created_by_admin_id
          ) VALUES ($1,$2,$3,$4,$5,'AVAILABLE',$6,$7,$8,$9,$10,$11)
          ON CONFLICT (code_hash) DO NOTHING
          RETURNING id`,
          [
            codeHash,
            masked,
            cleanPrefix,
            plan.id,
            params.isLifetime ?? true,
            params.assignedUserId ?? null,
            assignedEmailClean,
            params.expiresAt ?? null,
            params.activationDeadline ?? null,
            params.notes?.trim().slice(0, 400) || null,
            params.adminUserId,
          ]
        );

        if (ins.rows[0]) {
          generatedPlaintext.push({
            id: ins.rows[0].id,
            code: rawCode,
            masked,
            codeMasked: masked,
            planCode: plan.code,
          });
        }
      }

      if (generatedPlaintext.length === 0) {
        throw new Error('Could not generate unique redeem codes. Please try again.');
      }
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }

  await recordAdminAction({
    adminUserId: params.adminUserId,
    adminEmail: params.adminEmail,
    action: 'CODE_GENERATED',
    targetUserId: params.assignedUserId ?? null,
    ipAddress: params.ipAddress,
    details: {
      planCode: plan.code,
      quantity: generatedPlaintext.length,
      prefix: cleanPrefix,
      isLifetime: params.isLifetime ?? true,
      customMode: isCustomMode,
    },
  });

  return generatedPlaintext;
}

export async function grantLicenseAdmin(params: {
  userId: number;
  planId: string;
  isLifetime: boolean;
  licenseType: 'ADMIN_GRANT' | 'PAYMENT';
  paymentId?: string | null;
  deviceId?: string | null;
  deviceName?: string | null;
  devicePlatform?: string | null;
  adminUserId: number;
  adminEmail: string;
  ipAddress?: string | null;
  reason?: string;
}) {
  const [plan] = await db.select().from(plans).where(eq(plans.id, params.planId)).limit(1);
  if (!plan) throw new Error('Plan not found.');

  // Supersede previous active licenses
  await db
    .update(licenses)
    .set({ status: 'SUPERSEDED', updatedAt: new Date() })
    .where(and(eq(licenses.userId, params.userId), eq(licenses.status, 'ACTIVE')));

  const licenseNumber = generateLicenseNumber();
  const [created] = await db
    .insert(licenses)
    .values({
      licenseNumber,
      userId: params.userId,
      planId: plan.id,
      licenseType: params.licenseType,
      isLifetime: params.isLifetime,
      status: 'ACTIVE',
      paymentId: params.paymentId ?? null,
      boundDeviceId: params.deviceId ?? null,
      deviceName: params.deviceName ?? null,
      devicePlatform: params.devicePlatform ?? null,
      lastDeviceActivity: params.deviceId ? new Date() : null,
      activatedIp: params.ipAddress ?? null,
      createdBy: params.adminEmail,
    })
    .returning();

  await db
    .insert(userProfiles)
    .values({ userId: params.userId, activePlanId: plan.id, accountStatus: 'ACTIVE' })
    .onConflictDoUpdate({
      target: userProfiles.userId,
      set: { activePlanId: plan.id, updatedAt: new Date() },
    });

  await createNotification({
    userId: params.userId,
    title: `${plan.name} ${params.isLifetime ? 'Lifetime ' : ''}License Active`,
    message: `Congratulations! Your FAIZA ${plan.code} ${params.isLifetime ? 'Lifetime ' : ''}License (${licenseNumber}) is now active.`,
    category: 'PLAN',
    createdByAdminId: params.adminUserId,
  });

  await recordAdminAction({
    adminUserId: params.adminUserId,
    adminEmail: params.adminEmail,
    action: params.licenseType === 'PAYMENT' ? 'PAYMENT_LICENSE_ACTIVATED' : 'LICENSE_GRANTED',
    targetUserId: params.userId,
    targetLicenseId: created.id,
    ipAddress: params.ipAddress,
    details: { planCode: plan.code, isLifetime: params.isLifetime, reason: params.reason },
  });

  return created;
}

export async function revokeLicenseAdmin(params: {
  licenseId: string;
  adminUserId: number;
  adminEmail: string;
  reason?: string;
  ipAddress?: string | null;
}) {
  const [lic] = await db.select().from(licenses).where(eq(licenses.id, params.licenseId)).limit(1);
  if (!lic) throw new Error('License not found.');

  const [updated] = await db
    .update(licenses)
    .set({
      status: 'REVOKED',
      revokedDate: new Date(),
      revocationReason: params.reason?.slice(0, 300) || 'Revoked by administrator',
      updatedAt: new Date(),
    })
    .where(eq(licenses.id, lic.id))
    .returning();

  if (lic.redeemCodeId) {
    await db
      .update(redeemCodes)
      .set({ status: 'REVOKED', updatedAt: new Date() })
      .where(eq(redeemCodes.id, lic.redeemCodeId));
  }

  const [freePlan] = await db.select().from(plans).where(eq(plans.code, 'FREE')).limit(1);
  if (freePlan) {
    await db
      .update(userProfiles)
      .set({ activePlanId: freePlan.id, updatedAt: new Date() })
      .where(eq(userProfiles.userId, lic.userId));
  }

  await createNotification({
    userId: lic.userId,
    title: 'License Revoked',
    message: `Your license ${lic.licenseNumber} was revoked by an administrator. Reason: ${
      params.reason || 'Administrative review'
    }.`,
    category: 'SECURITY',
    createdByAdminId: params.adminUserId,
  });

  await recordAdminAction({
    adminUserId: params.adminUserId,
    adminEmail: params.adminEmail,
    action: 'LICENSE_REVOKED',
    targetUserId: lic.userId,
    targetLicenseId: lic.id,
    targetCodeId: lic.redeemCodeId,
    ipAddress: params.ipAddress,
    details: { licenseNumber: lic.licenseNumber, reason: params.reason },
  });

  return updated;
}

export async function restoreLicenseAdmin(params: {
  licenseId: string;
  adminUserId: number;
  adminEmail: string;
  ipAddress?: string | null;
}) {
  const [lic] = await db.select().from(licenses).where(eq(licenses.id, params.licenseId)).limit(1);
  if (!lic) throw new Error('License not found.');

  await db
    .update(licenses)
    .set({ status: 'SUPERSEDED', updatedAt: new Date() })
    .where(and(eq(licenses.userId, lic.userId), eq(licenses.status, 'ACTIVE')));

  const [updated] = await db
    .update(licenses)
    .set({
      status: 'ACTIVE',
      revokedDate: null,
      revocationReason: null,
      updatedAt: new Date(),
    })
    .where(eq(licenses.id, lic.id))
    .returning();

  if (lic.redeemCodeId) {
    await db
      .update(redeemCodes)
      .set({ status: 'REDEEMED', updatedAt: new Date() })
      .where(eq(redeemCodes.id, lic.redeemCodeId));
  }

  await db
    .update(userProfiles)
    .set({ activePlanId: lic.planId, updatedAt: new Date() })
    .where(eq(userProfiles.userId, lic.userId));

  await createNotification({
    userId: lic.userId,
    title: 'License Restored',
    message: `Your license ${lic.licenseNumber} has been restored by an administrator.`,
    category: 'LICENSE',
    createdByAdminId: params.adminUserId,
  });

  await recordAdminAction({
    adminUserId: params.adminUserId,
    adminEmail: params.adminEmail,
    action: 'LICENSE_RESTORED',
    targetUserId: lic.userId,
    targetLicenseId: lic.id,
    ipAddress: params.ipAddress,
    details: { licenseNumber: lic.licenseNumber },
  });

  return updated;
}

export async function resetDeviceBindingAdmin(params: {
  userId: number;
  licenseId?: string | null;
  adminUserId: number;
  adminEmail: string;
  ipAddress?: string | null;
}) {
  const conditions = params.licenseId
    ? and(eq(licenses.id, params.licenseId), eq(licenses.userId, params.userId))
    : and(eq(licenses.userId, params.userId), eq(licenses.status, 'ACTIVE'));

  const targetLicenses = await db.select().from(licenses).where(conditions);

  for (const lic of targetLicenses) {
    await db
      .update(licenses)
      .set({
        boundDeviceId: null,
        deviceName: null,
        devicePlatform: null,
        updatedAt: new Date(),
      })
      .where(eq(licenses.id, lic.id));

    if (lic.redeemCodeId) {
      await db
        .update(redeemCodes)
        .set({ boundDeviceId: null, updatedAt: new Date() })
        .where(eq(redeemCodes.id, lic.redeemCodeId));
    }
  }

  await db
    .update(registeredDevices)
    .set({ status: 'RESET' })
    .where(eq(registeredDevices.userId, params.userId));

  await createNotification({
    userId: params.userId,
    title: 'Device Binding Reset',
    message:
      'An administrator reset your license device binding. Your next signed-in device can now bind automatically.',
    category: 'SECURITY',
    createdByAdminId: params.adminUserId,
  });

  await recordAdminAction({
    adminUserId: params.adminUserId,
    adminEmail: params.adminEmail,
    action: 'DEVICE_RESET',
    targetUserId: params.userId,
    targetLicenseId: targetLicenses[0]?.id ?? null,
    ipAddress: params.ipAddress,
    details: { resetLicenseCount: targetLicenses.length },
  });

  return { resetCount: targetLicenses.length };
}

export async function updatePaymentStatusAdmin(params: {
  paymentId: string;
  paymentStatus: 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED' | 'REFUNDED';
  refundStatus?: 'NONE' | 'REQUESTED' | 'REFUNDED';
  gatewayTransactionId?: string | null;
  adminUserId: number;
  adminEmail: string;
  ipAddress?: string | null;
}) {
  const [payment] = await db.select().from(payments).where(eq(payments.id, params.paymentId)).limit(1);
  if (!payment) throw new Error('Payment transaction not found.');

  const productType = String(payment.productType || 'AI_PLAN').toUpperCase();
  const isBookProduct =
    productType === 'BOOK' ||
    productType === 'BUNDLE' ||
    productType === 'MEMBERSHIP' ||
    productType === 'GIFT';

  // Strict entitlement isolation: Books / Bundle / Membership / Gift purchases
  // NEVER touch AI Plan `licenses` or `user_profiles`.
  if (isBookProduct) {
    if (!payment.externalOrderId) {
      throw new Error(`Book payment ${payment.paymentReference} is missing its linked bookstore order ID.`);
    }
    if (params.paymentStatus === 'PAID') {
      await finalizeOrderPaidAndGrantAccess({
        orderId: payment.externalOrderId,
        transactionId: params.gatewayTransactionId ?? payment.gatewayTransactionId,
        adminNote: `Approved via central Admin Payments by ${params.adminEmail}`,
        verifiedOnServer: true,
      });
    } else if (
      params.paymentStatus === 'FAILED' ||
      params.paymentStatus === 'CANCELLED' ||
      params.paymentStatus === 'REFUNDED'
    ) {
      const action =
        params.paymentStatus === 'REFUNDED'
          ? 'refund'
          : params.paymentStatus === 'CANCELLED'
            ? 'cancel'
            : 'reject';
      await rejectOrRefundBookOrderTx({
        orderId: payment.externalOrderId,
        action,
        adminNote: `Updated to ${params.paymentStatus} via central Admin Payments by ${params.adminEmail}`,
      });
    } else {
      await db
        .update(payments)
        .set({
          paymentStatus: params.paymentStatus,
          gatewayTransactionId: params.gatewayTransactionId ?? payment.gatewayTransactionId,
          updatedAt: new Date(),
        })
        .where(eq(payments.id, payment.id));
    }

    const [updatedBookPayment] = await db
      .select()
      .from(payments)
      .where(eq(payments.id, payment.id))
      .limit(1);

    await createNotification({
      userId: payment.userId,
      title:
        params.paymentStatus === 'PAID'
          ? `FAIZA BOOKS ${productType} Unlocked`
          : `FAIZA BOOKS Payment ${params.paymentStatus}`,
      message:
        params.paymentStatus === 'PAID'
          ? `Your payment (${payment.paymentReference}) for "${payment.productTitle || productType}" has been verified. Open My Digital Library inside FAIZA BOOKS to access it.`
          : `Your payment (${payment.paymentReference}) for "${payment.productTitle || productType}" was marked ${params.paymentStatus}.`,
      category: 'PLAN',
    }).catch(() => {});

    await recordAdminAction({
      adminUserId: params.adminUserId,
      adminEmail: params.adminEmail,
      action: 'PAYMENT_STATUS_CHANGED',
      targetUserId: payment.userId,
      ipAddress: params.ipAddress,
      details: {
        paymentId: payment.id,
        paymentReference: payment.paymentReference,
        productType,
        externalOrderId: payment.externalOrderId,
        paymentStatus: params.paymentStatus,
      },
    });

    return updatedBookPayment ?? payment;
  }

  // AI Plan subscription / license flow (row-locked to prevent concurrent double-activation)
  const { updated, shouldGrantLicense } = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT id FROM payments WHERE id = ${payment.id} FOR UPDATE`);
    const [locked] = await tx.select().from(payments).where(eq(payments.id, payment.id)).limit(1);
    if (!locked) throw new Error('Payment transaction not found.');

    const [row] = await tx
      .update(payments)
      .set({
        paymentStatus: params.paymentStatus,
        refundStatus:
          params.paymentStatus === 'REFUNDED'
            ? 'REFUNDED'
            : params.refundStatus ?? locked.refundStatus,
        gatewayTransactionId: params.gatewayTransactionId ?? locked.gatewayTransactionId,
        verifiedAt: params.paymentStatus === 'PAID' ? new Date() : locked.verifiedAt,
        updatedAt: new Date(),
      })
      .where(eq(payments.id, payment.id))
      .returning();

    let grantNeeded = false;
    if (params.paymentStatus === 'PAID' && locked.planId) {
      const [existingPaymentLic] = await tx
        .select({ id: licenses.id })
        .from(licenses)
        .where(and(eq(licenses.paymentId, payment.id), eq(licenses.status, 'ACTIVE')))
        .limit(1);
      grantNeeded = locked.paymentStatus !== 'PAID' && !existingPaymentLic;
    }
    return { updated: row, shouldGrantLicense: grantNeeded };
  });

  if (shouldGrantLicense && payment.planId) {
    const [paidPlan] = await db.select().from(plans).where(eq(plans.id, payment.planId)).limit(1);
    const isDurationPlan =
      typeof paidPlan?.limits?.durationDays === 'number' && paidPlan.limits.durationDays > 0;
    await grantLicenseAdmin({
      userId: payment.userId,
      planId: payment.planId,
      isLifetime: !isDurationPlan,
      licenseType: 'PAYMENT',
      paymentId: payment.id,
      adminUserId: params.adminUserId,
      adminEmail: params.adminEmail,
      ipAddress: params.ipAddress,
      reason: `Verified payment ${payment.paymentReference}`,
    });
  } else if (params.paymentStatus === 'REFUNDED') {
    const linkedLics = await db
      .select()
      .from(licenses)
      .where(and(eq(licenses.paymentId, payment.id), eq(licenses.status, 'ACTIVE')));
    for (const lic of linkedLics) {
      await revokeLicenseAdmin({
        licenseId: lic.id,
        adminUserId: params.adminUserId,
        adminEmail: params.adminEmail,
        reason: `Payment ${payment.paymentReference} refunded`,
        ipAddress: params.ipAddress,
      });
    }
  }

  await recordAdminAction({
    adminUserId: params.adminUserId,
    adminEmail: params.adminEmail,
    action: 'PAYMENT_STATUS_CHANGED',
    targetUserId: payment.userId,
    ipAddress: params.ipAddress,
    details: {
      paymentId: payment.id,
      paymentReference: payment.paymentReference,
      productType: 'AI_PLAN',
      paymentStatus: params.paymentStatus,
    },
  });

  return updated;
}

export async function getUserNotifications(userId: number, planCode: string) {
  return db
    .select()
    .from(notifications)
    .where(
      sql`(${notifications.userId} = ${userId}) OR (${notifications.userId} IS NULL AND (${notifications.targetPlanCode} IS NULL OR ${notifications.targetPlanCode} = ${planCode}))`
    )
    .orderBy(desc(notifications.createdAt))
    .limit(40);
}

export async function bindDeviceIfUnbound(params: {
  userId: number;
  deviceId: string;
  deviceName: string | null;
  devicePlatform: string | null;
}) {
  // If user has an ACTIVE license created via PAYMENT or ADMIN_GRANT that isn't bound yet, bind it to their first active device
  const [activeLic] = await db
    .select()
    .from(licenses)
    .where(and(eq(licenses.userId, params.userId), eq(licenses.status, 'ACTIVE')))
    .orderBy(desc(licenses.activationDate))
    .limit(1);

  if (activeLic && !activeLic.boundDeviceId && activeLic.licenseType !== 'REDEEM') {
    await db
      .update(licenses)
      .set({
        boundDeviceId: params.deviceId,
        deviceName: params.deviceName,
        devicePlatform: params.devicePlatform,
        lastDeviceActivity: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(licenses.id, activeLic.id));
  }
}

export async function touchUserDeviceIp(userId: number, ipAddress: string | null) {
  await db
    .update(userProfiles)
    .set({ lastSeenAt: new Date(), lastIp: ipAddress ?? undefined })
    .where(eq(userProfiles.userId, userId));
}

export function extractClientIp(headers: Record<string, string | string[] | undefined>, remoteAddr?: string): string {
  const fwd = headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim().slice(0, 64);
  if (Array.isArray(fwd) && fwd[0]) return fwd[0].split(',')[0].trim().slice(0, 64);
  return (remoteAddr || 'unknown').slice(0, 64);
}
