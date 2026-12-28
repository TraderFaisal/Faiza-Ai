import express, { type Response } from 'express';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import {
  appendUserAutoReplyHistory,
  clearUserAutoReplyHistory,
  clearUserAutomationTasks,
  computeAutoReplyStats,
  dismissUserAutoReplyHistoryEntry,
  getUserAutoReplyRules,
  getUserAutomationTasks,
  listUserAutoReplyHistory,
  saveUserAutoReplyRules,
  saveUserAutomationTasks,
} from '../services/autoReply/autoReplyDbStore.ts';
import {
  classifyMessageSafety,
  detectMessageLanguage,
} from '../services/autoReply/languageAndSafety.ts';
import {
  generateSmartAutoReply,
  getAutoReplyQuotaSummary,
} from '../services/autoReply/smartReplyService.ts';
import { normalizeAutoReplyRules } from '../types/autoReply.ts';
import type {
  AutoReplyLogEntry,
  AutoReplyLogStatus,
  AutoReplyReplyLength,
  AutoReplyRules,
  DiagnosticTestCheck,
  DiagnosticTestResponse,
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
      if (rules.masterKillSwitch || rules.globalAutomationPaused) {
        return res.status(409).json({
          ok: false,
          failureCategory: 'auto_reply_disabled',
          reason: rules.masterKillSwitch
            ? 'Master kill switch is active.'
            : 'Global automation is paused.',
          retryEligible: false,
        });
      }

      const requestedLength = body.replyLength || rules.replyLength;
      const safeLength: AutoReplyReplyLength =
        requestedLength === 'medium' || requestedLength === 'detailed' ? requestedLength : 'short';

      const result = await generateSmartAutoReply(userId, {
        appId: String(body.appId || 'other').slice(0, 60),
        appName: String(body.appName || 'Messaging App').slice(0, 60),
        packageName: String(body.packageName || '').slice(0, 120),
        sender: String(body.sender || 'Unknown').slice(0, 80),
        messageText: String(body.messageText || '').slice(0, 600),
        contextMessages: Array.isArray(body.contextMessages)
          ? body.contextMessages.slice(-(rules.contextWindowSize || 4))
          : [],
        contextWindowSize:
          typeof body.contextWindowSize === 'number' ? body.contextWindowSize : rules.contextWindowSize,
        isGroup: Boolean(body.isGroup),
        language: body.language || rules.language,
        autoMatchLanguage:
          typeof body.autoMatchLanguage === 'boolean' ? body.autoMatchLanguage : rules.autoMatchLanguage,
        personality: body.personality || rules.personality,
        replyTone: typeof body.replyTone === 'string' ? body.replyTone.slice(0, 40) : rules.replyTone,
        replyLength: safeLength,
        signatureEnabled:
          typeof body.signatureEnabled === 'boolean' ? body.signatureEnabled : rules.signatureEnabled,
        signatureText:
          typeof body.signatureText === 'string' && body.signatureText.trim()
            ? body.signatureText.trim().slice(0, 80)
            : rules.signatureText,
        allowSavageMode: rules.allowSavageMode && body.allowSavageMode !== false,
        customInstruction: body.customInstruction
          ? String(body.customInstruction).slice(0, 400)
          : rules.customPersonalityPrompt || undefined,
        preferredProvider: body.preferredProvider || rules.providerSettings.primaryProvider,
        secondaryProvider: body.secondaryProvider || rules.providerSettings.secondaryProvider,
        fallbackChain: Array.isArray(body.fallbackChain)
          ? body.fallbackChain
          : rules.providerSettings.fallbackChain,
        aiFallbackEnabled:
          typeof body.aiFallbackEnabled === 'boolean' ? body.aiFallbackEnabled : rules.aiFallbackEnabled,
        timeoutMs: typeof body.timeoutMs === 'number' ? body.timeoutMs : rules.providerSettings.timeoutMs,
        retryAttempts:
          typeof body.retryAttempts === 'number' ? body.retryAttempts : rules.providerSettings.retryAttempts,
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

  // POST /api/auto-reply/safety/classify — preview structured safety & language detection
  router.post('/auto-reply/safety/classify', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      if (!checkRateLimit(`auto_reply_safety:${userId}`, 60, 60_000)) {
        return res.status(429).json({ error: 'Safety classifier rate limit reached.' });
      }
      const b = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        sender?: unknown;
        messageText?: unknown;
      };
      const sender = String(b.sender || '').slice(0, 80);
      const messageText = String(b.messageText || '').slice(0, 800);
      const safety = classifyMessageSafety(sender, messageText);
      const detectedLanguage = detectMessageLanguage(messageText);
      res.json({ safety, detectedLanguage });
    } catch {
      res.status(500).json({ error: 'Failed to classify message safety.' });
    }
  });

  // GET /api/auto-reply/automation/tasks — load persisted automation queue
  router.get('/auto-reply/automation/tasks', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const tasks = await getUserAutomationTasks(req.dbUser!.id);
      res.json({ tasks });
    } catch {
      res.status(500).json({ error: 'Failed to load automation task queue.' });
    }
  });

  // PUT /api/auto-reply/automation/tasks — save automation queue snapshot
  router.put('/auto-reply/automation/tasks', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      if (!checkRateLimit(`auto_reply_tasks:${userId}`, 45, 60_000)) {
        return res.status(429).json({ error: 'Too many task queue updates.' });
      }
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as { tasks?: unknown };
      const rawTasks = Array.isArray(body.tasks) ? body.tasks : [];
      const sanitized = rawTasks.slice(0, 100).map((t) => {
        const rec = t && typeof t === 'object' ? (t as Record<string, unknown>) : {};
        return {
          id: String(rec.id || '').slice(0, 80),
          command: String(rec.command || '').slice(0, 500),
          selectedApp: String(rec.selectedApp || '').slice(0, 120),
          plan: Array.isArray(rec.plan) ? rec.plan.slice(0, 50).map((s) => String(s || '').slice(0, 200)) : [],
          currentStep: Math.max(0, Math.min(50, Number(rec.currentStep) || 0)),
          totalSteps: Math.max(0, Math.min(50, Number(rec.totalSteps) || 0)),
          maxSteps: Math.max(1, Math.min(50, Number(rec.maxSteps) || 25)),
          state: String(rec.state || 'QUEUED').slice(0, 32),
          priority: rec.priority === 'high' || rec.priority === 'low' ? rec.priority : 'normal',
          retryCount: Math.max(0, Math.min(10, Number(rec.retryCount) || 0)),
          startedAt: typeof rec.startedAt === 'number' ? rec.startedAt : undefined,
          completedAt: typeof rec.completedAt === 'number' ? rec.completedAt : undefined,
          createdAt: typeof rec.createdAt === 'number' ? rec.createdAt : Date.now(),
          verificationStatus: String(rec.verificationStatus || 'pending').slice(0, 40),
          errorReason: rec.errorReason ? String(rec.errorReason).slice(0, 300) : undefined,
          cancelled: Boolean(rec.cancelled),
          paused: Boolean(rec.paused),
          logs: Array.isArray(rec.logs) ? rec.logs.slice(-30).map((l) => String(l || '').slice(0, 240)) : [],
        };
      });
      const tasks = await saveUserAutomationTasks(userId, sanitized);
      res.json({ tasks });
    } catch {
      res.status(500).json({ error: 'Failed to save automation task queue.' });
    }
  });

  // DELETE /api/auto-reply/automation/tasks — clear persisted automation queue
  router.delete('/auto-reply/automation/tasks', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      await clearUserAutomationTasks(req.dbUser!.id);
      res.json({ cleared: true });
    } catch {
      res.status(500).json({ error: 'Failed to clear automation task queue.' });
    }
  });

  // POST /api/auto-reply/diagnostics/test — real, safe, non-destructive self-check
  router.post('/auto-reply/diagnostics/test', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      if (!checkRateLimit(`auto_reply_diag:${userId}`, 15, 60_000)) {
        return res.status(429).json({ error: 'Diagnostic test rate limit reached. Wait a moment.' });
      }
      const checks: DiagnosticTestCheck[] = [];

      // 1. Rules & persistence read check
      const t0 = Date.now();
      const rules = await getUserAutoReplyRules(userId);
      const normalized = normalizeAutoReplyRules(rules);
      checks.push({
        id: 'rules_store',
        label: 'Rules Store & Normalization',
        ok: normalized.taskSettings.maxSteps >= 1 && normalized.taskSettings.maxSteps <= 50,
        detail: `Mode: ${normalized.autoReplyMode} · Max steps: ${normalized.taskSettings.maxSteps} · Apps enabled: ${normalized.enabledAppIds.length}`,
        latencyMs: Date.now() - t0,
      });

      // 2. Language detection check
      const t1 = Date.now();
      const langBn = detectMessageLanguage('আমি এখন মিটিংয়ে আছি', 'english');
      const langBg = detectMessageLanguage('Vai kemon achen?', 'english');
      const langOk = langBn === 'bangla' && langBg === 'banglish';
      checks.push({
        id: 'language_detector',
        label: 'Language Auto-Detection',
        ok: langOk,
        detail: `Bangla -> ${langBn}, Banglish -> ${langBg}`,
        latencyMs: Date.now() - t1,
      });

      // 3. Safety classifier check on synthetic OTP & safe samples (no real messages stored)
      const t2 = Date.now();
      const otpCheck = classifyMessageSafety('BankAlert', 'Your OTP verification code is 482910. Do not share.');
      const safeCheck = classifyMessageSafety('Friend', 'Hey, are we meeting at 5pm?');
      const safetyOk = otpCheck.hardBlock === true && safeCheck.hardBlock === false;
      checks.push({
        id: 'safety_classifier',
        label: 'OTP & Safety Classifier',
        ok: safetyOk,
        detail: `Synthetic OTP blocked: ${otpCheck.hardBlock ? 'YES' : 'NO'} · Safe sample passed: ${!safeCheck.hardBlock ? 'YES' : 'NO'}`,
        latencyMs: Date.now() - t2,
      });

      // 4. AI provider pool health check (zero API keys exposed)
      const t3 = Date.now();
      const quota = await getAutoReplyQuotaSummary();
      const healthyCount = quota.activeProviders.filter(
        (p) => p.enabled && (p.healthyKeys > 0 || p.hasEnvKey)
      ).length;
      checks.push({
        id: 'provider_pool',
        label: 'AI Provider Pool Health',
        ok: quota.hasHealthyProvider,
        detail: `${healthyCount} healthy provider(s) available. Primary: ${normalized.providerSettings.primaryProvider}, Fallback: ${normalized.providerSettings.secondaryProvider}.`,
        latencyMs: Date.now() - t3,
      });

      // 5. History store read check
      const t4 = Date.now();
      const history = await listUserAutoReplyHistory(userId);
      const stats = computeAutoReplyStats(history);
      checks.push({
        id: 'history_store',
        label: 'History & Retention Check',
        ok: true,
        detail: `${history.length} stored entry/entries (${stats.replied} replied, ${stats.pending} pending, ${stats.failed} failed).`,
        latencyMs: Date.now() - t4,
      });

      const allOk = checks.every((c) => c.ok);
      const passedCount = checks.filter((c) => c.ok).length;
      const response: DiagnosticTestResponse = {
        ok: allOk,
        testedAt: new Date().toISOString(),
        checks,
        hasHealthyProvider: quota.hasHealthyProvider,
        summary: `${passedCount}/${checks.length} safe diagnostic checks passed.`,
      };
      res.json(response);
    } catch {
      res.status(500).json({ error: 'Failed to execute safe diagnostic self-check.' });
    }
  });

  return router;
}
