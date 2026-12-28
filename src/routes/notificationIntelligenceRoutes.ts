import express, { type Response } from 'express';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { resolveAppByPackage } from '../services/autoReply/appRegistry.ts';
import { generateSmartAutoReply, getAutoReplyQuotaSummary } from '../services/autoReply/smartReplyService.ts';
import { getUserAutoReplyRules } from '../services/autoReply/autoReplyDbStore.ts';
import type { AutoReplyLanguage, AutoReplyPersonality } from '../types/autoReply.ts';
import {
  type NotificationCategory,
  type NotificationInboxFilter,
  type NotificationIntelligenceSettings,
  type NotificationPriority,
  type NotificationRecord,
  type NotificationReplyStatus,
  type NotificationReplyStyle,
  type NotificationRule,
  type NotificationRuleActionType,
  type NotificationSummaryWindow,
} from '../types/notificationIntelligence.ts';
import {
  checkReplyEligibility,
  classifyNotificationLocally,
  computeNotificationStats,
  evaluateNotificationRule,
  formatReplyWithAttribution,
  maskSensitiveContent,
  resolveSummaryWindowBounds,
} from '../services/notificationIntelligence/classifierAndRules.ts';
import {
  analyzeNotificationWithAi,
  generateNotificationSummaryWithAi,
} from '../services/notificationIntelligence/notificationAiService.ts';
import {
  appendRuleLog,
  clearUserNotifications,
  clearUserSummaries,
  createNotificationRule,
  deleteNotificationRecord,
  deleteNotificationRule,
  getNotificationById,
  getNotificationSettings,
  listAllUserNotifications,
  listFilteredNotifications,
  listUserNotificationRules,
  listUserRuleLogs,
  listUserSummaries,
  pruneExpiredNotifications,
  saveNotificationSettings,
  saveNotificationSummary,
  updateNotificationRecord,
  updateNotificationRule,
  upsertNotificationRecord,
} from '../services/notificationIntelligence/notificationStore.ts';

type RateLimitFn = (key: string, max: number, windowMs: number) => boolean;

const STYLE_MAP: Record<NotificationReplyStyle, { personality: AutoReplyPersonality; tone: string; length: 'short' | 'medium' | 'detailed'; language?: AutoReplyLanguage }> = {
  natural: { personality: 'normal', tone: 'natural', length: 'short' },
  friendly: { personality: 'friendly', tone: 'warm', length: 'short' },
  professional: { personality: 'professional', tone: 'formal', length: 'medium' },
  casual: { personality: 'friendly', tone: 'casual', length: 'short' },
  short: { personality: 'normal', tone: 'concise', length: 'short' },
  detailed: { personality: 'professional', tone: 'helpful', length: 'detailed' },
  business: { personality: 'business_assistant', tone: 'executive', length: 'medium' },
  bangla: { personality: 'normal', tone: 'polite', length: 'short', language: 'bangla' },
  banglish: { personality: 'normal', tone: 'natural', length: 'short', language: 'banglish' },
  english: { personality: 'normal', tone: 'clear', length: 'short', language: 'english' },
  custom: { personality: 'normal', tone: 'natural', length: 'short' },
};

const VALID_RULE_ACTIONS: NotificationRuleActionType[] = [
  'generate_ai_reply',
  'send_reply_if_permitted',
  'speak_notification',
  'mark_priority',
  'create_reminder',
  'save_notification',
  'ignore_notification',
  'request_approval',
];

const VALID_CATEGORIES: NotificationCategory[] = [
  'urgent',
  'important',
  'personal',
  'business',
  'normal',
  'promotional',
  'security',
  'financial',
  'spam_like',
  'uncertain',
];

