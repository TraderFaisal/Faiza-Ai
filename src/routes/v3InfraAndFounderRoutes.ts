import os from 'node:os';
import { Router, type Response } from 'express';
import { and, desc, eq, ilike, lte, or, sql } from 'drizzle-orm';
import { db, pool } from '../db/index.ts';
import {
  conversations,
  managedApiKeys,
  messageFeedback,
  messages,
  notifications,
  systemAnnouncements,
  usageLogs,
} from '../db/schema.ts';
import { requireAdmin, requireAuth, requireOwnerAdmin, type AuthRequest } from '../middleware/auth.ts';
import { isAdminFirebaseReady } from '../lib/firebase-admin.ts';
import { recordAdminAction } from '../services/licensing/licenseEngine.ts';
import {
  getAiAnalyticsDashboard,
  getApiKeyControls,
  getFeatureFlagsConfig,
  getModelInfrastructureConfig,
  getSavageAnalyticsSnapshot,
  getSavageEngineAdminConfig,
  isProviderControlEnabled,
  listApiFailoverLogs,
  reorderManagedApiKeys,
  updateFeatureFlagsConfig,
  updateModelInfrastructureConfig,
  updateSavageEngineAdminConfig,
} from '../services/gemini/apiKeyManager.ts';
import { getDecryptedVaultSecretSync, loadRuntimeSecretsMap } from '../services/admin/runtimeSecretsVault.ts';
import {
  createFounderMemory,
  deleteFounderMemory,
  getFounderBrainData,
  updateFounderMemory,
  updateFounderProfile,
} from '../services/founder/founderBrainService.ts';
import type {
  MessageFeedbackRating,
  SystemAnnouncementRecord,
  SystemMonitoringSnapshot,
} from '../types/faiza.ts';

