import express, { type Response } from 'express';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import {
  appendUserAutoReplyHistory,
  clearUserAutoReplyHistory,
  computeAutoReplyStats,
  dismissUserAutoReplyHistoryEntry,
  getUserAutoReplyRules,
  listUserAutoReplyHistory,
  saveUserAutoReplyRules,
} from '../services/autoReply/autoReplyDbStore.ts';
import {
  generateSmartAutoReply,
  getAutoReplyQuotaSummary,
} from '../services/autoReply/smartReplyService.ts';
import type {
  AutoReplyLogEntry,
  AutoReplyLogStatus,
  AutoReplyRules,
  GenerateSmartReplyRequest,
} from '../types/autoReply.ts';

type RateLimitFn = (key: string, max: number, windowMs: number) => boolean;

const VALID_STATUSES: Array<AutoReplyLogStatus | 'all'> = [
  'all',
  'replied',
  'pending',
  'failed',
  'ignored',
];

export function createAutoReplyRouter(checkRateLimit: RateLimitFn): express.Router {
  const router = express.Router();

  // GET /api/auto-reply/status — rules + provider quota health + dashboard stats
  router.get('/auto-reply/status', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const [rules, history, quota] = await Promise.all([
        getUserAutoReplyRules(userId),
        listUserAutoReplyHistory(userId),
        getAutoReplyQuotaSummary(),
      ]);
      res.json({
        rules,
        quota,
        stats: computeAutoReplyStats(history),
      });
    } catch {
      res.status(500).json({ error: 'Failed to load Universal Auto Reply status.' });
    }
  });

  // GET /api/auto-reply/rules
  router.get('/auto-reply/rules', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const rules = await getUserAutoReplyRules(req.dbUser!.id);
      res.json({ rules });
    } catch {
      res.status(500).json({ error: 'Failed to load auto-reply rules.' });
    }
  });

  // PUT /api/auto-reply/rules
  router.put('/auto-reply/rules', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      if (!checkRateLimit(`auto_reply_rules:${userId}`, 40, 60_000)) {
        return res.status(429).json({ error: 'Too many rule updates. Please wait a moment.' });
      }
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Partial<AutoReplyRules>;
      const rules = await saveUserAutoReplyRules(userId, body);
      res.json({ rules });
    } catch {
      res.status(500).json({ error: 'Failed to save auto-reply rules.' });
    }
  });

  // POST /api/auto-reply/generate — smart contextual reply using configured provider failover
  router.post('/auto-reply/generate', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      if (!checkRateLimit(`auto_reply_gen:${userId}`, 25, 60_000)) {
        return res.status(429).json({
          ok: false,
          failureCategory: 'rate_limit_reached',
          reason: 'Auto-reply generation rate limit reached. Wait a moment before retrying.',
          retryEligible: true,
        });
      }

      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Partial<GenerateSmartReplyRequest>;
      const rules = await getUserAutoReplyRules(userId);
      if (rules.masterKillSwitch) {
        return res.status(409).json({
          ok: false,
          failureCategory: 'auto_reply_disabled',
          reason: 'Master kill switch is active.',
          retryEligible: false,
        });
      }

      const result = await generateSmartAutoReply(userId, {
        appId: String(body.appId || 'other').slice(0, 60),
        appName: String(body.appName || 'Messaging App').slice(0, 60),
        packageName: String(body.packageName || '').slice(0, 120),
        sender: String(body.sender || 'Unknown').slice(0, 80),
        messageText: String(body.messageText || '').slice(0, 600),
        contextMessages: Array.isArray(body.contextMessages) ? body.contextMessages.slice(-4) : [],
        isGroup: Boolean(body.isGroup),
        language: body.language || rules.language,
        personality: body.personality || rules.personality,
        allowSavageMode: rules.allowSavageMode && body.allowSavageMode !== false,
        customInstruction: body.customInstruction
          ? String(body.customInstruction).slice(0, 400)
          : rules.customPersonalityPrompt || undefined,
        preferredProvider: body.preferredProvider,
      });

      if (!result.ok && (result.failureCategory === 'rate_limit_reached' || result.failureCategory === 'quota_exhausted')) {
        return res.status(429).json(result);
      }
      res.json(result);
    } catch {
      res.status(500).json({
        ok: false,
        failureCategory: 'ai_generation_failed',
        reason: 'Unexpected error while generating smart reply.',
        retryEligible: true,
      });
    }
  });

  // GET /api/auto-reply/history — filterable by appId, status, dateFrom, dateTo
  router.get('/auto-reply/history', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const appId = typeof req.query.appId === 'string' ? req.query.appId.trim() : undefined;
      const statusRaw = typeof req.query.status === 'string' ? req.query.status.trim() : 'all';
      const status = VALID_STATUSES.includes(statusRaw as AutoReplyLogStatus | 'all')
        ? (statusRaw as AutoReplyLogStatus | 'all')
        : 'all';
      const dateFrom = typeof req.query.dateFrom === 'string' ? req.query.dateFrom.trim() : undefined;
      const dateTo = typeof req.query.dateTo === 'string' ? req.query.dateTo.trim() : undefined;

      const [entries, allEntries] = await Promise.all([
        listUserAutoReplyHistory(userId, { appId, status, dateFrom, dateTo }),
        listUserAutoReplyHistory(userId),
      ]);
      res.json({
        entries,
        stats: computeAutoReplyStats(allEntries),
      });
    } catch {
      res.status(500).json({ error: 'Failed to load auto-reply history.' });
    }
  });

  // POST /api/auto-reply/history — record reply outcome or failure diagnostic
  router.post('/auto-reply/history', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      if (!checkRateLimit(`auto_reply_hist:${userId}`, 60, 60_000)) {
        return res.status(429).json({ error: 'History logging rate limit exceeded.' });
      }
      const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Partial<AutoReplyLogEntry>;
      const status: AutoReplyLogStatus =
        b.status === 'replied' || b.status === 'pending' || b.status === 'failed' || b.status === 'ignored'
          ? b.status
          : 'failed';
      const entry: AutoReplyLogEntry = {
        id: String(b.id || `ar_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`).slice(0, 80),
        timestamp: b.timestamp && Number.isFinite(Date.parse(b.timestamp)) ? b.timestamp : new Date().toISOString(),
        appId: String(b.appId || 'other').slice(0, 60),
        appName: String(b.appName || 'App').slice(0, 60),
        packageName: String(b.packageName || '').slice(0, 120),
        sender: String(b.sender || 'Unknown').slice(0, 80),
        messagePreview: String(b.messagePreview || '').slice(0, 320),
        replyDraft: String(b.replyDraft || '').slice(0, 600),
        status,
        failureCategory: b.failureCategory,
        reason: String(b.reason || '').slice(0, 300),
        technicalDetails: b.technicalDetails ? String(b.technicalDetails).slice(0, 400) : undefined,
        retryEligible: Boolean(b.retryEligible),
        notificationKey: b.notificationKey ? String(b.notificationKey).slice(0, 200) : undefined,
        mechanism:
          b.mechanism === 'REMOTE_INPUT'
            ? 'REMOTE_INPUT'
            : b.mechanism === 'ACCESSIBILITY_FALLBACK'
              ? 'ACCESSIBILITY_FALLBACK'
              : 'DRAFT_ONLY',
        providerUsed: b.providerUsed ? String(b.providerUsed).slice(0, 40) : undefined,
        modelUsed: b.modelUsed ? String(b.modelUsed).slice(0, 80) : undefined,
        dismissed: Boolean(b.dismissed),
        isGroup: Boolean(b.isGroup),
      };

      const next = await appendUserAutoReplyHistory(userId, entry);
      res.status(201).json({ entry, stats: computeAutoReplyStats(next) });
    } catch {
      res.status(500).json({ error: 'Failed to save auto-reply entry.' });
    }
  });

  // POST /api/auto-reply/history/:id/dismiss
  router.post('/auto-reply/history/:id/dismiss', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const ok = await dismissUserAutoReplyHistoryEntry(req.dbUser!.id, String(req.params.id || ''));
      if (!ok) return res.status(404).json({ error: 'History entry not found.' });
      res.json({ dismissed: true });
    } catch {
      res.status(500).json({ error: 'Failed to dismiss entry.' });
    }
  });

  // DELETE /api/auto-reply/history
  router.delete('/auto-reply/history', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      await clearUserAutoReplyHistory(req.dbUser!.id);
      res.json({ cleared: true });
    } catch {
      res.status(500).json({ error: 'Failed to delete auto-reply history.' });
    }
  });

  return router;
}