export function createNotificationIntelligenceRouter(checkRateLimit: RateLimitFn): express.Router {
  const router = express.Router();

  // GET /api/notification-intelligence/stats
  router.get('/notification-intelligence/stats', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const [settings, records, quota] = await Promise.all([
        getNotificationSettings(userId),
        listAllUserNotifications(userId),
        getAutoReplyQuotaSummary(),
      ]);
      void pruneExpiredNotifications(userId, settings.retentionDays).catch(() => undefined);
      res.json({
        stats: computeNotificationStats(records),
        quota,
        settings,
      });
    } catch {
      res.status(500).json({ error: 'Failed to load Notification Intelligence statistics.' });
    }
  });

  // GET /api/notification-intelligence/history
  router.get('/notification-intelligence/history', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const result = await listFilteredNotifications(userId, {
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        filter: typeof req.query.filter === 'string' ? (req.query.filter as NotificationInboxFilter) : 'all',
        category: typeof req.query.category === 'string' ? (req.query.category as NotificationCategory | 'all') : 'all',
        priority: typeof req.query.priority === 'string' ? (req.query.priority as NotificationPriority | 'all') : 'all',
        replyStatus: typeof req.query.replyStatus === 'string' ? (req.query.replyStatus as NotificationReplyStatus | 'all') : 'all',
        appId: typeof req.query.appId === 'string' ? req.query.appId : 'all',
        unreadOnly: req.query.unreadOnly === 'true',
        includeArchived: req.query.includeArchived === 'true',
        dateFrom: typeof req.query.dateFrom === 'string' ? req.query.dateFrom : undefined,
        dateTo: typeof req.query.dateTo === 'string' ? req.query.dateTo : undefined,
        sort: req.query.sort === 'oldest' ? 'oldest' : 'newest',
        page: Number(req.query.page) || 1,
        pageSize: Number(req.query.pageSize) || 40,
      });
      res.json(result);
    } catch {
      res.status(500).json({ error: 'Failed to load notification history.' });
    }
  });

  // GET /api/notification-intelligence/export
  router.get('/notification-intelligence/export', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const records = await listAllUserNotifications(userId);
      const idsParam = typeof req.query.ids === 'string' ? req.query.ids.split(',').filter(Boolean) : [];
      const selected = idsParam.length > 0 ? records.filter((r) => idsParam.includes(r.id)) : records;
      res.json({
        exportedAt: new Date().toISOString(),
        count: selected.length,
        items: selected.map((r) => ({
          id: r.id,
          appName: r.appName,
          sender: r.sender,
          messagePreview: maskSensitiveContent(r.messagePreview, true).maskedText,
          category: r.category,
          priority: r.priority,
          confidence: r.confidence,
          replyStatus: r.replyStatus,
          timestamp: r.timestamp,
        })),
      });
    } catch {
      res.status(500).json({ error: 'Failed to export notification history.' });
    }
  });

  // POST /api/notification-intelligence/ingest — real notification ingestion with masking, dedup & rule matching
  router.post('/notification-intelligence/ingest', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      if (!checkRateLimit(`ni_ingest:${userId}`, 90, 60_000)) {
        return res.status(429).json({ error: 'Notification ingestion rate limit reached.' });
      }
      const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const packageName = String(b.packageName || 'custom.app').trim().slice(0, 120);
      const matchedApp = resolveAppByPackage(packageName);
      const appId = String(b.appId || matchedApp.id || 'other').trim().slice(0, 48);
      const appName = String(b.appName || matchedApp.name || 'App').trim().slice(0, 80);
      const sender = String(b.sender || 'Unknown').trim().slice(0, 100);
      const title = String(b.title || sender).trim().slice(0, 120);
      const rawMessage = String(b.messageText || b.messagePreview || '').trim().slice(0, 1000);
      if (!rawMessage && !title) {
        return res.status(400).json({ error: 'Notification title or message text is required.' });
      }

      const [settings, existingRecords, rules] = await Promise.all([
        getNotificationSettings(userId),
        listAllUserNotifications(userId),
        listUserNotificationRules(userId),
      ]);

      const appCtrl = settings.appControls[appId];
      const shouldMask = appCtrl?.maskSensitiveContent ?? settings.maskSensitiveContent;
      const masked = maskSensitiveContent(rawMessage, shouldMask);
      const fingerprints = new Set(existingRecords.map((r) => r.fingerprint));

      const classified = classifyNotificationLocally(
        {
          packageName,
          appId,
          appName,
          sender,
          title,
          messageText: masked.maskedText,
          isGroup: Boolean(b.isGroup),
          isSilent: Boolean(b.isSilent),
        },
        {
          confidenceThreshold: settings.confidenceThreshold,
          existingFingerprints: fingerprints,
          fallbackLanguage: appCtrl?.preferredLanguage || settings.voiceLanguage,
        }
      );

      const receivedAtMs = typeof b.receivedAtMs === 'number' && Number.isFinite(b.receivedAtMs)
        ? b.receivedAtMs
        : Date.now();
      const externalKey = String(
        b.externalKey || `${packageName}:${sender}:${classified.fingerprint}:${Math.floor(receivedAtMs / 60_000)}`
      ).slice(0, 180);

      const record: NotificationRecord = {
        id: `ni_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        externalKey,
        packageName,
        appId,
        appName,
        sender,
        title,
        messagePreview: masked.maskedText,
        wasMasked: masked.wasMasked,
        isGroup: Boolean(b.isGroup),
        timestamp: new Date(receivedAtMs).toISOString(),
        receivedAtMs,
        category: classified.category,
        confidence: classified.confidence,
        priority: appCtrl?.priority || classified.priority,
        safetyLevel: classified.safetyLevel,
        isRead: Boolean(b.isRead),
        isArchived: false,
        isPriorityPinned: false,
        isSilent: Boolean(b.isSilent) || (settings.mutePromotional && classified.category === 'promotional'),
        supportsRemoteInput:
          typeof b.supportsRemoteInput === 'boolean'
            ? b.supportsRemoteInput
            : matchedApp.canSendInlineReply,
        replyStatus: 'none',
        fingerprint: classified.fingerprint,
        analysis: classified.analysis,
        source:
          b.source === 'android_listener' || b.source === 'auto_reply_sync'
            ? b.source
            : 'user_input',
      };

      const { record: saved, deduplicated } = await upsertNotificationRecord(userId, record);

      const matchedRules: Array<{ ruleId: string; ruleName: string; actions: string[] }> = [];
      if (!deduplicated && settings.masterEnabled) {
        for (const rule of rules) {
          if (!rule.enabled) continue;
          const evalRes = evaluateNotificationRule(rule, saved);
          if (evalRes.matched) {
            matchedRules.push({ ruleId: rule.id, ruleName: rule.name, actions: evalRes.actionsTriggered });
            if (evalRes.actionsTriggered.includes('mark_priority')) {
              await updateNotificationRecord(userId, saved.id, { isPriorityPinned: true, priority: 'high' });
              saved.isPriorityPinned = true;
              saved.priority = 'high';
            }
            if (evalRes.actionsTriggered.includes('ignore_notification')) {
              await updateNotificationRecord(userId, saved.id, { isArchived: true });
              saved.isArchived = true;
            }
            await updateNotificationRule(userId, rule.id, {
              lastTriggeredAt: new Date().toISOString(),
              triggerCount: rule.triggerCount + 1,
            });
            await appendRuleLog(userId, {
              id: `nrl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
              ruleId: rule.id,
              ruleName: rule.name,
              notificationId: saved.id,
              sender: saved.sender,
              appName: saved.appName,
              matched: true,
              isDryRun: false,
              actionsTriggered: evalRes.actionsTriggered,
              outcome: evalRes.reasons.join(' · '),
              createdAt: new Date().toISOString(),
            });
          }
        }
      }

      res.status(deduplicated ? 200 : 201).json({
        record: saved,
        deduplicated,
        matchedRules,
      });
    } catch {
      res.status(500).json({ error: 'Failed to ingest notification.' });
    }
  });

  // PATCH /api/notification-intelligence/:id — update read/archive/priority/reply status
  router.patch('/notification-intelligence/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const id = String(req.params.id || '').trim();
      const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const validReplyStatuses: NotificationReplyStatus[] = [
        'none',
        'reply_generated',
        'awaiting_approval',
        'sending',
        'sent',
        'failed',
        'unsupported',
        'expired',
      ];
      const patch: Parameters<typeof updateNotificationRecord>[2] = {};
      if (typeof b.isRead === 'boolean') patch.isRead = b.isRead;
      if (typeof b.isArchived === 'boolean') patch.isArchived = b.isArchived;
      if (typeof b.isPriorityPinned === 'boolean') patch.isPriorityPinned = b.isPriorityPinned;
      if (typeof b.replyStatus === 'string' && validReplyStatuses.includes(b.replyStatus as NotificationReplyStatus)) {
        patch.replyStatus = b.replyStatus as NotificationReplyStatus;
      }
      if (typeof b.replyDraft === 'string') patch.replyDraft = b.replyDraft.slice(0, 800);
      if (typeof b.replySentText === 'string') patch.replySentText = b.replySentText.slice(0, 800);
      if (typeof b.replyError === 'string') patch.replyError = b.replyError.slice(0, 300);
      if (typeof b.replyProvider === 'string') patch.replyProvider = b.replyProvider.slice(0, 40);
      if (typeof b.priority === 'string' && ['urgent', 'high', 'normal', 'low', 'silent'].includes(b.priority)) {
        patch.priority = b.priority as NotificationPriority;
      }

      const updated = await updateNotificationRecord(userId, id, patch);
      if (!updated) return res.status(404).json({ error: 'Notification not found.' });
      res.json({ record: updated });
    } catch {
      res.status(500).json({ error: 'Failed to update notification.' });
    }
  });

  // DELETE /api/notification-intelligence/history — clear all history
  router.delete('/notification-intelligence/history', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      await clearUserNotifications(req.dbUser!.id);
      res.json({ cleared: true });
    } catch {
      res.status(500).json({ error: 'Failed to clear notification history.' });
    }
  });

  // DELETE /api/notification-intelligence/:id
  router.delete('/notification-intelligence/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const ok = await deleteNotificationRecord(req.dbUser!.id, String(req.params.id || ''));
      if (!ok) return res.status(404).json({ error: 'Notification not found.' });
      res.json({ deleted: true });
    } catch {
      res.status(500).json({ error: 'Failed to delete notification.' });
    }
  });

  // POST /api/notification-intelligence/analyze — deep AI classification using existing provider fallback
  router.post('/notification-intelligence/analyze', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      if (!checkRateLimit(`ni_analyze:${userId}`, 30, 60_000)) {
        return res.status(429).json({ error: 'AI analysis rate limit reached. Wait a moment.' });
      }
      const b = (req.body && typeof req.body === 'object' ? req.body : {}) as { notificationId?: string };
      const id = String(b.notificationId || '').trim();
      if (!id) return res.status(400).json({ error: 'notificationId is required.' });

      const [settings, record] = await Promise.all([
        getNotificationSettings(userId),
        getNotificationById(userId, id),
      ]);
      if (!record) return res.status(404).json({ error: 'Notification not found.' });

      const result = await analyzeNotificationWithAi({
        userId,
        record,
        preferredProvider: settings.preferredProvider,
        fallbackEnabled: settings.fallbackEnabled,
        privacyMode: settings.privacyMode,
        confidenceThreshold: settings.confidenceThreshold,
      });

      const updated = await updateNotificationRecord(userId, id, {
        category: result.category,
        confidence: result.confidence,
        priority: result.priority,
        analysis: result.analysis,
      });

      res.json({
        record: updated,
        usedFallback: result.usedFallback,
      });
    } catch {
      res.status(500).json({ error: 'Failed to analyze notification.' });
    }
  });

  // POST /api/notification-intelligence/generate-reply — reuses FAIZA Smart Reply & personality engine
  router.post('/notification-intelligence/generate-reply', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      if (!checkRateLimit(`ni_reply:${userId}`, 25, 60_000)) {
        return res.status(429).json({ error: 'Smart reply rate limit reached. Wait a moment.' });
      }
      const b = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        notificationId?: string;
        style?: NotificationReplyStyle;
        customInstruction?: string;
        includeAttribution?: boolean;
        language?: AutoReplyLanguage;
      };
      const id = String(b.notificationId || '').trim();
      if (!id) return res.status(400).json({ error: 'notificationId is required.' });

      const [settings, arRules, record] = await Promise.all([
        getNotificationSettings(userId),
        getUserAutoReplyRules(userId),
        getNotificationById(userId, id),
      ]);
      if (!record) return res.status(404).json({ error: 'Notification not found.' });

      const eligibility = checkReplyEligibility(record, {
        isAutoSend: false,
        attributionText: settings.replyAttributionText,
      });
      if (!eligibility.allowed) {
        return res.status(403).json({
          ok: false,
          reason: eligibility.reason,
          blockedStatus: eligibility.blockedStatus,
        });
      }

      const styleCfg = STYLE_MAP[b.style || 'natural'] || STYLE_MAP.natural;
      const appCtrl = settings.appControls[record.appId];
      const effectiveLang: AutoReplyLanguage =
        b.language ||
        styleCfg.language ||
        appCtrl?.preferredLanguage ||
        arRules.language ||
        'english';
      const useAttribution =
        typeof b.includeAttribution === 'boolean'
          ? b.includeAttribution
          : settings.replyAttributionEnabled;

      const result = await generateSmartAutoReply(userId, {
        appId: record.appId,
        appName: record.appName,
        packageName: record.packageName,
        sender: record.sender,
        messageText: record.messagePreview,
        isGroup: record.isGroup,
        language: effectiveLang,
        autoMatchLanguage: !b.language && !styleCfg.language,
        personality: appCtrl?.preferredPersonality || styleCfg.personality,
        replyTone: styleCfg.tone,
        replyLength: styleCfg.length,
        signatureEnabled: false, // We apply Notification Intelligence attribution explicitly below
        allowSavageMode: false,
        customInstruction: [
          b.customInstruction?.trim(),
          arRules.customPersonalityPrompt?.trim(),
        ]
          .filter(Boolean)
          .join(' | ')
          .slice(0, 400) || undefined,
        preferredProvider: (settings.preferredProvider || arRules.providerSettings.primaryProvider) as typeof arRules.providerSettings.primaryProvider,
        secondaryProvider: arRules.providerSettings.secondaryProvider,
        fallbackChain: arRules.providerSettings.fallbackChain,
        aiFallbackEnabled: settings.fallbackEnabled,
        timeoutMs: arRules.providerSettings.timeoutMs,
        retryAttempts: arRules.providerSettings.retryAttempts,
      });

      if (!result.ok || !result.replyText) {
        await updateNotificationRecord(userId, id, {
          replyStatus: 'failed',
          replyError: result.reason || 'AI could not generate a reply.',
        });
        return res.status(result.failureCategory === 'rate_limit_reached' ? 429 : 200).json(result);
      }

      const finalReply = formatReplyWithAttribution(result.replyText, {
        replyAttributionEnabled: useAttribution,
        replyAttributionText: settings.replyAttributionText,
      });

      const updated = await updateNotificationRecord(userId, id, {
        replyStatus: 'awaiting_approval',
        replyDraft: finalReply,
        replyProvider: result.provider,
        replyError: '',
      });

      res.json({
        ok: true,
        replyText: finalReply,
        provider: result.provider,
        model: result.model,
        latencyMs: result.latencyMs,
        record: updated,
      });
    } catch {
      res.status(500).json({ ok: false, reason: 'Failed to generate smart reply.' });
    }
  });

  // POST /api/notification-intelligence/summary
  router.post('/notification-intelligence/summary', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      if (!checkRateLimit(`ni_summary:${userId}`, 15, 60_000)) {
        return res.status(429).json({ error: 'Summary rate limit reached. Wait a moment.' });
      }
      const b = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        window?: NotificationSummaryWindow;
        fromIso?: string;
        toIso?: string;
        language?: AutoReplyLanguage;
      };
      const win: NotificationSummaryWindow =
        b.window && ['15m', '30m', '1h', '3h', 'today', 'custom'].includes(b.window)
          ? b.window
          : 'today';

      const [settings, allRecords] = await Promise.all([
        getNotificationSettings(userId),
        listAllUserNotifications(userId),
      ]);
      const bounds = resolveSummaryWindowBounds(win, b.fromIso, b.toIso);
      const scoped = allRecords.filter(
        (r) => r.receivedAtMs >= bounds.fromMs && r.receivedAtMs <= bounds.toMs
      );
      const language: AutoReplyLanguage =
        b.language === 'bangla' || b.language === 'banglish' || b.language === 'english'
          ? b.language
          : settings.defaultSummaryLanguage;

      const summary = await generateNotificationSummaryWithAi({
        userId,
        records: scoped,
        window: win,
        fromIso: new Date(bounds.fromMs).toISOString(),
        toIso: new Date(bounds.toMs).toISOString(),
        language,
        preferredProvider: settings.preferredProvider,
        fallbackEnabled: settings.fallbackEnabled,
        privacyMode: settings.privacyMode,
      });

      const saved = await saveNotificationSummary(userId, summary);
      res.status(201).json({ summary: saved });
    } catch {
      res.status(500).json({ error: 'Failed to generate notification summary.' });
    }
  });

  // GET /api/notification-intelligence/summaries
  router.get('/notification-intelligence/summaries', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const summaries = await listUserSummaries(req.dbUser!.id);
      res.json({ summaries });
    } catch {
      res.status(500).json({ error: 'Failed to load saved summaries.' });
    }
  });

  // DELETE /api/notification-intelligence/summaries
  router.delete('/notification-intelligence/summaries', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      await clearUserSummaries(req.dbUser!.id);
      res.json({ cleared: true });
    } catch {
      res.status(500).json({ error: 'Failed to clear summaries.' });
    }
  });

  // GET /api/notification-intelligence/rules
  router.get('/notification-intelligence/rules', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const [rules, logs] = await Promise.all([
        listUserNotificationRules(userId),
        listUserRuleLogs(userId),
      ]);
      res.json({ rules, logs });
    } catch {
      res.status(500).json({ error: 'Failed to load automation rules.' });
    }
  });

  // POST /api/notification-intelligence/rules
  router.post('/notification-intelligence/rules', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Partial<NotificationRule>;
      const name = String(b.name || '').trim().slice(0, 80);
      if (!name) return res.status(400).json({ error: 'Rule name is required.' });

      const cond = b.conditions || {
        appIds: [],
        contactQuery: '',
        keywords: [],
        categories: [],
        priorities: [],
        timeRangeEnabled: false,
        startHour: 9,
        startMinute: 0,
        endHour: 22,
        endMinute: 0,
      };
      const actions: NotificationRuleActionType[] = Array.isArray(b.actions)
        ? b.actions.filter((a): a is NotificationRuleActionType => VALID_RULE_ACTIONS.includes(a))
        : ['request_approval'];

      const settings = await getNotificationSettings(userId);
      const wantsAutoSend = actions.includes('send_reply_if_permitted');
      if (wantsAutoSend && !settings.autoReplyConsentAccepted) {
        return res.status(400).json({
          error: 'Explicit Auto Reply consent is required before enabling automatic message sending rules.',
        });
      }

      const rule = await createNotificationRule(userId, {
        id: `nir_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name,
        description: String(b.description || '').trim().slice(0, 220),
        enabled: b.enabled !== false,
        conditions: {
          appIds: Array.isArray(cond.appIds) ? cond.appIds.slice(0, 20).map(String) : [],
          contactQuery: String(cond.contactQuery || '').slice(0, 80),
          keywords: Array.isArray(cond.keywords) ? cond.keywords.slice(0, 20).map((k) => String(k).slice(0, 50)) : [],
          categories: Array.isArray(cond.categories)
            ? cond.categories.filter((c): c is NotificationCategory => VALID_CATEGORIES.includes(c))
            : [],
          priorities: Array.isArray(cond.priorities) ? cond.priorities : [],
          timeRangeEnabled: Boolean(cond.timeRangeEnabled),
          startHour: Math.max(0, Math.min(23, Number(cond.startHour) || 9)),
          startMinute: Math.max(0, Math.min(59, Number(cond.startMinute) || 0)),
          endHour: Math.max(0, Math.min(23, Number(cond.endHour) || 22)),
          endMinute: Math.max(0, Math.min(59, Number(cond.endMinute) || 0)),
          language: cond.language || 'any',
          personality: cond.personality || 'any',
        },
        actions: actions.length > 0 ? actions : ['request_approval'],
        replyStyle: b.replyStyle || 'natural',
        customReplyTemplate: b.customReplyTemplate ? String(b.customReplyTemplate).slice(0, 400) : undefined,
      });

      res.status(201).json({ rule });
    } catch {
      res.status(500).json({ error: 'Failed to create rule.' });
    }
  });

  // PUT /api/notification-intelligence/rules/:id
  router.put('/notification-intelligence/rules/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const b = (req.body && typeof req.body === 'object' ? req.body : {}) as Partial<NotificationRule>;
      if (Array.isArray(b.actions) && b.actions.includes('send_reply_if_permitted')) {
        const settings = await getNotificationSettings(userId);
        if (!settings.autoReplyConsentAccepted) {
          return res.status(400).json({
            error: 'Explicit Auto Reply consent is required before enabling automatic message sending.',
          });
        }
      }
      const updated = await updateNotificationRule(userId, String(req.params.id || ''), b);
      if (!updated) return res.status(404).json({ error: 'Rule not found.' });
      res.json({ rule: updated });
    } catch {
      res.status(500).json({ error: 'Failed to update rule.' });
    }
  });

  // DELETE /api/notification-intelligence/rules/:id
  router.delete('/notification-intelligence/rules/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const ok = await deleteNotificationRule(req.dbUser!.id, String(req.params.id || ''));
      if (!ok) return res.status(404).json({ error: 'Rule not found.' });
      res.json({ deleted: true });
    } catch {
      res.status(500).json({ error: 'Failed to delete rule.' });
    }
  });

  // POST /api/notification-intelligence/rules/:id/test
  router.post('/notification-intelligence/rules/:id/test', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const rules = await listUserNotificationRules(userId);
      const rule = rules.find((r) => r.id === String(req.params.id || ''));
      if (!rule) return res.status(404).json({ error: 'Rule not found.' });

      const b = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        appId?: string;
        appName?: string;
        packageName?: string;
        sender?: string;
        messageText?: string;
      };
      const packageName = String(b.packageName || 'com.whatsapp');
      const app = resolveAppByPackage(packageName);
      const classified = classifyNotificationLocally({
        packageName,
        appId: b.appId || app.id,
        appName: b.appName || app.name,
        sender: String(b.sender || 'Sample Contact'),
        messageText: String(b.messageText || 'Can we meet tomorrow at 10am?'),
      });
      const sample: NotificationRecord = {
        id: 'dry_run_sample',
        externalKey: 'dry_run_sample',
        packageName,
        appId: b.appId || app.id,
        appName: b.appName || app.name,
        sender: String(b.sender || 'Sample Contact'),
        title: String(b.sender || 'Sample Contact'),
        messagePreview: maskSensitiveContent(String(b.messageText || 'Can we meet tomorrow at 10am?'), true).maskedText,
        wasMasked: false,
        isGroup: false,
        timestamp: new Date().toISOString(),
        receivedAtMs: Date.now(),
        category: classified.category,
        confidence: classified.confidence,
        priority: classified.priority,
        safetyLevel: classified.safetyLevel,
        isRead: false,
        isArchived: false,
        isPriorityPinned: false,
        isSilent: false,
        supportsRemoteInput: true,
        replyStatus: 'none',
        fingerprint: classified.fingerprint,
        analysis: classified.analysis,
        source: 'user_input',
      };

      const evalRes = evaluateNotificationRule({ ...rule, enabled: true }, sample);
      await appendRuleLog(userId, {
        id: `nrl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        ruleId: rule.id,
        ruleName: rule.name,
        sender: sample.sender,
        appName: sample.appName,
        matched: evalRes.matched,
        isDryRun: true,
        actionsTriggered: evalRes.actionsTriggered,
        outcome: `Dry-run: ${evalRes.reasons.join(' · ')}`,
        createdAt: new Date().toISOString(),
      });

      res.json({
        matched: evalRes.matched,
        reasons: evalRes.reasons,
        actionsTriggered: evalRes.actionsTriggered,
        classifiedCategory: sample.category,
        confidence: sample.confidence,
      });
    } catch {
      res.status(500).json({ error: 'Failed to test rule.' });
    }
  });

  // GET /api/notification-intelligence/settings
  router.get('/notification-intelligence/settings', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const [settings, quota] = await Promise.all([
        getNotificationSettings(req.dbUser!.id),
        getAutoReplyQuotaSummary(),
      ]);
      res.json({ settings, quota });
    } catch {
      res.status(500).json({ error: 'Failed to load Notification Intelligence settings.' });
    }
  });

  // PUT /api/notification-intelligence/settings
  router.put('/notification-intelligence/settings', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Partial<NotificationIntelligenceSettings>;
      const settings = await saveNotificationSettings(req.dbUser!.id, body);
      res.json({ settings });
    } catch {
      res.status(500).json({ error: 'Failed to save Notification Intelligence settings.' });
    }
  });

  // POST /api/notification-intelligence/feedback — user corrects classification
  router.post('/notification-intelligence/feedback', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const b = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        notificationId?: string;
        correctedCategory?: NotificationCategory;
      };
      const id = String(b.notificationId || '').trim();
      if (!id || !b.correctedCategory || !VALID_CATEGORIES.includes(b.correctedCategory)) {
        return res.status(400).json({ error: 'Valid notificationId and correctedCategory are required.' });
      }
      const updated = await updateNotificationRecord(req.dbUser!.id, id, {
        category: b.correctedCategory,
        userCorrectedCategory: b.correctedCategory,
        confidence: 1,
      });
      if (!updated) return res.status(404).json({ error: 'Notification not found.' });
      res.json({ record: updated });
    } catch {
      res.status(500).json({ error: 'Failed to record feedback.' });
    }
  });

  return router;
}
