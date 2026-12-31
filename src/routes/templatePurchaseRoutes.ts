import express, { type Response } from 'express';
import crypto from 'node:crypto';
import { pool } from '../db/index.ts';
import { requireAdmin, requireAuth, type AuthRequest } from '../middleware/auth.ts';
import {
  createNotification,
  getPaymentMethods,
  recordAdminAction,
} from '../services/licensing/licenseEngine.ts';
import {
  makeTemplatePurchaseKey,
  resolveTemplatePricing,
  type TemplateStudioKind,
} from '../services/creativeCatalog/templatePricing.ts';
import { POSTER_TEMPLATES } from '../services/posterStudio/templateCatalog.ts';
import { NEWS_V2_TEMPLATES } from '../services/newsCardStudio/newsV2Catalog.ts';
import { NEWS_V3_TEMPLATES } from '../services/newsCardStudio/newsV3Data.ts';
import { CAPTION_CATEGORY_MAP } from '../data/captionLibrary/categoriesMeta.ts';

interface DbPurchaseRow {
  id: string;
  user_id: number;
  user_email?: string | null;
  studio: TemplateStudioKind;
  template_id: string;
  template_name: string;
  plan_tier: string;
  amount_bdt: number;
  payment_method: string;
  sender_number: string | null;
  transaction_id: string;
  payment_reference: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  admin_note: string | null;
  created_at: string;
  reviewed_at: string | null;
}

function mapRow(r: DbPurchaseRow) {
  return {
    id: r.id,
    userId: r.user_id,
    userEmail: r.user_email ?? null,
    studio: r.studio,
    templateId: r.template_id,
    templateName: r.template_name,
    planTier: r.plan_tier,
    amountBdt: Number(r.amount_bdt),
    paymentMethod: r.payment_method,
    senderNumber: r.sender_number,
    transactionId: r.transaction_id,
    paymentReference: r.payment_reference,
    status: r.status,
    adminNote: r.admin_note,
    createdAt: r.created_at,
    reviewedAt: r.reviewed_at,
  };
}

/**
 * Server-authoritative template price lookup.
 * Never trusts client-submitted amount or tier.
 */
function lookupServerPricing(studio: TemplateStudioKind, templateId: string) {
  if (studio === 'caption') {
    const match = templateId.match(/^([a-z-]+)-(\d{3,4})$/i);
    if (!match) return null;
    const catId = match[1].toLowerCase();
    const meta = (CAPTION_CATEGORY_MAP as Record<string, { label: string } | undefined>)[catId];
    if (!meta) return null;
    return {
      name: `${meta.label} Premium Caption #${match[2]}`,
      pricing: resolveTemplatePricing({
        studio: 'caption',
        templateId: `${catId}-${match[2]}`,
        globalIndex: 999,
        tags: ['premium', 'caption-gold'],
      }),
    };
  }

  if (studio === 'poster') {
    const idx = POSTER_TEMPLATES.findIndex((t) => t.id === templateId);
    if (idx >= 0) {
      const tpl = POSTER_TEMPLATES[idx];
      return {
        name: tpl.name,
        pricing: resolveTemplatePricing({
          studio: 'poster',
          templateId: tpl.id,
          globalIndex: idx,
          tags: tpl.tags,
        }),
      };
    }
    return null;
  }

  // News Studio: check V2 & V3 Signature catalogs directly, and classic NCST-REFxx templates deterministically
  const v3Idx = NEWS_V3_TEMPLATES.findIndex((t) => t.id === templateId);
  if (v3Idx >= 0) {
    const tpl = NEWS_V3_TEMPLATES[v3Idx];
    return {
      name: tpl.name,
      pricing: resolveTemplatePricing({
        studio: 'news',
        templateId: tpl.id,
        globalIndex: 200 + v3Idx,
        tags: tpl.tags,
      }),
    };
  }

  const v2Idx = NEWS_V2_TEMPLATES.findIndex((t) => t.id === templateId);
  if (v2Idx >= 0) {
    const tpl = NEWS_V2_TEMPLATES[v2Idx];
    return {
      name: tpl.name,
      pricing: resolveTemplatePricing({
        studio: 'news',
        templateId: tpl.id,
        globalIndex: 100 + v2Idx,
        tags: tpl.tags,
      }),
    };
  }

  // Classic News Card template ID format: NCST-REF01-T01 .. NCST-REF10-T10 (100 built-in templates)
  const classicMatch = templateId.match(/^NCST-REF(\d{2})-T(\d{2})$/i);
  if (classicMatch) {
    const refNum = Math.max(1, Math.min(20, Number(classicMatch[1])));
    const varNum = Math.max(1, Math.min(20, Number(classicMatch[2])));
    const globalIdx = (refNum - 1) * 10 + (varNum - 1);
    return {
      name: templateId.toUpperCase(),
      pricing: resolveTemplatePricing({
        studio: 'news',
        templateId: templateId.toUpperCase(),
        globalIndex: globalIdx,
        tags: [],
      }),
    };
  }

  return null;
}