function toSafeAnnouncement(row: typeof systemAnnouncements.$inferSelect): SystemAnnouncementRecord {
  return {
    id: row.id,
    title: row.title,
    message: row.message,
    category: (row.category as SystemAnnouncementRecord['category']) || 'ANNOUNCEMENT',
    scope: (row.scope as SystemAnnouncementRecord['scope']) || 'ALL',
    targetPlanCode: row.targetPlanCode ?? null,
    status: (row.status as SystemAnnouncementRecord['status']) || 'DRAFT',
    scheduledAt: row.scheduledAt ? row.scheduledAt.toISOString() : null,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function publishAnnouncementRecord(
  ann: typeof systemAnnouncements.$inferSelect,
  adminUserId?: number | null
): Promise<SystemAnnouncementRecord> {
  const now = new Date();
  await db.insert(notifications).values({
    userId: null,
    targetPlanCode: ann.scope === 'PLAN' ? ann.targetPlanCode : null,
    title: ann.title,
    message: ann.message,
    category: ann.category || 'ANNOUNCEMENT',
    isRead: false,
    createdByAdminId: adminUserId ?? ann.createdByAdminId ?? null,
  });

  const [updated] = await db
    .update(systemAnnouncements)
    .set({
      status: 'PUBLISHED',
      publishedAt: now,
      updatedAt: now,
    })
    .where(eq(systemAnnouncements.id, ann.id))
    .returning();

  return toSafeAnnouncement(updated || ann);
}

export async function publishDueScheduledAnnouncements(): Promise<number> {
  try {
    const due = await db
      .select()
      .from(systemAnnouncements)
      .where(
        and(
          eq(systemAnnouncements.status, 'SCHEDULED'),
          lte(systemAnnouncements.scheduledAt, new Date())
        )
      )
      .limit(20);

    for (const ann of due) {
      await publishAnnouncementRecord(ann, ann.createdByAdminId);
    }
    return due.length;
  } catch (err) {
    console.error('Scheduled announcements check notice:', err);
    return 0;
  }
}

export function createV3InfraAndFounderRouter(): Router {
  const router = Router();

  // ================================================================
  // USER FEATURE FLAGS, CONVERSATION FULL-TEXT SEARCH & FEEDBACK
  // ================================================================
  router.get('/features', requireAuth, async (_req: AuthRequest, res: Response) => {
    try {
      const flags = await getFeatureFlagsConfig();
      res.json(flags);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load feature flags.' });
    }
  });

  router.get('/savage/config', requireAuth, async (_req: AuthRequest, res: Response) => {
    try {
      const config = await getSavageEngineAdminConfig();
      res.json({ config });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load Savage Engine config.' });
    }
  });

  router.get('/conversations/search', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const includeArchived = req.query.archived === 'true' || req.query.archived === 'all';
      if (!q) {
        return res.json({ results: [] });
      }
      const pattern = `%${q}%`;

      const [titleMatches, msgMatches] = await Promise.all([
        db
          .select()
          .from(conversations)
          .where(
            and(
              eq(conversations.userId, userId),
              includeArchived ? sql`true` : eq(conversations.isArchived, false),
              ilike(conversations.title, pattern)
            )
          )
          .orderBy(desc(conversations.updatedAt))
          .limit(30),
        db
          .select({
            conversationId: messages.conversationId,
            content: messages.content,
            role: messages.role,
            createdAt: messages.createdAt,
            convTitle: conversations.title,
            convPinned: conversations.isPinned,
            convArchived: conversations.isArchived,
            convUpdatedAt: conversations.updatedAt,
            convCreatedAt: conversations.createdAt,
          })
          .from(messages)
          .innerJoin(conversations, eq(messages.conversationId, conversations.id))
          .where(
            and(
              eq(messages.userId, userId),
              includeArchived ? sql`true` : eq(conversations.isArchived, false),
              ilike(messages.content, pattern)
            )
          )
          .orderBy(desc(messages.createdAt))
          .limit(80),
      ]);

      const merged = new Map<
        string,
        {
          conversation: {
            id: string;
            title: string;
            isPinned: boolean;
            isArchived: boolean;
            createdAt: string;
            updatedAt: string;
          };
          snippet: string | null;
          matchCount: number;
        }
      >();

      for (const c of titleMatches) {
        merged.set(c.id, {
          conversation: {
            id: c.id,
            title: c.title,
            isPinned: c.isPinned,
            isArchived: c.isArchived,
            createdAt: c.createdAt.toISOString(),
            updatedAt: c.updatedAt.toISOString(),
          },
          snippet: null,
          matchCount: 1,
        });
      }

      const lowerQ = q.toLowerCase();
      for (const m of msgMatches) {
        const idx = m.content.toLowerCase().indexOf(lowerQ);
        const start = Math.max(0, idx - 45);
        const end = Math.min(m.content.length, (idx >= 0 ? idx : 0) + q.length + 75);
        const snippet =
          (start > 0 ? '...' : '') +
          m.content.slice(start, end).replace(/\s+/g, ' ') +
          (end < m.content.length ? '...' : '');

        const existing = merged.get(m.conversationId);
        if (existing) {
          existing.matchCount += 1;
          if (!existing.snippet) existing.snippet = snippet;
        } else {
          merged.set(m.conversationId, {
            conversation: {
              id: m.conversationId,
              title: m.convTitle,
              isPinned: m.convPinned,
              isArchived: m.convArchived,
              createdAt: m.convCreatedAt.toISOString(),
              updatedAt: m.convUpdatedAt.toISOString(),
            },
            snippet,
            matchCount: 1,
          });
        }
      }

      res.json({ results: Array.from(merged.values()).slice(0, 40) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to search conversations.' });
    }
  });

  router.get('/conversations/:id/feedback', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const conversationId = String(req.params.id);
      const rows = await db
        .select()
        .from(messageFeedback)
        .where(
          and(eq(messageFeedback.conversationId, conversationId), eq(messageFeedback.userId, userId))
        );
      res.json({
        feedback: rows.map((r) => ({
          id: r.id,
          messageId: r.messageId,
          conversationId: r.conversationId,
          rating: r.rating,
          reason: r.reason ?? null,
          createdAt: r.createdAt.toISOString(),
          updatedAt: r.updatedAt.toISOString(),
        })),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load feedback.' });
    }
  });

  router.post('/messages/:id/feedback', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const messageId = String(req.params.id);
      const b = (req.body || {}) as { rating?: string; reason?: string | null };
      const ratingRaw = String(b.rating || '').toUpperCase();
      if (ratingRaw !== 'HELPFUL' && ratingRaw !== 'NOT_HELPFUL' && ratingRaw !== 'REPORT') {
        return res.status(400).json({ error: 'Invalid feedback rating.' });
      }
      const rating = ratingRaw as MessageFeedbackRating;
      const reason = typeof b.reason === 'string' && b.reason.trim() ? b.reason.trim().slice(0, 500) : null;

      const [msgRow] = await db
        .select({
          id: messages.id,
          conversationId: messages.conversationId,
        })
        .from(messages)
        .where(and(eq(messages.id, messageId), eq(messages.userId, userId)))
        .limit(1);

      if (!msgRow) {
        return res.status(404).json({ error: 'Message not found.' });
      }

      const [saved] = await db
        .insert(messageFeedback)
        .values({
          messageId: msgRow.id,
          conversationId: msgRow.conversationId,
          userId,
          rating,
          reason,
        })
        .onConflictDoUpdate({
          target: [messageFeedback.messageId, messageFeedback.userId],
          set: {
            rating,
            reason,
            updatedAt: new Date(),
          },
        })
        .returning();

      res.json({
        id: saved.id,
        messageId: saved.messageId,
        conversationId: saved.conversationId,
        rating: saved.rating,
        reason: saved.reason ?? null,
        createdAt: saved.createdAt.toISOString(),
        updatedAt: saved.updatedAt.toISOString(),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save message feedback.' });
    }
  });

  // ================================================================
  // PRIVATE FOUNDER BRAIN (VERIFIED OWNER faisal.sokal55@gmail.com ONLY)
  // ================================================================
  router.get('/founder/profile', requireAuth, requireOwnerAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const data = await getFounderBrainData();
      res.json(data);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load Founder Brain.' });
    }
  });

  router.put('/founder/profile', requireAuth, requireOwnerAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const b = req.body || {};
      const profile = await updateFounderProfile({
        fullName: typeof b.fullName === 'string' ? b.fullName : undefined,
        roleTitle: typeof b.roleTitle === 'string' ? b.roleTitle : undefined,
        bio: typeof b.bio === 'string' ? b.bio : undefined,
        primaryLanguage: typeof b.primaryLanguage === 'string' ? b.primaryLanguage : undefined,
        secondaryLanguage: typeof b.secondaryLanguage === 'string' ? b.secondaryLanguage : undefined,
        workingStyle: typeof b.workingStyle === 'string' ? b.workingStyle : undefined,
        communicationPrefs: typeof b.communicationPrefs === 'string' ? b.communicationPrefs : undefined,
      });
      await recordAdminAction({
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        action: 'FOUNDER_PROFILE_UPDATED',
        ipAddress: req.clientIp,
      });
      res.json({ profile });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update Founder profile.' });
    }
  });

  router.post('/founder/memories', requireAuth, requireOwnerAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const b = req.body || {};
      const memory = await createFounderMemory({
        category: typeof b.category === 'string' ? b.category : 'PROJECT',
        title: String(b.title || ''),
        content: String(b.content || ''),
        projectKey: typeof b.projectKey === 'string' ? b.projectKey : null,
        source: 'MANUAL',
        approved: b.approved !== false,
        isEnabled: b.isEnabled !== false,
      });
      res.status(201).json({ memory });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create founder memory.' });
    }
  });

  router.patch('/founder/memories/:id', requireAuth, requireOwnerAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const b = req.body || {};
      const memory = await updateFounderMemory(String(req.params.id), {
        category: typeof b.category === 'string' ? b.category : undefined,
        title: typeof b.title === 'string' ? b.title : undefined,
        content: typeof b.content === 'string' ? b.content : undefined,
        projectKey: b.projectKey !== undefined ? b.projectKey : undefined,
        approved: typeof b.approved === 'boolean' ? b.approved : undefined,
        isEnabled: typeof b.isEnabled === 'boolean' ? b.isEnabled : undefined,
        confidence: b.confidence !== undefined ? Number(b.confidence) : undefined,
      });
      res.json({ memory });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update founder memory.' });
    }
  });

  router.delete('/founder/memories/:id', requireAuth, requireOwnerAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const deleted = await deleteFounderMemory(String(req.params.id));
      if (!deleted) return res.status(404).json({ error: 'Founder memory not found.' });
      res.json({ deleted: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to delete founder memory.' });
    }
  });

  // ================================================================
  // ADMIN KEY REORDER, MODELS, ANALYTICS, FEATURES, MONITORING, ANNOUNCEMENTS
  // ================================================================
  router.put('/admin/api-keys/reorder', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const orderedIds = Array.isArray(req.body?.orderedIds)
        ? req.body.orderedIds.map((x: unknown) => String(x))
        : [];
      const keys = await reorderManagedApiKeys(orderedIds);
      await recordAdminAction({
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        action: 'API_KEYS_REORDERED',
        ipAddress: req.clientIp,
        details: { count: orderedIds.length },
      });
      res.json({ keys });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to reorder API keys.' });
    }
  });

  router.get('/admin/ai-models', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const config = await getModelInfrastructureConfig();
      res.json({ config });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load model settings.' });
    }
  });

  router.put('/admin/ai-models', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const config = await updateModelInfrastructureConfig(req.body || {});
      await recordAdminAction({
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        action: 'AI_MODEL_CONFIG_UPDATED',
        ipAddress: req.clientIp,
        details: config as unknown as Record<string, unknown>,
      });
      res.json({ config });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update model settings.' });
    }
  });

  router.get('/admin/ai-analytics', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const days = Number(req.query.days) || 7;
      const keyId = typeof req.query.keyId === 'string' && req.query.keyId.trim() ? req.query.keyId.trim() : null;
      const analytics = await getAiAnalyticsDashboard(days, keyId);
      res.json(analytics);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load AI analytics.' });
    }
  });

  router.get('/admin/api-failover-logs', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const limit = Number(req.query.limit) || 50;
      const logs = await listApiFailoverLogs(limit);
      res.json({ logs });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load failover logs.' });
    }
  });

  router.get('/admin/features', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const flags = await getFeatureFlagsConfig();
      res.json({ flags });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load feature flags.' });
    }
  });

  router.put('/admin/features', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const flags = await updateFeatureFlagsConfig(req.body || {});
      await recordAdminAction({
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        action: 'FEATURE_FLAGS_UPDATED',
        ipAddress: req.clientIp,
        details: flags as unknown as Record<string, unknown>,
      });
      res.json({ flags });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update feature flags.' });
    }
  });

  router.get('/admin/savage-engine', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const days = Number(req.query.days) || 7;
      const [config, analytics] = await Promise.all([
        getSavageEngineAdminConfig(),
        getSavageAnalyticsSnapshot(days),
      ]);
      res.json({ config, analytics });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load Savage Engine admin settings.',
      });
    }
  });

  router.put('/admin/savage-engine', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const config = await updateSavageEngineAdminConfig(req.body || {});
      await recordAdminAction({
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        action: 'SAVAGE_ENGINE_CONFIG_UPDATED',
        ipAddress: req.clientIp,
        details: config as unknown as Record<string, unknown>,
      });
      res.json({ config });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to update Savage Engine settings.',
      });
    }
  });

  router.get('/admin/monitoring', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const dbStarted = Date.now();
      let dbStatus: 'CONNECTED' | 'ERROR' = 'CONNECTED';
      let dbLatencyMs = 0;
      try {
        await pool.query('SELECT 1');
        dbLatencyMs = Date.now() - dbStarted;
      } catch {
        dbStatus = 'ERROR';
        dbLatencyMs = Date.now() - dbStarted;
      }

      const [keyRows, controls, recentErrRows, recentFailovers] = await Promise.all([
        db.select().from(managedApiKeys),
        getApiKeyControls(),
        db
          .select({
            id: usageLogs.id,
            endpoint: usageLogs.endpoint,
            model: usageLogs.model,
            errorMessage: usageLogs.errorMessage,
            createdAt: usageLogs.createdAt,
          })
          .from(usageLogs)
          .where(eq(usageLogs.status, 'error'))
          .orderBy(desc(usageLogs.createdAt))
          .limit(12),
        listApiFailoverLogs(12),
      ]);

      const geminiKeys = keyRows.filter((k) => k.provider === 'GEMINI' && k.isActive);
      const nowMs = Date.now();
      let healthyKeys = 0;
      let cooldownKeys = 0;
      let invalidKeys = 0;
      for (const k of geminiKeys) {
        if (k.healthStatus === 'INVALID') {
          invalidKeys += 1;
        } else if (
          (k.healthStatus === 'COOLDOWN' || k.healthStatus === 'RATE_LIMITED') &&
          k.cooldownUntil &&
          k.cooldownUntil.getTime() > nowMs
        ) {
          cooldownKeys += 1;
        } else {
          healthyKeys += 1;
        }
      }
      await loadRuntimeSecretsMap().catch(() => ({}));
      const envConfigured = Boolean((process.env.GEMINI_API_KEY || '').trim());
      const vaultSecretConfigured = Boolean(getDecryptedVaultSecretSync('GEMINI'));
      const geminiEnabled = isProviderControlEnabled('GEMINI', controls);
      const poolStatus: SystemMonitoringSnapshot['services']['geminiPool']['status'] =
        controls.maintenanceMode || !geminiEnabled
          ? 'OFFLINE'
          : healthyKeys > 0 || vaultSecretConfigured || (controls.useEnvFallback && envConfigured)
            ? 'READY'
            : geminiKeys.length > 0
              ? 'DEGRADED'
              : 'OFFLINE';

      const mem = process.memoryUsage();
      const snapshot: SystemMonitoringSnapshot = {
        timestamp: new Date().toISOString(),
        uptimeSeconds: Math.round(process.uptime()),
        services: {
          backendApi: { status: dbStatus === 'CONNECTED' ? 'HEALTHY' : 'DEGRADED', version: '3.0.0' },
          postgresDb: { status: dbStatus, latencyMs: dbLatencyMs },
          geminiPool: {
            status: poolStatus,
            totalManagedKeys: geminiKeys.length,
            healthyKeys,
            cooldownKeys,
            invalidKeys,
            envFallbackConfigured: envConfigured,
            maintenanceMode: controls.maintenanceMode,
          },
          firebaseAuth: { status: isAdminFirebaseReady() ? 'CONFIGURED' : 'UNCONFIGURED' },
        },
        resources: {
          rssMb: Math.round(mem.rss / (1024 * 1024)),
          heapUsedMb: Math.round(mem.heapUsed / (1024 * 1024)),
          heapTotalMb: Math.round(mem.heapTotal / (1024 * 1024)),
          systemTotalMb: Math.round(os.totalmem() / (1024 * 1024)),
          systemFreeMb: Math.round(os.freemem() / (1024 * 1024)),
          loadAvg1m: Math.round((os.loadavg()[0] || 0) * 100) / 100,
        },
        recentErrors: recentErrRows.map((e) => ({
          id: e.id,
          endpoint: e.endpoint,
          model: e.model,
          errorMessage: e.errorMessage,
          createdAt: e.createdAt.toISOString(),
        })),
        recentFailovers,
      };

      res.json(snapshot);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load monitoring snapshot.' });
    }
  });

  // ================================================================
  // ADMIN SYSTEM ANNOUNCEMENTS & BROADCASTS
  // ================================================================
  router.get('/admin/announcements', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      await publishDueScheduledAnnouncements();
      const rows = await db
        .select()
        .from(systemAnnouncements)
        .orderBy(desc(systemAnnouncements.createdAt))
        .limit(80);
      res.json({ announcements: rows.map(toSafeAnnouncement) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load announcements.' });
    }
  });

  router.post('/admin/announcements', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const b = req.body || {};
      const title = String(b.title || '').trim().slice(0, 140);
      const message = String(b.message || '').trim().slice(0, 2000);
      if (!title || !message) {
        return res.status(400).json({ error: 'Announcement title and message are required.' });
      }
      const category = ['ANNOUNCEMENT', 'SYSTEM', 'SECURITY', 'PLAN'].includes(String(b.category))
        ? String(b.category)
        : 'ANNOUNCEMENT';
      const scope = b.scope === 'PLAN' ? 'PLAN' : 'ALL';
      const targetPlanCode =
        scope === 'PLAN' && typeof b.targetPlanCode === 'string' && b.targetPlanCode.trim()
          ? b.targetPlanCode.trim().toUpperCase()
          : null;

      let status: SystemAnnouncementRecord['status'] = 'DRAFT';
      let scheduledAt: Date | null = null;
      if (b.scheduledAt) {
        const dt = new Date(String(b.scheduledAt));
        if (!Number.isNaN(dt.getTime())) {
          scheduledAt = dt;
          status = 'SCHEDULED';
        }
      }

      const [created] = await db
        .insert(systemAnnouncements)
        .values({
          title,
          message,
          category,
          scope,
          targetPlanCode,
          status,
          scheduledAt,
          createdByAdminId: req.dbUser!.id,
        })
        .returning();

      let finalRecord = toSafeAnnouncement(created);
      if (b.publishNow === true) {
        finalRecord = await publishAnnouncementRecord(created, req.dbUser!.id);
      }

      await recordAdminAction({
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        action: 'ANNOUNCEMENT_CREATED',
        ipAddress: req.clientIp,
        details: { id: finalRecord.id, status: finalRecord.status, title: finalRecord.title },
      });

      res.status(201).json({ announcement: finalRecord });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create announcement.' });
    }
  });

  router.patch('/admin/announcements/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const b = req.body || {};
      const updates: Partial<typeof systemAnnouncements.$inferInsert> = {
        updatedAt: new Date(),
      };
      if (typeof b.title === 'string' && b.title.trim()) updates.title = b.title.trim().slice(0, 140);
      if (typeof b.message === 'string' && b.message.trim()) updates.message = b.message.trim().slice(0, 2000);
      if (['ANNOUNCEMENT', 'SYSTEM', 'SECURITY', 'PLAN'].includes(String(b.category))) {
        updates.category = String(b.category);
      }
      if (b.scope === 'ALL' || b.scope === 'PLAN') updates.scope = b.scope;
      if (b.targetPlanCode !== undefined) {
        updates.targetPlanCode =
          typeof b.targetPlanCode === 'string' && b.targetPlanCode.trim()
            ? b.targetPlanCode.trim().toUpperCase()
            : null;
      }
      if (['DRAFT', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED'].includes(String(b.status))) {
        updates.status = String(b.status);
      }
      if (b.scheduledAt !== undefined) {
        if (!b.scheduledAt) {
          updates.scheduledAt = null;
        } else {
          const dt = new Date(String(b.scheduledAt));
          if (!Number.isNaN(dt.getTime())) updates.scheduledAt = dt;
        }
      }

      const [updated] = await db
        .update(systemAnnouncements)
        .set(updates)
        .where(eq(systemAnnouncements.id, String(req.params.id)))
        .returning();

      if (!updated) return res.status(404).json({ error: 'Announcement not found.' });
      res.json({ announcement: toSafeAnnouncement(updated) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update announcement.' });
    }
  });

  router.post('/admin/announcements/:id/publish', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const [row] = await db
        .select()
        .from(systemAnnouncements)
        .where(eq(systemAnnouncements.id, String(req.params.id)))
        .limit(1);
      if (!row) return res.status(404).json({ error: 'Announcement not found.' });

      const published = await publishAnnouncementRecord(row, req.dbUser!.id);
      await recordAdminAction({
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        action: 'ANNOUNCEMENT_PUBLISHED',
        ipAddress: req.clientIp,
        details: { id: published.id, title: published.title, scope: published.scope },
      });
      res.json({ announcement: published });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to publish announcement.' });
    }
  });

  router.delete('/admin/announcements/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const [deleted] = await db
        .delete(systemAnnouncements)
        .where(eq(systemAnnouncements.id, String(req.params.id)))
        .returning();
      if (!deleted) return res.status(404).json({ error: 'Announcement not found.' });
      res.json({ deleted: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to delete announcement.' });
    }
  });

  return router;
}
