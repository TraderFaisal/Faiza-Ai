import { Router, type Response } from 'express';
import { and, desc, eq, gte, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  assistantItems,
  conversations,
  memories,
  messages,
  userActivityLogs,
  userShortcuts,
  users,
} from '../db/schema.ts';
import { requireAdmin, requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { recordAdminAction } from '../services/licensing/licenseEngine.ts';
import {
  ALL_MANAGED_PROVIDERS,
  createManagedApiKey,
  deleteManagedApiKey,
  deleteUserPersonalApiKey,
  getApiKeyControls,
  getProviderPoolSummary,
  getUserPersonalApiKeyStatus,
  listManagedApiKeys,
  pingProviderApiKey,
  resetManagedApiKeyUsage,
  resolveUnifiedProviderKey,
  saveUserPersonalApiKey,
  testAllManagedApiKeys,
  testManagedApiKey,
  toggleUserPersonalApiKey,
  updateApiKeyControls,
  updateManagedApiKey,
} from '../services/gemini/apiKeyManager.ts';
import {
  VAULT_ID_TO_CONTROL_FIELD,
  getRuntimeSecretDefinition,
  listRuntimeSecretsStatus,
  updateRuntimeSecretItem,
} from '../services/admin/runtimeSecretsVault.ts';
import { invalidateOrchestratorRegistryCache } from '../services/aiOrchestrator/providerRegistry.ts';
import { marketDataService } from '../services/marketData/marketDataService.ts';
import { MarketDataError } from '../services/marketData/providerInterface.ts';
import type { ApiKeyControlsSettings, ApiKeyProvider } from '../types/faiza.ts';

const STARTER_SHORTCUTS = [
  {
    title: 'Daily Briefing',
    prompt: 'Give me a crisp morning briefing based on my pending tasks, reminders, and recent projects.',
    category: 'Productivity',
    useVoice: true,
    isPinned: true,
  },
  {
    title: 'Summarize Priorities',
    prompt: 'Review my open tasks and tell me the top 3 things I should focus on right now.',
    category: 'Planning',
    useVoice: false,
    isPinned: true,
  },
  {
    title: 'Quick Banglish Chat',
    prompt: 'Hey Faiza, kemon acho? Let us catch up quickly in Banglish!',
    category: 'Conversation',
    useVoice: true,
    isPinned: false,
  },
];

async function ensureUserStarterShortcuts(userId: number) {
  const existing = await db
    .select({ id: userShortcuts.id })
    .from(userShortcuts)
    .where(eq(userShortcuts.userId, userId))
    .limit(1);
  if (existing.length > 0) return;

  await db.insert(userShortcuts).values(
    STARTER_SHORTCUTS.map((s) => ({
      userId,
      title: s.title,
      prompt: s.prompt,
      category: s.category,
      useVoice: s.useVoice,
      isPinned: s.isPinned,
    }))
  );
}

export function createAdminApiKeyAndUserRouter(): Router {
  const router = Router();

  // ================================================================
  // ADMIN API KEY MANAGEMENT & CONTROLS
  // ================================================================
  router.get('/admin/api-keys', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const data = await listManagedApiKeys();
      res.json(data);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load API keys.' });
    }
  });

  const ALLOWED_PROVIDERS = ALL_MANAGED_PROVIDERS;

  router.get('/admin/api-keys/provider-status', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const providers = await getProviderPoolSummary();
      res.json({ providers });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load provider pool status.' });
    }
  });

  router.post('/admin/api-keys/test-all', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const result = await testAllManagedApiKeys();
      await recordAdminAction({
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        action: 'API_KEYS_TESTED_ALL',
        ipAddress: req.clientIp,
        details: result.summary,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to test API keys.' });
    }
  });

  router.post('/admin/api-keys', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const b = req.body || {};
      const providerRaw = String(b.provider || 'GEMINI').toUpperCase();
      const provider: ApiKeyProvider = ALLOWED_PROVIDERS.has(providerRaw as ApiKeyProvider)
        ? (providerRaw as ApiKeyProvider)
        : 'GEMINI';

      const created = await createManagedApiKey({
        label: String(b.label || ''),
        provider,
        rawKey: String(b.apiKey || ''),
        priority: b.priority !== undefined ? Number(b.priority) : 10,
        isActive: b.isActive !== false,
        maxRetries: b.maxRetries !== undefined ? Number(b.maxRetries) : undefined,
        modelOverride: typeof b.modelOverride === 'string' ? b.modelOverride : null,
        dailyQuotaLimit: b.dailyQuotaLimit ? Number(b.dailyQuotaLimit) : null,
        notes: typeof b.notes === 'string' ? b.notes : '',
        adminUserId: req.dbUser!.id,
      });

      await recordAdminAction({
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        action: 'API_KEY_ADDED',
        ipAddress: req.clientIp,
        details: { provider: created.provider, label: created.label, keyMasked: created.keyMasked },
      });

      res.status(201).json(created);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to add API key.' });
    }
  });

  router.put('/admin/api-keys/controls', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const b = req.body || {};
      const updated = await updateApiKeyControls({
        useEnvFallback: typeof b.useEnvFallback === 'boolean' ? b.useEnvFallback : undefined,
        preferManagedKeysFirst:
          typeof b.preferManagedKeysFirst === 'boolean' ? b.preferManagedKeysFirst : undefined,
        autoRotateOnQuota:
          typeof b.autoRotateOnQuota === 'boolean' ? b.autoRotateOnQuota : undefined,
        allowUserBringOwnKey:
          typeof b.allowUserBringOwnKey === 'boolean' ? b.allowUserBringOwnKey : undefined,
        maintenanceMode: typeof b.maintenanceMode === 'boolean' ? b.maintenanceMode : undefined,
        geminiEnabled: typeof b.geminiEnabled === 'boolean' ? b.geminiEnabled : undefined,
        deepseekEnabled: typeof b.deepseekEnabled === 'boolean' ? b.deepseekEnabled : undefined,
        openaiEnabled: typeof b.openaiEnabled === 'boolean' ? b.openaiEnabled : undefined,
        anthropicEnabled: typeof b.anthropicEnabled === 'boolean' ? b.anthropicEnabled : undefined,
        freemodelEnabled: typeof b.freemodelEnabled === 'boolean' ? b.freemodelEnabled : undefined,
        togetherEnabled: typeof b.togetherEnabled === 'boolean' ? b.togetherEnabled : undefined,
        cerebrasEnabled: typeof b.cerebrasEnabled === 'boolean' ? b.cerebrasEnabled : undefined,
        ollamaEnabled: typeof b.ollamaEnabled === 'boolean' ? b.ollamaEnabled : undefined,
        openRouterEnabled:
          typeof b.openRouterEnabled === 'boolean' ? b.openRouterEnabled : undefined,
        openAiCompatEnabled:
          typeof b.openAiCompatEnabled === 'boolean' ? b.openAiCompatEnabled : undefined,
        arenaEnabled:
          typeof b.arenaEnabled === 'boolean' ? b.arenaEnabled : undefined,
        groqEnabled:
          typeof b.groqEnabled === 'boolean' ? b.groqEnabled : undefined,
        xaiEnabled:
          typeof b.xaiEnabled === 'boolean' ? b.xaiEnabled : undefined,
        twelveDataEnabled: typeof b.twelveDataEnabled === 'boolean' ? b.twelveDataEnabled : undefined,
        youtubeEnabled: typeof b.youtubeEnabled === 'boolean' ? b.youtubeEnabled : undefined,
        whisperSttEnabled: typeof b.whisperSttEnabled === 'boolean' ? b.whisperSttEnabled : undefined,
        googleSttEnabled: typeof b.googleSttEnabled === 'boolean' ? b.googleSttEnabled : undefined,
        stripeEnabled: typeof b.stripeEnabled === 'boolean' ? b.stripeEnabled : undefined,
        rotationStrategy: typeof b.rotationStrategy === 'string' ? (b.rotationStrategy as import('../types/faiza.ts').ApiRotationStrategy) : undefined,
        cooldownSeconds: b.cooldownSeconds !== undefined ? Number(b.cooldownSeconds) : undefined,
      });

      invalidateOrchestratorRegistryCache();

      await recordAdminAction({
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        action: 'API_KEY_CONTROLS_UPDATED',
        ipAddress: req.clientIp,
        details: updated as unknown as Record<string, unknown>,
      });

      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update API key controls.' });
    }
  });

  // ================================================================
  // ADMIN UNIFIED RUNTIME SECRETS, KEYS & INTEGRATIONS VAULT
  // ================================================================
  router.get('/admin/runtime-secrets', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const controls = await getApiKeyControls();
      const items = await listRuntimeSecretsStatus(controls);
      res.json({ items, controls });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load runtime secrets vault.' });
    }
  });

  router.put('/admin/runtime-secrets/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id || '').trim().toUpperCase();
      const def = getRuntimeSecretDefinition(id);
      if (!def) {
        return res.status(404).json({ error: `Unknown configuration item: ${id}` });
      }
      const b = req.body || {};

      await updateRuntimeSecretItem(id, {
        enabled: typeof b.enabled === 'boolean' ? b.enabled : undefined,
        secretValue: typeof b.secretValue === 'string' ? b.secretValue : undefined,
        clearSecret: b.clearSecret === true,
        plainValue: typeof b.plainValue === 'string' ? b.plainValue : undefined,
        baseUrl: b.baseUrl !== undefined ? (b.baseUrl === null ? null : String(b.baseUrl)) : undefined,
        defaultModel:
          b.defaultModel !== undefined ? (b.defaultModel === null ? null : String(b.defaultModel)) : undefined,
      });

      const controlField = VAULT_ID_TO_CONTROL_FIELD[id];
      let controls = await getApiKeyControls();
      if (controlField && typeof b.enabled === 'boolean') {
        const patch: Partial<ApiKeyControlsSettings> = {
          [controlField]: b.enabled,
        };
        controls = await updateApiKeyControls(patch);
      }

      invalidateOrchestratorRegistryCache();
      const refreshedList = await listRuntimeSecretsStatus(controls);
      const item = refreshedList.find((i) => i.id === id) || refreshedList[0];

      await recordAdminAction({
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        action: 'RUNTIME_SECRET_UPDATED',
        ipAddress: req.clientIp,
        details: {
          id,
          enabled: item?.enabled,
          clearSecret: b.clearSecret === true,
          updatedSecret: typeof b.secretValue === 'string' && b.secretValue.trim().length > 0,
          updatedBaseUrl: b.baseUrl !== undefined,
          updatedModel: b.defaultModel !== undefined,
          effectiveSource: item?.effectiveSource,
        },
      });

      res.json({ item, controls });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update configuration item.' });
    }
  });

  router.post('/admin/runtime-secrets/:id/test', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id || '').trim().toUpperCase();
      const def = getRuntimeSecretDefinition(id);
      if (!def) {
        return res.status(404).json({ error: `Unknown configuration item: ${id}` });
      }
      if (!def.canTestLive || !def.managedKeyProvider) {
        return res.json({
          id,
          status: 'VALID',
          latencyMs: 0,
          message: 'Configuration stored securely on server (no external live ping required).',
        });
      }

      const inlineSecret =
        typeof req.body?.secretValue === 'string' && req.body.secretValue.trim().length > 0
          ? req.body.secretValue.trim()
          : null;

      let candidateKey = inlineSecret;
      if (!candidateKey) {
        const resolved = await resolveUnifiedProviderKey(def.managedKeyProvider, def.envVarName);
        candidateKey = resolved;
      }

      if (!candidateKey) {
        return res.status(400).json({
          error: `No active API key found for ${def.label}. Enter a key or enable ${def.label} first.`,
        });
      }

      const result = await pingProviderApiKey(def.managedKeyProvider, candidateKey);
      await recordAdminAction({
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        action: 'RUNTIME_SECRET_TESTED',
        ipAddress: req.clientIp,
        details: { id, status: result.status, latencyMs: result.latencyMs },
      });

      res.json({ id, ...result });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to test provider connection.' });
    }
  });

  router.patch('/admin/api-keys/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const b = req.body || {};
      const providerRaw = typeof b.provider === 'string' ? b.provider.toUpperCase() : undefined;
      const provider: ApiKeyProvider | undefined =
        providerRaw && ALLOWED_PROVIDERS.has(providerRaw as ApiKeyProvider)
          ? (providerRaw as ApiKeyProvider)
          : undefined;

      const updated = await updateManagedApiKey(String(req.params.id), {
        label: typeof b.label === 'string' ? b.label : undefined,
        provider,
        rawKey: typeof b.apiKey === 'string' && b.apiKey.trim() ? b.apiKey : undefined,
        isActive: typeof b.isActive === 'boolean' ? b.isActive : undefined,
        priority: b.priority !== undefined ? Number(b.priority) : undefined,
        maxRetries: b.maxRetries !== undefined ? Number(b.maxRetries) : undefined,
        modelOverride: b.modelOverride !== undefined ? b.modelOverride : undefined,
        dailyQuotaLimit: b.dailyQuotaLimit !== undefined ? Number(b.dailyQuotaLimit) || null : undefined,
        notes: typeof b.notes === 'string' ? b.notes : undefined,
      });

      await recordAdminAction({
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        action: 'API_KEY_UPDATED',
        ipAddress: req.clientIp,
        details: {
          id: updated.id,
          label: updated.label,
          isActive: updated.isActive,
          priority: updated.priority,
        },
      });

      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update API key.' });
    }
  });

  router.post('/admin/api-keys/:id/test', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const result = await testManagedApiKey(String(req.params.id));
      await recordAdminAction({
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        action: 'API_KEY_TESTED',
        ipAddress: req.clientIp,
        details: {
          label: result.key.label,
          status: result.testResult.status,
          latencyMs: result.testResult.latencyMs,
        },
      });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to test API key.' });
    }
  });

  router.post('/admin/api-keys/:id/reset-usage', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const updated = await resetManagedApiKeyUsage(String(req.params.id));
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to reset key counter.' });
    }
  });

  router.delete('/admin/api-keys/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id);
      const deleted = await deleteManagedApiKey(id);
      if (!deleted) return res.status(404).json({ error: 'API key not found.' });

      await recordAdminAction({
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        action: 'API_KEY_DELETED',
        ipAddress: req.clientIp,
        details: { id },
      });

      res.json({ deleted: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to delete API key.' });
    }
  });

  // ================================================================
  // ADMIN MARKET DATA CONFIGURATION (TWELVE DATA)
  // ================================================================
  router.get('/admin/market-data/config', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
    try {
      const status = await marketDataService.getProviderStatus(true);
      res.json({ status });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load market data configuration.',
      });
    }
  });

  router.put('/admin/market-data/config', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const b = req.body || {};
      const updated = await marketDataService.updateConfig({
        defaultSymbol: typeof b.defaultSymbol === 'string' ? b.defaultSymbol : undefined,
        defaultInterval: typeof b.defaultInterval === 'string' ? b.defaultInterval : undefined,
        defaultOutputSize: b.defaultOutputSize !== undefined ? Number(b.defaultOutputSize) : undefined,
        cacheDurationSec: b.cacheDurationSec !== undefined ? Number(b.cacheDurationSec) : undefined,
        requestTimeoutMs: b.requestTimeoutMs !== undefined ? Number(b.requestTimeoutMs) : undefined,
        retryCount: b.retryCount !== undefined ? Number(b.retryCount) : undefined,
        refreshIntervalSec: b.refreshIntervalSec !== undefined ? Number(b.refreshIntervalSec) : undefined,
        maxRequestsPerMinute: b.maxRequestsPerMinute !== undefined ? Number(b.maxRequestsPerMinute) : undefined,
        staleThresholdMultiplier:
          b.staleThresholdMultiplier !== undefined ? Number(b.staleThresholdMultiplier) : undefined,
      });

      await recordAdminAction({
        adminUserId: req.dbUser!.id,
        adminEmail: req.dbUser!.email,
        action: 'MARKET_DATA_CONFIG_UPDATED',
        ipAddress: req.clientIp,
        details: updated as unknown as Record<string, unknown>,
      });

      const status = await marketDataService.getProviderStatus(false);
      res.json({ config: updated, status });
    } catch (err) {
      const statusCode = err instanceof MarketDataError ? err.statusCode : 400;
      res.status(statusCode).json({
        error: err instanceof Error ? err.message : 'Failed to update market data configuration.',
      });
    }
  });

  // ================================================================
  // USER PANEL DASHBOARD, PROFILE, SHORTCUTS & PERSONAL API KEY
  // ================================================================
  router.get('/user/panel', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      await ensureUserStarterShortcuts(userId);

      const sevenDaysAgo = new Date();
      sevenDaysAgo.setUTCHours(0, 0, 0, 0);
      sevenDaysAgo.setUTCDate(sevenDaysAgo.getUTCDate() - 6);

      const [
        [convCountRow],
        [msgCountRow],
        [userMsgCountRow],
        [memCountRow],
        itemRows,
        weeklyRows,
        recentActivityRows,
        shortcutRows,
        personalKey,
      ] = await Promise.all([
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(conversations)
          .where(eq(conversations.userId, userId)),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(messages)
          .where(eq(messages.userId, userId)),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(messages)
          .where(and(eq(messages.userId, userId), eq(messages.role, 'user'))),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(memories)
          .where(eq(memories.userId, userId)),
        db
          .select({ itemType: assistantItems.itemType, completed: assistantItems.completed })
          .from(assistantItems)
          .where(eq(assistantItems.userId, userId)),
        db
          .select({
            day: sql<string>`to_char(date_trunc('day', ${messages.createdAt}), 'YYYY-MM-DD')`,
            count: sql<number>`count(*)::int`,
          })
          .from(messages)
          .where(and(eq(messages.userId, userId), gte(messages.createdAt, sevenDaysAgo)))
          .groupBy(sql`date_trunc('day', ${messages.createdAt})`),
        db
          .select({
            id: userActivityLogs.id,
            action: userActivityLogs.action,
            deviceId: userActivityLogs.deviceId,
            ipAddress: userActivityLogs.ipAddress,
            createdAt: userActivityLogs.createdAt,
          })
          .from(userActivityLogs)
          .where(eq(userActivityLogs.userId, userId))
          .orderBy(desc(userActivityLogs.createdAt))
          .limit(15),
        db
          .select()
          .from(userShortcuts)
          .where(eq(userShortcuts.userId, userId))
          .orderBy(desc(userShortcuts.isPinned), desc(userShortcuts.usageCount), desc(userShortcuts.updatedAt)),
        getUserPersonalApiKeyStatus(userId),
      ]);

      const tasks = itemRows.filter((i) => i.itemType === 'task');
      const notes = itemRows.filter((i) => i.itemType === 'note');
      const reminders = itemRows.filter((i) => i.itemType === 'reminder');

      const dayCounts = new Map<string, number>();
      for (const r of weeklyRows) {
        dayCounts.set(r.day, Number(r.count) || 0);
      }

      const weeklyActivity: Array<{ date: string; label: string; messages: number }> = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date(sevenDaysAgo);
        d.setUTCDate(sevenDaysAgo.getUTCDate() + i);
        const iso = d.toISOString().slice(0, 10);
        const label = d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
        weeklyActivity.push({
          date: iso,
          label,
          messages: dayCounts.get(iso) || 0,
        });
      }

      res.json({
        stats: {
          totalConversations: convCountRow?.count || 0,
          totalMessages: msgCountRow?.count || 0,
          userMessagesCount: userMsgCountRow?.count || 0,
          memoriesCount: memCountRow?.count || 0,
          tasksTotal: tasks.length,
          tasksCompleted: tasks.filter((t) => t.completed).length,
          notesCount: notes.length,
          remindersCount: reminders.length,
        },
        weeklyActivity,
        recentActivity: recentActivityRows.map((a) => ({
          id: a.id,
          action: a.action,
          deviceId: a.deviceId,
          ipAddress: a.ipAddress,
          createdAt: a.createdAt.toISOString(),
        })),
        shortcuts: shortcutRows.map((s) => ({
          ...s,
          createdAt: s.createdAt.toISOString(),
          updatedAt: s.updatedAt.toISOString(),
        })),
        personalKey,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load User Panel.' });
    }
  });

  router.patch('/user/profile', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const displayName = String(req.body?.displayName || '').trim().slice(0, 80);
      if (!displayName) {
        return res.status(400).json({ error: 'Display name cannot be empty.' });
      }
      const [updated] = await db
        .update(users)
        .set({ displayName, updatedAt: new Date() })
        .where(eq(users.id, req.dbUser!.id))
        .returning();
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update profile.' });
    }
  });

  router.post('/user/shortcuts', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const b = req.body || {};
      const title = String(b.title || '').trim().slice(0, 80);
      const prompt = String(b.prompt || '').trim().slice(0, 1200);
      if (!title || !prompt) {
        return res.status(400).json({ error: 'Shortcut title and prompt are required.' });
      }
      const [created] = await db
        .insert(userShortcuts)
        .values({
          userId: req.dbUser!.id,
          title,
          prompt,
          category: String(b.category || 'Productivity').trim().slice(0, 40) || 'Productivity',
          useVoice: Boolean(b.useVoice),
          isPinned: Boolean(b.isPinned),
        })
        .returning();
      res.status(201).json(created);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to create shortcut.' });
    }
  });

  router.patch('/user/shortcuts/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const b = req.body || {};
      const patch: Partial<typeof userShortcuts.$inferInsert> = { updatedAt: new Date() };
      if (typeof b.title === 'string' && b.title.trim()) patch.title = b.title.trim().slice(0, 80);
      if (typeof b.prompt === 'string' && b.prompt.trim()) patch.prompt = b.prompt.trim().slice(0, 1200);
      if (typeof b.category === 'string' && b.category.trim()) patch.category = b.category.trim().slice(0, 40);
      if (typeof b.useVoice === 'boolean') patch.useVoice = b.useVoice;
      if (typeof b.isPinned === 'boolean') patch.isPinned = b.isPinned;
      if (b.incrementUsage === true) {
        patch.usageCount = sql`${userShortcuts.usageCount} + 1` as unknown as number;
      }

      const [updated] = await db
        .update(userShortcuts)
        .set(patch)
        .where(and(eq(userShortcuts.id, String(req.params.id)), eq(userShortcuts.userId, req.dbUser!.id)))
        .returning();
      if (!updated) return res.status(404).json({ error: 'Shortcut not found.' });
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update shortcut.' });
    }
  });

  router.delete('/user/shortcuts/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const [deleted] = await db
        .delete(userShortcuts)
        .where(and(eq(userShortcuts.id, String(req.params.id)), eq(userShortcuts.userId, req.dbUser!.id)))
        .returning();
      if (!deleted) return res.status(404).json({ error: 'Shortcut not found.' });
      res.json({ deleted: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to delete shortcut.' });
    }
  });

  router.get('/user/api-key', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const status = await getUserPersonalApiKeyStatus(req.dbUser!.id);
      res.json(status);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load API key status.' });
    }
  });

  router.post('/user/api-key', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const label = String(req.body?.label || 'Personal Gemini Key');
      const apiKey = String(req.body?.apiKey || '');
      const status = await saveUserPersonalApiKey(req.dbUser!.id, label, apiKey);
      res.json(status);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save API key.';
      res.status(msg.includes('disabled by the administrator') ? 403 : 400).json({ error: msg });
    }
  });

  router.patch('/user/api-key', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const isActive = Boolean(req.body?.isActive);
      const status = await toggleUserPersonalApiKey(req.dbUser!.id, isActive);
      res.json(status);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update API key.';
      res.status(msg.includes('disabled by the administrator') ? 403 : 400).json({ error: msg });
    }
  });

  router.delete('/user/api-key', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const status = await deleteUserPersonalApiKey(req.dbUser!.id);
      res.json(status);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to remove API key.' });
    }
  });

  return router;
}