function generateOrderRef(): string {
  const short = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `TPL-${new Date().getFullYear().toString().slice(-2)}${String(new Date().getMonth() + 1).padStart(2, '0')}-${short}`;
}

export function createTemplatePurchaseRouter(
  checkRateLimit: (key: string, max?: number, windowMs?: number) => boolean
) {
  const router = express.Router();

  // Current user's unlocked & pending single-template purchases
  router.get('/template-purchases/mine', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const result = await pool.query<DbPurchaseRow>(
        `SELECT * FROM template_purchases
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 200`,
        [userId]
      );
      const purchases = result.rows.map(mapRow);
      const unlockedIds = purchases
        .filter((p) => p.status === 'APPROVED')
        .map((p) => makeTemplatePurchaseKey(p.studio, p.templateId));
      const pendingIds = purchases
        .filter((p) => p.status === 'PENDING')
        .map((p) => makeTemplatePurchaseKey(p.studio, p.templateId));

      res.json({
        unlockedIds: Array.from(new Set(unlockedIds)),
        pendingIds: Array.from(new Set(pendingIds)),
        purchases,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load template purchases.' });
    }
  });

  // Submit a low-cost manual payment order for a single template
  router.post('/template-purchases/order', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    const ip = req.clientIp || 'unknown';
    if (
      !checkRateLimit(`tplbuy:user:${userId}`, 12, 10 * 60_000) ||
      !checkRateLimit(`tplbuy:ip:${ip}`, 20, 10 * 60_000)
    ) {
      return res.status(429).json({
        error: 'Too many template purchase requests. Please wait a few minutes and try again.',
      });
    }

    try {
      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const studio: TemplateStudioKind | null =
        body.studio === 'poster' || body.studio === 'news' || body.studio === 'caption'
          ? body.studio
          : null;
      const templateId = typeof body.templateId === 'string' ? body.templateId.trim().slice(0, 120) : '';
      const rawName = typeof body.templateName === 'string' ? body.templateName.trim().slice(0, 160) : '';
      const senderNumber = typeof body.senderNumber === 'string' ? body.senderNumber.trim().slice(0, 40) : '';
      const transactionId = typeof body.transactionId === 'string' ? body.transactionId.trim().slice(0, 120) : '';
      const requestedMethod = typeof body.paymentMethod === 'string' ? body.paymentMethod.trim().toUpperCase() : 'BKASH';

      if (!studio || !templateId) {
        return res.status(400).json({ error: 'Valid studio and templateId are required.' });
      }
      if (transactionId.length < 4) {
        return res.status(400).json({ error: 'Please enter a valid Transaction ID (TrxID).' });
      }

      const lookedUp = lookupServerPricing(studio, templateId);
      if (!lookedUp) {
        return res.status(404).json({ error: 'Template not found in catalog.' });
      }
      if (lookedUp.pricing.isFree || lookedUp.pricing.singlePriceBdt <= 0) {
        return res.status(400).json({ error: 'This template is already free.' });
      }

      // Check existing approved or pending purchase
      const existing = await pool.query<{ id: string; status: string }>(
        `SELECT id, status FROM template_purchases
         WHERE user_id = $1 AND studio = $2 AND template_id = $3 AND status IN ('APPROVED', 'PENDING')
         LIMIT 1`,
        [userId, studio, templateId]
      );
      if (existing.rows.length > 0) {
        const st = existing.rows[0].status;
        if (st === 'APPROVED') {
          return res.status(409).json({ error: 'You already own this template.' });
        }
        return res.status(409).json({
          error: 'A payment order for this template is already pending verification.',
        });
      }

      // Validate payment method against configured methods + standard BD mobile banking
      const configured = await getPaymentMethods(false).catch(() => []);
      const allowed = new Set([
        'BKASH',
        'NAGAD',
        'ROCKET',
        'UPAY',
        'BINANCE',
        'USDT_TRC20',
        'BANK',
        ...configured.map((m) => m.code.toUpperCase()),
      ]);
      const paymentMethod = allowed.has(requestedMethod) ? requestedMethod : 'BKASH';

      const paymentRef = generateOrderRef();
      const displayName = rawName || lookedUp.name;

      const inserted = await pool.query<DbPurchaseRow>(
        `INSERT INTO template_purchases
          (user_id, studio, template_id, template_name, plan_tier, amount_bdt, payment_method, sender_number, transaction_id, payment_reference, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'PENDING')
         RETURNING *`,
        [
          userId,
          studio,
          templateId,
          displayName,
          lookedUp.pricing.tier,
          lookedUp.pricing.singlePriceBdt,
          paymentMethod,
          senderNumber || null,
          transactionId,
          paymentRef,
        ]
      );

      await createNotification({
        userId,
        title: 'Template Order Submitted',
        message: `Order ${paymentRef} for "${displayName}" (৳${lookedUp.pricing.singlePriceBdt} via ${paymentMethod}, TrxID: ${transactionId}) is pending admin verification.`,
        category: 'PLAN',
      }).catch(() => {});

      res.status(201).json({
        purchase: mapRow(inserted.rows[0]),
        message: `Order ${paymentRef} submitted! Once your ৳${lookedUp.pricing.singlePriceBdt} ${paymentMethod} payment is verified, this template unlocks permanently.`,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to create template order.' });
    }
  });

  // Admin: list all single-template manual payment orders
  router.get('/admin/template-purchases', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const status = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : 'ALL';
      const valid = ['PENDING', 'APPROVED', 'REJECTED'].includes(status);
      const sql = valid
        ? `SELECT tp.*, u.email AS user_email
           FROM template_purchases tp
           LEFT JOIN users u ON u.id = tp.user_id
           WHERE tp.status = $1
           ORDER BY tp.created_at DESC
           LIMIT 200`
        : `SELECT tp.*, u.email AS user_email
           FROM template_purchases tp
           LEFT JOIN users u ON u.id = tp.user_id
           ORDER BY tp.created_at DESC
           LIMIT 200`;
      const result = valid
        ? await pool.query<DbPurchaseRow>(sql, [status])
        : await pool.query<DbPurchaseRow>(sql);
      res.json({ purchases: result.rows.map(mapRow) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load template orders.' });
    }
  });

  // Admin: approve or reject a single-template order
  router.patch('/admin/template-purchases/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id);
      const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
      const status = body.status === 'APPROVED' || body.status === 'REJECTED' ? body.status : null;
      const adminNote = typeof body.adminNote === 'string' ? body.adminNote.trim().slice(0, 240) : null;
      if (!status) {
        return res.status(400).json({ error: 'Status must be APPROVED or REJECTED.' });
      }

      const updated = await pool.query<DbPurchaseRow>(
        `UPDATE template_purchases
         SET status = $1,
             admin_note = $2,
             reviewed_at = NOW(),
             reviewed_by = $3
         WHERE id = $4
         RETURNING *`,
        [status, adminNote, req.dbUser!.id, id]
      );

      if (updated.rows.length === 0) {
        return res.status(404).json({ error: 'Template order not found.' });
      }

      const row = updated.rows[0];
      await createNotification({
        userId: row.user_id,
        title: status === 'APPROVED' ? 'Template Unlocked!' : 'Template Payment Rejected',
        message:
          status === 'APPROVED'
            ? `Your ${row.payment_method} payment (${row.payment_reference}) for "${row.template_name}" was approved! You can use it anytime.`
            : `Your order ${row.payment_reference} for "${row.template_name}" was rejected.${adminNote ? ` Note: ${adminNote}` : ' Please recheck your TrxID and try again.'}`,
        category: 'PLAN',
      }).catch(() => {});

      await recordAdminAction({
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        action: `TEMPLATE_PURCHASE_${status}`,
        targetUserId: row.user_id,
        details: {
          targetType: 'TEMPLATE_PURCHASE',
          orderId: row.id,
          studio: row.studio,
          templateId: row.template_id,
          amountBdt: row.amount_bdt,
          paymentReference: row.payment_reference,
          adminNote,
        },
      }).catch(() => {});

      res.json({ purchase: mapRow(row) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update order.' });
    }
  });

  return router;
}
