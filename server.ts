import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { WebSocketServer, type WebSocket } from 'ws';
import { and, desc, eq, ilike, lt, or, sql } from 'drizzle-orm';
import { Modality, type Content, type LiveServerMessage, type Part } from '@google/genai';
import { db, pool } from './src/db/index.ts';
import {
  assistantItems,
  conversations,
  deviceConnections,
  memories,
  messages,
  usageLogs,
  userPreferences,
} from './src/db/schema.ts';
import { adminAuth } from './src/lib/firebase-admin.ts';
import { getOrCreateUser, getUserPreferencesByUserId } from './src/db/users.ts';
import { isAdminEmail, isVerifiedOwnerAccount, requireAdmin, requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { createLicensingRouter } from './src/routes/licensingRoutes.ts';
import { createAdminApiKeyAndUserRouter } from './src/routes/adminApiKeyAndUserRoutes.ts';
import { createPublicApisRouter } from './src/routes/publicApisRoutes.ts';
import { createBrowserRouter } from './src/routes/browserRoutes.ts';
import { createVisionDeviceRouter } from './src/routes/visionDeviceRoutes.ts';
import { createV3InfraAndFounderRouter, publishDueScheduledAnnouncements } from './src/routes/v3InfraAndFounderRoutes.ts';
import { createArcadeRouter } from './src/routes/arcadeRoutes.ts';
import { createMultiAgentRouter } from './src/routes/multiAgentRoutes.ts';
import { createUltronRouter } from './src/routes/ultronRoutes.ts';
import { createDoctorRouter } from './src/routes/doctorRoutes.ts';
import { createResearchRouter } from './src/routes/researchRoutes.ts';
import { createSkydiveRouter } from './src/routes/skydiveRoutes.ts';
import { createAutoReplyRouter } from './src/routes/autoReplyRoutes.ts';
import { createNotificationIntelligenceRouter } from './src/routes/notificationIntelligenceRoutes.ts';
import { createPosterStudioRouter } from './src/routes/posterStudioRoutes.ts';
import { createLogoStudioRouter } from './src/routes/logoStudioRoutes.ts';
import { createVisualDesignRouter } from './src/routes/visualDesignRoutes.ts';
import { createAgenticRouter } from './src/routes/agenticRoutes.ts';
import { createVoiceStudioRouter } from './src/routes/voiceStudioRoutes.ts';
import { createMotionStudioRouter } from './src/routes/motionStudioRoutes.ts';
import { createAutoEditorRouter } from './src/routes/autoEditorRoutes.ts';
import {
  getMediaEngineDiagnostics,
  verifyMediaBinariesAtStartup,
} from './src/services/media/ffmpegBinaries.ts';
import { createCreativeCatalogRouter } from './src/routes/creativeCatalogRoutes.ts';
import { createTemplatePurchaseRouter } from './src/routes/templatePurchaseRoutes.ts';
import { createCaptionStudioRouter } from './src/routes/captionStudioRoutes.ts';
import { createEduHubRouter } from './src/routes/eduHubRoutes.ts';
import { createBooksRouter } from './src/routes/booksRoutes.ts';
import { createBooksV2Router } from './src/routes/booksV2Routes.ts';
import { bootstrapFaizaBooksData } from './src/services/books/bootstrap.ts';
import { startFaizaBooksScheduler } from './src/services/books/schedulerService.ts';
import { createAiOrchestratorRouter } from './src/routes/aiOrchestratorRoutes.ts';
import { executeOrchestratedStream } from './src/services/aiOrchestrator/orchestrator.ts';
import type { NormalizedAttachment, NormalizedMessage, NormalizedToolResult } from './src/types/aiOrchestrator.ts';
import {
  getLatestScreenshot,
  handleCompanionMessage,
  isCompanionConnected,
  registerCompanionSocket,
  registerUiSubscriber,
  unregisterCompanionSocket,
  unregisterUiSubscriber,
} from './src/services/skydive/skydiveBridge.ts';
import {
  authenticateCompanionToken,
  getUserSkydiveSettings,
  listUserCompanions,
  listUserSkydiveTasks,
  toPublicCompanion,
} from './src/services/skydive/skydiveStore.ts';
import {
  registerMultiAgentSocket,
  unregisterMultiAgentSocket,
} from './src/services/multiAgent/eventHub.ts';
import {
  registerAutoEditorSocket,
  unregisterAutoEditorSocket,
} from './src/services/autoEditor/eventHub.ts';
import { recoverStaleAutoEditorJobs } from './src/services/autoEditor/renderWorker.ts';
import { listUserMultiAgentRuns } from './src/services/multiAgent/persistence.ts';
import { attachArcadeMultiplayerWebSocket } from './src/services/gaming/multiplayerServer.ts';
import {
  authenticateAgentToken,
  registerAgentSocket,
  unregisterAgentSocket,
} from './src/services/deviceControlService.ts';
import { ensureCatalogSeeded } from './src/services/publicApisEngine.ts';
import {
  DEVICE_LOCKED_MESSAGE,
  ensurePlansAndAdminSeeded,
  ensureUserProfile,
  getUserNotifications,
  resolveUserEntitlement,
  verifyRequestDevice,
} from './src/services/licensing/licenseEngine.ts';
import {
  DEFAULT_CHAT_MODEL,
  createGeminiBetaClientForKey,
  createGeminiClientForKey,
  getGeminiBetaClient,
  getLiveVoiceFallbackChain,
  getTextFallbackChain,
  getTtsFallbackChain,
  isGeminiConfigured,
  isModelKnownUnsupported,
  isModelNotFoundError,
  isTransientModelFallbackError,
  markModelUnsupported,
  resolveChatModel,
  resolveThinkingConfig,
  runWithGeminiFailover,
  sanitizeGeminiError,
  TRANSCRIBE_MODEL,
  TTS_MODEL,
  withRetryAndTimeout,
} from './src/services/gemini/serverClient.ts';
import {
  classifyGeminiError,
  getFeatureFlagsConfig,
  getModelInfrastructureConfig,
  getSavageEngineAdminConfig,
  recordFailoverEvent,
  recordManagedKeyUsage,
  refreshApiKeyCache,
  resolveGeminiKeyCandidates,
} from './src/services/gemini/apiKeyManager.ts';
import { hydrateRuntimeSecretsVault } from './src/services/admin/runtimeSecretsVault.ts';
import { buildFaizaSystemPrompt } from './src/services/gemini/promptBuilder.ts';
import {
  SAVAGE_15_STYLES,
  detectSavageSafetyContext,
  extractStreamingSavageReply,
  mapFaizaEmotionToEmotionSignal,
  normalizeSavageStyle,
  parseSavageStructuredResponse,
  resolveFaizaEmotion,
} from './src/services/savage/savageEngine.ts';
import {
  filterMemoriesForMode,
  resolveStrictPersonalityMode,
  sanitizeGirlfriendReplyText,
  sanitizeGirlfriendUltraPayload,
} from './src/services/girlfriend/modeIsolation.ts';
import {
  buildGirlfriendModeVoiceStyleHint,
  generateGirlfriendResponse,
} from './src/services/girlfriend/girlfriendEngine.ts';
import { ensureFounderBrainSeeded, getActiveFounderBrainContext } from './src/services/founder/founderBrainService.ts';
import { executeFaizaTool, faizaFunctionDeclarations } from './src/services/gemini/tools.ts';
import { extractAndPersistMemories, selectRelevantMemories } from './src/services/gemini/memoryExtractor.ts';
import { analyzeEmotionalContext } from './src/services/gemini/emotionAnalyzer.ts';
import { selectModelRoute } from './src/services/gemini/modelRouter.ts';
import { buildDailyBriefing, generateProactiveSuggestions } from './src/services/gemini/proactiveEngine.ts';
import { searchYouTubeVideos } from './src/services/youtubeSearch.ts';
import type {
  AssistantItem,
  BusinessProfileContext,
  ChatAttachment,
  CompanionContextPayload,
  CompanionMoodId,
  CompanionPersonalityId,
  GroundingSource,
  MadhhabPreference,
  MemoryItem,
  SavageComebackOption,
  SavageComebackVibe,
  SavageExpression,
  SavageRoastIntensity,
  SavageRoastStyle,
  ToolExecutionRecord,
  UserPreferences,
} from './src/types/faiza.ts';

const APP_VERSION = '2.1.0';
const PORT = Number(process.env.PORT || 3000);

const rateLimitMap = new Map<string, number[]>();
function checkRateLimit(key: string, maxRequests = 40, windowMs = 60_000): boolean {
  const now = Date.now();
  if (rateLimitMap.size > 4000) {
    for (const [k, ts] of rateLimitMap.entries()) {
      if (ts.every((t) => now - t >= windowMs)) {
        rateLimitMap.delete(k);
      }
    }
  }
  const timestamps = (rateLimitMap.get(key) || []).filter((t) => now - t < windowMs);
  if (timestamps.length >= maxRequests) {
    rateLimitMap.set(key, timestamps);
    return false;
  }
  timestamps.push(now);
  rateLimitMap.set(key, timestamps);
  return true;
}

async function runTextModelChain(
  userId: number,
  preferredModel: string,
  exec: (ai: ReturnType<typeof createGeminiClientForKey>, model: string) => Promise<{ text?: string | null }>
): Promise<{ result: { text?: string | null }; model: string }> {
  const chain = getTextFallbackChain(preferredModel);
  return runWithGeminiFailover(userId, async ({ ai }) => {
    let lastErr: unknown = null;
    for (const candidate of chain) {
      try {
        const result = await withRetryAndTimeout(() => exec(ai, candidate), {
          timeoutMs: 25000,
          maxRetries: 1,
        });
        return { result, model: candidate };
      } catch (err) {
        lastErr = err;
        if (isModelNotFoundError(err)) {
          markModelUnsupported(candidate);
          continue;
        }
        if (isTransientModelFallbackError(err)) {
          continue;
        }
        throw err;
      }
    }
    throw lastErr || new Error('No Gemini text model available.');
  });
}

async function maybeRefreshConversationSummary(conversationId: string, userId: number) {
  try {
    const { candidates } = await resolveGeminiKeyCandidates(userId);
    if (candidates.length === 0) return;
    const allMsgs = await db
      .select({ role: messages.role, content: messages.content })
      .from(messages)
      .where(and(eq(messages.conversationId, conversationId), eq(messages.userId, userId)))
      .orderBy(desc(messages.createdAt))
      .limit(40);

    // Summarize older messages once conversation exceeds 16 turns (leaving recent 14 verbatim)
    if (allMsgs.length <= 16) return;
    const olderSlice = allMsgs.slice(14).reverse();
    const transcript = olderSlice
      .map((m) => `${m.role === 'user' ? 'User' : 'FAIZA'}: ${m.content.slice(0, 350)}`)
      .join('\n');

    const { result: resp } = await runTextModelChain(userId, 'gemini-3.5-flash-lite', (ai, model) =>
      ai.models.generateContent({
        model,
        contents: `Summarize the key topics, decisions, user preferences, and unresolved context from these earlier messages in 3-5 concise bullet points so FAIZA keeps full continuity:\n\n${transcript}`,
        config: { thinkingConfig: resolveThinkingConfig(model, 'MINIMAL') },
      })
    );
    const summaryText = (resp.text || '').trim().slice(0, 1800);
    if (summaryText) {
      await db
        .update(conversations)
        .set({ summary: summaryText })
        .where(and(eq(conversations.id, conversationId), eq(conversations.userId, userId)));
    }
  } catch (err) {
    console.error('Background conversation summarization skipped:', err);
  }
}

async function logUsage(params: {
  userId?: number | null;
  keyId?: string | null;
  keyLabel?: string | null;
  model: string;
  endpoint: string;
  status: 'success' | 'error';
  latencyMs: number;
  errorMessage?: string | null;
}) {
  try {
    await db.insert(usageLogs).values({
      userId: params.userId ?? null,
      keyId: params.keyId ?? null,
      keyLabel: params.keyLabel ?? null,
      model: params.model,
      endpoint: params.endpoint,
      status: params.status,
      latencyMs: Math.round(params.latencyMs),
      errorMessage: params.errorMessage ? params.errorMessage.slice(0, 300) : null,
    });
  } catch (err) {
    console.error('Failed to log usage:', err);
  }
}

async function startServer() {
  const app = express();
  const allowedProductionOrigins = new Set<string>(['https://faizaai.ai.studio']);
  const normalizeEnvOrigin = (raw?: string | null) => {
    if (!raw) return;
    try {
      const parsed = new URL(raw.trim());
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        allowedProductionOrigins.add(parsed.origin);
      }
    } catch {
      // ignore invalid origin env entry
    }
  };
  normalizeEnvOrigin(process.env.APP_URL);
  if (process.env.ALLOWED_ORIGINS) {
    for (const item of process.env.ALLOWED_ORIGINS.split(',')) {
      normalizeEnvOrigin(item);
    }
  }

  app.use((req, res, next) => {
    const origin = req.headers.origin;
    const isAllowedOrigin = Boolean(
      origin &&
        (origin === 'https://localhost' ||
          origin === 'http://localhost' ||
          origin === 'capacitor://localhost' ||
          origin === 'ionic://localhost' ||
          origin.startsWith('https://localhost:') ||
          origin.startsWith('http://localhost:') ||
          origin.startsWith('http://127.0.0.1:') ||
          allowedProductionOrigins.has(origin))
    );
    if (isAllowedOrigin && origin) {
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Authorization,Content-Type,X-Device-Id,X-Device-Proof,X-Gmail-Access-Token,X-Requested-With,Range,X-Upload-Id,X-Chunk-Index'
      );
      res.setHeader(
        'Access-Control-Expose-Headers',
        'Content-Disposition,Content-Length,Content-Range,Accept-Ranges'
      );
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
    }
    next();
  });
  app.use(express.json({ limit: '15mb' }));

  const ensureSchemaColumns = async () => {
    try {
      const [colRes, tblRes, idxRes] = await Promise.all([
        pool.query<{ table_name: string; column_name: string }>(
          `SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = 'public'`
        ),
        pool.query<{ tablename: string }>(
          `SELECT tablename FROM pg_tables WHERE schemaname = 'public'`
        ),
        pool.query<{ indexname: string }>(
          `SELECT indexname FROM pg_indexes WHERE schemaname = 'public'`
        ),
      ]);

      const existingCols = new Set(colRes.rows.map((r) => `${r.table_name}.${r.column_name}`));
      const existingTables = new Set(tblRes.rows.map((r) => r.tablename));
      const existingIndexes = new Set(idxRes.rows.map((r) => r.indexname));

      const missingDdl: string[] = [];
      const needColumn = (table: string, column: string, stmt: string) => {
        if (!existingCols.has(`${table}.${column}`)) missingDdl.push(stmt);
      };
      const needTable = (table: string, stmt: string) => {
        if (!existingTables.has(table)) missingDdl.push(stmt);
      };
      const needIndex = (indexName: string, stmt: string) => {
        if (!existingIndexes.has(indexName)) missingDdl.push(stmt);
      };

      needColumn('user_preferences', 'sleep_timeout_sec', `ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS sleep_timeout_sec INTEGER NOT NULL DEFAULT 45`);
      needColumn('user_preferences', 'wake_touch_enabled', `ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS wake_touch_enabled BOOLEAN NOT NULL DEFAULT true`);
      needColumn('user_preferences', 'wake_voice_enabled', `ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS wake_voice_enabled BOOLEAN NOT NULL DEFAULT true`);
      needColumn('user_preferences', 'floating_side', `ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS floating_side TEXT NOT NULL DEFAULT 'right'`);
      needColumn('user_preferences', 'floating_y_ratio', `ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS floating_y_ratio TEXT NOT NULL DEFAULT '0.78'`);
      needColumn('user_preferences', 'floating_compact_mode', `ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS floating_compact_mode BOOLEAN NOT NULL DEFAULT false`);
      needColumn('user_preferences', 'focus_mode', `ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS focus_mode BOOLEAN NOT NULL DEFAULT false`);
      needColumn('user_preferences', 'proactive_frequency', `ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS proactive_frequency TEXT NOT NULL DEFAULT 'Balanced'`);
      needColumn('user_preferences', 'proactive_quiet_start', `ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS proactive_quiet_start TEXT NOT NULL DEFAULT '23:00'`);
      needColumn('user_preferences', 'proactive_quiet_end', `ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS proactive_quiet_end TEXT NOT NULL DEFAULT '07:00'`);
      needColumn('user_preferences', 'emotion_engine_enabled', `ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS emotion_engine_enabled BOOLEAN NOT NULL DEFAULT true`);
      needColumn('user_preferences', 'battery_optimization_mode', `ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS battery_optimization_mode TEXT NOT NULL DEFAULT 'Auto'`);
      needColumn('user_preferences', 'font_size', `ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS font_size TEXT NOT NULL DEFAULT 'medium'`);
      needColumn('user_preferences', 'reduced_motion', `ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS reduced_motion BOOLEAN NOT NULL DEFAULT false`);
      needColumn('user_preferences', 'haptic_feedback', `ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS haptic_feedback BOOLEAN NOT NULL DEFAULT true`);
      needColumn('user_preferences', 'notifications_enabled', `ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS notifications_enabled BOOLEAN NOT NULL DEFAULT true`);
      needColumn('user_preferences', 'savage_mode_enabled', `ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS savage_mode_enabled BOOLEAN NOT NULL DEFAULT true`);
      needColumn('user_preferences', 'savage_intensity', `ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS savage_intensity INTEGER NOT NULL DEFAULT 3`);
      needColumn('user_preferences', 'savage_style', `ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS savage_style TEXT NOT NULL DEFAULT 'Auto'`);
      needColumn('user_preferences', 'savage_voice_personality', `ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS savage_voice_personality TEXT NOT NULL DEFAULT 'Savage Queen'`);
      needColumn('user_preferences', 'savage_animation_enabled', `ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS savage_animation_enabled BOOLEAN NOT NULL DEFAULT true`);
      needColumn('user_preferences', 'savage_auto_expression', `ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS savage_auto_expression BOOLEAN NOT NULL DEFAULT true`);
      needColumn('user_preferences', 'savage_comedy_memory', `ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS savage_comedy_memory BOOLEAN NOT NULL DEFAULT true`);
      needColumn('user_preferences', 'savage_profanity_enabled', `ALTER TABLE user_preferences ADD COLUMN IF NOT EXISTS savage_profanity_enabled BOOLEAN NOT NULL DEFAULT false`);

      needColumn('conversations', 'is_archived', `ALTER TABLE conversations ADD COLUMN IF NOT EXISTS is_archived BOOLEAN NOT NULL DEFAULT false`);
      needColumn('usage_logs', 'key_id', `ALTER TABLE usage_logs ADD COLUMN IF NOT EXISTS key_id UUID`);
      needColumn('usage_logs', 'key_label', `ALTER TABLE usage_logs ADD COLUMN IF NOT EXISTS key_label TEXT`);
      needIndex('usage_logs_key_id_idx', `CREATE INDEX IF NOT EXISTS usage_logs_key_id_idx ON usage_logs (key_id)`);

      needColumn('managed_api_keys', 'success_count', `ALTER TABLE managed_api_keys ADD COLUMN IF NOT EXISTS success_count INTEGER NOT NULL DEFAULT 0`);
      needColumn('managed_api_keys', 'failover_count', `ALTER TABLE managed_api_keys ADD COLUMN IF NOT EXISTS failover_count INTEGER NOT NULL DEFAULT 0`);
      needColumn('managed_api_keys', 'max_retries', `ALTER TABLE managed_api_keys ADD COLUMN IF NOT EXISTS max_retries INTEGER NOT NULL DEFAULT 2`);
      needColumn('managed_api_keys', 'avg_latency_ms', `ALTER TABLE managed_api_keys ADD COLUMN IF NOT EXISTS avg_latency_ms INTEGER NOT NULL DEFAULT 0`);
      needColumn('managed_api_keys', 'health_status', `ALTER TABLE managed_api_keys ADD COLUMN IF NOT EXISTS health_status TEXT NOT NULL DEFAULT 'HEALTHY'`);
      needColumn('managed_api_keys', 'cooldown_until', `ALTER TABLE managed_api_keys ADD COLUMN IF NOT EXISTS cooldown_until TIMESTAMP`);
      needColumn('managed_api_keys', 'last_success_at', `ALTER TABLE managed_api_keys ADD COLUMN IF NOT EXISTS last_success_at TIMESTAMP`);
      needColumn('managed_api_keys', 'last_failure_at', `ALTER TABLE managed_api_keys ADD COLUMN IF NOT EXISTS last_failure_at TIMESTAMP`);
      needColumn('managed_api_keys', 'last_http_status', `ALTER TABLE managed_api_keys ADD COLUMN IF NOT EXISTS last_http_status INTEGER`);

      needColumn('assistant_items', 'repeat_rule', `ALTER TABLE assistant_items ADD COLUMN IF NOT EXISTS repeat_rule TEXT NOT NULL DEFAULT 'none'`);
      needColumn('assistant_items', 'snoozed_until', `ALTER TABLE assistant_items ADD COLUMN IF NOT EXISTS snoozed_until TEXT`);

      needTable(
        'message_feedback',
        `CREATE TABLE IF NOT EXISTS message_feedback (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          message_id UUID NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
          conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          rating TEXT NOT NULL,
          reason TEXT,
          created_at TIMESTAMP NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMP NOT NULL DEFAULT NOW()
        )`
      );
      needIndex('message_feedback_msg_user_uidx', `CREATE UNIQUE INDEX IF NOT EXISTS message_feedback_msg_user_uidx ON message_feedback (message_id, user_id)`);
      needIndex('message_feedback_conv_idx', `CREATE INDEX IF NOT EXISTS message_feedback_conv_idx ON message_feedback (conversation_id)`);

      needTable(
        'api_failover_logs',
        `CREATE TABLE IF NOT EXISTS api_failover_logs (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
          from_key_id UUID,
          from_key_label TEXT,
          to_key_id UUID,
          to_key_label TEXT,
          model TEXT NOT NULL DEFAULT '',
          endpoint TEXT NOT NULL DEFAULT '',
          http_status INTEGER,
          reason TEXT NOT NULL DEFAULT '',
          latency_ms INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMP NOT NULL DEFAULT NOW()
        )`
      );
      needIndex('api_failover_logs_created_at_idx', `CREATE INDEX IF NOT EXISTS api_failover_logs_created_at_idx ON api_failover_logs (created_at)`);
      needIndex('api_failover_logs_from_key_idx', `CREATE INDEX IF NOT EXISTS api_failover_logs_from_key_idx ON api_failover_logs (from_key_id)`);

      needTable(
        'system_announcements',
        `CREATE TABLE IF NOT EXISTS system_announcements (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          title TEXT NOT NULL,
          message TEXT NOT NULL,
          category TEXT NOT NULL DEFAULT 'ANNOUNCEMENT',
          scope TEXT NOT NULL DEFAULT 'ALL',
          target_plan_code TEXT,
          status TEXT NOT NULL DEFAULT 'DRAFT',
          scheduled_at TIMESTAMP,
          published_at TIMESTAMP,
          created_by_admin_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
          created_at TIMESTAMP NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMP NOT NULL DEFAULT NOW()
        )`
      );
      needIndex('system_announcements_status_idx', `CREATE INDEX IF NOT EXISTS system_announcements_status_idx ON system_announcements (status)`);
      needIndex('system_announcements_created_at_idx', `CREATE INDEX IF NOT EXISTS system_announcements_created_at_idx ON system_announcements (created_at)`);

      needTable(
        'founder_profiles',
        `CREATE TABLE IF NOT EXISTS founder_profiles (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          owner_email TEXT NOT NULL UNIQUE,
          full_name TEXT NOT NULL DEFAULT 'Faisal Ahmed',
          role_title TEXT NOT NULL DEFAULT 'Creator & Founder of FAIZA AI',
          bio TEXT NOT NULL DEFAULT '',
          primary_language TEXT NOT NULL DEFAULT 'Bengali',
          secondary_language TEXT NOT NULL DEFAULT 'English & Banglish',
          working_style TEXT NOT NULL DEFAULT '',
          communication_prefs TEXT NOT NULL DEFAULT '',
          updated_at TIMESTAMP NOT NULL DEFAULT NOW()
        )`
      );

      needTable(
        'founder_memories',
        `CREATE TABLE IF NOT EXISTS founder_memories (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          category TEXT NOT NULL DEFAULT 'PROJECT',
          title TEXT NOT NULL,
          content TEXT NOT NULL,
          project_key TEXT,
          source TEXT NOT NULL DEFAULT 'MANUAL',
          confidence INTEGER NOT NULL DEFAULT 100,
          approved BOOLEAN NOT NULL DEFAULT true,
          is_enabled BOOLEAN NOT NULL DEFAULT true,
          created_at TIMESTAMP NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMP NOT NULL DEFAULT NOW()
        )`
      );
      needIndex('founder_memories_category_idx', `CREATE INDEX IF NOT EXISTS founder_memories_category_idx ON founder_memories (category)`);
      needIndex('founder_memories_enabled_idx', `CREATE INDEX IF NOT EXISTS founder_memories_enabled_idx ON founder_memories (is_enabled)`);

      needTable(
        'arcade_player_profiles',
        `CREATE TABLE IF NOT EXISTS arcade_player_profiles (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
          username TEXT NOT NULL,
          avatar_url TEXT,
          xp INTEGER NOT NULL DEFAULT 0,
          level INTEGER NOT NULL DEFAULT 1,
          faiza_coins INTEGER NOT NULL DEFAULT 0,
          total_games_played INTEGER NOT NULL DEFAULT 0,
          total_wins INTEGER NOT NULL DEFAULT 0,
          multiplayer_matches INTEGER NOT NULL DEFAULT 0,
          multiplayer_wins INTEGER NOT NULL DEFAULT 0,
          total_score INTEGER NOT NULL DEFAULT 0,
          achievement_points INTEGER NOT NULL DEFAULT 0,
          favorite_game_id TEXT,
          played_games_json JSONB NOT NULL DEFAULT '[]'::jsonb,
          daily_streak INTEGER NOT NULL DEFAULT 0,
          longest_streak INTEGER NOT NULL DEFAULT 0,
          last_challenge_completed_date TEXT,
          daily_challenges_completed_count INTEGER NOT NULL DEFAULT 0,
          companion_enabled BOOLEAN NOT NULL DEFAULT true,
          companion_frequency TEXT NOT NULL DEFAULT 'normal',
          companion_language TEXT NOT NULL DEFAULT 'Auto',
          created_at TIMESTAMP NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMP NOT NULL DEFAULT NOW()
        )`
      );
      needIndex('arcade_profiles_total_score_idx', `CREATE INDEX IF NOT EXISTS arcade_profiles_total_score_idx ON arcade_player_profiles (total_score)`);
      needIndex('arcade_profiles_xp_idx', `CREATE INDEX IF NOT EXISTS arcade_profiles_xp_idx ON arcade_player_profiles (xp)`);

      needTable(
        'arcade_game_sessions',
        `CREATE TABLE IF NOT EXISTS arcade_game_sessions (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          session_token_hash TEXT NOT NULL UNIQUE,
          game_id TEXT NOT NULL,
          difficulty TEXT NOT NULL DEFAULT 'normal',
          mode TEXT NOT NULL DEFAULT 'solo',
          started_at TIMESTAMP NOT NULL DEFAULT NOW(),
          expires_at TIMESTAMP NOT NULL,
          submitted_at TIMESTAMP,
          submitted_score INTEGER,
          is_completed BOOLEAN NOT NULL DEFAULT false
        )`
      );
      needIndex('arcade_sessions_user_id_idx', `CREATE INDEX IF NOT EXISTS arcade_sessions_user_id_idx ON arcade_game_sessions (user_id)`);
      needIndex('arcade_sessions_started_at_idx', `CREATE INDEX IF NOT EXISTS arcade_sessions_started_at_idx ON arcade_game_sessions (started_at)`);

      needTable(
        'arcade_score_entries',
        `CREATE TABLE IF NOT EXISTS arcade_score_entries (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          session_id UUID UNIQUE REFERENCES arcade_game_sessions(id) ON DELETE SET NULL,
          game_id TEXT NOT NULL,
          difficulty TEXT NOT NULL DEFAULT 'normal',
          score INTEGER NOT NULL DEFAULT 0,
          won BOOLEAN NOT NULL DEFAULT false,
          perfect_run BOOLEAN NOT NULL DEFAULT false,
          duration_sec INTEGER NOT NULL DEFAULT 0,
          lives_remaining INTEGER,
          levels_cleared INTEGER NOT NULL DEFAULT 0,
          source TEXT NOT NULL DEFAULT 'solo',
          created_at TIMESTAMP NOT NULL DEFAULT NOW()
        )`
      );
      needIndex('arcade_scores_user_id_idx', `CREATE INDEX IF NOT EXISTS arcade_scores_user_id_idx ON arcade_score_entries (user_id)`);
      needIndex('arcade_scores_game_id_idx', `CREATE INDEX IF NOT EXISTS arcade_scores_game_id_idx ON arcade_score_entries (game_id)`);
      needIndex('arcade_scores_created_at_idx', `CREATE INDEX IF NOT EXISTS arcade_scores_created_at_idx ON arcade_score_entries (created_at)`);
      needIndex('arcade_scores_score_idx', `CREATE INDEX IF NOT EXISTS arcade_scores_score_idx ON arcade_score_entries (score)`);

      needTable(
        'arcade_user_achievements',
        `CREATE TABLE IF NOT EXISTS arcade_user_achievements (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          achievement_key TEXT NOT NULL,
          progress INTEGER NOT NULL DEFAULT 0,
          target INTEGER NOT NULL DEFAULT 1,
          unlocked BOOLEAN NOT NULL DEFAULT false,
          unlocked_at TIMESTAMP,
          xp_rewarded INTEGER NOT NULL DEFAULT 0,
          coins_rewarded INTEGER NOT NULL DEFAULT 0
        )`
      );
      needIndex('arcade_user_achievements_user_key_uidx', `CREATE UNIQUE INDEX IF NOT EXISTS arcade_user_achievements_user_key_uidx ON arcade_user_achievements (user_id, achievement_key)`);
      needIndex('arcade_user_achievements_user_id_idx', `CREATE INDEX IF NOT EXISTS arcade_user_achievements_user_id_idx ON arcade_user_achievements (user_id)`);

      needTable(
        'arcade_daily_challenge_completions',
        `CREATE TABLE IF NOT EXISTS arcade_daily_challenge_completions (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          challenge_date TEXT NOT NULL,
          challenge_key TEXT NOT NULL,
          title TEXT NOT NULL,
          difficulty TEXT NOT NULL DEFAULT 'normal',
          progress INTEGER NOT NULL DEFAULT 0,
          target INTEGER NOT NULL DEFAULT 1,
          completed BOOLEAN NOT NULL DEFAULT false,
          completed_at TIMESTAMP,
          reward_claimed BOOLEAN NOT NULL DEFAULT false,
          xp_reward INTEGER NOT NULL DEFAULT 0,
          coins_reward INTEGER NOT NULL DEFAULT 0
        )`
      );
      needIndex('arcade_daily_user_date_key_uidx', `CREATE UNIQUE INDEX IF NOT EXISTS arcade_daily_user_date_key_uidx ON arcade_daily_challenge_completions (user_id, challenge_date, challenge_key)`);
      needIndex('arcade_daily_user_id_idx', `CREATE INDEX IF NOT EXISTS arcade_daily_user_id_idx ON arcade_daily_challenge_completions (user_id)`);
      needIndex('arcade_daily_date_idx', `CREATE INDEX IF NOT EXISTS arcade_daily_date_idx ON arcade_daily_challenge_completions (challenge_date)`);

      needTable(
        'arcade_multiplayer_matches',
        `CREATE TABLE IF NOT EXISTS arcade_multiplayer_matches (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          room_code TEXT NOT NULL,
          game_id TEXT NOT NULL,
          host_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          guest_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
          winner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
          is_draw BOOLEAN NOT NULL DEFAULT false,
          host_score INTEGER NOT NULL DEFAULT 0,
          guest_score INTEGER NOT NULL DEFAULT 0,
          duration_sec INTEGER NOT NULL DEFAULT 0,
          ended_reason TEXT NOT NULL DEFAULT 'normal',
          created_at TIMESTAMP NOT NULL DEFAULT NOW()
        )`
      );
      needIndex('arcade_mp_host_idx', `CREATE INDEX IF NOT EXISTS arcade_mp_host_idx ON arcade_multiplayer_matches (host_user_id)`);
      needIndex('arcade_mp_guest_idx', `CREATE INDEX IF NOT EXISTS arcade_mp_guest_idx ON arcade_multiplayer_matches (guest_user_id)`);
      needIndex('arcade_mp_created_at_idx', `CREATE INDEX IF NOT EXISTS arcade_mp_created_at_idx ON arcade_multiplayer_matches (created_at)`);

      needTable(
        'mascot_logo_projects',
        `CREATE TABLE IF NOT EXISTS mascot_logo_projects (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          title TEXT NOT NULL,
          logo_category TEXT NOT NULL DEFAULT 'esports-gaming',
          style_category TEXT NOT NULL DEFAULT 'neon-anime-esports',
          source_type TEXT NOT NULL DEFAULT 'generated',
          is_favorite BOOLEAN NOT NULL DEFAULT false,
          thumbnail_data_url TEXT,
          provider_used TEXT,
          model_used TEXT,
          document_json JSONB NOT NULL,
          config_json JSONB,
          created_at TIMESTAMP NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMP NOT NULL DEFAULT NOW()
        )`
      );
      needIndex('mascot_logo_projects_user_id_idx', `CREATE INDEX IF NOT EXISTS mascot_logo_projects_user_id_idx ON mascot_logo_projects (user_id)`);
      needIndex('mascot_logo_projects_fav_idx', `CREATE INDEX IF NOT EXISTS mascot_logo_projects_fav_idx ON mascot_logo_projects (is_favorite)`);
      needIndex('mascot_logo_projects_updated_at_idx', `CREATE INDEX IF NOT EXISTS mascot_logo_projects_updated_at_idx ON mascot_logo_projects (updated_at)`);

      needTable(
        'design_references',
        `CREATE TABLE IF NOT EXISTS design_references (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          title TEXT NOT NULL,
          family_id TEXT NOT NULL DEFAULT 'ban-marketing',
          image_data_url TEXT NOT NULL,
          tags_json JSONB NOT NULL DEFAULT '[]'::jsonb,
          summary TEXT NOT NULL DEFAULT '',
          profile_json JSONB NOT NULL,
          is_favorite BOOLEAN NOT NULL DEFAULT false,
          created_at TIMESTAMP NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMP NOT NULL DEFAULT NOW()
        )`
      );
      needIndex('design_references_user_id_idx', `CREATE INDEX IF NOT EXISTS design_references_user_id_idx ON design_references (user_id)`);
      needIndex('design_references_family_idx', `CREATE INDEX IF NOT EXISTS design_references_family_idx ON design_references (family_id)`);
      needIndex('design_references_fav_idx', `CREATE INDEX IF NOT EXISTS design_references_fav_idx ON design_references (is_favorite)`);
      needIndex('design_references_created_at_idx', `CREATE INDEX IF NOT EXISTS design_references_created_at_idx ON design_references (created_at)`);

      needTable(
        'agentic_tasks',
        `CREATE TABLE IF NOT EXISTS agentic_tasks (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          objective TEXT NOT NULL,
          complexity TEXT NOT NULL DEFAULT 'COMPLEX',
          domain TEXT NOT NULL DEFAULT 'GENERAL',
          status TEXT NOT NULL DEFAULT 'IDLE',
          current_phase TEXT NOT NULL DEFAULT 'IDLE',
          current_step_index INTEGER NOT NULL DEFAULT 0,
          total_steps INTEGER NOT NULL DEFAULT 0,
          completed_steps INTEGER NOT NULL DEFAULT 0,
          failed_steps INTEGER NOT NULL DEFAULT 0,
          blocked_steps INTEGER NOT NULL DEFAULT 0,
          unverified_steps INTEGER NOT NULL DEFAULT 0,
          retry_count INTEGER NOT NULL DEFAULT 0,
          token_budget INTEGER NOT NULL DEFAULT 120000,
          tokens_used INTEGER NOT NULL DEFAULT 0,
          prompt_tokens INTEGER NOT NULL DEFAULT 0,
          completion_tokens INTEGER NOT NULL DEFAULT 0,
          estimated_cost_usd TEXT NOT NULL DEFAULT '0',
          max_steps INTEGER NOT NULL DEFAULT 40,
          max_runtime_sec INTEGER NOT NULL DEFAULT 300,
          retry_budget INTEGER NOT NULL DEFAULT 12,
          provider_used TEXT NOT NULL DEFAULT 'deepseek',
          model_used TEXT NOT NULL DEFAULT 'deepseek-chat',
          allow_fallback BOOLEAN NOT NULL DEFAULT true,
          pending_approval_step_id UUID,
          plan_summary TEXT,
          checkpoint_json JSONB,
          context_summary TEXT,
          final_report_md TEXT,
          findings_json JSONB NOT NULL DEFAULT '[]'::jsonb,
          recommendations_json JSONB NOT NULL DEFAULT '[]'::jsonb,
          limitations_json JSONB NOT NULL DEFAULT '[]'::jsonb,
          sources_json JSONB NOT NULL DEFAULT '[]'::jsonb,
          error_message TEXT,
          started_at TIMESTAMP,
          completed_at TIMESTAMP,
          created_at TIMESTAMP NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMP NOT NULL DEFAULT NOW()
        )`
      );
      needIndex('agentic_tasks_user_id_idx', `CREATE INDEX IF NOT EXISTS agentic_tasks_user_id_idx ON agentic_tasks (user_id)`);
      needIndex('agentic_tasks_status_idx', `CREATE INDEX IF NOT EXISTS agentic_tasks_status_idx ON agentic_tasks (status)`);
      needIndex('agentic_tasks_created_at_idx', `CREATE INDEX IF NOT EXISTS agentic_tasks_created_at_idx ON agentic_tasks (created_at)`);

      needTable(
        'agentic_steps',
        `CREATE TABLE IF NOT EXISTS agentic_steps (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          task_id UUID NOT NULL REFERENCES agentic_tasks(id) ON DELETE CASCADE,
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          step_index INTEGER NOT NULL,
          title TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          objective TEXT NOT NULL DEFAULT '',
          tool_name TEXT NOT NULL,
          input_params JSONB NOT NULL DEFAULT '{}'::jsonb,
          expected_result TEXT NOT NULL DEFAULT '',
          risk_level TEXT NOT NULL DEFAULT 'LOW',
          requires_approval BOOLEAN NOT NULL DEFAULT false,
          verification_method TEXT NOT NULL DEFAULT '',
          retry_policy JSONB NOT NULL,
          dependencies JSONB NOT NULL DEFAULT '[]'::jsonb,
          status TEXT NOT NULL DEFAULT 'PENDING',
          attempts INTEGER NOT NULL DEFAULT 0,
          duration_ms INTEGER NOT NULL DEFAULT 0,
          output_json JSONB,
          verification_status TEXT NOT NULL DEFAULT 'PENDING',
          verification_summary TEXT,
          recovery_note TEXT,
          error_message TEXT,
          approved_at TIMESTAMP,
          rejected_at TIMESTAMP,
          started_at TIMESTAMP,
          completed_at TIMESTAMP,
          created_at TIMESTAMP NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMP NOT NULL DEFAULT NOW()
        )`
      );
      needIndex('agentic_steps_task_id_idx', `CREATE INDEX IF NOT EXISTS agentic_steps_task_id_idx ON agentic_steps (task_id)`);
      needIndex('agentic_steps_user_id_idx', `CREATE INDEX IF NOT EXISTS agentic_steps_user_id_idx ON agentic_steps (user_id)`);
      needIndex('agentic_steps_task_idx_uidx', `CREATE UNIQUE INDEX IF NOT EXISTS agentic_steps_task_idx_uidx ON agentic_steps (task_id, step_index)`);

      needTable(
        'agentic_logs',
        `CREATE TABLE IF NOT EXISTS agentic_logs (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          task_id UUID NOT NULL REFERENCES agentic_tasks(id) ON DELETE CASCADE,
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          step_index INTEGER,
          phase TEXT NOT NULL DEFAULT 'IDLE',
          level TEXT NOT NULL DEFAULT 'INFO',
          message TEXT NOT NULL,
          metadata_json JSONB,
          created_at TIMESTAMP NOT NULL DEFAULT NOW()
        )`
      );
      needIndex('agentic_logs_task_id_idx', `CREATE INDEX IF NOT EXISTS agentic_logs_task_id_idx ON agentic_logs (task_id)`);
      needIndex('agentic_logs_created_at_idx', `CREATE INDEX IF NOT EXISTS agentic_logs_created_at_idx ON agentic_logs (created_at)`);

      needTable(
        'voice_studio_projects',
        `CREATE TABLE IF NOT EXISTS voice_studio_projects (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          title TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'uploaded',
          stage_label TEXT NOT NULL DEFAULT 'Ready to transcribe',
          progress_pct INTEGER NOT NULL DEFAULT 0,
          chunks_total INTEGER NOT NULL DEFAULT 0,
          chunks_done INTEGER NOT NULL DEFAULT 0,
          source_language TEXT NOT NULL DEFAULT 'auto',
          detected_language TEXT,
          stt_provider_requested TEXT NOT NULL DEFAULT 'auto',
          stt_provider_used TEXT,
          remove_filler_words BOOLEAN NOT NULL DEFAULT false,
          enable_diarization BOOLEAN NOT NULL DEFAULT true,
          storage_key TEXT,
          audio_storage_key TEXT,
          media_expired BOOLEAN NOT NULL DEFAULT false,
          retention_hours INTEGER NOT NULL DEFAULT 48,
          media_json JSONB NOT NULL,
          caption_style_json JSONB NOT NULL,
          podcast_tools_json JSONB NOT NULL DEFAULT '{}'::jsonb,
          error_message TEXT,
          expires_at TIMESTAMP,
          created_at TIMESTAMP NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMP NOT NULL DEFAULT NOW()
        )`
      );
      needIndex('voice_studio_projects_user_id_idx', `CREATE INDEX IF NOT EXISTS voice_studio_projects_user_id_idx ON voice_studio_projects (user_id)`);
      needIndex('voice_studio_projects_status_idx', `CREATE INDEX IF NOT EXISTS voice_studio_projects_status_idx ON voice_studio_projects (status)`);
      needIndex('voice_studio_projects_expires_at_idx', `CREATE INDEX IF NOT EXISTS voice_studio_projects_expires_at_idx ON voice_studio_projects (expires_at)`);

      needTable(
        'voice_studio_speakers',
        `CREATE TABLE IF NOT EXISTS voice_studio_speakers (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          project_id UUID NOT NULL REFERENCES voice_studio_projects(id) ON DELETE CASCADE,
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          label_key TEXT NOT NULL,
          display_name TEXT NOT NULL,
          color TEXT NOT NULL DEFAULT '#4ade80',
          created_at TIMESTAMP NOT NULL DEFAULT NOW()
        )`
      );
      needIndex('voice_studio_speakers_project_idx', `CREATE INDEX IF NOT EXISTS voice_studio_speakers_project_idx ON voice_studio_speakers (project_id)`);
      needIndex('voice_studio_speakers_proj_key_uidx', `CREATE UNIQUE INDEX IF NOT EXISTS voice_studio_speakers_proj_key_uidx ON voice_studio_speakers (project_id, label_key)`);

      needTable(
        'voice_studio_segments',
        `CREATE TABLE IF NOT EXISTS voice_studio_segments (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          project_id UUID NOT NULL REFERENCES voice_studio_projects(id) ON DELETE CASCADE,
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          segment_index INTEGER NOT NULL,
          speaker_key TEXT NOT NULL DEFAULT 'speaker_1',
          start_ms INTEGER NOT NULL DEFAULT 0,
          end_ms INTEGER NOT NULL DEFAULT 0,
          text TEXT NOT NULL,
          original_text TEXT NOT NULL,
          language TEXT,
          confidence INTEGER,
          words_json JSONB,
          created_at TIMESTAMP NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMP NOT NULL DEFAULT NOW()
        )`
      );
      needIndex('voice_studio_segments_project_idx', `CREATE INDEX IF NOT EXISTS voice_studio_segments_project_idx ON voice_studio_segments (project_id)`);
      needIndex('voice_studio_segments_proj_idx_uidx', `CREATE UNIQUE INDEX IF NOT EXISTS voice_studio_segments_proj_idx_uidx ON voice_studio_segments (project_id, segment_index)`);

      needTable(
        'voice_studio_translations',
        `CREATE TABLE IF NOT EXISTS voice_studio_translations (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          project_id UUID NOT NULL REFERENCES voice_studio_projects(id) ON DELETE CASCADE,
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          target_language TEXT NOT NULL,
          provider_used TEXT NOT NULL DEFAULT 'gemini',
          segments_json JSONB NOT NULL,
          full_text TEXT NOT NULL DEFAULT '',
          created_at TIMESTAMP NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMP NOT NULL DEFAULT NOW()
        )`
      );
      needIndex('voice_studio_translations_project_idx', `CREATE INDEX IF NOT EXISTS voice_studio_translations_project_idx ON voice_studio_translations (project_id)`);
      needIndex('voice_studio_translations_proj_lang_uidx', `CREATE UNIQUE INDEX IF NOT EXISTS voice_studio_translations_proj_lang_uidx ON voice_studio_translations (project_id, target_language)`);

      needTable(
        'voice_studio_exports',
        `CREATE TABLE IF NOT EXISTS voice_studio_exports (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          project_id UUID NOT NULL REFERENCES voice_studio_projects(id) ON DELETE CASCADE,
          user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          format TEXT NOT NULL,
          filename TEXT NOT NULL,
          storage_key TEXT NOT NULL,
          mime_type TEXT NOT NULL,
          size_bytes INTEGER NOT NULL DEFAULT 0,
          language TEXT,
          status TEXT NOT NULL DEFAULT 'ready',
          error_message TEXT,
          expires_at TIMESTAMP,
          created_at TIMESTAMP NOT NULL DEFAULT NOW()
        )`
      );
      needIndex('voice_studio_exports_project_idx', `CREATE INDEX IF NOT EXISTS voice_studio_exports_project_idx ON voice_studio_exports (project_id)`);
      needIndex('voice_studio_exports_user_idx', `CREATE INDEX IF NOT EXISTS voice_studio_exports_user_idx ON voice_studio_exports (user_id)`);
      needIndex('voice_studio_exports_expires_idx', `CREATE INDEX IF NOT EXISTS voice_studio_exports_expires_idx ON voice_studio_exports (expires_at)`);

      needColumn('voice_studio_projects', 'thumbnail_data_url', `ALTER TABLE voice_studio_projects ADD COLUMN IF NOT EXISTS thumbnail_data_url TEXT`);
      needColumn('voice_studio_projects', 'highlights_json', `ALTER TABLE voice_studio_projects ADD COLUMN IF NOT EXISTS highlights_json JSONB NOT NULL DEFAULT '[]'::jsonb`);
      needColumn('voice_studio_projects', 'audio_processing_json', `ALTER TABLE voice_studio_projects ADD COLUMN IF NOT EXISTS audio_processing_json JSONB`);
      needColumn('voice_studio_projects', 'processing_logs_json', `ALTER TABLE voice_studio_projects ADD COLUMN IF NOT EXISTS processing_logs_json JSONB NOT NULL DEFAULT '[]'::jsonb`);
      needColumn('voice_studio_projects', 'usage_stats_json', `ALTER TABLE voice_studio_projects ADD COLUMN IF NOT EXISTS usage_stats_json JSONB`);
      needColumn('voice_studio_projects', 'last_job_options_json', `ALTER TABLE voice_studio_projects ADD COLUMN IF NOT EXISTS last_job_options_json JSONB`);
      needColumn('voice_studio_segments', 'corrected_text', `ALTER TABLE voice_studio_segments ADD COLUMN IF NOT EXISTS corrected_text TEXT`);
      needColumn('voice_studio_translations', 'translation_style', `ALTER TABLE voice_studio_translations ADD COLUMN IF NOT EXISTS translation_style TEXT NOT NULL DEFAULT 'natural'`);
      missingDdl.push(`CREATE TABLE IF NOT EXISTS creative_brand_profiles (user_id TEXT PRIMARY KEY, profile_json JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
      missingDdl.push(`CREATE TABLE IF NOT EXISTS template_purchases (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, studio TEXT NOT NULL, template_id TEXT NOT NULL, template_name TEXT NOT NULL, plan_tier TEXT NOT NULL, amount_bdt INTEGER NOT NULL, payment_method TEXT NOT NULL, sender_number TEXT, transaction_id TEXT NOT NULL, payment_reference TEXT NOT NULL UNIQUE, status TEXT NOT NULL DEFAULT 'PENDING', admin_note TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), reviewed_at TIMESTAMPTZ, reviewed_by INTEGER)`);
      missingDdl.push(`CREATE INDEX IF NOT EXISTS template_purchases_user_status_idx ON template_purchases (user_id, status)`);
      missingDdl.push(`CREATE INDEX IF NOT EXISTS template_purchases_studio_tpl_idx ON template_purchases (studio, template_id)`);
      needColumn('users', 'last_device_reset_at', `ALTER TABLE users ADD COLUMN IF NOT EXISTS last_device_reset_at TIMESTAMPTZ`);
      needColumn('users', 'device_reset_count', `ALTER TABLE users ADD COLUMN IF NOT EXISTS device_reset_count INTEGER NOT NULL DEFAULT 0`);

      // Unified Central Payment System columns on payments table (safe, zero data loss)
      missingDdl.push(`ALTER TABLE payments ALTER COLUMN plan_id DROP NOT NULL`);
      needColumn('payments', 'product_type', `ALTER TABLE payments ADD COLUMN IF NOT EXISTS product_type TEXT NOT NULL DEFAULT 'AI_PLAN'`);
      needColumn('payments', 'product_id', `ALTER TABLE payments ADD COLUMN IF NOT EXISTS product_id TEXT`);
      needColumn('payments', 'product_title', `ALTER TABLE payments ADD COLUMN IF NOT EXISTS product_title TEXT`);
      needColumn('payments', 'external_order_id', `ALTER TABLE payments ADD COLUMN IF NOT EXISTS external_order_id TEXT`);
      needColumn('payments', 'purchase_ref', `ALTER TABLE payments ADD COLUMN IF NOT EXISTS purchase_ref TEXT`);
      needColumn('payments', 'sender_number', `ALTER TABLE payments ADD COLUMN IF NOT EXISTS sender_number TEXT`);
      needColumn('payments', 'amount_bdt', `ALTER TABLE payments ADD COLUMN IF NOT EXISTS amount_bdt INTEGER`);
      missingDdl.push(`CREATE INDEX IF NOT EXISTS payments_product_type_idx ON payments (product_type)`);
      missingDdl.push(`CREATE INDEX IF NOT EXISTS payments_external_order_idx ON payments (external_order_id)`);

      // AI Sir — Smart Education & Learning Hub tables (idempotent migrations)
      missingDdl.push(`CREATE TABLE IF NOT EXISTS edu_student_profiles (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, student_name TEXT NOT NULL DEFAULT 'Student', class_level TEXT NOT NULL DEFAULT '10', board TEXT NOT NULL DEFAULT 'Dhaka', preferred_language TEXT NOT NULL DEFAULT 'bangla', memory_consent BOOLEAN NOT NULL DEFAULT false, target_exam_name TEXT NOT NULL DEFAULT 'SSC Final Exam', target_exam_date TEXT, daily_goal_minutes INTEGER NOT NULL DEFAULT 120, selected_subject_id TEXT, learning_notes_summary TEXT NOT NULL DEFAULT '', updated_at TIMESTAMP NOT NULL DEFAULT NOW())`);
      missingDdl.push(`CREATE TABLE IF NOT EXISTS edu_tutor_sessions (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, title TEXT NOT NULL, class_level TEXT NOT NULL DEFAULT '10', subject_id TEXT NOT NULL, subject_name TEXT NOT NULL, chapter_title TEXT NOT NULL DEFAULT 'General', topic TEXT NOT NULL DEFAULT '', language TEXT NOT NULL DEFAULT 'bangla', curriculum_edition TEXT NOT NULL DEFAULT 'NCTB Class 9–10', messages_json JSONB NOT NULL DEFAULT '[]'::jsonb, study_notes_json JSONB NOT NULL DEFAULT '[]'::jsonb, created_at TIMESTAMP NOT NULL DEFAULT NOW(), updated_at TIMESTAMP NOT NULL DEFAULT NOW())`);
      missingDdl.push(`CREATE INDEX IF NOT EXISTS edu_tutor_sessions_user_idx ON edu_tutor_sessions (user_id, updated_at)`);
      missingDdl.push(`CREATE TABLE IF NOT EXISTS edu_math_history (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, category TEXT NOT NULL DEFAULT 'algebra', problem_text TEXT NOT NULL, language TEXT NOT NULL DEFAULT 'bangla', image_attached BOOLEAN NOT NULL DEFAULT false, result_json JSONB NOT NULL, provider_used TEXT, model_used TEXT, created_at TIMESTAMP NOT NULL DEFAULT NOW())`);
      missingDdl.push(`CREATE INDEX IF NOT EXISTS edu_math_history_user_idx ON edu_math_history (user_id, created_at)`);
      missingDdl.push(`CREATE TABLE IF NOT EXISTS edu_mcq_sets (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, title TEXT NOT NULL, class_level TEXT NOT NULL DEFAULT '10', subject_id TEXT NOT NULL, subject_name TEXT NOT NULL, chapter_title TEXT NOT NULL DEFAULT 'General', topic TEXT NOT NULL DEFAULT '', difficulty TEXT NOT NULL DEFAULT 'medium', question_count INTEGER NOT NULL DEFAULT 10, questions_json JSONB NOT NULL DEFAULT '[]'::jsonb, best_score INTEGER, last_score INTEGER, attempts_count INTEGER NOT NULL DEFAULT 0, provider_used TEXT, model_used TEXT, created_at TIMESTAMP NOT NULL DEFAULT NOW())`);
      missingDdl.push(`CREATE INDEX IF NOT EXISTS edu_mcq_sets_user_idx ON edu_mcq_sets (user_id, created_at)`);
      missingDdl.push(`CREATE TABLE IF NOT EXISTS edu_exams (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, title TEXT NOT NULL, exam_type TEXT NOT NULL DEFAULT 'ssc_mock', class_level TEXT NOT NULL DEFAULT '10', subject_ids_json JSONB NOT NULL DEFAULT '[]'::jsonb, subject_names_json JSONB NOT NULL DEFAULT '[]'::jsonb, chapter_title TEXT NOT NULL DEFAULT 'Mixed Chapters', duration_sec INTEGER NOT NULL DEFAULT 900, started_at TIMESTAMP NOT NULL DEFAULT NOW(), ends_at TIMESTAMP NOT NULL, submitted_at TIMESTAMP, status TEXT NOT NULL DEFAULT 'in_progress', auto_submitted BOOLEAN NOT NULL DEFAULT false, parent_exam_id UUID, questions_json JSONB NOT NULL DEFAULT '[]'::jsonb, answers_json JSONB NOT NULL DEFAULT '{}'::jsonb, review_flags_json JSONB NOT NULL DEFAULT '[]'::jsonb, analysis_json JSONB, created_at TIMESTAMP NOT NULL DEFAULT NOW())`);
      missingDdl.push(`CREATE INDEX IF NOT EXISTS edu_exams_user_idx ON edu_exams (user_id, created_at)`);
      missingDdl.push(`CREATE INDEX IF NOT EXISTS edu_exams_status_idx ON edu_exams (user_id, status)`);
      missingDdl.push(`CREATE TABLE IF NOT EXISTS edu_ocr_scans (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, title TEXT NOT NULL, source_mode TEXT NOT NULL DEFAULT 'upload', detected_language TEXT NOT NULL DEFAULT 'Auto', raw_text TEXT NOT NULL, formatted_text TEXT NOT NULL, suggested_corrections TEXT, correction_summary TEXT, correction_status TEXT NOT NULL DEFAULT 'none', active_text TEXT NOT NULL, math_formulas_json JSONB NOT NULL DEFAULT '[]'::jsonb, headings_json JSONB NOT NULL DEFAULT '[]'::jsonb, provider_used TEXT, model_used TEXT, created_at TIMESTAMP NOT NULL DEFAULT NOW())`);
      missingDdl.push(`CREATE INDEX IF NOT EXISTS edu_ocr_scans_user_idx ON edu_ocr_scans (user_id, created_at)`);
      missingDdl.push(`CREATE TABLE IF NOT EXISTS edu_pdf_documents (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, title TEXT NOT NULL, subject_name TEXT NOT NULL DEFAULT 'General', chapter_title TEXT NOT NULL DEFAULT '', filename TEXT NOT NULL, page_count INTEGER NOT NULL DEFAULT 1, size_bytes INTEGER NOT NULL DEFAULT 0, chunks_json JSONB NOT NULL DEFAULT '[]'::jsonb, artifacts_json JSONB NOT NULL DEFAULT '{}'::jsonb, provider_used TEXT, model_used TEXT, created_at TIMESTAMP NOT NULL DEFAULT NOW())`);
      missingDdl.push(`CREATE INDEX IF NOT EXISTS edu_pdf_documents_user_idx ON edu_pdf_documents (user_id, created_at)`);
      missingDdl.push(`CREATE TABLE IF NOT EXISTS edu_homework_items (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, title TEXT NOT NULL, subject_name TEXT NOT NULL, chapter_title TEXT NOT NULL DEFAULT '', due_date TEXT NOT NULL, priority TEXT NOT NULL DEFAULT 'medium', estimated_minutes INTEGER NOT NULL DEFAULT 45, scheduled_date TEXT, scheduled_slot TEXT, status TEXT NOT NULL DEFAULT 'pending', notes TEXT NOT NULL DEFAULT '', reminder_enabled BOOLEAN NOT NULL DEFAULT false, reminder_at TEXT, created_at TIMESTAMP NOT NULL DEFAULT NOW(), updated_at TIMESTAMP NOT NULL DEFAULT NOW())`);
      missingDdl.push(`CREATE INDEX IF NOT EXISTS edu_homework_user_due_idx ON edu_homework_items (user_id, due_date)`);
      missingDdl.push(`CREATE TABLE IF NOT EXISTS edu_practice_logs (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, tool_kind TEXT NOT NULL, mode TEXT NOT NULL DEFAULT 'conversation', minutes_spent INTEGER NOT NULL DEFAULT 5, payload_json JSONB NOT NULL DEFAULT '{}'::jsonb, provider_used TEXT, model_used TEXT, created_at TIMESTAMP NOT NULL DEFAULT NOW())`);
      missingDdl.push(`CREATE INDEX IF NOT EXISTS edu_practice_logs_user_kind_idx ON edu_practice_logs (user_id, tool_kind, created_at)`);

      // FAIZA BOOKS — Digital Bookstore, Sales, Library & Admin tables (idempotent migrations)
      missingDdl.push(`CREATE TABLE IF NOT EXISTS book_categories (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), name TEXT NOT NULL, slug TEXT NOT NULL UNIQUE, description TEXT NOT NULL DEFAULT '', image_url TEXT, parent_id UUID, sort_order INTEGER NOT NULL DEFAULT 0, is_active BOOLEAN NOT NULL DEFAULT true, created_at TIMESTAMP NOT NULL DEFAULT NOW(), updated_at TIMESTAMP NOT NULL DEFAULT NOW())`);
      missingDdl.push(`CREATE INDEX IF NOT EXISTS book_categories_sort_idx ON book_categories (sort_order, is_active)`);
      missingDdl.push(`CREATE TABLE IF NOT EXISTS book_authors (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), name TEXT NOT NULL, slug TEXT NOT NULL UNIQUE, bio TEXT NOT NULL DEFAULT '', photo_url TEXT, created_at TIMESTAMP NOT NULL DEFAULT NOW(), updated_at TIMESTAMP NOT NULL DEFAULT NOW())`);
      missingDdl.push(`CREATE TABLE IF NOT EXISTS book_publishers (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), name TEXT NOT NULL, slug TEXT NOT NULL UNIQUE, description TEXT NOT NULL DEFAULT '', website TEXT, created_at TIMESTAMP NOT NULL DEFAULT NOW(), updated_at TIMESTAMP NOT NULL DEFAULT NOW())`);
      missingDdl.push(`CREATE TABLE IF NOT EXISTS books (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), title TEXT NOT NULL, subtitle TEXT NOT NULL DEFAULT '', slug TEXT NOT NULL UNIQUE, description TEXT NOT NULL DEFAULT '', category_id UUID REFERENCES book_categories(id) ON DELETE SET NULL, author_id UUID REFERENCES book_authors(id) ON DELETE SET NULL, publisher_id UUID REFERENCES book_publishers(id) ON DELETE SET NULL, cover_url TEXT, preview_images_json JSONB NOT NULL DEFAULT '[]'::jsonb, language TEXT NOT NULL DEFAULT 'Bangla', page_count INTEGER NOT NULL DEFAULT 0, published_date TEXT, isbn TEXT, tags_json JSONB NOT NULL DEFAULT '[]'::jsonb, seo_title TEXT NOT NULL DEFAULT '', seo_description TEXT NOT NULL DEFAULT '', is_free BOOLEAN NOT NULL DEFAULT false, original_price_bdt INTEGER NOT NULL DEFAULT 0, selling_price_bdt INTEGER NOT NULL DEFAULT 0, sale_price_bdt INTEGER, sale_starts_at TIMESTAMP, sale_ends_at TIMESTAMP, access_policy TEXT NOT NULL DEFAULT 'read_and_download', access_duration_days INTEGER, status TEXT NOT NULL DEFAULT 'draft', is_featured BOOLEAN NOT NULL DEFAULT false, is_bestseller BOOLEAN NOT NULL DEFAULT false, is_trending BOOLEAN NOT NULL DEFAULT false, is_editors_choice BOOLEAN NOT NULL DEFAULT false, rating_avg_x10 INTEGER NOT NULL DEFAULT 0, rating_count INTEGER NOT NULL DEFAULT 0, sales_count INTEGER NOT NULL DEFAULT 0, downloads_count INTEGER NOT NULL DEFAULT 0, views_count INTEGER NOT NULL DEFAULT 0, created_at TIMESTAMP NOT NULL DEFAULT NOW(), updated_at TIMESTAMP NOT NULL DEFAULT NOW())`);
      missingDdl.push(`CREATE INDEX IF NOT EXISTS books_status_cat_idx ON books (status, category_id, created_at)`);
      missingDdl.push(`CREATE INDEX IF NOT EXISTS books_featured_idx ON books (status, is_featured, is_bestseller)`);
      missingDdl.push(`CREATE INDEX IF NOT EXISTS books_sales_idx ON books (status, sales_count)`);
      missingDdl.push(`CREATE TABLE IF NOT EXISTS book_files (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), book_id UUID NOT NULL REFERENCES books(id) ON DELETE CASCADE, format TEXT NOT NULL DEFAULT 'pdf', storage_key TEXT NOT NULL UNIQUE, original_filename TEXT NOT NULL, mime_type TEXT NOT NULL, size_bytes INTEGER NOT NULL, sha256 TEXT NOT NULL DEFAULT '', is_primary BOOLEAN NOT NULL DEFAULT true, uploaded_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL, created_at TIMESTAMP NOT NULL DEFAULT NOW())`);
      missingDdl.push(`CREATE INDEX IF NOT EXISTS book_files_book_idx ON book_files (book_id, is_primary)`);
      missingDdl.push(`CREATE TABLE IF NOT EXISTS book_coupons (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), code TEXT NOT NULL UNIQUE, discount_type TEXT NOT NULL DEFAULT 'percent', discount_value INTEGER NOT NULL, min_order_bdt INTEGER NOT NULL DEFAULT 0, max_discount_bdt INTEGER, usage_limit INTEGER, used_count INTEGER NOT NULL DEFAULT 0, expires_at TIMESTAMP, is_active BOOLEAN NOT NULL DEFAULT true, created_at TIMESTAMP NOT NULL DEFAULT NOW())`);
      missingDdl.push(`CREATE TABLE IF NOT EXISTS book_orders (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), order_ref TEXT NOT NULL UNIQUE, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, subtotal_bdt INTEGER NOT NULL, discount_bdt INTEGER NOT NULL DEFAULT 0, total_bdt INTEGER NOT NULL, coupon_code TEXT, currency TEXT NOT NULL DEFAULT 'BDT', payment_method TEXT NOT NULL, payment_status TEXT NOT NULL DEFAULT 'pending', transaction_id TEXT, sender_number TEXT, gateway_ref TEXT, gateway_payload_json JSONB, idempotency_key TEXT UNIQUE, admin_note TEXT, paid_at TIMESTAMP, refunded_at TIMESTAMP, created_at TIMESTAMP NOT NULL DEFAULT NOW(), updated_at TIMESTAMP NOT NULL DEFAULT NOW())`);
      missingDdl.push(`CREATE INDEX IF NOT EXISTS book_orders_user_idx ON book_orders (user_id, created_at)`);
      missingDdl.push(`CREATE INDEX IF NOT EXISTS book_orders_status_idx ON book_orders (payment_status, created_at)`);
      missingDdl.push(`CREATE TABLE IF NOT EXISTS book_order_items (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), order_id UUID NOT NULL REFERENCES book_orders(id) ON DELETE CASCADE, book_id UUID NOT NULL REFERENCES books(id) ON DELETE RESTRICT, title_snapshot TEXT NOT NULL, unit_price_bdt INTEGER NOT NULL, discount_bdt INTEGER NOT NULL DEFAULT 0, final_price_bdt INTEGER NOT NULL, created_at TIMESTAMP NOT NULL DEFAULT NOW())`);
      missingDdl.push(`CREATE INDEX IF NOT EXISTS book_order_items_order_idx ON book_order_items (order_id)`);
      missingDdl.push(`CREATE TABLE IF NOT EXISTS book_payments (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), order_id UUID NOT NULL REFERENCES book_orders(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, gateway TEXT NOT NULL, mode TEXT NOT NULL DEFAULT 'sandbox', amount_bdt INTEGER NOT NULL, currency TEXT NOT NULL DEFAULT 'BDT', transaction_id TEXT, gateway_payment_id TEXT, status TEXT NOT NULL DEFAULT 'pending', verified_on_server BOOLEAN NOT NULL DEFAULT false, raw_response_json JSONB, created_at TIMESTAMP NOT NULL DEFAULT NOW(), updated_at TIMESTAMP NOT NULL DEFAULT NOW())`);
      missingDdl.push(`CREATE INDEX IF NOT EXISTS book_payments_order_idx ON book_payments (order_id)`);
      missingDdl.push(`CREATE INDEX IF NOT EXISTS book_payments_tx_idx ON book_payments (transaction_id)`);
      missingDdl.push(`CREATE TABLE IF NOT EXISTS user_book_entitlements (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, book_id UUID NOT NULL REFERENCES books(id) ON DELETE CASCADE, order_id UUID REFERENCES book_orders(id) ON DELETE SET NULL, source TEXT NOT NULL DEFAULT 'purchase', granted_at TIMESTAMP NOT NULL DEFAULT NOW(), expires_at TIMESTAMP, is_revoked BOOLEAN NOT NULL DEFAULT false, revoked_reason TEXT, UNIQUE (user_id, book_id))`);
      missingDdl.push(`CREATE INDEX IF NOT EXISTS user_book_entitlements_user_idx ON user_book_entitlements (user_id, is_revoked)`);
      missingDdl.push(`CREATE TABLE IF NOT EXISTS user_book_library (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, book_id UUID NOT NULL REFERENCES books(id) ON DELETE CASCADE, is_favorite BOOLEAN NOT NULL DEFAULT false, last_opened_at TIMESTAMP, last_viewed_at TIMESTAMP, downloaded_at TIMESTAMP, added_at TIMESTAMP NOT NULL DEFAULT NOW(), UNIQUE (user_id, book_id))`);
      missingDdl.push(`CREATE TABLE IF NOT EXISTS book_reading_progress (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, book_id UUID NOT NULL REFERENCES books(id) ON DELETE CASCADE, current_page INTEGER NOT NULL DEFAULT 1, total_pages INTEGER NOT NULL DEFAULT 0, progress_percent INTEGER NOT NULL DEFAULT 0, bookmarks_json JSONB NOT NULL DEFAULT '[]'::jsonb, reader_theme TEXT NOT NULL DEFAULT 'dark', updated_at TIMESTAMP NOT NULL DEFAULT NOW(), UNIQUE (user_id, book_id))`);
      missingDdl.push(`CREATE TABLE IF NOT EXISTS book_wishlists (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, book_id UUID NOT NULL REFERENCES books(id) ON DELETE CASCADE, created_at TIMESTAMP NOT NULL DEFAULT NOW(), UNIQUE (user_id, book_id))`);
      missingDdl.push(`CREATE TABLE IF NOT EXISTS book_reviews (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, book_id UUID NOT NULL REFERENCES books(id) ON DELETE CASCADE, rating INTEGER NOT NULL, comment TEXT NOT NULL DEFAULT '', created_at TIMESTAMP NOT NULL DEFAULT NOW(), UNIQUE (user_id, book_id))`);
      missingDdl.push(`CREATE TABLE IF NOT EXISTS book_download_logs (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, book_id UUID NOT NULL REFERENCES books(id) ON DELETE CASCADE, entitlement_id UUID REFERENCES user_book_entitlements(id) ON DELETE SET NULL, ip_address TEXT, watermarked BOOLEAN NOT NULL DEFAULT false, downloaded_at TIMESTAMP NOT NULL DEFAULT NOW())`);
      missingDdl.push(`CREATE INDEX IF NOT EXISTS book_download_logs_book_idx ON book_download_logs (book_id, downloaded_at)`);
      missingDdl.push(`CREATE TABLE IF NOT EXISTS book_gateway_settings (gateway TEXT PRIMARY KEY, is_enabled BOOLEAN NOT NULL DEFAULT false, mode TEXT NOT NULL DEFAULT 'sandbox', display_label TEXT NOT NULL, merchant_number TEXT NOT NULL DEFAULT '', instructions TEXT NOT NULL DEFAULT '', encrypted_credentials TEXT, updated_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL, updated_at TIMESTAMP NOT NULL DEFAULT NOW())`);
      missingDdl.push(`CREATE TABLE IF NOT EXISTS book_store_settings (id TEXT PRIMARY KEY DEFAULT 'default', store_name TEXT NOT NULL DEFAULT 'FAIZA BOOKS', tagline TEXT NOT NULL DEFAULT 'Curated Digital Bookstore for Bangladesh', support_email TEXT NOT NULL DEFAULT '', support_phone TEXT NOT NULL DEFAULT '', watermark_enabled BOOLEAN NOT NULL DEFAULT true, allow_guest_preview BOOLEAN NOT NULL DEFAULT true, updated_at TIMESTAMP NOT NULL DEFAULT NOW())`);
      missingDdl.push(`CREATE TABLE IF NOT EXISTS book_admin_audit_logs (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), admin_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, action TEXT NOT NULL, target_type TEXT NOT NULL, target_id TEXT, details_json JSONB NOT NULL DEFAULT '{}'::jsonb, created_at TIMESTAMP NOT NULL DEFAULT NOW())`);
      missingDdl.push(`CREATE INDEX IF NOT EXISTS book_admin_audit_logs_idx ON book_admin_audit_logs (created_at)`);

      for (const stmt of missingDdl) {
        let stopForPermissions = false;
        await pool.query(stmt).catch((err: { code?: string; message?: string }) => {
          const msg = err?.message || String(err);
          if (err?.code === '42501' || /permission denied/i.test(msg)) {
            console.warn(
              'Schema migration skipped: database user lacks DDL permission on schema public (run Cloud SQL UpdateSchema if needed).'
            );
            stopForPermissions = true;
            return;
          }
          console.warn(
            'Schema migration notice (run Cloud SQL UpdateSchema if needed):',
            stmt.slice(0, 80),
            msg
          );
        });
        if (stopForPermissions) break;
      }
    } catch (err: unknown) {
      console.warn('Schema inspection notice:', err instanceof Error ? err.message : err);
    }
  };
  void ensureSchemaColumns().then(() =>
    bootstrapFaizaBooksData()
      .then(() => startFaizaBooksScheduler())
      .catch((err) =>
        console.warn('FAIZA BOOKS bootstrap notice:', err instanceof Error ? err.message : err)
      )
  );

  void ensurePlansAndAdminSeeded();
  void hydrateRuntimeSecretsVault().catch(() => {});
  void refreshApiKeyCache();
  void getModelInfrastructureConfig();
  void getFeatureFlagsConfig();
  void ensureFounderBrainSeeded();
  void publishDueScheduledAnnouncements();
  void ensureCatalogSeeded();

  app.get('/api/health', async (_req: Request, res: Response) => {
    let dbConnected = false;
    try {
      await pool.query('SELECT 1');
      dbConnected = true;
    } catch {
      dbConnected = false;
    }

    await refreshApiKeyCache().catch(() => undefined);
    const geminiOk = isGeminiConfigured();
    const mediaEngine = await getMediaEngineDiagnostics(false).catch(() => null);

    res.json({
      aiCore: 'ACTIVE',
      geminiApi: geminiOk ? 'CONNECTED' : 'DISCONNECTED',
      database: dbConnected ? 'CONNECTED' : 'DISCONNECTED',
      voiceEngine: geminiOk ? 'READY' : 'ERROR',
      mediaEngine: mediaEngine
        ? {
            ready: mediaEngine.ready,
            ffmpeg: mediaEngine.ffmpeg.available,
            ffmpegSource: mediaEngine.ffmpeg.source,
            ffprobe: mediaEngine.ffprobe.available,
            ffprobeSource: mediaEngine.ffprobe.source,
          }
        : { ready: false, ffmpeg: false, ffprobe: false },
      defaultModel: DEFAULT_CHAT_MODEL,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/weather/current', async (req: Request, res: Response) => {
    try {
      const latParam = Number(req.query.lat);
      const lonParam = Number(req.query.lon);
      const cityParam = typeof req.query.city === 'string' && req.query.city.trim() ? req.query.city.trim() : 'Dhaka';

      let lat = Number.isFinite(latParam) && Math.abs(latParam) <= 90 ? latParam : NaN;
      let lon = Number.isFinite(lonParam) && Math.abs(lonParam) <= 180 ? lonParam : NaN;
      let label = 'Local Area';

      if (Number.isNaN(lat) || Number.isNaN(lon)) {
        const geoRes = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityParam)}&count=1&language=en&format=json`,
          { signal: AbortSignal.timeout(6000) }
        );
        const geoJson = (await geoRes.json()) as {
          results?: Array<{ name: string; latitude: number; longitude: number }>;
        };
        const place = geoJson.results?.[0];
        if (!place) {
          return res.status(404).json({ error: 'Location unavailable' });
        }
        lat = place.latitude;
        lon = place.longitude;
        label = place.name;
      } else {
        label = typeof req.query.label === 'string' && req.query.label.trim() ? req.query.label.trim() : `${lat.toFixed(1)}, ${lon.toFixed(1)}`;
      }

      const wRes = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&timezone=auto`,
        { signal: AbortSignal.timeout(6000) }
      );
      const wJson = (await wRes.json()) as {
        current?: {
          temperature_2m: number;
          relative_humidity_2m: number;
          apparent_temperature: number;
          weather_code: number;
          wind_speed_10m: number;
        };
      };
      const cur = wJson.current;
      if (!cur) return res.status(502).json({ error: 'Weather data unavailable' });

      const codeMap: Record<number, string> = {
        0: 'Clear sky',
        1: 'Mainly clear',
        2: 'Partly cloudy',
        3: 'Overcast',
        45: 'Fog',
        48: 'Rime fog',
        51: 'Light drizzle',
        53: 'Drizzle',
        61: 'Light rain',
        63: 'Moderate rain',
        65: 'Heavy rain',
        80: 'Rain showers',
        95: 'Thunderstorm',
      };

      return res.json({
        location: label,
        temperatureC: cur.temperature_2m,
        feelsLikeC: cur.apparent_temperature,
        humidity: cur.relative_humidity_2m,
        windKmh: cur.wind_speed_10m,
        condition: codeMap[cur.weather_code] || 'Clear conditions',
      });
    } catch {
      return res.status(502).json({ error: 'Unable to fetch weather right now' });
    }
  });

  app.use('/api', createLicensingRouter(checkRateLimit));
  app.use('/api', createAdminApiKeyAndUserRouter());
  app.use('/api', createPublicApisRouter(checkRateLimit));
  app.use('/api', createBrowserRouter(checkRateLimit));
  app.use('/api', createVisionDeviceRouter(checkRateLimit));
  app.use('/api', createV3InfraAndFounderRouter());
  app.use('/api', createArcadeRouter(checkRateLimit));
  app.use('/api', createMultiAgentRouter(checkRateLimit));
  app.use('/api', createUltronRouter(checkRateLimit));
  app.use('/api', createDoctorRouter(checkRateLimit));
  app.use('/api', createResearchRouter(checkRateLimit));
  app.use('/api', createSkydiveRouter(checkRateLimit));
  app.use('/api', createAutoReplyRouter(checkRateLimit));
  app.use('/api', createNotificationIntelligenceRouter(checkRateLimit));
  app.use('/api', createPosterStudioRouter(checkRateLimit));
  app.use('/api', createLogoStudioRouter(checkRateLimit));
  app.use('/api', createVisualDesignRouter(checkRateLimit));
  app.use('/api', createAgenticRouter(checkRateLimit));
  app.use('/api', createVoiceStudioRouter(checkRateLimit));
  app.use('/api', createMotionStudioRouter(checkRateLimit));
  app.use('/api', createAutoEditorRouter(checkRateLimit));
  app.use('/api', createCreativeCatalogRouter(checkRateLimit));
  app.use('/api', createTemplatePurchaseRouter(checkRateLimit));
  app.use('/api', createCaptionStudioRouter(checkRateLimit));
  app.use('/api', createEduHubRouter(checkRateLimit));
  app.use('/api', createBooksRouter(checkRateLimit));
  app.use('/api', createBooksV2Router(checkRateLimit));
  app.use('/api/ai-orchestrator', createAiOrchestratorRouter());

  app.get('/api/me', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const dbUser = req.dbUser!;
      const [prefs, entitlement] = await Promise.all([
        getUserPreferencesByUserId(dbUser.id),
        resolveUserEntitlement({
          userId: dbUser.id,
          verifiedDeviceId: req.verifiedDevice?.verified ? req.verifiedDevice.deviceId : null,
          ipAddress: req.clientIp,
        }),
      ]);
      const notifs = await getUserNotifications(dbUser.id, entitlement.accountPlanCode);
      const unreadNotificationsCount = notifs.filter((n) => !n.isRead).length;

      res.json({
        user: {
          ...dbUser,
          isAdmin: Boolean(req.adminRole) || isAdminEmail(dbUser.email),
          adminRole: req.adminRole ?? null,
          accountStatus: req.accountStatus ?? 'ACTIVE',
          suspensionReason: req.suspensionReason ?? null,
        },
        preferences: prefs,
        entitlement,
        unreadNotificationsCount,
      });
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load profile' });
    }
  });

  app.get('/api/preferences', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const prefs = await getUserPreferencesByUserId(req.dbUser!.id);
      res.json(prefs);
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load preferences' });
    }
  });

  app.put('/api/preferences', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      await getUserPreferencesByUserId(userId);
      const b = req.body || {};

      const updateValues: Partial<typeof userPreferences.$inferInsert> = {
        updatedAt: new Date(),
      };

      const pickString = (val: unknown, allowed?: string[]) => {
        if (typeof val !== 'string') return undefined;
        if (allowed && !allowed.includes(val)) return undefined;
        return val;
      };

      const lang = pickString(b.language, ['Auto', 'Bangla', 'Banglish', 'English']);
      if (lang) updateValues.language = lang;

      const warmth = pickString(b.warmth, ['Low', 'Balanced', 'High']);
      if (warmth) updateValues.warmth = warmth;

      const friendliness = pickString(b.friendliness, ['Low', 'Balanced', 'High']);
      if (friendliness) updateValues.friendliness = friendliness;

      const affection = pickString(b.affectionLevel, ['Low', 'Balanced', 'High']);
      if (affection) updateValues.affectionLevel = affection;

      const humor = pickString(b.humor, ['Low', 'Balanced', 'High']);
      if (humor) updateValues.humor = humor;

      const playfulness = pickString(b.playfulness, ['Low', 'Balanced', 'High']);
      if (playfulness) updateValues.playfulness = playfulness;

      const formality = pickString(b.formality, ['Casual', 'Balanced', 'Formal']);
      if (formality) updateValues.formality = formality;

      const responseLength = pickString(b.responseLength, ['Short', 'Balanced', 'Detailed']);
      if (responseLength) updateValues.responseLength = responseLength;

      const emotionalSupport = pickString(b.emotionalSupport, ['Low', 'Balanced', 'High']);
      if (emotionalSupport) updateValues.emotionalSupport = emotionalSupport;

      const empathy = pickString(b.empathy, ['Low', 'Balanced', 'High']);
      if (empathy) updateValues.empathy = empathy;

      const proactivity = pickString(b.proactivity, ['Low', 'Balanced', 'High']);
      if (proactivity) updateValues.proactivity = proactivity;

      if (typeof b.proactiveConversation === 'boolean') {
        updateValues.proactiveConversation = b.proactiveConversation;
      }

      const followUpFrequency = pickString(b.followUpFrequency, ['Low', 'Balanced', 'High']);
      if (followUpFrequency) updateValues.followUpFrequency = followUpFrequency;

      const silenceBehavior = pickString(b.silenceBehavior, ['Silent', 'GentlePrompt', 'Adaptive']);
      if (silenceBehavior) updateValues.silenceBehavior = silenceBehavior;

      if (b.silenceTimeoutSec !== undefined) {
        updateValues.silenceTimeoutSec = Math.min(60, Math.max(6, Number(b.silenceTimeoutSec) || 16));
      }

      if (typeof b.quietMode === 'boolean') updateValues.quietMode = b.quietMode;

      const voiceId = pickString(b.voiceId, ['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir']);
      if (voiceId) updateValues.voiceId = voiceId;

      if (typeof b.voiceSpeed === 'string' || typeof b.voiceSpeed === 'number') {
        const num = Math.min(1.5, Math.max(0.6, Number(b.voiceSpeed) || 0.92));
        updateValues.voiceSpeed = num.toFixed(2);
      }
      if (typeof b.voiceVolume === 'string' || typeof b.voiceVolume === 'number') {
        const num = Math.min(1.0, Math.max(0.0, Number(b.voiceVolume) ?? 1.0));
        updateValues.voiceVolume = num.toFixed(2);
      }

      if (typeof b.autoSpeak === 'boolean') updateValues.autoSpeak = b.autoSpeak;
      if (typeof b.autoListening === 'boolean') updateValues.autoListening = b.autoListening;
      if (typeof b.memoryEnabled === 'boolean') updateValues.memoryEnabled = b.memoryEnabled;

      const theme = pickString(b.theme, ['dark', 'light']);
      if (theme) updateValues.theme = theme;

      const uiDesign = pickString(b.uiDesign, ['cinematic', 'minimal', 'neural', 'command', 'sentinel']);
      if (uiDesign) updateValues.uiDesign = uiDesign;

      const hudIntensity = pickString(b.hudIntensity, ['Low', 'Balanced', 'High']);
      if (hudIntensity) updateValues.hudIntensity = hudIntensity;

      const accentColor = pickString(b.accentColor, [
        'violet',
        'cyan',
        'rose',
        'emerald',
        'amber',
        'crimson',
        'indigo',
        'teal',
        'sunset',
        'platinum',
        'aurora',
        'plasma',
        'obsidian_gold',
        'electric_lime',
        'midnight_blue',
        'peach_bloom',
        'ultron_red',
        'frost',
      ]);
      if (accentColor) updateValues.accentColor = accentColor;

      const animationIntensity = pickString(b.animationIntensity, ['Low', 'Balanced', 'High']);
      if (animationIntensity) updateValues.animationIntensity = animationIntensity;

      const defaultPage = pickString(b.defaultPage, [
        'hud',
        'companion',
        'islamic',
        'business',
        'savage',
        'research',
        'skydive',
        'agentic',
        'nokia-games',
        'tools',
        'browser',
        'vision',
        'device',
        'mobile-control',
        'userpanel',
        'designlab',
        'tasks',
        'memory',
        'personality',
        'billing',
        'settings',
        'admin',
      ]);
      if (defaultPage) updateValues.defaultPage = defaultPage;

      if (typeof b.model === 'string') {
        updateValues.model = resolveChatModel(b.model);
      }

      const routingMode = pickString(b.routingMode, ['auto', 'fast', 'smart', 'deep']);
      if (routingMode) updateValues.routingMode = routingMode;

      const thinkingLevel = pickString(b.thinkingLevel, ['LOW', 'MEDIUM', 'HIGH']);
      if (thinkingLevel) updateValues.thinkingLevel = thinkingLevel;

      if (typeof b.customInstructions === 'string') {
        updateValues.customInstructions = b.customInstructions.slice(0, 2000);
      }

      const companionPersonality = pickString(b.companionPersonality, [
        'friendly',
        'calm',
        'cheerful',
        'caring',
        'funny',
        'intelligent',
        'motivational',
        'custom',
      ]);
      if (companionPersonality) updateValues.companionPersonality = companionPersonality;

      if (typeof b.companionCustomPrompt === 'string') {
        updateValues.companionCustomPrompt = b.companionCustomPrompt.slice(0, 1500);
      }

      if (typeof b.companionMemoryEnabled === 'boolean') {
        updateValues.companionMemoryEnabled = b.companionMemoryEnabled;
      }

      if (b.sleepTimeoutSec !== undefined) {
        updateValues.sleepTimeoutSec = Math.min(300, Math.max(10, Number(b.sleepTimeoutSec) || 45));
      }
      if (typeof b.wakeTouchEnabled === 'boolean') {
        updateValues.wakeTouchEnabled = b.wakeTouchEnabled;
      }
      if (typeof b.wakeVoiceEnabled === 'boolean') {
        updateValues.wakeVoiceEnabled = b.wakeVoiceEnabled;
      }
      const floatingSide = pickString(b.floatingSide, ['left', 'right']);
      if (floatingSide) updateValues.floatingSide = floatingSide;
      if (b.floatingYRatio !== undefined) {
        const yNum = Number(b.floatingYRatio);
        if (Number.isFinite(yNum)) {
          updateValues.floatingYRatio = Math.min(1, Math.max(0, yNum)).toFixed(2);
        }
      }
      if (typeof b.floatingCompactMode === 'boolean') {
        updateValues.floatingCompactMode = b.floatingCompactMode;
      }
      if (typeof b.focusMode === 'boolean') {
        updateValues.focusMode = b.focusMode;
      }
      const proactiveFrequency = pickString(b.proactiveFrequency, ['Low', 'Balanced', 'High']);
      if (proactiveFrequency) updateValues.proactiveFrequency = proactiveFrequency;
      if (typeof b.proactiveQuietStart === 'string' && /^\d{1,2}:\d{2}$/.test(b.proactiveQuietStart.trim())) {
        updateValues.proactiveQuietStart = b.proactiveQuietStart.trim();
      }
      if (typeof b.proactiveQuietEnd === 'string' && /^\d{1,2}:\d{2}$/.test(b.proactiveQuietEnd.trim())) {
        updateValues.proactiveQuietEnd = b.proactiveQuietEnd.trim();
      }
      if (typeof b.emotionEngineEnabled === 'boolean') {
        updateValues.emotionEngineEnabled = b.emotionEngineEnabled;
      }
      const batteryOptimizationMode = pickString(b.batteryOptimizationMode, ['Auto', 'Performance', 'Saver']);
      if (batteryOptimizationMode) updateValues.batteryOptimizationMode = batteryOptimizationMode;
      const fontSize = pickString(b.fontSize, ['small', 'medium', 'large']);
      if (fontSize) updateValues.fontSize = fontSize;
      if (typeof b.reducedMotion === 'boolean') updateValues.reducedMotion = b.reducedMotion;
      if (typeof b.hapticFeedback === 'boolean') updateValues.hapticFeedback = b.hapticFeedback;
      if (typeof b.notificationsEnabled === 'boolean') updateValues.notificationsEnabled = b.notificationsEnabled;
      if (typeof b.savageModeEnabled === 'boolean') updateValues.savageModeEnabled = b.savageModeEnabled;
      if (b.savageIntensity !== undefined) {
        const intVal = Math.round(Number(b.savageIntensity));
        if (Number.isFinite(intVal)) {
          updateValues.savageIntensity = Math.min(5, Math.max(1, intVal));
        }
      }
      const savageStyle = pickString(b.savageStyle, [
        'Auto',
        ...SAVAGE_15_STYLES,
        'Gen-Z Humor',
        'Dramatic Villain',
      ]);
      if (savageStyle) updateValues.savageStyle = normalizeSavageStyle(savageStyle);
      const savageVoicePersonality = pickString(b.savageVoicePersonality, [
        'Savage Queen',
        'Playful Menace',
        'Deadpan Sarcastic',
        'Velvet Villain',
      ]);
      if (savageVoicePersonality) updateValues.savageVoicePersonality = savageVoicePersonality;
      if (typeof b.savageAnimationEnabled === 'boolean') {
        updateValues.savageAnimationEnabled = b.savageAnimationEnabled;
      }
      if (typeof b.savageAutoExpression === 'boolean') {
        updateValues.savageAutoExpression = b.savageAutoExpression;
      }
      if (typeof b.savageComedyMemory === 'boolean') {
        updateValues.savageComedyMemory = b.savageComedyMemory;
      }
      if (typeof b.savageProfanityEnabled === 'boolean') {
        updateValues.savageProfanityEnabled = b.savageProfanityEnabled;
      }

      const [updated] = await db
        .update(userPreferences)
        .set(updateValues)
        .where(eq(userPreferences.userId, userId))
        .returning();

      res.json(updated);
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update preferences' });
    }
  });

  app.get('/api/conversations', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const archivedParam = String(req.query.archived || 'false').toLowerCase();
      const archivedCond =
        archivedParam === 'all'
          ? sql`true`
          : archivedParam === 'true'
            ? eq(conversations.isArchived, true)
            : eq(conversations.isArchived, false);

      const rows = q
        ? await db
            .select()
            .from(conversations)
            .where(and(eq(conversations.userId, userId), archivedCond, ilike(conversations.title, `%${q}%`)))
            .orderBy(desc(conversations.isPinned), desc(conversations.updatedAt))
            .limit(100)
        : await db
            .select()
            .from(conversations)
            .where(and(eq(conversations.userId, userId), archivedCond))
            .orderBy(desc(conversations.isPinned), desc(conversations.updatedAt))
            .limit(100);

      res.json(rows);
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to list conversations' });
    }
  });

  app.post('/api/conversations', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const title =
        typeof req.body?.title === 'string' && req.body.title.trim()
          ? req.body.title.trim().slice(0, 140)
          : 'New Conversation';

      const [created] = await db
        .insert(conversations)
        .values({ userId, title })
        .returning();
      res.status(201).json(created);
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to create conversation' });
    }
  });

  app.patch('/api/conversations/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const id = String(req.params.id);
      const patch: Partial<typeof conversations.$inferInsert> = { updatedAt: new Date() };
      if (typeof req.body?.title === 'string' && req.body.title.trim()) {
        patch.title = req.body.title.trim().slice(0, 140);
      }
      if (typeof req.body?.isPinned === 'boolean') {
        patch.isPinned = req.body.isPinned;
      }
      if (typeof req.body?.isArchived === 'boolean') {
        patch.isArchived = req.body.isArchived;
      }

      const [updated] = await db
        .update(conversations)
        .set(patch)
        .where(and(eq(conversations.id, id), eq(conversations.userId, userId)))
        .returning();

      if (!updated) return res.status(404).json({ error: 'Conversation not found' });
      res.json(updated);
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update conversation' });
    }
  });

  app.delete('/api/conversations/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const id = String(req.params.id);
      const deleted = await db
        .delete(conversations)
        .where(and(eq(conversations.id, id), eq(conversations.userId, userId)))
        .returning();
      if (!deleted[0]) return res.status(404).json({ error: 'Conversation not found' });
      res.json({ deleted: true });
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to delete conversation' });
    }
  });

  app.get('/api/conversations/:id/messages', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const conversationId = String(req.params.id);

      const conv = await db
        .select()
        .from(conversations)
        .where(and(eq(conversations.id, conversationId), eq(conversations.userId, userId)))
        .limit(1);
      if (!conv[0]) return res.status(404).json({ error: 'Conversation not found' });

      const limit = Math.min(100, Math.max(10, Number(req.query.limit) || 50));
      const before = typeof req.query.before === 'string' ? new Date(req.query.before) : null;

      const rows =
        before && !Number.isNaN(before.getTime())
          ? await db
              .select()
              .from(messages)
              .where(
                and(
                  eq(messages.conversationId, conversationId),
                  eq(messages.userId, userId),
                  lt(messages.createdAt, before)
                )
              )
              .orderBy(desc(messages.createdAt))
              .limit(limit + 1)
          : await db
              .select()
              .from(messages)
              .where(and(eq(messages.conversationId, conversationId), eq(messages.userId, userId)))
              .orderBy(desc(messages.createdAt))
              .limit(limit + 1);

      const hasMore = rows.length > limit;
      const sliced = rows.slice(0, limit).reverse();
      res.json({ messages: sliced, hasMore });
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load messages' });
    }
  });

  app.delete('/api/messages/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const id = String(req.params.id);
      const deleted = await db
        .delete(messages)
        .where(and(eq(messages.id, id), eq(messages.userId, userId)))
        .returning();
      if (!deleted[0]) return res.status(404).json({ error: 'Message not found' });
      res.json({ deleted: true });
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to delete message' });
    }
  });

  // Streaming Chat with JARVIS Status Engine, Emotion Engine, Search + URL Context + Tool Orchestration
  app.post('/api/chat/stream', requireAuth, async (req: AuthRequest, res: Response) => {
    const startTime = Date.now();
    const userId = req.dbUser!.id;

    if (!checkRateLimit(`chat:${userId}`, 40, 60_000)) {
      return res.status(429).json({ error: 'Too many requests. Please pause briefly before sending again.' });
    }

    const {
      conversationId: incomingConvId,
      message,
      attachments = [],
      useWebSearch = false,
      isVoiceOrCallMode = false,
      regenerateFromMessageId,
      editMessageId,
      activeBrowserContext,
      activeTradingContext,
      companionContext,
    } = req.body || {};

    const userText = typeof message === 'string' ? message.trim() : '';
    const validAttachments: ChatAttachment[] = Array.isArray(attachments)
      ? attachments.slice(0, 4).filter(
          (a: unknown): a is ChatAttachment =>
            Boolean(
              a &&
                typeof a === 'object' &&
                typeof (a as ChatAttachment).data === 'string' &&
                typeof (a as ChatAttachment).mimeType === 'string' &&
                typeof (a as ChatAttachment).name === 'string'
            )
        )
      : [];

    if (!userText && validAttachments.length === 0 && !regenerateFromMessageId) {
      return res.status(400).json({ error: 'Message content or attachment is required.' });
    }

    const entitlement = await resolveUserEntitlement({
      userId,
      verifiedDeviceId: req.verifiedDevice?.verified ? req.verifiedDevice.deviceId : null,
      ipAddress: req.clientIp,
    });

    if (!entitlement.deviceAuthorized) {
      return res.status(403).json({
        error: entitlement.deviceMismatchMessage || DEVICE_LOCKED_MESSAGE,
        code: 'DEVICE_LOCKED',
      });
    }

    if (entitlement.dailyMessagesUsed >= entitlement.limits.dailyMessages) {
      return res.status(429).json({
        error: `Daily message limit (${entitlement.limits.dailyMessages}) reached for ${entitlement.effectivePlanName}. Upgrade or redeem a Lifetime License for higher limits.`,
        code: 'PLAN_LIMIT_REACHED',
      });
    }

    const prefs = await getUserPreferencesByUserId(userId);
    let activeModel = resolveChatModel(prefs.model);

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (event: string, data: unknown) => {
      if (!res.writableEnded) {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      }
    };

    const abortController = new AbortController();
    req.on('close', () => abortController.abort());

    try {
      const keyResolution = await resolveGeminiKeyCandidates(userId);
      if (keyResolution.maintenanceMode) {
        sendEvent('error', { error: 'FAIZA AI engine is temporarily paused by the administrator.' });
        return res.end();
      }
      if (keyResolution.candidates.length === 0) {
        sendEvent('error', {
          error: 'No active Gemini API key is configured. Add one in Admin Panel > API Keys or Settings > Secrets.',
        });
        return res.end();
      }

      sendEvent('status', { state: 'ANALYZING' });

      let conversationId = typeof incomingConvId === 'string' ? incomingConvId : '';
      let conversationSummary: string | null = null;
      if (conversationId) {
        const existingConv = await db
          .select()
          .from(conversations)
          .where(and(eq(conversations.id, conversationId), eq(conversations.userId, userId)))
          .limit(1);
        if (!existingConv[0]) {
          conversationId = '';
        } else {
          conversationSummary = existingConv[0].summary || null;
        }
      }

      if (!conversationId) {
        const autoTitle = (userText || validAttachments[0]?.name || 'New Conversation')
          .replace(/\s+/g, ' ')
          .slice(0, 48);
        const [newConv] = await db
          .insert(conversations)
          .values({ userId, title: autoTitle || 'New Conversation' })
          .returning();
        conversationId = newConv.id;
        sendEvent('conversation', newConv);
      }

      if (typeof editMessageId === 'string' && editMessageId) {
        const [target] = await db
          .select()
          .from(messages)
          .where(
            and(
              eq(messages.id, editMessageId),
              eq(messages.conversationId, conversationId),
              eq(messages.userId, userId)
            )
          )
          .limit(1);
        if (target) {
          await db
            .delete(messages)
            .where(
              and(
                eq(messages.conversationId, conversationId),
                eq(messages.userId, userId),
                sql`${messages.createdAt} >= ${target.createdAt}`
              )
            );
        }
      } else if (typeof regenerateFromMessageId === 'string' && regenerateFromMessageId) {
        const [target] = await db
          .select()
          .from(messages)
          .where(
            and(
              eq(messages.id, regenerateFromMessageId),
              eq(messages.conversationId, conversationId),
              eq(messages.userId, userId)
            )
          )
          .limit(1);
        if (target && target.role === 'assistant') {
          await db
            .delete(messages)
            .where(
              and(
                eq(messages.conversationId, conversationId),
                eq(messages.userId, userId),
                sql`${messages.createdAt} >= ${target.createdAt}`
              )
            );
        }
      }

      let effectiveUserPrompt = userText;
      let savedUserMsg: typeof messages.$inferSelect | null = null;
      if (userText || validAttachments.length > 0) {
        const [insertedUser] = await db
          .insert(messages)
          .values({
            conversationId,
            userId,
            role: 'user',
            content: userText || `[Attached: ${validAttachments.map((a) => a.name).join(', ')}]`,
            metadata:
              validAttachments.length > 0
                ? {
                    attachments: validAttachments.map((a) => ({
                      name: a.name,
                      mimeType: a.mimeType,
                      size: a.size,
                    })),
                  }
                : null,
          })
          .returning();
        savedUserMsg = insertedUser;
        sendEvent('user_message', insertedUser);
      }

      const historyRows = (
        await db
          .select()
          .from(messages)
          .where(and(eq(messages.conversationId, conversationId), eq(messages.userId, userId)))
          .orderBy(desc(messages.createdAt))
          .limit(16)
      ).reverse();

      if (!effectiveUserPrompt && historyRows.length > 0) {
        const lastUser = [...historyRows].reverse().find((m) => m.role === 'user');
        effectiveUserPrompt = lastUser?.content || '';
      }

      const ALLOWED_PERSONALITIES = new Set<CompanionPersonalityId>([
        'friendly',
        'calm',
        'cheerful',
        'caring',
        'funny',
        'intelligent',
        'motivational',
        'custom',
      ]);
      const ALLOWED_MOODS = new Set<CompanionMoodId>([
        'happy',
        'calm',
        'tired',
        'stressed',
        'sad',
        'motivated',
        'unsure',
        'business',
        'savage',
      ]);

      const ALLOWED_SAVAGE_STYLES = new Set([
        'Auto',
        ...SAVAGE_15_STYLES,
        'Gen-Z Humor',
        'Dramatic Villain',
      ]);
      const ALLOWED_SAVAGE_ACTIONS = new Set([
        'roast_me',
        'savage_reply',
        'attitude_reply',
        'friendly_argument',
        'logic_check',
        'excuse_destroyer',
        'make_me_laugh',
      ]);
      const ALLOWED_SAVAGE_VOICES = new Set([
        'Savage Queen',
        'Playful Menace',
        'Deadpan Sarcastic',
        'Velvet Villain',
      ]);

      const ALLOWED_MADHHABS = new Set<MadhhabPreference>([
        'General',
        'Hanafi',
        'Maliki',
        "Shafi'i",
        'Hanbali',
      ]);

      const rawCompanionMode =
        companionContext && typeof companionContext === 'object'
          ? (companionContext as { mode?: unknown }).mode
          : undefined;

      const rawBp =
        companionContext &&
        typeof companionContext === 'object' &&
        (companionContext as { businessProfile?: unknown }).businessProfile &&
        typeof (companionContext as { businessProfile?: unknown }).businessProfile === 'object'
          ? ((companionContext as { businessProfile?: Record<string, unknown> }).businessProfile ??
              null)
          : null;

      const ALLOWED_INDUSTRIES = new Set([
        'retail_traditional',
        'manufacturing',
        'digital_online',
        'services',
        'finance_investment',
        'agriculture',
        'real_estate',
        'media_creative',
        'b2b_industrial',
        'emerging_tech',
        'other',
      ]);
      const ALLOWED_REVENUE_MODELS = new Set([
        'one_time',
        'subscription',
        'commission',
        'marketplace',
        'licensing',
        'advertising',
        'freemium',
        'usage_based',
        'retainer',
        'rental',
        'transaction_fee',
        'wholesale',
        'franchise',
        'recurring_service',
      ]);

      const sanitizedBusinessProfile = rawBp
        ? {
            businessName:
              typeof rawBp.businessName === 'string' ? rawBp.businessName.slice(0, 120) : undefined,
            industryCategory:
              typeof rawBp.industryCategory === 'string' && ALLOWED_INDUSTRIES.has(rawBp.industryCategory)
                ? (rawBp.industryCategory as BusinessProfileContext['industryCategory'])
                : undefined,
            industrySubType:
              typeof rawBp.industrySubType === 'string'
                ? rawBp.industrySubType.slice(0, 120)
                : undefined,
            revenueModel:
              typeof rawBp.revenueModel === 'string' && ALLOWED_REVENUE_MODELS.has(rawBp.revenueModel)
                ? (rawBp.revenueModel as BusinessProfileContext['revenueModel'])
                : undefined,
            countryOrMarket:
              typeof rawBp.countryOrMarket === 'string'
                ? rawBp.countryOrMarket.slice(0, 120)
                : undefined,
            productName:
              typeof rawBp.productName === 'string' ? rawBp.productName.slice(0, 120) : undefined,
            targetCustomer:
              typeof rawBp.targetCustomer === 'string' ? rawBp.targetCustomer.slice(0, 160) : undefined,
            currency:
              rawBp.currency === 'USD' ||
              rawBp.currency === 'EUR' ||
              rawBp.currency === 'GBP' ||
              rawBp.currency === 'INR'
                ? (rawBp.currency as 'USD' | 'EUR' | 'GBP' | 'INR')
                : ('BDT' as const),
            startupCapital:
              typeof rawBp.startupCapital === 'number' && Number.isFinite(rawBp.startupCapital)
                ? rawBp.startupCapital
                : undefined,
            unitCost: typeof rawBp.unitCost === 'number' && Number.isFinite(rawBp.unitCost) ? rawBp.unitCost : undefined,
            sellingPrice:
              typeof rawBp.sellingPrice === 'number' && Number.isFinite(rawBp.sellingPrice)
                ? rawBp.sellingPrice
                : undefined,
            monthlyFixedCosts:
              typeof rawBp.monthlyFixedCosts === 'number' && Number.isFinite(rawBp.monthlyFixedCosts)
                ? rawBp.monthlyFixedCosts
                : undefined,
            marketingBudget:
              typeof rawBp.marketingBudget === 'number' && Number.isFinite(rawBp.marketingBudget)
                ? rawBp.marketingBudget
                : undefined,
            monthlyUnitsGoal:
              typeof rawBp.monthlyUnitsGoal === 'number' && Number.isFinite(rawBp.monthlyUnitsGoal)
                ? rawBp.monthlyUnitsGoal
                : undefined,
            competitors:
              typeof rawBp.competitors === 'string' ? rawBp.competitors.slice(0, 200) : undefined,
            currentChallenge:
              typeof rawBp.currentChallenge === 'string'
                ? rawBp.currentChallenge.slice(0, 220)
                : undefined,
            businessGoal:
              typeof rawBp.businessGoal === 'string' ? rawBp.businessGoal.slice(0, 200) : undefined,
          }
        : undefined;

      const parsedCompanionContext: CompanionContextPayload | undefined =
        rawCompanionMode === 'business'
          ? {
              mode: 'business',
              mood: 'business',
              businessTopic:
                typeof (companionContext as { businessTopic?: unknown }).businessTopic === 'string'
                  ? (companionContext as { businessTopic: string }).businessTopic.slice(0, 160)
                  : undefined,
              businessProfile: sanitizedBusinessProfile,
            }
          : rawCompanionMode === 'companion'
            ? {
                mode: 'companion',
                personality: ALLOWED_PERSONALITIES.has(
                  (companionContext as { personality?: CompanionPersonalityId }).personality!
                )
                  ? (companionContext as { personality: CompanionPersonalityId }).personality
                  : undefined,
                mood: ALLOWED_MOODS.has((companionContext as { mood?: CompanionMoodId }).mood!)
                  ? (companionContext as { mood: CompanionMoodId }).mood
                  : undefined,
                customNote:
                  typeof (companionContext as { customNote?: unknown }).customNote === 'string'
                    ? (companionContext as { customNote: string }).customNote.slice(0, 1500)
                    : undefined,
                activity:
                  typeof (companionContext as { activity?: unknown }).activity === 'string'
                    ? (companionContext as { activity: string }).activity.slice(0, 120)
                    : undefined,
                girlfriendUltra: sanitizeGirlfriendUltraPayload(
                  (companionContext as { girlfriendUltra?: unknown }).girlfriendUltra
                ),
              }
            : rawCompanionMode === 'girlfriend'
              ? {
                  mode: 'girlfriend',
                  memoryNamespace: 'girlfriendMemory',
                  personality: ALLOWED_PERSONALITIES.has(
                    (companionContext as { personality?: CompanionPersonalityId }).personality!
                  )
                    ? (companionContext as { personality: CompanionPersonalityId }).personality
                    : undefined,
                  customNote:
                    typeof (companionContext as { customNote?: unknown }).customNote === 'string'
                      ? (companionContext as { customNote: string }).customNote.slice(0, 1500)
                      : undefined,
                  activity:
                    typeof (companionContext as { activity?: unknown }).activity === 'string'
                      ? (companionContext as { activity: string }).activity.slice(0, 120)
                      : undefined,
                  girlfriendUltra:
                    sanitizeGirlfriendUltraPayload(
                      (companionContext as { girlfriendUltra?: unknown }).girlfriendUltra
                    ) || { enabled: true },
                }
              : rawCompanionMode === 'jinn'
                ? {
                    mode: 'jinn',
                    memoryNamespace: 'jinnMemory',
                  }
                : rawCompanionMode === 'islamic'
              ? {
                  mode: 'islamic',
                  islamicTopic:
                    typeof (companionContext as { islamicTopic?: unknown }).islamicTopic === 'string'
                      ? (companionContext as { islamicTopic: string }).islamicTopic.slice(0, 120)
                      : undefined,
                  madhhabPreference: ALLOWED_MADHHABS.has(
                    (companionContext as { madhhabPreference?: MadhhabPreference }).madhhabPreference!
                  )
                    ? (companionContext as { madhhabPreference: MadhhabPreference }).madhhabPreference
                    : 'General',
                  includeTransliteration:
                    typeof (companionContext as { includeTransliteration?: unknown })
                      .includeTransliteration === 'boolean'
                      ? (companionContext as { includeTransliteration: boolean })
                          .includeTransliteration
                      : true,
                }
              : rawCompanionMode === 'savage'
                ? {
                    mode: 'savage',
                    mood: 'savage',
                    savageIntensity: (() => {
                      const rawInt = Number(
                        (companionContext as { savageIntensity?: unknown }).savageIntensity
                      );
                      if (Number.isFinite(rawInt) && rawInt >= 1 && rawInt <= 5) {
                        return Math.round(rawInt) as 1 | 2 | 3 | 4 | 5;
                      }
                      return undefined;
                    })(),
                    savageStyle: ALLOWED_SAVAGE_STYLES.has(
                      String((companionContext as { savageStyle?: unknown }).savageStyle || '')
                    )
                      ? normalizeSavageStyle((companionContext as { savageStyle: unknown }).savageStyle)
                      : undefined,
                    savageAction: ALLOWED_SAVAGE_ACTIONS.has(
                      String((companionContext as { savageAction?: unknown }).savageAction || '')
                    )
                      ? ((companionContext as { savageAction: CompanionContextPayload['savageAction'] })
                          .savageAction)
                      : undefined,
                    savageVoicePersonality: ALLOWED_SAVAGE_VOICES.has(
                      String(
                        (companionContext as { savageVoicePersonality?: unknown })
                          .savageVoicePersonality || ''
                      )
                    )
                      ? ((
                          companionContext as {
                            savageVoicePersonality: CompanionContextPayload['savageVoicePersonality'];
                          }
                        ).savageVoicePersonality)
                      : undefined,
                    savageComedyMemory:
                      typeof (companionContext as { savageComedyMemory?: unknown })
                        .savageComedyMemory === 'boolean'
                        ? (companionContext as { savageComedyMemory: boolean }).savageComedyMemory
                        : undefined,
                    savageProfanityEnabled:
                      typeof (companionContext as { savageProfanityEnabled?: unknown })
                        .savageProfanityEnabled === 'boolean'
                        ? (companionContext as { savageProfanityEnabled: boolean })
                            .savageProfanityEnabled
                        : undefined,
                  }
                : undefined;

      const allowMemoriesForTurn =
        prefs.memoryEnabled &&
        ((parsedCompanionContext?.mode !== 'companion' &&
          parsedCompanionContext?.mode !== 'girlfriend') ||
          prefs.companionMemoryEnabled !== false) &&
        (parsedCompanionContext?.mode !== 'savage' ||
          (parsedCompanionContext.savageComedyMemory ?? prefs.savageComedyMemory) !== false);

      // Parallel context loading + instant zero-blocking emotion signal + intelligent model routing
      const [allUserMemories, userItems, emotionSignal] = await Promise.all([
        allowMemoriesForTurn
          ? (db
              .select()
              .from(memories)
              .where(eq(memories.userId, userId))
              .orderBy(desc(memories.isPinned), desc(memories.importance), desc(memories.updatedAt))
              .limit(45) as unknown as Promise<MemoryItem[]>)
          : Promise.resolve([] as MemoryItem[]),
        db
          .select()
          .from(assistantItems)
          .where(eq(assistantItems.userId, userId))
          .orderBy(desc(assistantItems.createdAt))
          .limit(15) as unknown as Promise<AssistantItem[]>,
        analyzeEmotionalContext(
          effectiveUserPrompt,
          historyRows.slice(-6).map((m) => ({ role: m.role, content: m.content }))
        ),
      ]);

      const relevantMemories = selectRelevantMemories(allUserMemories, effectiveUserPrompt, 12);
      const route = selectModelRoute({
        prompt: effectiveUserPrompt,
        hasAttachments: validAttachments.length > 0,
        userRoutingMode: prefs.routingMode,
        userModel: prefs.model,
        userThinkingLevel: prefs.thinkingLevel,
        useWebSearch: Boolean(useWebSearch),
        isVoiceOrCallMode: Boolean(isVoiceOrCallMode),
      });

      // Enforce plan-allowed model tier on the backend
      const allowedTier = entitlement.limits.allowedModelTier;
      if (allowedTier === 'FAST' && route.tier !== 'FAST') {
        route.tier = 'FAST';
        route.model = 'gemini-3.5-flash-lite';
        route.thinkingLevel = 'MINIMAL';
      } else if (allowedTier === 'SMART' && route.tier === 'DEEP') {
        route.tier = 'SMART';
        route.model = 'gemini-3.5-flash-lite';
        route.thinkingLevel = 'LOW';
      }
      activeModel = route.model;

      sendEvent('emotion', emotionSignal);

      const browserContextBlock =
        activeBrowserContext &&
        typeof activeBrowserContext === 'object' &&
        typeof (activeBrowserContext as { url?: unknown }).url === 'string'
          ? `\n\nCURRENT OPEN INBUILT BROWSER TAB:\n- Title: ${String((activeBrowserContext as { title?: unknown }).title || '')}\n- URL: ${String((activeBrowserContext as { url?: unknown }).url || '')}\n- Excerpt: ${String((activeBrowserContext as { excerpt?: unknown }).excerpt || '').slice(0, 2000)}`
          : '';

      const tradingContextBlock =
        activeTradingContext &&
        typeof activeTradingContext === 'object' &&
        typeof (activeTradingContext as { symbol?: unknown }).symbol === 'string' &&
        String((activeTradingContext as { symbol?: unknown }).symbol).trim()
          ? `\n\nACTIVE TRADING VISION MARKET CONTEXT (Twelve Data):\n- Selected Symbol: ${String((activeTradingContext as { symbol?: unknown }).symbol).trim()}\n- Interval: ${String((activeTradingContext as { interval?: unknown }).interval || '5min')}\n- Classification: ${String((activeTradingContext as { marketClassification?: unknown }).marketClassification || 'UNKNOWN')}\n- Latest Cached Quote: ${(activeTradingContext as { latestPrice?: unknown }).latestPrice ?? 'Not yet loaded'}\n- Feed State: ${String((activeTradingContext as { feedState?: unknown }).feedState || 'UNKNOWN')}`
          : '';

      const [featureFlags, savageAdminConfig] = await Promise.all([
        getFeatureFlagsConfig(),
        getSavageEngineAdminConfig(),
      ]);
      const effectiveCompanionContext =
        parsedCompanionContext?.mode === 'business' && !featureFlags.businessmanMode
          ? { mode: 'companion' as const }
          : parsedCompanionContext?.mode === 'islamic' && !featureFlags.islamicMode
            ? { mode: 'companion' as const }
            : parsedCompanionContext?.mode === 'savage' &&
                (!featureFlags.savageEngine || !savageAdminConfig.enabled)
              ? { mode: 'companion' as const }
              : parsedCompanionContext;

      const activeStrictMode = resolveStrictPersonalityMode({
        companionContext: effectiveCompanionContext,
        preferences: prefs as unknown as Partial<UserPreferences>,
        savageGloballyEnabled: featureFlags.savageEngine && savageAdminConfig.enabled,
      });

      const filteredMemories = filterMemoriesForMode(relevantMemories, activeStrictMode, {
        allowSavageComedyMemory:
          savageAdminConfig.comedyMemoryEnabled &&
          (effectiveCompanionContext?.savageComedyMemory ?? prefs.savageComedyMemory) !== false,
      });

      const recentAssistantReplies = historyRows
        .filter((m) => m.role === 'assistant')
        .slice(-4)
        .map((m) => m.content);

      const recentAssistantRoasts =
        activeStrictMode === 'savage' ? recentAssistantReplies : [];

      const ownerVerified = isVerifiedOwnerAccount(req);
      const founderBrain = ownerVerified ? await getActiveFounderBrainContext() : null;

      const girlfriendTurnConfig =
        activeStrictMode === 'girlfriend'
          ? generateGirlfriendResponse({
              userMessage: effectiveUserPrompt,
              girlfriendConversationHistory: historyRows.slice(-8).map((m) => ({
                role: m.role,
                content: m.content,
              })),
              girlfriendEmotionalState: effectiveCompanionContext?.girlfriendUltra?.activeEmotion,
              girlfriendPersonalityConfig: effectiveCompanionContext?.girlfriendUltra
                ? {
                    nickname: effectiveCompanionContext.girlfriendUltra.nickname,
                    proactiveLevel: effectiveCompanionContext.girlfriendUltra.proactiveLevel,
                    scoldingLevel: effectiveCompanionContext.girlfriendUltra.scoldingLevel,
                    affectionLevel: effectiveCompanionContext.girlfriendUltra.affectionLevel,
                    jealousyLevel: effectiveCompanionContext.girlfriendUltra.jealousyLevel,
                    humorLevel: effectiveCompanionContext.girlfriendUltra.humorLevel,
                    playfulnessLevel: effectiveCompanionContext.girlfriendUltra.playfulnessLevel,
                    personalityPreset: effectiveCompanionContext.girlfriendUltra.personalityPreset,
                    personalityIntensity:
                      effectiveCompanionContext.girlfriendUltra.personalityIntensity,
                    customPersonalityDesc:
                      effectiveCompanionContext.girlfriendUltra.customPersonalityDesc,
                    roomTheme: effectiveCompanionContext.girlfriendUltra.roomTheme,
                    timezone: effectiveCompanionContext.girlfriendUltra.timezone,
                  }
                : undefined,
              languagePreference: prefs.language,
              quietMode: Boolean(prefs.quietMode),
            })
          : null;

      const systemInstruction =
        buildFaizaSystemPrompt({
          preferences: prefs as unknown as Partial<UserPreferences>,
          memories: filteredMemories,
          assistantItems: userItems,
          conversationSummary,
          userName: req.dbUser?.displayName,
          latestUserMessage: effectiveUserPrompt,
          emotionSignal: girlfriendTurnConfig?.emotionSignal ?? emotionSignal,
          routingTier: route.tier,
          isVoiceOrCallMode: Boolean(isVoiceOrCallMode),
          companionContext: effectiveCompanionContext,
          isVerifiedOwner: ownerVerified,
          founderProfile: founderBrain?.profile ?? null,
          founderMemories: founderBrain?.memories ?? [],
          savageAdminConfig,
          recentAssistantRoasts,
          recentAssistantReplies,
        }) +
        browserContextBlock +
        tradingContextBlock;

      const contents: Content[] = [];
      for (const msg of historyRows) {
        const isLastUserMessage = savedUserMsg ? msg.id === savedUserMsg.id : false;

        if (isLastUserMessage && validAttachments.length > 0) {
          const parts: Part[] = [];
          for (const att of validAttachments) {
            if (
              att.mimeType.startsWith('image/') ||
              att.mimeType === 'application/pdf' ||
              att.mimeType.startsWith('audio/')
            ) {
              parts.push({ inlineData: { mimeType: att.mimeType, data: att.data } });
            } else {
              try {
                const decoded = Buffer.from(att.data, 'base64').toString('utf8').slice(0, 20000);
                parts.push({ text: `[File: ${att.name}]\n\`\`\`\n${decoded}\n\`\`\`` });
              } catch {
                parts.push({ text: `[Attached file: ${att.name}]` });
              }
            }
          }
          if (userText) parts.push({ text: userText });
          contents.push({ role: 'user', parts });
        } else {
          contents.push({
            role: msg.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: msg.content }],
          });
        }
      }

      const enableSearch = route.autoSearch;
      const hasUrlsInPrompt = /https?:\/\/[^\s]+/i.test(effectiveUserPrompt);

      if (enableSearch) {
        sendEvent('status', { state: 'SEARCHING' });
      } else {
        sendEvent('status', { state: 'THINKING' });
      }

      const keyCandidates = keyResolution.autoRotateOnQuota
        ? keyResolution.candidates
        : keyResolution.candidates.slice(0, 1);

      const youtubeToolsSet = new Set(['open_youtube', 'search_youtube', 'play_youtube_music', 'control_media']);
      const advancedToolsSet = new Set(['fetch_and_analyze_webpage', 'open_url', 'search_conversation_history', 'get_calendar_agenda']);
      const permittedDeclarations = faizaFunctionDeclarations.filter((decl) => {
        if (!decl.name) return true;
        if (!entitlement.limits.youtubeCommands && youtubeToolsSet.has(decl.name)) return false;
        if (!entitlement.limits.advancedTools && advancedToolsSet.has(decl.name)) return false;
        return true;
      });
      const tools: Array<Record<string, unknown>> = [
        { functionDeclarations: permittedDeclarations },
      ];
      if (enableSearch) tools.unshift({ googleSearch: {} });
      if (hasUrlsInPrompt && entitlement.limits.advancedTools) tools.push({ urlContext: {} });

      const config: Record<string, unknown> = {
        systemInstruction,
        thinkingConfig: resolveThinkingConfig(activeModel, route.thinkingLevel),
        tools,
        ...(enableSearch || (hasUrlsInPrompt && entitlement.limits.advancedTools)
          ? { toolConfig: { includeServerSideToolInvocations: true } }
          : {}),
      };

      let assistantText = '';
      const executedTools: ToolExecutionRecord[] = [];
      const groundingMap = new Map<string, GroundingSource>();
      let activeKeyCandidate = keyCandidates[0] || null;

      const runTurnStream = async (turnContents: Content[]) => {
        const candidateModels = getTextFallbackChain(activeModel);
        let lastErr: unknown = null;

        for (let keyIdx = 0; keyIdx < keyCandidates.length; keyIdx++) {
          const keyCandidate = keyCandidates[keyIdx];
          activeKeyCandidate = keyCandidate;
          const ai = createGeminiClientForKey(keyCandidate.apiKey);
          for (const modelToUse of candidateModels) {
            let emittedAnyOutput = false;
            const modelParts: Part[] = [];
            const pendingFunctionCalls: Array<{
              id?: string;
              name: string;
              args: Record<string, unknown>;
            }> = [];

            const attemptConfig: Record<string, unknown> = {
              ...config,
              thinkingConfig: resolveThinkingConfig(
                modelToUse,
                modelToUse === 'gemini-3.5-flash-lite' ||
                  modelToUse === 'gemini-3.5-flash' ||
                  modelToUse === 'gemini-3.1-flash-lite'
                  ? 'MINIMAL'
                  : route.thinkingLevel
              ),
            };

            const runWithClient = async (useConfig: Record<string, unknown>) => {
              const stream = await withRetryAndTimeout(
                () =>
                  ai.models.generateContentStream({
                    model: modelToUse,
                    contents: turnContents,
                    config: useConfig as never,
                  }),
                { timeoutMs: 22000, maxRetries: 0 }
              );

              for await (const chunk of stream) {
                if (abortController.signal.aborted) break;

                const gChunks = chunk.candidates?.[0]?.groundingMetadata?.groundingChunks;
                if (Array.isArray(gChunks) && gChunks.length > 0) {
                  sendEvent('status', { state: 'ANALYZING' });
                  for (const gc of gChunks) {
                    if (gc?.web?.uri) {
                      groundingMap.set(gc.web.uri, {
                        uri: gc.web.uri,
                        title: gc.web.title || gc.web.uri,
                      });
                    }
                  }
                }

                const textChunk = chunk.text;
                if (textChunk) {
                  emittedAnyOutput = true;
                  assistantText += textChunk;
                  if (activeStrictMode === 'savage') {
                    const prevVisible = extractStreamingSavageReply(
                      assistantText.slice(0, -textChunk.length)
                    );
                    const nextVisible = extractStreamingSavageReply(assistantText);
                    if (nextVisible.length > prevVisible.length) {
                      sendEvent('chunk', { text: nextVisible.slice(prevVisible.length) });
                    }
                  } else if (activeStrictMode === 'girlfriend') {
                    sendEvent('chunk', { text: sanitizeGirlfriendReplyText(textChunk) });
                  } else {
                    sendEvent('chunk', { text: textChunk });
                  }
                }

                const candParts = chunk.candidates?.[0]?.content?.parts;
                if (candParts && candParts.length > 0) {
                  modelParts.push(...candParts);
                }

                if (chunk.functionCalls && chunk.functionCalls.length > 0) {
                  emittedAnyOutput = true;
                  for (const fc of chunk.functionCalls) {
                    if (fc.name) {
                      pendingFunctionCalls.push({
                        id: fc.id,
                        name: fc.name,
                        args: (fc.args || {}) as Record<string, unknown>,
                      });
                    }
                  }
                }
              }
            };

            const attemptStart = Date.now();
            try {
              activeModel = modelToUse;
              await runWithClient(attemptConfig);
              void recordManagedKeyUsage(keyCandidate.id, keyCandidate.source, true, null, {
                latencyMs: Date.now() - attemptStart,
                httpStatus: 200,
                nextHealthStatus: 'HEALTHY',
                cooldownSeconds: keyResolution.cooldownSeconds,
              });
              return { modelParts, pendingFunctionCalls };
            } catch (err) {
              lastErr = err;
              const attemptLatency = Date.now() - attemptStart;
              const classified = classifyGeminiError(err);
              void recordManagedKeyUsage(keyCandidate.id, keyCandidate.source, false, classified.message, {
                latencyMs: attemptLatency,
                httpStatus: classified.httpStatus,
                nextHealthStatus: classified.nextHealthStatus,
                cooldownSeconds: keyResolution.cooldownSeconds,
              });

              if (classified.category === 'NOT_FOUND') {
                markModelUnsupported(modelToUse);
                continue;
              }
              if (classified.httpStatus === 400 && classified.message.toLowerCase().includes('thinking')) {
                const withoutThinking = { ...attemptConfig };
                delete withoutThinking.thinkingConfig;
                try {
                  await runWithClient(withoutThinking);
                  void recordManagedKeyUsage(keyCandidate.id, keyCandidate.source, true, null, {
                    latencyMs: Date.now() - attemptStart,
                    httpStatus: 200,
                    nextHealthStatus: 'HEALTHY',
                    cooldownSeconds: keyResolution.cooldownSeconds,
                  });
                  return { modelParts, pendingFunctionCalls };
                } catch (retryErr) {
                  lastErr = retryErr;
                  continue;
                }
              }
              if (
                classified.httpStatus === 400 &&
                !emittedAnyOutput &&
                Array.isArray(attemptConfig.tools) &&
                attemptConfig.tools.length > 1
              ) {
                const compatConfig: Record<string, unknown> = {
                  ...attemptConfig,
                  tools:
                    permittedDeclarations.length > 0
                      ? [{ functionDeclarations: permittedDeclarations }]
                      : undefined,
                };
                delete compatConfig.toolConfig;
                if (!compatConfig.tools) delete compatConfig.tools;
                try {
                  await runWithClient(compatConfig);
                  void recordManagedKeyUsage(keyCandidate.id, keyCandidate.source, true, null, {
                    latencyMs: Date.now() - attemptStart,
                    httpStatus: 200,
                    nextHealthStatus: 'HEALTHY',
                    cooldownSeconds: keyResolution.cooldownSeconds,
                  });
                  return { modelParts, pendingFunctionCalls };
                } catch (compatErr) {
                  lastErr = compatErr;
                  continue;
                }
              }
              if (!emittedAnyOutput && classified.shouldFailoverKey && keyIdx + 1 < keyCandidates.length) {
                const nextCand = keyCandidates[keyIdx + 1];
                void recordFailoverEvent({
                  userId,
                  fromKeyId: keyCandidate.source === 'MANAGED' ? keyCandidate.id ?? null : null,
                  fromKeyLabel: keyCandidate.label,
                  toKeyId: nextCand.source === 'MANAGED' ? nextCand.id ?? null : null,
                  toKeyLabel: nextCand.label,
                  model: modelToUse,
                  endpoint: '/api/chat/stream',
                  httpStatus: classified.httpStatus,
                  reason: `${classified.category}: ${classified.message.slice(0, 180)}`,
                  latencyMs: attemptLatency,
                });
                break;
              }
              if (!emittedAnyOutput && classified.category === 'TRANSIENT') {
                continue;
              }
              throw err;
            }
          }
        }

        // Cross-provider automatic failover via FAIZA Universal AI Orchestrator
        // Preserves full system prompt, personality, conversation history, already-executed tool results,
        // and already-emitted text so there are zero duplicated side effects or repeated spoken phrases.
        try {
          const normalizedMessages: NormalizedMessage[] = turnContents.map((c) => {
            const textParts: string[] = [];
            const attachments: NormalizedAttachment[] = [];
            for (const p of (c.parts || []) as Array<Record<string, unknown>>) {
              if (typeof p.text === 'string' && p.text.trim()) textParts.push(p.text);
              const inline = p.inlineData as { mimeType?: string; data?: string } | undefined;
              if (inline?.mimeType && inline?.data) {
                attachments.push({ mimeType: inline.mimeType, dataBase64: inline.data });
              }
            }
            return {
              role: c.role === 'model' ? 'assistant' : 'user',
              content: textParts.join('\n'),
              ...(attachments.length > 0 ? { attachments } : {}),
            };
          });

          const alreadyExecuted: NormalizedToolResult[] = executedTools.map((t, idx) => ({
            toolCallId: `exec_${idx}_${t.name}`,
            name: t.name,
            result: (t.result || {}) as Record<string, unknown>,
          }));

          const hasImages = normalizedMessages.some((m) =>
            Boolean(m.attachments?.some((a) => a.mimeType.startsWith('image/')))
          );

          const orchRes = await executeOrchestratedStream(
            {
              userId,
              module: activeStrictMode ? `chat:${activeStrictMode}` : 'chat',
              taskId: conversationId || undefined,
              systemInstruction,
              personalityLabel: activeStrictMode || undefined,
              messages: normalizedMessages,
              executedToolResults: alreadyExecuted.length > 0 ? alreadyExecuted : undefined,
              alreadyEmittedText: assistantText || undefined,
              requirements: {
                streaming: true,
                vision: hasImages,
              },
              signal: abortController.signal,
            },
            {
              onStatus: (st) => {
                if (st.phase === 'SWITCHING' || st.phase === 'RESUMING') {
                  sendEvent('status', { state: 'THINKING' });
                }
              },
              onChunk: (deltaText) => {
                if (!deltaText) return;
                assistantText += deltaText;
                if (activeStrictMode === 'savage') {
                  const prevVisible = extractStreamingSavageReply(
                    assistantText.slice(0, -deltaText.length)
                  );
                  const nextVisible = extractStreamingSavageReply(assistantText);
                  if (nextVisible.length > prevVisible.length) {
                    sendEvent('chunk', { text: nextVisible.slice(prevVisible.length) });
                  }
                } else if (activeStrictMode === 'girlfriend') {
                  sendEvent('chunk', { text: sanitizeGirlfriendReplyText(deltaText) });
                } else {
                  sendEvent('chunk', { text: deltaText });
                }
              },
            }
          );
          activeModel = `${orchRes.provider}:${orchRes.model}`;
          return { modelParts: [], pendingFunctionCalls: [] };
        } catch (orchErr) {
          throw lastErr || orchErr || new Error('FAIZA AI models are temporarily busy. Please try again.');
        }
      };

      let turnContents = [...contents];
      for (let step = 0; step < 3; step++) {
        if (abortController.signal.aborted) break;
        const { modelParts, pendingFunctionCalls } = await runTurnStream(turnContents);

        if (pendingFunctionCalls.length === 0) break;

        sendEvent('status', { state: 'TOOL_EXECUTING' });
        const responseParts: Part[] = [];
        const gmailAccessToken = req.header('x-gmail-access-token') || null;
        for (const fc of pendingFunctionCalls) {
          const { result, clientAction } = await executeFaizaTool(userId, fc.name, fc.args, {
            gmailAccessToken,
            activeTradingContext:
              activeTradingContext && typeof activeTradingContext === 'object'
                ? (activeTradingContext as import('./src/types/faiza.ts').ActiveTradingContextPayload)
                : null,
          });
          const record: ToolExecutionRecord = {
            name: fc.name,
            args: fc.args,
            result,
            phase: 'COMPLETED',
          };
          executedTools.push(record);
          sendEvent('tool', record);
          if (clientAction) {
            sendEvent('action', clientAction);
          }

          responseParts.push({
            functionResponse: {
              id: fc.id,
              name: fc.name,
              response: result,
            },
          });
        }

        sendEvent('status', { state: 'THINKING' });
        turnContents = [
          ...turnContents,
          { role: 'model', parts: modelParts },
          { role: 'user', parts: responseParts },
        ];
      }

      if (!abortController.signal.aborted && assistantText.trim()) {
        const isSavageTurn = activeStrictMode === 'savage';
        const isGirlfriendTurn = activeStrictMode === 'girlfriend';
        let finalReplyText = assistantText;
        let finalEmotionSignal = girlfriendTurnConfig?.emotionSignal ?? emotionSignal;
        let savageMeta: { faizaEmotion?: string; voiceStyle?: string; parsedFromAi?: boolean } | undefined;
        let girlfriendMeta:
          | {
              activeEmotion: string;
              intensity: number;
              voiceStyleHint: string;
              topicContext: string;
            }
          | undefined;

        if (isSavageTurn) {
          const fallbackFaizaEmotion = resolveFaizaEmotion({
            userText: effectiveUserPrompt,
            emotionSignal,
            autoDetect: true,
          });
          const parsed = parseSavageStructuredResponse(assistantText, fallbackFaizaEmotion);
          const resolvedFaizaEmotion = resolveFaizaEmotion({
            aiEmotion: parsed.parsedFromAi ? parsed.emotion : null,
            latestText: parsed.reply,
            userText: effectiveUserPrompt,
            emotionSignal,
            autoDetect: true,
          });
          finalReplyText = parsed.reply || assistantText;
          savageMeta = {
            faizaEmotion: resolvedFaizaEmotion,
            voiceStyle: parsed.voiceStyle,
            parsedFromAi: parsed.parsedFromAi,
          };
          if (prefs.savageAutoExpression !== false) {
            finalEmotionSignal = mapFaizaEmotionToEmotionSignal(
              resolvedFaizaEmotion,
              `Savage 2.0 (${parsed.parsedFromAi ? 'ai-json' : 'context-fallback'})`
            );
            sendEvent('emotion', finalEmotionSignal);
          }
        } else if (isGirlfriendTurn && girlfriendTurnConfig) {
          finalReplyText = sanitizeGirlfriendReplyText(assistantText);
          const gfVoiceHint = buildGirlfriendModeVoiceStyleHint({
            emotion: girlfriendTurnConfig.emotion,
            language: girlfriendTurnConfig.contextPayload.detectedLanguage,
          });
          finalEmotionSignal = {
            ...girlfriendTurnConfig.emotionSignal,
            voiceStyleHint: gfVoiceHint,
          };
          girlfriendMeta = {
            activeEmotion: girlfriendTurnConfig.emotion,
            intensity: girlfriendTurnConfig.intensity,
            voiceStyleHint: gfVoiceHint,
            topicContext: girlfriendTurnConfig.topicContext,
          };
          sendEvent('emotion', finalEmotionSignal);
        }

        const groundingSources = Array.from(groundingMap.values());
        const [savedAssistant] = await db
          .insert(messages)
          .values({
            conversationId,
            userId,
            role: 'assistant',
            content: finalReplyText,
            metadata: {
              model: activeModel,
              routingTier: route.tier,
              mode: activeStrictMode,
              emotion: finalEmotionSignal,
              ...(savageMeta ? { savage: savageMeta } : {}),
              ...(girlfriendMeta ? { girlfriend: girlfriendMeta } : {}),
              toolCalls: executedTools.length > 0 ? executedTools : undefined,
              groundingSources: groundingSources.length > 0 ? groundingSources : undefined,
            },
          })
          .returning();

        await db
          .update(conversations)
          .set({ updatedAt: new Date() })
          .where(eq(conversations.id, conversationId));

        sendEvent('done', {
          message: savedAssistant,
          conversationId,
          emotion: finalEmotionSignal,
          routingTier: route.tier,
        });

        await logUsage({
          userId,
          keyId: activeKeyCandidate?.source === 'MANAGED' ? activeKeyCandidate.id ?? null : null,
          keyLabel: activeKeyCandidate?.label ?? null,
          model: activeModel,
          endpoint: isSavageTurn
            ? '/api/chat/stream?mode=savage'
            : isGirlfriendTurn
              ? '/api/chat/stream?mode=girlfriend'
              : '/api/chat/stream',
          status: 'success',
          latencyMs: Date.now() - startTime,
        });

        if (prefs.memoryEnabled && effectiveUserPrompt) {
          void extractAndPersistMemories({
            userId,
            userMessage: effectiveUserPrompt,
            assistantMessage: finalReplyText,
            mode: activeStrictMode,
            allowComedyMemory:
              isSavageTurn &&
              savageAdminConfig.comedyMemoryEnabled &&
              (effectiveCompanionContext?.savageComedyMemory ?? prefs.savageComedyMemory) !== false,
          });
        }

        if (historyRows.length >= 15) {
          void maybeRefreshConversationSummary(conversationId, userId);
        }
      } else {
        sendEvent('done', { conversationId, aborted: abortController.signal.aborted });
      }
    } catch (err: unknown) {
      const sanitized = sanitizeGeminiError(err);
      await logUsage({
        userId,
        model: activeModel,
        endpoint: '/api/chat/stream',
        status: 'error',
        latencyMs: Date.now() - startTime,
        errorMessage: err instanceof Error ? err.message : String(err),
      });
      sendEvent('error', { error: sanitized.message });
    } finally {
      if (!res.writableEnded) res.end();
    }
  });

  app.get('/api/youtube/search', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    const entitlement = await resolveUserEntitlement({
      userId,
      verifiedDeviceId: req.verifiedDevice?.verified ? req.verifiedDevice.deviceId : null,
      ipAddress: req.clientIp,
    });
    if (!entitlement.deviceAuthorized) {
      return res.status(403).json({ error: entitlement.deviceMismatchMessage || DEVICE_LOCKED_MESSAGE });
    }
    if (!entitlement.limits.youtubeCommands) {
      return res.status(403).json({
        error: 'YouTube playback and search commands require FAIZA Plus or Pro Lifetime License.',
      });
    }
    if (!checkRateLimit(`yt:${userId}`, 30, 60_000)) {
      return res.status(429).json({ error: 'Too many YouTube search requests. Please wait briefly.' });
    }
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!q) {
      return res.status(400).json({ error: 'Query parameter q is required.' });
    }
    const result = await searchYouTubeVideos(q, 8);
    res.json(result);
  });

  app.post('/api/gmail/ai-draft', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    const { instruction, recipient, tone, replyToSubject, replyToFrom, replyToBody } = req.body || {};
    const promptText = typeof instruction === 'string' ? instruction.trim().slice(0, 1500) : '';
    if (!promptText && !replyToSubject) {
      return res.status(400).json({ error: 'Please describe what the email should say.' });
    }

    try {
      const prefs = await getUserPreferencesByUserId(userId);
      const userPrompt = [
        `Draft a clean, natural email on behalf of ${req.dbUser!.displayName || req.dbUser!.email}.`,
        recipient ? `Recipient: ${String(recipient).slice(0, 200)}` : '',
        tone ? `Requested tone: ${String(tone).slice(0, 60)}` : '',
        `Preferred language mode: ${prefs.language || 'Auto'} (match the user's instruction language: English, Bengali, or Banglish).`,
        replyToSubject
          ? `Replying to email:\nFrom: ${String(replyToFrom || '').slice(0, 200)}\nSubject: ${String(
              replyToSubject
            ).slice(0, 240)}\nSnippet/Body: ${String(replyToBody || '').slice(0, 1200)}`
          : '',
        `User instruction: ${promptText || 'Write a helpful, polite reply.'}`,
        `Respond ONLY with valid JSON: {"subject":"...","body":"..."}. Do not include markdown fences.`,
      ]
        .filter(Boolean)
        .join('\n');

      const { result: response } = await runTextModelChain(userId, DEFAULT_CHAT_MODEL, (ai, model) =>
        ai.models.generateContent({
          model,
          contents: userPrompt,
          config: {
            responseMimeType: 'application/json',
            temperature: 0.55,
            maxOutputTokens: 900,
          },
        })
      );

      const raw = (response.text || '').trim();
      const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      let parsed: { subject?: string; body?: string } = {};
      try {
        parsed = JSON.parse(cleaned) as { subject?: string; body?: string };
      } catch {
        const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          try {
            parsed = JSON.parse(jsonMatch[0]) as { subject?: string; body?: string };
          } catch {
            parsed = { body: cleaned };
          }
        } else {
          parsed = { body: cleaned };
        }
      }
      res.json({
        subject:
          typeof parsed.subject === 'string' && parsed.subject.trim()
            ? parsed.subject.trim().slice(0, 240)
            : replyToSubject
              ? `Re: ${String(replyToSubject).replace(/^Re:\s*/i, '')}`
              : 'Quick note',
        body: typeof parsed.body === 'string' ? parsed.body.trim() : '',
      });
    } catch (err) {
      const sanitized = sanitizeGeminiError(err);
      res.status(sanitized.status).json({ error: sanitized.message });
    }
  });

  // Proactive silence check-in during active Call Mode (only when user opted into proactive conversation & not Quiet Mode)
  app.post('/api/call/proactive-prompt', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    const { conversationId } = req.body || {};

    try {
      const prefs = await getUserPreferencesByUserId(userId);
      if (prefs.quietMode || prefs.proactiveConversation === false || prefs.silenceBehavior === 'Silent') {
        return res.json({ shouldSpeak: false, text: '' });
      }
      const keyCheck = await resolveGeminiKeyCandidates(userId);
      if (keyCheck.maintenanceMode || keyCheck.candidates.length === 0) {
        return res.json({ shouldSpeak: false, text: '' });
      }

      const history =
        typeof conversationId === 'string' && conversationId
          ? (
              await db
                .select()
                .from(messages)
                .where(and(eq(messages.conversationId, conversationId), eq(messages.userId, userId)))
                .orderBy(desc(messages.createdAt))
                .limit(6)
            ).reverse()
          : [];

      const lastMsg = history[history.length - 1];
      // Do not force a new topic if conversation appears closed
      if (lastMsg && /\b(bye|goodnight|talk later|done for now|stop|quiet)\b/i.test(lastMsg.content)) {
        return res.json({ shouldSpeak: false, text: '' });
      }

      const transcriptSnippet = history
        .map((m) => `${m.role === 'user' ? 'User' : 'FAIZA'}: ${m.content}`)
        .join('\n');

      const { result: response } = await runTextModelChain(userId, 'gemini-3.5-flash-lite', (ai, model) =>
        ai.models.generateContent({
          model,
          contents: `The user has been silent for ${prefs.silenceTimeoutSec} seconds on an active voice call with FAIZA.
Decide if a short, gentle, natural check-in fits the context, OR if staying quiet is better.
If the user was wrapping up or already answered completely and no prompt is needed, return exactly: SILENCE
Otherwise return ONE warm, brief sentence (max 14 words) in the user's language (${prefs.language}) to gently check in or offer a helpful next thought.

Recent conversation:
${transcriptSnippet || '(Call just started)'}`,
          config: { thinkingConfig: resolveThinkingConfig(model, 'MINIMAL') },
        })
      );

      const text = (response.text || '').trim();
      if (!text || text.toUpperCase() === 'SILENCE') {
        return res.json({ shouldSpeak: false, text: '' });
      }
      res.json({ shouldSpeak: true, text });
    } catch {
      res.json({ shouldSpeak: false, text: '' });
    }
  });

  app.post('/api/personality/preview', requireAuth, async (req: AuthRequest, res: Response) => {
    const startTime = Date.now();
    const userId = req.dbUser!.id;
    const samplePrompt =
      typeof req.body?.samplePrompt === 'string' && req.body.samplePrompt.trim()
        ? req.body.samplePrompt.trim().slice(0, 400)
        : 'Hey Faiza, I had a long day working on my project. How are you?';
    const previewPrefs = req.body?.preferences || {};

    let usedModel = DEFAULT_CHAT_MODEL;
    try {
      const systemInstruction = buildFaizaSystemPrompt({
        preferences: previewPrefs,
        userName: req.dbUser?.displayName,
      });

      const { result: response, model } = await runTextModelChain(
        userId,
        DEFAULT_CHAT_MODEL,
        (ai, candidateModel) =>
          ai.models.generateContent({
            model: candidateModel,
            contents: samplePrompt,
            config: {
              systemInstruction,
              thinkingConfig: resolveThinkingConfig(candidateModel, 'LOW'),
            },
          })
      );
      usedModel = model;

      await logUsage({
        userId,
        model: usedModel,
        endpoint: '/api/personality/preview',
        status: 'success',
        latencyMs: Date.now() - startTime,
      });

      res.json({ preview: response.text || '' });
    } catch (err: unknown) {
      const sanitized = sanitizeGeminiError(err);
      await logUsage({
        userId,
        model: usedModel,
        endpoint: '/api/personality/preview',
        status: 'error',
        latencyMs: Date.now() - startTime,
        errorMessage: err instanceof Error ? err.message : String(err),
      });
      res.status(sanitized.status).json({ error: sanitized.message });
    }
  });

  app.post('/api/voice/speak', requireAuth, async (req: AuthRequest, res: Response) => {
    const startTime = Date.now();
    const userId = req.dbUser!.id;
    const featureFlags = await getFeatureFlagsConfig();
    if (!featureFlags.voiceAssistant) {
      return res.status(403).json({ error: 'Voice assistant is currently disabled by administrator.' });
    }

    const entitlement = await resolveUserEntitlement({
      userId,
      verifiedDeviceId: req.verifiedDevice?.verified ? req.verifiedDevice.deviceId : null,
      ipAddress: req.clientIp,
    });
    if (!entitlement.deviceAuthorized) {
      return res.status(403).json({ error: entitlement.deviceMismatchMessage || DEVICE_LOCKED_MESSAGE });
    }

    if (!checkRateLimit(`tts:${userId}`, 35, 60_000)) {
      return res.status(429).json({ error: 'Voice rate limit reached. Please wait a moment.' });
    }

    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const emotionName = typeof req.body?.emotion === 'string' ? req.body.emotion.trim() : '';
    const intensityNum =
      typeof req.body?.intensity === 'number' && Number.isFinite(req.body.intensity)
        ? Math.min(1, Math.max(0, req.body.intensity))
        : null;
    const baseStyle =
      typeof req.body?.style === 'string' && req.body.style.trim()
        ? req.body.style.trim()
        : 'Sweet, soft, warm, calm, gentle, natural and expressive feminine voice';
    const styleHint =
      emotionName && emotionName !== 'NEUTRAL'
        ? `${baseStyle} (${emotionName.toLowerCase()} emotional nuance${intensityNum !== null ? `, intensity ${Math.round(intensityNum * 100)}%` : ''})`
        : baseStyle;

    if (!text) return res.status(400).json({ error: 'Text is required for speech generation.' });

    const spokenText = text
      .replace(/```[\s\S]*?```/g, ' code snippet omitted ')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/[*_~#>]/g, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/https?:\/\/[^\s]+/g, '')
      .slice(0, 1600);

    try {
      const prefs = await getUserPreferencesByUserId(userId);
      const voiceName =
        typeof req.body?.voiceId === 'string' &&
        ['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir'].includes(req.body.voiceId)
          ? req.body.voiceId
          : prefs.voiceId || 'Kore';

      const extractAudioPart = (resp: Awaited<ReturnType<ReturnType<typeof createGeminiBetaClientForKey>['models']['generateContent']>>) => {
        const parts = resp.candidates?.[0]?.content?.parts || [];
        return parts.find((p) => p.inlineData?.data)?.inlineData || null;
      };

      const wrapPcmIfNeeded = (base64Data: string, mime?: string | null): string => {
        const buf = Buffer.from(base64Data, 'base64');
        // If already RIFF/WAVE or non-PCM container, return as-is
        if (buf.length >= 4 && buf.subarray(0, 4).toString('ascii') === 'RIFF') {
          return base64Data;
        }
        if (mime && !/l16|pcm/i.test(mime)) {
          return base64Data;
        }
        // Wrap raw 24kHz 16-bit mono PCM in a standard 44-byte WAV header
        const sampleRate = 24000;
        const header = Buffer.alloc(44);
        header.write('RIFF', 0);
        header.writeUInt32LE(36 + buf.length, 4);
        header.write('WAVE', 8);
        header.write('fmt ', 12);
        header.writeUInt32LE(16, 16);
        header.writeUInt16LE(1, 20);
        header.writeUInt16LE(1, 22);
        header.writeUInt32LE(sampleRate, 24);
        header.writeUInt32LE(sampleRate * 2, 28);
        header.writeUInt16LE(2, 32);
        header.writeUInt16LE(16, 34);
        header.write('data', 36);
        header.writeUInt32LE(buf.length, 40);
        return Buffer.concat([header, buf]).toString('base64');
      };

      let usedTtsModel = TTS_MODEL;
      const ttsModels = getTtsFallbackChain();

      const inlineAudio = await runWithGeminiFailover(userId, async ({ betaAi }) => {
        let foundAudio: { data?: string; mimeType?: string } | null = null;
        let lastTtsErr: unknown = null;

        for (const ttsModel of ttsModels) {
          usedTtsModel = ttsModel;
          const attempts = [
            () =>
              betaAi.models.generateContent({
                model: ttsModel,
                contents: [
                  {
                    role: 'user',
                    parts: [
                      {
                        text: spokenText,
                        speechMetadata: { style: styleHint },
                      } as unknown as Part,
                    ],
                  },
                ],
                config: {
                  responseModalities: ['AUDIO'],
                  speechConfig: {
                    voiceConfig: { prebuiltVoiceConfig: { voiceName } },
                  },
                },
              }),
            () =>
              betaAi.models.generateContent({
                model: ttsModel,
                contents: [
                  {
                    role: 'user',
                    parts: [{ text: spokenText }],
                  },
                ],
                config: {
                  responseModalities: ['AUDIO'],
                  speechConfig: {
                    voiceConfig: { prebuiltVoiceConfig: { voiceName } },
                  },
                },
              }),
          ];

          for (const runAttempt of attempts) {
            try {
              const response = await withRetryAndTimeout(runAttempt, { timeoutMs: 16000, maxRetries: 0 });
              const found = extractAudioPart(response);
              if (found?.data) {
                foundAudio = found;
                break;
              }
            } catch (err) {
              lastTtsErr = err;
              const status = (err as { status?: number })?.status;
              const msg = err instanceof Error ? err.message : String(err);
              if (
                status === 429 ||
                status === 403 ||
                status === 401 ||
                msg.includes('RESOURCE_EXHAUSTED') ||
                msg.includes('API_KEY_INVALID')
              ) {
                throw err;
              }
              if (isModelNotFoundError(err)) {
                markModelUnsupported(ttsModel);
                break;
              }
            }
          }

          if (foundAudio?.data) break;
        }

        if (!foundAudio?.data && lastTtsErr) {
          throw lastTtsErr;
        }
        return foundAudio;
      });

      if (!inlineAudio?.data) {
        return res.status(502).json({ error: 'No audio returned from voice synthesis engine.' });
      }

      const wavBase64 = wrapPcmIfNeeded(inlineAudio.data, inlineAudio.mimeType);

      await logUsage({
        userId,
        model: usedTtsModel,
        endpoint: '/api/voice/speak',
        status: 'success',
        latencyMs: Date.now() - startTime,
      });

      res.json({ audioBase64: wavBase64, mimeType: 'audio/wav', voiceName });
    } catch (err: unknown) {
      const sanitized = sanitizeGeminiError(err);
      await logUsage({
        userId,
        model: TTS_MODEL,
        endpoint: '/api/voice/speak',
        status: 'error',
        latencyMs: Date.now() - startTime,
        errorMessage: err instanceof Error ? err.message : String(err),
      });
      res.status(sanitized.status).json({ error: sanitized.message });
    }
  });

  app.post('/api/voice/speak-stream', requireAuth, async (req: AuthRequest, res: Response) => {
    const startTime = Date.now();
    const userId = req.dbUser!.id;
    const featureFlags = await getFeatureFlagsConfig();
    if (!featureFlags.voiceAssistant) {
      return res.status(403).json({ error: 'Voice assistant is currently disabled by administrator.' });
    }

    const entitlement = await resolveUserEntitlement({
      userId,
      verifiedDeviceId: req.verifiedDevice?.verified ? req.verifiedDevice.deviceId : null,
      ipAddress: req.clientIp,
    });
    if (!entitlement.deviceAuthorized) {
      return res.status(403).json({ error: entitlement.deviceMismatchMessage || DEVICE_LOCKED_MESSAGE });
    }

    if (!checkRateLimit(`tts:${userId}`, 60, 60_000)) {
      return res.status(429).json({ error: 'Voice rate limit reached. Please wait a moment.' });
    }

    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!text) return res.status(400).json({ error: 'Text is required for speech generation.' });

    const emotionName = typeof req.body?.emotion === 'string' ? req.body.emotion.trim() : '';
    const intensityNum =
      typeof req.body?.intensity === 'number' && Number.isFinite(req.body.intensity)
        ? Math.min(1, Math.max(0, req.body.intensity))
        : null;
    const baseStyle =
      typeof req.body?.style === 'string' && req.body.style.trim()
        ? req.body.style.trim()
        : 'Sweet, soft, warm, calm, gentle, natural and expressive feminine voice';
    const styleHint =
      emotionName && emotionName !== 'NEUTRAL'
        ? `${baseStyle} (${emotionName.toLowerCase()} emotional nuance${intensityNum !== null ? `, intensity ${Math.round(intensityNum * 100)}%` : ''})`
        : baseStyle;

    const spokenText = text
      .replace(/```[\s\S]*?```/g, ' code snippet omitted ')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/[*_~#>]/g, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/https?:\/\/[^\s]+/g, '')
      .slice(0, 1200);

    let clientClosed = false;
    req.on('close', () => {
      clientClosed = true;
    });

    let usedTtsModel = TTS_MODEL;
    let headersFlushed = false;

    try {
      const prefs = await getUserPreferencesByUserId(userId);
      const voiceName =
        typeof req.body?.voiceId === 'string' &&
        ['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir'].includes(req.body.voiceId)
          ? req.body.voiceId
          : prefs.voiceId || 'Kore';

      const ttsModels = getTtsFallbackChain();

      await runWithGeminiFailover(userId, async ({ betaAi }) => {
        let emittedChunks = 0;
        let lastTtsErr: unknown = null;

        for (const ttsModel of ttsModels) {
          if (clientClosed) return;
          usedTtsModel = ttsModel;

          const attempts = [
            () =>
              betaAi.models.generateContentStream({
                model: ttsModel,
                contents: [
                  {
                    role: 'user',
                    parts: [
                      {
                        text: spokenText,
                        speechMetadata: { style: styleHint },
                      } as unknown as Part,
                    ],
                  },
                ],
                config: {
                  responseModalities: ['AUDIO'],
                  speechConfig: {
                    voiceConfig: { prebuiltVoiceConfig: { voiceName } },
                  },
                },
              }),
            () =>
              betaAi.models.generateContentStream({
                model: ttsModel,
                contents: [{ role: 'user', parts: [{ text: spokenText }] }],
                config: {
                  responseModalities: ['AUDIO'],
                  speechConfig: {
                    voiceConfig: { prebuiltVoiceConfig: { voiceName } },
                  },
                },
              }),
          ];

          for (const runStreamAttempt of attempts) {
            try {
              const stream = await withRetryAndTimeout(runStreamAttempt, { timeoutMs: 12000, maxRetries: 0 });
              for await (const chunk of stream) {
                if (clientClosed) break;
                const parts = chunk.candidates?.[0]?.content?.parts || [];
                for (const part of parts) {
                  const data = part.inlineData?.data;
                  if (!data) continue;
                  if (!headersFlushed) {
                    headersFlushed = true;
                    res.status(200);
                    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
                    res.setHeader('Cache-Control', 'no-cache, no-transform');
                    res.setHeader('X-Accel-Buffering', 'no');
                    res.flushHeaders?.();
                  }
                  emittedChunks++;
                  res.write(
                    `${JSON.stringify({
                      pcm: data,
                      mimeType: part.inlineData?.mimeType || 'audio/L16;codec=pcm;rate=24000',
                      sampleRate: 24000,
                    })}\n`
                  );
                }
              }
              if (emittedChunks > 0 || clientClosed) break;
            } catch (err) {
              lastTtsErr = err;
              if (emittedChunks > 0) break;
              const status = (err as { status?: number })?.status;
              const msg = err instanceof Error ? err.message : String(err);
              if (
                status === 429 ||
                status === 403 ||
                status === 401 ||
                msg.includes('RESOURCE_EXHAUSTED') ||
                msg.includes('API_KEY_INVALID')
              ) {
                throw err;
              }
              if (isModelNotFoundError(err)) {
                markModelUnsupported(ttsModel);
                break;
              }
            }
          }

          if (emittedChunks > 0 || clientClosed) break;
        }

        if (emittedChunks === 0 && !clientClosed) {
          throw lastTtsErr || new Error('Streaming voice synthesis returned no audio chunks.');
        }
      },
      { endpoint: '/api/voice/speak-stream', model: usedTtsModel });

      if (!clientClosed && headersFlushed) {
        res.write(`${JSON.stringify({ done: true, model: usedTtsModel })}\n`);
        res.end();
      } else if (!headersFlushed && !res.writableEnded) {
        res.end();
      }

      await logUsage({
        userId,
        model: usedTtsModel,
        endpoint: '/api/voice/speak-stream',
        status: 'success',
        latencyMs: Date.now() - startTime,
      });
    } catch (err: unknown) {
      const sanitized = sanitizeGeminiError(err);
      await logUsage({
        userId,
        model: usedTtsModel,
        endpoint: '/api/voice/speak-stream',
        status: 'error',
        latencyMs: Date.now() - startTime,
        errorMessage: err instanceof Error ? err.message : String(err),
      });
      if (!headersFlushed) {
        res.status(sanitized.status).json({ error: sanitized.message });
      } else if (!res.writableEnded) {
        res.write(`${JSON.stringify({ error: sanitized.message })}\n`);
        res.end();
      }
    }
  });

  app.post('/api/voice/transcribe', requireAuth, async (req: AuthRequest, res: Response) => {
    const startTime = Date.now();
    const userId = req.dbUser!.id;
    const { audioBase64, mimeType = 'audio/webm', language } = req.body || {};

    if (typeof audioBase64 !== 'string' || !audioBase64) {
      return res.status(400).json({ error: 'Audio payload is required.' });
    }

    const normalizedMime =
      typeof mimeType === 'string' && mimeType.includes(';')
        ? mimeType.split(';')[0].trim()
        : typeof mimeType === 'string' && mimeType.trim()
          ? mimeType.trim()
          : 'audio/webm';

    const langPref = typeof language === 'string' ? language.trim() : 'Auto';
    const langHint =
      langPref === 'Bangla'
        ? 'The speaker is speaking Bengali (বাংলা). Transcribe accurately in Bengali script unless English words are spoken.'
        : langPref === 'Banglish'
          ? 'The speaker is speaking Banglish (Romanized Bengali mixed with English) or Bengali/English. Transcribe naturally as spoken.'
          : langPref === 'English'
            ? 'The speaker is speaking English.'
            : 'The speaker may speak English, Bengali (বাংলা), or Banglish (mixed Bengali-English). Preserve the natural script/language spoken.';

    const transcribePrompt =
      `Transcribe the spoken words in this audio accurately. ${langHint} Return ONLY the exact transcribed text with no commentary or quotes. If there is only background noise or silence, return an empty string.`;

    let usedModel = TRANSCRIBE_MODEL;

    try {
      const transcript = await runWithGeminiFailover(userId, async ({ ai: defaultAi, betaAi }) => {
        const allCandidates: Array<{ model: string; client: typeof defaultAi; useMinimalThinking: boolean }> = [
          { model: TRANSCRIBE_MODEL, client: betaAi, useMinimalThinking: false },
          { model: 'gemini-3.5-flash-lite', client: defaultAi, useMinimalThinking: true },
          { model: 'gemini-3.5-flash', client: defaultAi, useMinimalThinking: true },
        ];
        const filtered = allCandidates.filter((c) => !isModelKnownUnsupported(c.model));
        const candidates =
          filtered.length > 0
            ? filtered
            : [{ model: 'gemini-3.5-flash-lite', client: defaultAi, useMinimalThinking: true }];

        let outText: string | null = null;
        let lastErr: unknown = null;

        for (const candidate of candidates) {
          usedModel = candidate.model;
          try {
            const response = await withRetryAndTimeout(
              () =>
                candidate.client.models.generateContent({
                  model: candidate.model,
                  contents: {
                    parts: [
                      { inlineData: { mimeType: normalizedMime, data: audioBase64 } },
                      { text: transcribePrompt },
                    ],
                  },
                  ...(candidate.useMinimalThinking
                    ? { config: { thinkingConfig: resolveThinkingConfig(candidate.model, 'MINIMAL') } }
                    : {}),
                }),
              { timeoutMs: 10000, maxRetries: 0 }
            );
            const rawText = (response.text || '').trim();
            const cleanedText = rawText
              .replace(/^(\[.*?\]|\(.*?\)|\.{1,4}|no speech.*|silence|background noise\.?)$/i, '')
              .trim();
            outText = cleanedText;
            break;
          } catch (err) {
            lastErr = err;
            const status = (err as { status?: number })?.status;
            const msg = err instanceof Error ? err.message : String(err);
            if (
              status === 429 ||
              status === 403 ||
              status === 401 ||
              msg.includes('RESOURCE_EXHAUSTED') ||
              msg.includes('API_KEY_INVALID')
            ) {
              throw err;
            }
            if (isModelNotFoundError(err)) {
              markModelUnsupported(candidate.model);
              continue;
            }
            if (isTransientModelFallbackError(err)) {
              continue;
            }
            throw err;
          }
        }

        if (outText === null) {
          throw lastErr || new Error('Audio transcription failed across all available models.');
        }
        return outText;
      });

      await logUsage({
        userId,
        model: usedModel,
        endpoint: '/api/voice/transcribe',
        status: 'success',
        latencyMs: Date.now() - startTime,
      });

      res.json({ transcript });
    } catch (err: unknown) {
      const sanitized = sanitizeGeminiError(err);
      await logUsage({
        userId,
        model: usedModel,
        endpoint: '/api/voice/transcribe',
        status: 'error',
        latencyMs: Date.now() - startTime,
        errorMessage: err instanceof Error ? err.message : String(err),
      });
      res.status(sanitized.status).json({ error: sanitized.message });
    }
  });

  app.get('/api/memories', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';

      const conditions = [eq(memories.userId, userId)];
      if (category && category !== 'ALL') conditions.push(eq(memories.memoryType, category));
      if (q) {
        conditions.push(or(ilike(memories.title, `%${q}%`), ilike(memories.memoryContent, `%${q}%`))!);
      }

      const rows = await db
        .select()
        .from(memories)
        .where(and(...conditions))
        .orderBy(desc(memories.isPinned), desc(memories.importance), desc(memories.updatedAt));

      res.json(rows);
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to fetch memories' });
    }
  });

  app.post('/api/memories', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const entitlement = await resolveUserEntitlement({
        userId,
        verifiedDeviceId: req.verifiedDevice?.verified ? req.verifiedDevice.deviceId : null,
        ipAddress: req.clientIp,
      });
      if (!entitlement.deviceAuthorized) {
        return res.status(403).json({ error: entitlement.deviceMismatchMessage || DEVICE_LOCKED_MESSAGE });
      }
      if (entitlement.memoryCount >= entitlement.limits.maxMemories) {
        return res.status(403).json({
          error: `Memory capacity limit (${entitlement.limits.maxMemories}) reached for ${entitlement.effectivePlanName}. Upgrade or redeem a Lifetime License to expand memory.`,
        });
      }

      const { title, memoryType, memoryContent, importance = 3, isPinned = false } = req.body || {};
      const cleanTitle = typeof title === 'string' ? title.trim().slice(0, 120) : '';
      const cleanContent = typeof memoryContent === 'string' ? memoryContent.trim().slice(0, 1000) : '';
      if (!cleanTitle || !cleanContent) {
        return res.status(400).json({ error: 'Memory title and content are required.' });
      }
      const cleanType =
        typeof memoryType === 'string' && memoryType.trim()
          ? memoryType.trim().slice(0, 64)
          : 'IMPORTANT_CONTEXT';

      const [created] = await db
        .insert(memories)
        .values({
          userId,
          title: cleanTitle,
          memoryType: cleanType,
          memoryContent: cleanContent,
          importance: Math.min(5, Math.max(1, Number(importance) || 3)),
          isPinned: Boolean(isPinned),
        })
        .returning();
      res.status(201).json(created);
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save memory' });
    }
  });

  app.patch('/api/memories/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const id = String(req.params.id);
      const b = req.body || {};
      if (typeof b.title === 'string' && !b.title.trim()) {
        return res.status(400).json({ error: 'Memory title cannot be empty.' });
      }
      if (typeof b.memoryContent === 'string' && !b.memoryContent.trim()) {
        return res.status(400).json({ error: 'Memory content cannot be empty.' });
      }
      const patch: Partial<typeof memories.$inferInsert> = { updatedAt: new Date() };
      if (typeof b.title === 'string') patch.title = b.title.trim().slice(0, 120);
      if (typeof b.memoryType === 'string' && b.memoryType.trim()) {
        patch.memoryType = b.memoryType.trim().slice(0, 64);
      }
      if (typeof b.memoryContent === 'string') {
        patch.memoryContent = b.memoryContent.trim().slice(0, 1000);
      }
      if (b.importance !== undefined) patch.importance = Math.min(5, Math.max(1, Number(b.importance) || 3));
      if (typeof b.isPinned === 'boolean') patch.isPinned = b.isPinned;

      const [updated] = await db
        .update(memories)
        .set(patch)
        .where(and(eq(memories.id, id), eq(memories.userId, userId)))
        .returning();

      if (!updated) return res.status(404).json({ error: 'Memory not found' });
      res.json(updated);
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update memory' });
    }
  });

  app.delete('/api/memories/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const id = String(req.params.id);
      const deleted = await db
        .delete(memories)
        .where(and(eq(memories.id, id), eq(memories.userId, userId)))
        .returning();
      if (!deleted[0]) return res.status(404).json({ error: 'Memory not found' });
      res.json({ deleted: true });
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to delete memory' });
    }
  });

  app.delete('/api/memories', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      await db.delete(memories).where(eq(memories.userId, req.dbUser!.id));
      res.json({ cleared: true });
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to clear memories' });
    }
  });

  app.delete('/api/savage/comedy-memory', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const deleted = await db
        .delete(memories)
        .where(and(eq(memories.userId, req.dbUser!.id), eq(memories.memoryType, 'COMEDY')))
        .returning({ id: memories.id });
      res.json({ cleared: true, count: deleted.length });
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to clear comedy memory' });
    }
  });

  app.post('/api/savage/comeback', requireAuth, async (req: AuthRequest, res: Response) => {
    const startTime = Date.now();
    const userId = req.dbUser!.id;
    let activeModel = 'gemini-4-hydrogen';

    try {
      const entitlement = await resolveUserEntitlement({
        userId,
        verifiedDeviceId: req.verifiedDevice?.verified ? req.verifiedDevice.deviceId : null,
        ipAddress: req.clientIp,
      });
      if (!entitlement.deviceAuthorized) {
        return res.status(403).json({ error: entitlement.deviceMismatchMessage || DEVICE_LOCKED_MESSAGE });
      }

      if (!checkRateLimit(`comeback:${userId}`, 25, 60_000)) {
        return res.status(429).json({ error: 'Comeback Lab rate limit reached. Give it a few seconds.' });
      }

      const [flags, savageCfg, prefs] = await Promise.all([
        getFeatureFlagsConfig(),
        getSavageEngineAdminConfig(),
        getUserPreferencesByUserId(userId),
      ]);
      if (!flags.savageEngine || !savageCfg.enabled) {
        return res.status(403).json({ error: 'Savage Engine is currently paused by the administrator.' });
      }

      const body = req.body || {};
      const incomingText = typeof body.incomingText === 'string' ? body.incomingText.trim().slice(0, 600) : '';
      if (!incomingText) {
        return res.status(400).json({ error: 'Enter the message, boast, or excuse you want a comeback for.' });
      }

      const allowedVibes: SavageComebackVibe[] = [
        'Smart & Sharp',
        'Playful Tease',
        'Calm Shutdown',
        'Bengali Adda',
      ];
      const vibe: SavageComebackVibe = allowedVibes.includes(body.vibe) ? body.vibe : 'Smart & Sharp';

      const requestedIntensity = Number(body.intensity);
      const rawIntensity =
        Number.isFinite(requestedIntensity) && requestedIntensity >= 1 && requestedIntensity <= 5
          ? Math.round(requestedIntensity)
          : prefs.savageIntensity ?? savageCfg.defaultIntensity ?? 3;
      const intensity = Math.min(5, Math.max(1, rawIntensity)) as SavageRoastIntensity;
      const preferredStyle = normalizeSavageStyle(
        typeof body.style === 'string' ? body.style : prefs.savageStyle || 'Auto'
      );

      const safety = detectSavageSafetyContext(incomingText);
      if (!safety.roastingAllowed) {
        const isBangla = /[\u0980-\u09FF]/.test(incomingText);
        const safeReplies: SavageComebackOption[] =
          safety.category === 'islamic_guidance'
            ? [
                {
                  id: 'safe-1',
                  angle: 'Respectful Boundary',
                  reply: isBangla
                    ? 'এই বিষয়টা হাসি-তামাশার নয়, সম্মানের সাথে বিষয়টা দেখাই ভালো।'
                    : 'Sacred topics are not for roasting—let us approach this with respect.',
                  styleUsed: 'Auto',
                  expression: 'Supportive Face',
                },
              ]
            : [
                {
                  id: 'safe-1',
                  angle: 'Supportive Care',
                  reply: isBangla
                    ? 'এখন মজা করার সময় না—আগে শান্ত হয়ে বিষয়টা সামলানো জরুরি। পাশে আছি।'
                    : 'Not a moment for roasts—focus on staying safe and taking care of this first.',
                  styleUsed: 'Auto',
                  expression: 'Supportive Face',
                },
              ];

        return res.json({
          comebacks: safeReplies,
          safetyNotice: safety.toneDirective,
          model: 'safety-guard',
        });
      }

      const validStyles = new Set<string>(SAVAGE_15_STYLES);
      const validExpressions = new Set<SavageExpression>([
        'Evil Smile',
        'Laughing',
        'Side Eye',
        'Facepalm',
        'Angry but Funny',
        'Confident Smirk',
        'Confident',
        'Shocked',
        'Wide Eyes',
        'Supportive Face',
        'Thinking',
        'Idle',
      ]);

      const candidateModels = getTextFallbackChain('gemini-4-hydrogen');
      const systemInstruction = [
        'You are FAIZA AI Savage Comeback Lab—a razor-sharp, witty comedy & comeback writer for Faisal.',
        'Generate 3 DISTINCT, clever, copy-ready comeback replies to the incoming message provided by the user.',
        `Requested vibe: ${vibe}. Preferred comedy style: ${preferredStyle}. Roast intensity: ${intensity}/5.`,
        'Rules:',
        '- Strictly harmless, witty, observational, and zero slurs, zero harassment, zero self-harm, zero cruelty.',
        '- Match the language/script naturally (Bangla, Banglish, or English—or Dhaka adda wit if Bengali Adda vibe is picked).',
        '- Keep each comeback punchy (1-2 sentences max), varied in angle (e.g., Logic Flip, Deadpan Reality Check, Playful Counter), and instantly usable in chat.',
        '- Never repeat canned clichés.',
      ].join('\n');

      const promptInput = `Incoming message to craft comebacks for:\n"${incomingText}"\n\nReturn 3 crisp comeback options as JSON.`;

      const schema = {
        type: 'object',
        properties: {
          comebacks: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                angle: { type: 'string', description: 'Short 2-3 word label of the comedic angle' },
                reply: { type: 'string', description: 'The actual copy-ready comeback line (1-2 sentences)' },
                styleUsed: { type: 'string', description: 'One of the 15 comedy styles used' },
                expression: {
                  type: 'string',
                  description: 'One of: Evil Smile, Laughing, Side Eye, Facepalm, Angry but Funny, Confident Smirk, Confident, Shocked, Wide Eyes',
                },
              },
              required: ['angle', 'reply', 'styleUsed', 'expression'],
            },
          },
        },
        required: ['comebacks'],
      };

      const parsedResult = await runWithGeminiFailover(
        userId,
        async ({ ai }) => {
          let lastErr: unknown = null;
          for (const modelName of candidateModels) {
            activeModel = modelName;
            try {
              const interaction = await withRetryAndTimeout(
                () =>
                  ai.interactions.create({
                    model: modelName,
                    input: promptInput,
                    system_instruction: systemInstruction,
                    store: false,
                    ...(modelName === 'gemini-3.5-flash-lite'
                      ? {}
                      : { generation_config: { thinking_level: 'low' } }),
                    response_format: {
                      type: 'text',
                      mime_type: 'application/json',
                      schema,
                    },
                  }),
                { timeoutMs: 18000, maxRetries: 0 }
              );
              const rawText = interaction.output_text || '';
              const json = JSON.parse(rawText) as {
                comebacks?: Array<{
                  angle?: string;
                  reply?: string;
                  styleUsed?: string;
                  expression?: string;
                }>;
              };
              const list = Array.isArray(json.comebacks) ? json.comebacks : [];
              if (list.length > 0) {
                return list;
              }
            } catch (err) {
              lastErr = err;
              if (isModelNotFoundError(err)) {
                markModelUnsupported(modelName);
                continue;
              }
              const classified = classifyGeminiError(err);
              if (classified.shouldFailoverKey) throw err;
            }
          }
          throw lastErr || new Error('Unable to generate comebacks right now.');
        },
        { endpoint: '/api/savage/comeback', model: activeModel }
      );

      const normalized: SavageComebackOption[] = parsedResult
        .filter((item) => typeof item?.reply === 'string' && item.reply.trim().length > 0)
        .slice(0, 3)
        .map((item, idx) => {
          const styleStr = typeof item.styleUsed === 'string' ? normalizeSavageStyle(item.styleUsed) : 'Unexpected Comeback';
          const styleUsed: SavageRoastStyle = validStyles.has(styleStr) ? styleStr : 'Unexpected Comeback';
          const exprCandidate = typeof item.expression === 'string' ? (item.expression.trim() as SavageExpression) : 'Confident Smirk';
          const expression: SavageExpression = validExpressions.has(exprCandidate) ? exprCandidate : 'Confident Smirk';
          return {
            id: `cb-${Date.now()}-${idx}`,
            angle: (typeof item.angle === 'string' && item.angle.trim().slice(0, 40)) || `Option ${idx + 1}`,
            reply: item.reply!.trim().slice(0, 400),
            styleUsed,
            expression,
          };
        });

      await logUsage({
        userId,
        model: activeModel,
        endpoint: '/api/savage/comeback',
        status: 'success',
        latencyMs: Date.now() - startTime,
      });

      res.json({
        comebacks: normalized,
        safetyNotice: null,
        model: activeModel,
      });
    } catch (err) {
      const sanitized = sanitizeGeminiError(err);
      await logUsage({
        userId,
        model: activeModel,
        endpoint: '/api/savage/comeback',
        status: 'error',
        latencyMs: Date.now() - startTime,
        errorMessage: err instanceof Error ? err.message : String(err),
      });
      res.status(sanitized.status).json({ error: sanitized.message });
    }
  });

  // Full Task, Note & Reminder CRUD
  app.get('/api/assistant-items', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const rows = await db
        .select()
        .from(assistantItems)
        .where(eq(assistantItems.userId, req.dbUser!.id))
        .orderBy(assistantItems.completed, desc(assistantItems.createdAt))
        .limit(100);
      res.json(rows);
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load items' });
    }
  });

  app.post('/api/assistant-items', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const b = req.body || {};
      const title = typeof b.title === 'string' ? b.title.trim().slice(0, 140) : '';
      if (!title) return res.status(400).json({ error: 'Title is required.' });
      const itemType =
        b.itemType === 'note' || b.itemType === 'reminder' ? b.itemType : 'task';
      const priority =
        b.priority === 'low' || b.priority === 'high' ? b.priority : 'medium';

      const repeatRule =
        b.repeatRule === 'daily' || b.repeatRule === 'weekdays' || b.repeatRule === 'weekly'
          ? b.repeatRule
          : 'none';

      const [created] = await db
        .insert(assistantItems)
        .values({
          userId: req.dbUser!.id,
          itemType,
          title,
          content: typeof b.content === 'string' ? b.content.trim().slice(0, 2000) : '',
          priority,
          category: typeof b.category === 'string' && b.category.trim() ? b.category.trim().slice(0, 60) : 'General',
          dueAt: typeof b.dueAt === 'string' && b.dueAt.trim() ? b.dueAt.trim().slice(0, 120) : null,
          repeatRule,
          snoozedUntil:
            typeof b.snoozedUntil === 'string' && b.snoozedUntil.trim()
              ? b.snoozedUntil.trim().slice(0, 120)
              : null,
        })
        .returning();
      res.status(201).json(created);
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to create item' });
    }
  });

  app.patch('/api/assistant-items/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id);
      const b = req.body || {};
      const patch: Partial<typeof assistantItems.$inferInsert> = { updatedAt: new Date() };
      if (typeof b.completed === 'boolean') patch.completed = b.completed;
      if (typeof b.title === 'string' && b.title.trim()) patch.title = b.title.trim().slice(0, 140);
      if (typeof b.content === 'string') patch.content = b.content.trim().slice(0, 2000);
      if (b.priority === 'low' || b.priority === 'medium' || b.priority === 'high') {
        patch.priority = b.priority;
      }
      if (typeof b.category === 'string' && b.category.trim()) {
        patch.category = b.category.trim().slice(0, 60);
      }
      if (b.dueAt !== undefined) {
        patch.dueAt = typeof b.dueAt === 'string' && b.dueAt.trim() ? b.dueAt.trim().slice(0, 120) : null;
      }
      if (
        b.repeatRule === 'none' ||
        b.repeatRule === 'daily' ||
        b.repeatRule === 'weekdays' ||
        b.repeatRule === 'weekly'
      ) {
        patch.repeatRule = b.repeatRule;
      }
      if (b.snoozedUntil !== undefined) {
        patch.snoozedUntil =
          typeof b.snoozedUntil === 'string' && b.snoozedUntil.trim()
            ? b.snoozedUntil.trim().slice(0, 120)
            : null;
      }

      const [updated] = await db
        .update(assistantItems)
        .set(patch)
        .where(and(eq(assistantItems.id, id), eq(assistantItems.userId, req.dbUser!.id)))
        .returning();
      if (!updated) return res.status(404).json({ error: 'Item not found' });
      res.json(updated);
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update item' });
    }
  });

  app.post('/api/assistant-items/:id/snooze', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id);
      const minutes = Math.min(1440, Math.max(5, Number(req.body?.minutes) || 15));
      const snoozeIso = new Date(Date.now() + minutes * 60_000).toISOString();
      const [updated] = await db
        .update(assistantItems)
        .set({
          snoozedUntil: snoozeIso,
          dueAt: snoozeIso,
          completed: false,
          updatedAt: new Date(),
        })
        .where(and(eq(assistantItems.id, id), eq(assistantItems.userId, req.dbUser!.id)))
        .returning();
      if (!updated) return res.status(404).json({ error: 'Item not found' });
      res.json(updated);
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to snooze item' });
    }
  });

  app.delete('/api/assistant-items/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id);
      await db
        .delete(assistantItems)
        .where(and(eq(assistantItems.id, id), eq(assistantItems.userId, req.dbUser!.id)));
      res.json({ deleted: true });
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to delete item' });
    }
  });

  // Unified AI Engine endpoint for Android Floating Overlay & Cross-App Companion continuity
  app.post('/api/companion/overlay-turn', requireAuth, async (req: AuthRequest, res: Response) => {
    const startTime = Date.now();
    try {
      const userId = req.dbUser!.id;
      const body = (req.body || {}) as {
        message?: string;
        conversationId?: string;
        source?: string;
        screenSummary?: string;
        companionContext?: CompanionContextPayload;
      };
      const rawMessage = typeof body.message === 'string' ? body.message.trim().slice(0, 4000) : '';
      if (!rawMessage) {
        return res.status(400).json({ error: 'Message is required.' });
      }

      const [prefs, entitlement, keyResolution] = await Promise.all([
        getUserPreferencesByUserId(userId),
        resolveUserEntitlement({
          userId,
          verifiedDeviceId: req.verifiedDevice?.verified ? req.verifiedDevice.deviceId : null,
          ipAddress: req.clientIp,
        }),
        resolveGeminiKeyCandidates(userId),
      ]);

      if (!entitlement.deviceAuthorized) {
        return res.status(403).json({ error: entitlement.deviceMismatchMessage || DEVICE_LOCKED_MESSAGE });
      }
      if (keyResolution.maintenanceMode || keyResolution.candidates.length === 0) {
        return res.status(503).json({ error: 'AI service is temporarily unavailable.' });
      }

      let convId = typeof body.conversationId === 'string' && body.conversationId.trim() ? body.conversationId.trim() : '';
      if (convId) {
        const found = await db
          .select({ id: conversations.id })
          .from(conversations)
          .where(and(eq(conversations.id, convId), eq(conversations.userId, userId)))
          .limit(1);
        if (!found[0]) convId = '';
      }
      if (!convId) {
        const latest = await db
          .select({ id: conversations.id })
          .from(conversations)
          .where(eq(conversations.userId, userId))
          .orderBy(desc(conversations.updatedAt))
          .limit(1);
        if (latest[0]) {
          convId = latest[0].id;
        } else {
          const [createdConv] = await db
            .insert(conversations)
            .values({ userId, title: rawMessage.slice(0, 60) || 'Floating Assistant' })
            .returning();
          convId = createdConv.id;
        }
      }

      const [savedUserMsg] = await db
        .insert(messages)
        .values({
          conversationId: convId,
          userId,
          role: 'user',
          content: rawMessage,
          metadata: { source: body.source || 'android_overlay' },
        })
        .returning();

      const [historyRows, allMemories, userItems] = await Promise.all([
        db
          .select()
          .from(messages)
          .where(and(eq(messages.conversationId, convId), eq(messages.userId, userId)))
          .orderBy(desc(messages.createdAt))
          .limit(14),
        prefs.memoryEnabled
          ? db.select().from(memories).where(eq(memories.userId, userId)).orderBy(desc(memories.updatedAt)).limit(40)
          : Promise.resolve([]),
        db.select().from(assistantItems).where(eq(assistantItems.userId, userId)).limit(25),
      ]);

      const orderedHistory = historyRows.reverse();
      const emotionSignal = await analyzeEmotionalContext(rawMessage, orderedHistory);
      const relevantMemories = selectRelevantMemories(allMemories as unknown as MemoryItem[], rawMessage, 10);
      const route = selectModelRoute({
        prompt: rawMessage,
        hasAttachments: false,
        userRoutingMode: prefs.routingMode,
        userModel: prefs.model,
        userThinkingLevel: prefs.thinkingLevel,
        useWebSearch: false,
        isVoiceOrCallMode: true,
      });
      const allowedTier = entitlement.limits.allowedModelTier;
      if (allowedTier === 'FAST' && route.tier !== 'FAST') {
        route.tier = 'FAST';
        route.model = 'gemini-3.5-flash-lite';
        route.thinkingLevel = 'MINIMAL';
      } else if (allowedTier === 'SMART' && route.tier === 'DEEP') {
        route.tier = 'SMART';
        route.model = 'gemini-3.5-flash-lite';
        route.thinkingLevel = 'LOW';
      }

      const overlayHint =
        `\n\nANDROID FLOATING OVERLAY CONTEXT:\n- The user is interacting from FAIZA's system-wide floating overlay (${body.source || 'overlay'}) above another app.\n- Keep answers concise, actionable, warm, and ready to read aloud unless details are explicitly requested.` +
        (body.screenSummary ? `\n- Current Foreground App / Screen Context: ${body.screenSummary.slice(0, 1200)}` : '');

      const overlayOwnerVerified = isVerifiedOwnerAccount(req);
      const [overlayFounderBrain, overlayFlags, overlaySavageConfig] = await Promise.all([
        overlayOwnerVerified ? getActiveFounderBrainContext() : Promise.resolve(null),
        getFeatureFlagsConfig(),
        getSavageEngineAdminConfig(),
      ]);

      const effectiveOverlayCompanionContext =
        body.companionContext?.mode === 'savage' &&
        (!overlayFlags.savageEngine || !overlaySavageConfig.enabled)
          ? ({ mode: 'companion' } as CompanionContextPayload)
          : body.companionContext;

      const overlayStrictMode = resolveStrictPersonalityMode({
        companionContext: effectiveOverlayCompanionContext,
        preferences: prefs as unknown as Partial<UserPreferences>,
        savageGloballyEnabled: overlayFlags.savageEngine && overlaySavageConfig.enabled,
      });
      const overlayFilteredMemories = filterMemoriesForMode(relevantMemories, overlayStrictMode, {
        allowSavageComedyMemory: overlaySavageConfig.comedyMemoryEnabled,
      });
      const overlayRecentReplies = orderedHistory
        .filter((m) => m.role === 'assistant')
        .slice(-4)
        .map((m) => m.content);

      const systemInstruction =
        buildFaizaSystemPrompt({
          preferences: prefs as unknown as Partial<UserPreferences>,
          memories: overlayFilteredMemories,
          assistantItems: userItems as unknown as AssistantItem[],
          userName: req.dbUser?.displayName,
          latestUserMessage: rawMessage,
          emotionSignal,
          routingTier: route.tier,
          isVoiceOrCallMode: true,
          companionContext: effectiveOverlayCompanionContext,
          isVerifiedOwner: overlayOwnerVerified,
          founderProfile: overlayFounderBrain?.profile ?? null,
          founderMemories: overlayFounderBrain?.memories ?? [],
          savageAdminConfig: overlaySavageConfig,
          recentAssistantRoasts: overlayStrictMode === 'savage' ? overlayRecentReplies : [],
          recentAssistantReplies: overlayRecentReplies,
        }) + overlayHint;

      const contents: Content[] = orderedHistory.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));

      const { result: resp, model: usedModel } = await runTextModelChain(userId, route.model, (ai, model) =>
        ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
            thinkingConfig: resolveThinkingConfig(model, 'LOW'),
            tools: route.autoSearch ? [{ googleSearch: {} }] : [{ functionDeclarations: faizaFunctionDeclarations.slice(0, 14) }],
          } as never,
        })
      );

      let replyText = (resp.text || '').trim();
      if (overlayStrictMode === 'girlfriend' && replyText) {
        replyText = sanitizeGirlfriendReplyText(replyText);
      }
      const toolCalls: ToolExecutionRecord[] = [];
      const clientActions: unknown[] = [];
      const fCalls = (resp as unknown as { functionCalls?: Array<{ name?: string; args?: Record<string, unknown> }> }).functionCalls;
      if (Array.isArray(fCalls) && fCalls.length > 0) {
        const gmailHeader = typeof req.headers['x-gmail-access-token'] === 'string' ? req.headers['x-gmail-access-token'] : undefined;
        for (const fc of fCalls) {
          if (!fc.name) continue;
          const toolOut = await executeFaizaTool(userId, fc.name, fc.args || {}, {
            gmailAccessToken: gmailHeader,
          });
          toolCalls.push({
            name: fc.name,
            args: fc.args || {},
            result: toolOut.result,
            phase: 'COMPLETED',
          });
          if (toolOut.clientAction) clientActions.push(toolOut.clientAction);
        }
        if (!replyText) {
          replyText = toolCalls.map((t) => `Done (${t.name.replace(/_/g, ' ')}).`).join(' ');
        }
      }

      if (!replyText) {
        replyText = 'I am here and listening — please try asking again.';
      }

      const [savedAssistant] = await db
        .insert(messages)
        .values({
          conversationId: convId,
          userId,
          role: 'assistant',
          content: replyText,
          metadata: {
            emotion: emotionSignal,
            model: usedModel,
            routingTier: route.tier,
            source: body.source || 'android_overlay',
            ...(toolCalls.length > 0 ? { toolCalls } : {}),
          },
        })
        .returning();

      await db.update(conversations).set({ updatedAt: new Date() }).where(eq(conversations.id, convId));

      if (prefs.memoryEnabled) {
        void extractAndPersistMemories({ userId, userMessage: rawMessage, assistantMessage: replyText });
      }
      void logUsage({
        userId,
        model: usedModel,
        endpoint:
          effectiveOverlayCompanionContext?.mode === 'savage'
            ? '/api/companion/overlay-turn?mode=savage'
            : '/api/companion/overlay-turn',
        status: 'success',
        latencyMs: Date.now() - startTime,
      });

      res.json({
        conversationId: convId,
        userMessageId: savedUserMsg.id,
        assistantMessageId: savedAssistant.id,
        reply: replyText,
        emotion: emotionSignal,
        model: usedModel,
        toolCalls,
        clientActions,
      });
    } catch (err) {
      const sanitized = sanitizeGeminiError(err);
      res.status(sanitized.status).json({ error: sanitized.message });
    }
  });

  // FAIZA Android Keyboard AI Assistant endpoint (Grammar, Friendly/Formal Rewrite, EN<->BN Translate)
  app.post('/api/companion/keyboard-assist', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const b = (req.body || {}) as { text?: string; action?: string; instruction?: string };
      const text = typeof b.text === 'string' ? b.text.trim().slice(0, 3000) : '';
      const action = typeof b.action === 'string' ? b.action.trim() : 'grammar';
      if (!text) {
        return res.status(400).json({ error: 'Input text is required for keyboard assistance.' });
      }

      const instructionsByAction: Record<string, string> = {
        grammar: 'Fix spelling, grammar, and punctuation cleanly while preserving original language (English, Bengali, or Banglish) and meaning.',
        rewrite_friendly: 'Rewrite this message to sound warm, polite, and friendly while keeping its intent and matching the user language.',
        rewrite_formal: 'Rewrite this message into clear, respectful, professional wording.',
        translate_bn: 'Translate this cleanly into natural Bengali (বাংলা). Return only the translated text.',
        translate_en: 'Translate this cleanly into natural English. Return only the translated text.',
        reply_suggestion: 'Draft a helpful, natural, concise reply to the message shown.',
        custom: typeof b.instruction === 'string' && b.instruction.trim() ? b.instruction.trim().slice(0, 400) : 'Improve this text naturally.',
      };

      const rule = instructionsByAction[action] || instructionsByAction.grammar;
      const { result } = await runTextModelChain(userId, 'gemini-3.5-flash-lite', (ai, model) =>
        ai.models.generateContent({
          model,
          contents: `${rule}\nReturn ONLY the final ready-to-insert text without quotes, preamble, or markdown.\n\nText:\n${text}`,
          config: {
            thinkingConfig: resolveThinkingConfig(model, 'MINIMAL'),
            temperature: 0.35,
            maxOutputTokens: 700,
          },
        })
      );

      res.json({
        suggestion: (result.text || text).trim(),
        action,
      });
    } catch (err) {
      const sanitized = sanitizeGeminiError(err);
      res.status(sanitized.status).json({ error: sanitized.message });
    }
  });

  // Proactive Intelligence & Daily Briefing endpoints
  app.get('/api/companion/proactive', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const featureFlags = await getFeatureFlagsConfig();
      if (!featureFlags.proactiveIntelligence) {
        return res.json({ suggestions: [], disabled: true });
      }
      const result = await generateProactiveSuggestions(req.dbUser!.id);
      res.json(result);
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to check proactive insights' });
    }
  });

  app.get('/api/companion/daily-briefing', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const briefing = await buildDailyBriefing(req.dbUser!.id);
      res.json(briefing);
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to build daily briefing' });
    }
  });

  // Real Server-Side Runtime Diagnostics for Diagnostics Center
  app.get('/api/diagnostics', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    let dbOk = false;
    let dbDetail = 'PostgreSQL unreachable';
    let memoriesCount = 0;
    let tasksCount = 0;

    try {
      await pool.query('SELECT 1');
      dbOk = true;
      const [memRows, taskRows] = await Promise.all([
        db.select({ count: sql<number>`count(*)::int` }).from(memories).where(eq(memories.userId, userId)),
        db.select({ count: sql<number>`count(*)::int` }).from(assistantItems).where(eq(assistantItems.userId, userId)),
      ]);
      memoriesCount = memRows[0]?.count || 0;
      tasksCount = taskRows[0]?.count || 0;
      dbDetail = `Connected (${memoriesCount} memories, ${tasksCount} planner items)`;
    } catch (err) {
      dbDetail = err instanceof Error ? err.message : 'Database connection error';
    }

    await refreshApiKeyCache().catch(() => undefined);
    const keyInfo = await resolveGeminiKeyCandidates(userId);
    const geminiConfigured = isGeminiConfigured() && keyInfo.candidates.length > 0;

    let gmailApiStatus: 'Connected' | 'Disconnected' | 'Error' = 'Disconnected';
    let gmailDetail = 'No Gmail access token in active session';
    const gmailToken = typeof req.headers['x-gmail-access-token'] === 'string' ? req.headers['x-gmail-access-token'].trim() : '';
    if (gmailToken) {
      try {
        const gRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/profile', {
          headers: { Authorization: `Bearer ${gmailToken}` },
          signal: AbortSignal.timeout(5000),
        });
        if (gRes.ok) {
          const prof = (await gRes.json()) as { emailAddress?: string };
          gmailApiStatus = 'Connected';
          gmailDetail = prof.emailAddress ? `Live verified (${prof.emailAddress})` : 'Live Gmail profile reachable';
        } else if (gRes.status === 401 || gRes.status === 403) {
          gmailApiStatus = 'Error';
          gmailDetail = `Gmail returned HTTP ${gRes.status} — reconnect OAuth consent`;
        } else {
          gmailApiStatus = 'Error';
          gmailDetail = `Gmail API HTTP ${gRes.status}`;
        }
      } catch (err) {
        gmailApiStatus = 'Error';
        gmailDetail = err instanceof Error ? err.message : 'Gmail probe failed';
      }
    }

    res.json({
      checkedAt: new Date().toISOString(),
      database: { status: dbOk ? 'Connected' : 'Error', detail: dbDetail },
      geminiApi: {
        status: keyInfo.maintenanceMode ? 'Error' : geminiConfigured ? 'Connected' : 'Disconnected',
        detail: keyInfo.maintenanceMode
          ? 'Maintenance mode active'
          : geminiConfigured
            ? `${keyInfo.candidates.length} active Gemini credential(s) · ${DEFAULT_CHAT_MODEL}`
            : 'No Gemini API key configured',
      },
      memoryService: {
        status: dbOk ? 'Connected' : 'Error',
        detail: dbOk ? `${memoriesCount} stored memory item(s)` : 'Database unavailable',
      },
      gmailApi: { status: gmailApiStatus, detail: gmailDetail },
      notificationService: {
        status: dbOk ? 'Connected' : 'Error',
        detail: `${tasksCount} persisted task/reminder item(s)`,
      },
    });
  });

  // Google OAuth Token Revocation endpoint for clean Gmail disconnect
  app.post('/api/auth/revoke-gmail', requireAuth, async (req: AuthRequest, res: Response) => {
    const token = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    if (!token) {
      return res.json({ revoked: true, note: 'No active token provided.' });
    }
    try {
      const r = await fetch(
        `https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          signal: AbortSignal.timeout(5000),
        }
      );
      return res.json({ revoked: r.ok, status: r.status });
    } catch {
      return res.json({ revoked: false });
    }
  });

  // Public Privacy Policy route required for Google OAuth Consent Screen Verification
  app.get('/privacy', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>FAIZA AI — Privacy Policy</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #070911; color: #EAF0FA; margin: 0; padding: 32px 18px; line-height: 1.65; }
    main { max-width: 760px; margin: 0 auto; background: #0D1323; border: 1px solid rgba(119,221,247,0.28); border-radius: 18px; padding: 28px; }
    h1, h2 { color: #B78CFF; margin-top: 20px; }
    h1 { margin-top: 0; color: #77DDF7; }
    p, li { color: #C7D4EC; font-size: 14px; }
  </style>
</head>
<body>
  <main>
    <h1>FAIZA AI — Privacy Policy &amp; Data Use Disclosure</h1>
    <p>FAIZA AI is a personal AI companion and productivity assistant. Your privacy and explicit control over permissions are core to how FAIZA operates.</p>
    <h2>1. Google Account &amp; Gmail Data</h2>
    <ul>
      <li>Basic sign-in requests only your email and profile identity.</li>
      <li>Gmail permissions (<code>gmail.readonly</code>, <code>gmail.compose</code>, <code>gmail.send</code>, and optional <code>gmail.modify</code>) are requested only when you connect Gmail inside the app.</li>
      <li>Gmail OAuth access tokens remain in memory only and are never sold, shared for ads, or stored unencrypted for background harvesting.</li>
      <li>FAIZA never sends, archives, or trashes any email without your explicit manual review and confirmation.</li>
    </ul>
    <h2>2. Voice, Screen Vision &amp; Android Permissions</h2>
    <ul>
      <li>Microphone, Accessibility, Floating Overlay, FAIZA Keyboard, Notifications, and Screen Capture are strictly opt-in user-controlled capabilities.</li>
      <li>On-screen screenshots analyzed by Vision are processed transiently on request and are not retained in cloud storage unless you explicitly opt in to chart snapshot saving.</li>
    </ul>
    <h2>3. Data Deletion &amp; Control</h2>
    <p>You can export your data, clear chat history, remove memories, disable proactive intelligence, or disconnect and revoke Gmail OAuth access anytime in Settings or the Gmail Assistant modal.</p>
  </main>
</body>
</html>`);
  });

  app.delete('/api/account/history', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      await db.delete(conversations).where(eq(conversations.userId, req.dbUser!.id));
      res.json({ cleared: true });
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to clear chat history' });
    }
  });

  app.get('/api/export', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const [userConvs, userMsgs, userMems, userPrefs, userNotes] = await Promise.all([
        db.select().from(conversations).where(eq(conversations.userId, userId)),
        db.select().from(messages).where(eq(messages.userId, userId)),
        db.select().from(memories).where(eq(memories.userId, userId)),
        getUserPreferencesByUserId(userId),
        db.select().from(assistantItems).where(eq(assistantItems.userId, userId)),
      ]);

      res.json({
        exportedAt: new Date().toISOString(),
        account: { email: req.dbUser!.email, displayName: req.dbUser!.displayName },
        preferences: userPrefs,
        conversations: userConvs,
        messages: userMsgs,
        memories: userMems,
        assistantItems: userNotes,
      });
    } catch (err: unknown) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to export data' });
    }
  });

  app.get(
    '/api/admin/overview',
    requireAuth,
    requireAdmin,
    async (_req: AuthRequest, res: Response) => {
      try {
        let dbHealthy = false;
        try {
          await pool.query('SELECT 1');
          dbHealthy = true;
        } catch {
          dbHealthy = false;
        }

        const [totals] = await db
          .select({
            totalRequests: sql<number>`count(*)::int`,
            errorCount: sql<number>`count(*) filter (where ${usageLogs.status} = 'error')::int`,
            avgLatencyMs: sql<number>`coalesce(round(avg(${usageLogs.latencyMs})), 0)::int`,
          })
          .from(usageLogs);

        const recentErrors = await db
          .select({
            id: usageLogs.id,
            model: usageLogs.model,
            endpoint: usageLogs.endpoint,
            errorMessage: usageLogs.errorMessage,
            latencyMs: usageLogs.latencyMs,
            createdAt: usageLogs.createdAt,
          })
          .from(usageLogs)
          .where(eq(usageLogs.status, 'error'))
          .orderBy(desc(usageLogs.createdAt))
          .limit(15);

        const modelBreakdown = await db
          .select({
            model: usageLogs.model,
            count: sql<number>`count(*)::int`,
          })
          .from(usageLogs)
          .groupBy(usageLogs.model);

        await refreshApiKeyCache().catch(() => undefined);
        res.json({
          appVersion: APP_VERSION,
          configStatus: {
            geminiConfigured: isGeminiConfigured(),
            databaseConfigured: Boolean(process.env.SQL_HOST && process.env.SQL_DB_NAME),
            databaseConnected: dbHealthy,
            activeDefaultModel: DEFAULT_CHAT_MODEL,
            ttsModel: TTS_MODEL,
            transcribeModel: TRANSCRIBE_MODEL,
          },
          metrics: totals || { totalRequests: 0, errorCount: 0, avgLatencyMs: 0 },
          modelBreakdown,
          recentErrors,
        });
      } catch (err: unknown) {
        res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load admin overview' });
      }
    }
  );

  app.get('/api/auth/mobile-status', (_req: Request, res: Response) => {
    res.json({ mobileBridge: true, version: 1 });
  });

  const resolveApkArtifact = () => {
    const dir = path.resolve(process.cwd(), 'APK_DOWNLOAD');
    const releasePath = path.join(dir, 'faiza-ai-release.apk');
    const debugPath = path.join(dir, 'app-debug.apk');
    const targetPath = fs.existsSync(releasePath)
      ? releasePath
      : fs.existsSync(debugPath)
        ? debugPath
        : null;
    if (!targetPath) return null;
    const filename = path.basename(targetPath);
    const stat = fs.statSync(targetPath);
    const metaPath = path.join(dir, 'apk-meta.json');
    let meta: Record<string, unknown> = {};
    if (fs.existsSync(metaPath)) {
      try {
        meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as Record<string, unknown>;
      } catch {
        meta = {};
      }
    }
    return { targetPath, filename, stat, meta };
  };

  app.get('/api/apk/info', (_req: Request, res: Response) => {
    try {
      const artifact = resolveApkArtifact();
      if (!artifact) {
        res.status(404).json({ available: false, error: 'Android APK file is not built yet.' });
        return;
      }
      const { targetPath, filename, stat, meta } = artifact;
      let sha256 =
        typeof meta.sha256 === 'string' && meta.sizeBytes === stat.size ? meta.sha256 : '';
      if (!sha256) {
        sha256 = crypto.createHash('sha256').update(fs.readFileSync(targetPath)).digest('hex');
      }
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        available: true,
        filename,
        downloadUrl: '/api/apk/download',
        packageName: typeof meta.packageName === 'string' ? meta.packageName : 'com.faiza.ai',
        versionName: typeof meta.versionName === 'string' ? meta.versionName : '2.2',
        versionCode: typeof meta.versionCode === 'number' ? meta.versionCode : 4,
        buildType:
          typeof meta.buildType === 'string'
            ? meta.buildType
            : filename.includes('release')
              ? 'release'
              : 'debug',
        sizeBytes: stat.size,
        sha256,
        certSha256:
          typeof meta.certSha256 === 'string'
            ? meta.certSha256
            : 'd2fe9ca9e2f245a51209241fe0ddec8173b895a5a4c237c92481c04edfd780e9',
        signingSchemes: Array.isArray(meta.signingSchemes) ? meta.signingSchemes : ['v1', 'v2', 'v3'],
        updatedAt: stat.mtime.toISOString(),
      });
    } catch (err: unknown) {
      res.status(500).json({
        available: false,
        error: err instanceof Error ? err.message : 'Unable to inspect APK metadata.',
      });
    }
  });

  const handleApkDownload = (_req: Request, res: Response) => {
    const artifact = resolveApkArtifact();
    if (!artifact) {
      res.status(404).json({ error: 'Android APK file is not built yet.' });
      return;
    }
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', `attachment; filename="${artifact.filename}"`);
    res.setHeader('Content-Length', String(artifact.stat.size));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(artifact.targetPath);
  };
  app.get('/api/apk/download', handleApkDownload);
  app.get('/APK_DOWNLOAD/faiza-ai-release.apk', handleApkDownload);
  app.get('/APK_DOWNLOAD/app-debug.apk', handleApkDownload);

  app.get('/auth/mobile-google', (req: Request, res: Response) => {
    const mode = req.query.mode === 'gmail' ? 'gmail' : 'signin';
    const loginHint =
      typeof req.query.login_hint === 'string' ? req.query.login_hint.trim().slice(0, 254) : '';

    let publicFirebaseConfig: Record<string, string> = {};
    try {
      const cfgRaw = fs.readFileSync(
        path.resolve(process.cwd(), 'firebase-applet-config.json'),
        'utf8'
      );
      const parsed = JSON.parse(cfgRaw) as Record<string, string>;
      publicFirebaseConfig = {
        apiKey: parsed.apiKey || '',
        authDomain: parsed.authDomain || '',
        projectId: parsed.projectId || '',
        appId: parsed.appId || '',
        storageBucket: parsed.storageBucket || '',
        messagingSenderId: parsed.messagingSenderId || '',
      };
    } catch {
      res.status(500).send('Firebase configuration unavailable.');
      return;
    }

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>FAIZA — Google Sign-In</title>
  <style>
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #070911; color: #EAF0FA; display: flex; min-height: 100vh; align-items: center; justify-content: center; padding: 24px; }
    .card { width: 100%; max-width: 400px; background: #0C1220; border: 1px solid rgba(255,255,255,0.12); border-radius: 16px; padding: 28px; text-align: center; box-shadow: 0 24px 60px rgba(0,0,0,0.45); }
    h1 { margin: 0 0 8px; font-size: 20px; letter-spacing: 0.14em; }
    p { margin: 0 0 20px; font-size: 13px; line-height: 1.5; color: #9AA8C7; }
    .btn { display: inline-flex; width: 100%; align-items: center; justify-content: center; gap: 10px; padding: 12px 16px; border-radius: 12px; border: 1px solid rgba(119,221,247,0.35); background: #FFFFFF; color: #1F1F1F; font-size: 14px; font-weight: 600; cursor: pointer; text-decoration: none; box-sizing: border-box; }
    .btn:disabled { opacity: 0.6; cursor: wait; }
    .err { margin-top: 14px; padding: 10px 12px; border-radius: 10px; background: rgba(244,63,94,0.12); border: 1px solid rgba(244,63,94,0.35); color: #FDA4AF; font-size: 12px; text-align: left; display: none; word-break: break-word; }
    .back { display: inline-block; margin-top: 14px; font-size: 12px; color: #77DDF7; text-decoration: none; }
  </style>
</head>
<body>
  <div class="card">
    <h1>FAIZA</h1>
    <p id="statusText">${
      mode === 'gmail'
        ? 'Authorize Gmail access for your FAIZA assistant, then you will return automatically to the app.'
        : 'Sign in with your Google account to continue into FAIZA AI.'
    }</p>
    <button id="signInBtn" class="btn" type="button">Continue with Google</button>
    <a id="returnBtn" class="btn" style="display:none;background:#77DDF7;color:#070911;margin-top:10px;" href="#">Return to FAIZA App</a>
    <div id="errBox" class="err"></div>
    <a id="cancelLink" class="back" href="com.faiza.ai://auth#error=Cancelled">Cancel and return to app</a>
  </div>
  <script type="module">
    import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
    import { getAuth, GoogleAuthProvider, getRedirectResult, signInWithPopup, signInWithRedirect } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';

    const firebaseConfig = ${JSON.stringify(publicFirebaseConfig)};
    const mode = ${JSON.stringify(mode)};
    const loginHint = ${JSON.stringify(loginHint)};
    const elevated = new URLSearchParams(window.location.search).get('elevated') === '1';
    const gmailScopes = [
      'https://www.googleapis.com/auth/gmail.readonly',
      'https://www.googleapis.com/auth/gmail.compose',
      'https://www.googleapis.com/auth/gmail.send',
      ...(elevated ? ['https://www.googleapis.com/auth/gmail.modify'] : []),
    ];

    const app = initializeApp(firebaseConfig);
    const auth = getAuth(app);
    const provider = new GoogleAuthProvider();
    provider.addScope('email');
    provider.addScope('profile');
    if (mode === 'gmail') {
      for (const s of gmailScopes) provider.addScope(s);
      provider.setCustomParameters({
        prompt: 'consent select_account',
        ...(loginHint && !loginHint.endsWith('.local') ? { login_hint: loginHint } : {}),
      });
    } else {
      provider.setCustomParameters({ prompt: 'select_account' });
    }

    const btn = document.getElementById('signInBtn');
    const returnBtn = document.getElementById('returnBtn');
    const statusText = document.getElementById('statusText');
    const errBox = document.getElementById('errBox');

    function showError(msg) {
      errBox.textContent = msg;
      errBox.style.display = 'block';
      btn.disabled = false;
      btn.textContent = 'Try Google Sign-In Again';
    }

    function sendBackToApp(result) {
      const cred = GoogleAuthProvider.credentialFromResult(result);
      if (!cred || !cred.idToken) {
        showError('Google did not return an ID token. Please try again.');
        return;
      }
      const params = new URLSearchParams({
        id_token: cred.idToken,
        access_token: cred.accessToken || '',
        mode,
      });
      const deepLink = 'com.faiza.ai://auth#' + params.toString();
      statusText.textContent = 'Signed in! Returning you to FAIZA...';
      btn.style.display = 'none';
      returnBtn.href = deepLink;
      returnBtn.style.display = 'inline-flex';
      window.location.replace(deepLink);
    }

    getRedirectResult(auth).then((res) => {
      if (res) sendBackToApp(res);
    }).catch((err) => {
      if (err && err.code && err.code !== 'auth/no-auth-event') {
        showError(err.message || err.code);
      }
    });

    btn.addEventListener('click', async () => {
      errBox.style.display = 'none';
      btn.disabled = true;
      btn.textContent = 'Opening Google...';
      try {
        const res = await signInWithPopup(auth, provider);
        sendBackToApp(res);
      } catch (err) {
        const code = err && err.code ? err.code : '';
        if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
          statusText.textContent = 'Redirecting to Google Sign-In...';
          await signInWithRedirect(auth, provider);
          return;
        }
        showError((err && err.message) || 'Google Sign-In failed.');
      }
    });
  </script>
</body>
</html>`;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.send(html);
  });

  // Ensure unmatched /api/* routes return JSON 404 instead of falling through to Vite/SPA index.html
  app.use('/api', (req: Request, res: Response) => {
    res.status(404).json({
      error: `API endpoint not found: ${req.method} ${req.originalUrl}`,
      code: 'API_NOT_FOUND',
    });
  });

  // Ensure Express middleware errors (JSON syntax, payload too large, multer uploads, etc.) return JSON
  app.use((err: unknown, req: Request, res: Response, next: express.NextFunction) => {
    if (res.headersSent) return next(err);
    const maybeErr = err as { status?: unknown; statusCode?: unknown; message?: unknown };
    const rawStatus =
      typeof maybeErr?.status === 'number'
        ? maybeErr.status
        : typeof maybeErr?.statusCode === 'number'
          ? maybeErr.statusCode
          : 500;
    const status = rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500;
    const message =
      err instanceof Error && err.message
        ? err.message
        : 'Unexpected server error.';
    if (req.originalUrl.startsWith('/api')) {
      return res.status(status).json({ error: message });
    }
    return res.status(status).send(message);
  });

  const distDir = path.resolve(process.cwd(), 'dist');
  const distIndexPath = path.join(distDir, 'index.html');
  const hasDistBuild = fs.existsSync(distIndexPath);
  const runningDev = process.env.npm_lifecycle_event === 'dev';
  const isTsxRuntime =
    process.argv.some((arg) => arg.includes('tsx')) ||
    process.execArgv.some((arg) => arg.includes('tsx'));
  const useProductionStatic =
    hasDistBuild &&
    !runningDev &&
    (process.env.NODE_ENV === 'production' ||
      process.env.npm_lifecycle_event === 'start' ||
      Boolean(process.env.K_SERVICE) ||
      (!isTsxRuntime && process.env.NODE_ENV !== 'development'));

  let viteMiddlewareAttached = false;
  if (!useProductionStatic) {
    try {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
      viteMiddlewareAttached = true;
    } catch (viteErr) {
      console.warn('Vite middleware unavailable, checking dist fallback:', viteErr);
    }
  }

  const STATIC_ASSET_EXT_RE = /\.(?:js|mjs|cjs|css|map|png|jpe?g|webp|gif|svg|ico|woff2?|ttf|otf|eot|pdf|mp4|webm|mp3|wav|json|xml|txt)$/i;
  const isMissingStaticAssetRequest = (reqPath: string): boolean => {
    if (
      reqPath.startsWith('/assets/') ||
      reqPath.startsWith('/src/assets/') ||
      reqPath.startsWith('/ws/')
    ) {
      return true;
    }
    return STATIC_ASSET_EXT_RE.test(reqPath);
  };

  if (!viteMiddlewareAttached) {
    if (hasDistBuild) {
      app.use(express.static(distDir, { fallthrough: true }));
      app.get('*', (req: Request, res: Response) => {
        if (isMissingStaticAssetRequest(req.path)) {
          res.status(404).type('text/plain').send(`Not found: ${req.path}`);
          return;
        }
        res.sendFile(distIndexPath);
      });
    } else {
      app.get('*', (req: Request, res: Response) => {
        if (isMissingStaticAssetRequest(req.path)) {
          res.status(404).type('text/plain').send(`Not found: ${req.path}`);
          return;
        }
        res.status(503).send('Frontend build is initializing. Please refresh in a moment.');
      });
    }
  }

  const httpServer = http.createServer(app);
  const liveWss = new WebSocketServer({ noServer: true });
  const agentWss = new WebSocketServer({ noServer: true });
  const arcadeWss = new WebSocketServer({ noServer: true });
  const multiAgentWss = new WebSocketServer({ noServer: true });
  const skydiveWss = new WebSocketServer({ noServer: true });
  const autoEditorWss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request, socket, head) => {
    try {
      const reqUrl = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
      if (reqUrl.pathname === '/ws/live') {
        liveWss.handleUpgrade(request, socket, head, (ws) => {
          liveWss.emit('connection', ws, request);
        });
      } else if (reqUrl.pathname === '/ws/agent') {
        agentWss.handleUpgrade(request, socket, head, (ws) => {
          agentWss.emit('connection', ws, request);
        });
      } else if (reqUrl.pathname === '/ws/arcade') {
        arcadeWss.handleUpgrade(request, socket, head, (ws) => {
          arcadeWss.emit('connection', ws, request);
        });
      } else if (reqUrl.pathname === '/ws/multi-agent') {
        multiAgentWss.handleUpgrade(request, socket, head, (ws) => {
          multiAgentWss.emit('connection', ws, request);
        });
      } else if (reqUrl.pathname === '/ws/skydive') {
        skydiveWss.handleUpgrade(request, socket, head, (ws) => {
          skydiveWss.emit('connection', ws, request);
        });
      } else if (reqUrl.pathname === '/ws/auto-editor') {
        autoEditorWss.handleUpgrade(request, socket, head, (ws) => {
          autoEditorWss.emit('connection', ws, request);
        });
      }
    } catch {
      socket.destroy();
    }
  });

  liveWss.on('connection', async (clientWs: WebSocket, request: http.IncomingMessage) => {
    let liveSession: Awaited<ReturnType<ReturnType<typeof getGeminiBetaClient>['live']['connect']>> | null = null;
    let closed = false;

    const sendWs = (payload: Record<string, unknown>) => {
      if (!closed && clientWs.readyState === clientWs.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    try {
      const reqUrl = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
      const token = reqUrl.searchParams.get('token') || '';
      const deviceIdParam = reqUrl.searchParams.get('deviceId') || '';
      let deviceProofParam = reqUrl.searchParams.get('deviceProof') || '';
      if (!deviceProofParam && request.headers.cookie) {
        const foundCookie = request.headers.cookie
          .split(';')
          .map((p) => p.trim())
          .find((p) => p.startsWith('faiza_dev_proof='));
        if (foundCookie) {
          try {
            deviceProofParam = decodeURIComponent(foundCookie.slice('faiza_dev_proof='.length));
          } catch {
            deviceProofParam = foundCookie.slice('faiza_dev_proof='.length);
          }
        }
      }
      let activeConvId = reqUrl.searchParams.get('conversationId') || '';
      const liveBusinessMode = reqUrl.searchParams.get('businessMode') === '1';
      const liveIslamicMode = !liveBusinessMode && reqUrl.searchParams.get('islamicMode') === '1';
      const liveGirlfriendMode =
        !liveBusinessMode && !liveIslamicMode && reqUrl.searchParams.get('girlfriendMode') === '1';
      const liveUltronMode =
        !liveBusinessMode &&
        !liveIslamicMode &&
        !liveGirlfriendMode &&
        reqUrl.searchParams.get('ultronMode') === '1';
      const liveJinnMode =
        !liveBusinessMode &&
        !liveIslamicMode &&
        !liveGirlfriendMode &&
        !liveUltronMode &&
        reqUrl.searchParams.get('jinnMode') === '1';
      const liveSavageMode =
        !liveBusinessMode &&
        !liveIslamicMode &&
        !liveGirlfriendMode &&
        !liveUltronMode &&
        !liveJinnMode &&
        reqUrl.searchParams.get('savageMode') === '1';
      const liveGfNickname = (reqUrl.searchParams.get('gfNickname') || 'jaan').trim().slice(0, 32);
      const liveGfPresetRaw = reqUrl.searchParams.get('gfPreset') || 'cute';
      const liveGfPreset = liveGfPresetRaw === 'savage' ? 'cute' : liveGfPresetRaw;
      const liveSavageIntensityRaw = Number(reqUrl.searchParams.get('savageIntensity'));
      const liveSavageIntensity =
        Number.isFinite(liveSavageIntensityRaw) &&
        liveSavageIntensityRaw >= 1 &&
        liveSavageIntensityRaw <= 5
          ? (Math.round(liveSavageIntensityRaw) as 1 | 2 | 3 | 4 | 5)
          : undefined;
      const liveSavageStyle = reqUrl.searchParams.get('savageStyle') || undefined;
      const liveSavageVoiceRaw = reqUrl.searchParams.get('savageVoicePersonality') || '';
      const liveSavageVoice = [
        'Savage Queen',
        'Playful Menace',
        'Deadpan Sarcastic',
        'Velvet Villain',
      ].includes(liveSavageVoiceRaw)
        ? (liveSavageVoiceRaw as CompanionContextPayload['savageVoicePersonality'])
        : undefined;
      const liveMadhhabRaw = reqUrl.searchParams.get('madhhab') || 'General';
      const ALLOWED_LIVE_MADHHABS = new Set<MadhhabPreference>([
        'General',
        'Hanafi',
        'Maliki',
        "Shafi'i",
        'Hanbali',
      ]);
      const liveMadhhab: MadhhabPreference = ALLOWED_LIVE_MADHHABS.has(
        liveMadhhabRaw as MadhhabPreference
      )
        ? (liveMadhhabRaw as MadhhabPreference)
        : 'General';
      const liveTranslit = reqUrl.searchParams.get('translit') !== '0';

      if (!token) {
        sendWs({ type: 'error', error: 'Unauthorized live voice session.' });
        clientWs.close();
        return;
      }

      const decoded = await adminAuth.verifyIdToken(token);
      const email = decoded.email || `${decoded.uid}@faiza.local`;
      const dbUser = await getOrCreateUser(
        decoded.uid,
        email,
        typeof decoded.name === 'string' ? decoded.name : null
      );
      const userId = dbUser.id;

      const profile = await ensureUserProfile(userId);
      if (profile?.forceLogoutAfter && typeof decoded.auth_time === 'number') {
        if (decoded.auth_time * 1000 < profile.forceLogoutAfter.getTime()) {
          sendWs({ type: 'error', error: 'Session terminated by administrator. Please sign in again.' });
          clientWs.close();
          return;
        }
      }
      if (profile?.accountStatus === 'BANNED' || profile?.accountStatus === 'SUSPENDED') {
        sendWs({ type: 'error', error: `Account access is ${profile.accountStatus.toLowerCase()}.` });
        clientWs.close();
        return;
      }

      const verifiedDev = await verifyRequestDevice({
        userId,
        deviceId: deviceIdParam,
        deviceProof: deviceProofParam,
      });
      const entitlement = await resolveUserEntitlement({
        userId,
        verifiedDeviceId: verifiedDev.verified ? verifiedDev.deviceId : null,
      });
      if (!entitlement.deviceAuthorized) {
        sendWs({ type: 'error', error: entitlement.deviceMismatchMessage || DEVICE_LOCKED_MESSAGE });
        clientWs.close();
        return;
      }
      if (!entitlement.limits.voiceLiveAccess) {
        sendWs({
          type: 'fallback',
          error: 'Real-time Gemini Live voice streaming requires FAIZA Plus or Pro. Switching to standard voice mode.',
        });
        clientWs.close();
        return;
      }

      const [prefs, userMemories, userItems] = await Promise.all([
        getUserPreferencesByUserId(userId),
        db
          .select()
          .from(memories)
          .where(eq(memories.userId, userId))
          .orderBy(desc(memories.isPinned), desc(memories.importance))
          .limit(15) as unknown as Promise<MemoryItem[]>,
        db
          .select()
          .from(assistantItems)
          .where(eq(assistantItems.userId, userId))
          .orderBy(desc(assistantItems.createdAt))
          .limit(12) as unknown as Promise<AssistantItem[]>,
      ]);

      let historySnippet = '';
      if (activeConvId) {
        const recentMsgs = (
          await db
            .select()
            .from(messages)
            .where(and(eq(messages.conversationId, activeConvId), eq(messages.userId, userId)))
            .orderBy(desc(messages.createdAt))
            .limit(8)
        ).reverse();
        if (recentMsgs.length > 0) {
          historySnippet = recentMsgs
            .map((m) => `${m.role === 'user' ? 'User' : 'FAIZA'}: ${m.content}`)
            .join('\n');
        }
      }

      const liveOwnerVerified =
        dbUser.email.trim().toLowerCase() === 'faisal.sokal55@gmail.com' && isAdminEmail(dbUser.email);
      const [liveFounderBrain, liveFlags, liveSavageAdminConfig] = await Promise.all([
        liveOwnerVerified ? getActiveFounderBrainContext() : Promise.resolve(null),
        getFeatureFlagsConfig(),
        getSavageEngineAdminConfig(),
      ]);
      const liveSavageEffective =
        liveSavageMode && liveFlags.savageEngine && liveSavageAdminConfig.enabled;

      const liveCompanionContext: CompanionContextPayload | undefined = liveBusinessMode
        ? {
            mode: 'business',
            mood: 'business',
          }
        : liveIslamicMode
          ? {
              mode: 'islamic',
              madhhabPreference: liveMadhhab,
              includeTransliteration: liveTranslit,
            }
          : liveGirlfriendMode
            ? {
                mode: 'girlfriend',
                memoryNamespace: 'girlfriendMemory',
                girlfriendUltra: {
                  enabled: true,
                  nickname: liveGfNickname || 'jaan',
                  personalityPreset:
                    liveGfPreset as NonNullable<
                      CompanionContextPayload['girlfriendUltra']
                    >['personalityPreset'],
                },
              }
            : liveUltronMode
              ? {
                  mode: 'ultron',
                  memoryNamespace: 'ultronMemory',
                }
              : liveJinnMode
                ? {
                    mode: 'jinn',
                    memoryNamespace: 'jinnMemory',
                  }
                : liveSavageEffective
                ? {
                    mode: 'savage',
                    mood: 'savage',
                    savageIntensity: liveSavageIntensity,
                    savageStyle: liveSavageStyle
                      ? normalizeSavageStyle(liveSavageStyle)
                      : undefined,
                    savageVoicePersonality: liveSavageVoice,
                  }
                : undefined;

      const liveStrictMode = resolveStrictPersonalityMode({
        companionContext: liveCompanionContext,
        preferences: prefs as unknown as Partial<UserPreferences>,
        savageGloballyEnabled: liveFlags.savageEngine && liveSavageAdminConfig.enabled,
      });
      const liveFilteredMemories = filterMemoriesForMode(userMemories, liveStrictMode, {
        allowSavageComedyMemory: liveSavageAdminConfig.comedyMemoryEnabled,
      });

      const systemInstruction =
        buildFaizaSystemPrompt({
          preferences: prefs as unknown as Partial<UserPreferences>,
          memories: liveFilteredMemories,
          assistantItems: userItems,
          userName: dbUser.displayName,
          routingTier: 'FAST',
          isVoiceOrCallMode: true,
          isVerifiedOwner: liveOwnerVerified,
          founderProfile: liveFounderBrain?.profile ?? null,
          founderMemories: liveFounderBrain?.memories ?? [],
          savageAdminConfig: liveSavageAdminConfig,
          companionContext: liveCompanionContext,
        }) +
        (historySnippet ? `\n\nRECENT CONVERSATION CONTEXT:\n${historySnippet}` : '');

      const validVoices = ['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir'];
      const voiceName = validVoices.includes(prefs.voiceId) ? prefs.voiceId : 'Kore';
      const keyResolution = await resolveGeminiKeyCandidates(userId);
      if (keyResolution.maintenanceMode || keyResolution.candidates.length === 0) {
        sendWs({
          type: 'fallback',
          error: keyResolution.maintenanceMode
            ? 'AI engine is temporarily paused by administrator.'
            : 'No active Gemini API key is configured.',
        });
        clientWs.close();
        return;
      }
      const liveKeyCandidates = keyResolution.autoRotateOnQuota
        ? keyResolution.candidates
        : keyResolution.candidates.slice(0, 1);

      let pendingUserText = '';
      let pendingAiText = '';
      let connectedModel = '';
      let flushQueue: Promise<void> = Promise.resolve();

      const flushTurnToDb = () => {
        const uText = pendingUserText.trim();
        const aText = pendingAiText.trim();
        pendingUserText = '';
        pendingAiText = '';
        if (!uText && !aText) return flushQueue;

        flushQueue = flushQueue.then(async () => {
          try {
            if (!activeConvId) {
              const titleSeed = (uText || aText).replace(/\s+/g, ' ').slice(0, 48);
              const [newConv] = await db
                .insert(conversations)
                .values({ userId, title: titleSeed || 'Voice Conversation' })
                .returning();
              activeConvId = newConv.id;
              sendWs({ type: 'conversation', conversation: newConv });
            }

            let savedUser: typeof messages.$inferSelect | null = null;
            let savedAi: typeof messages.$inferSelect | null = null;

            if (uText) {
              const [insertedUser] = await db
                .insert(messages)
                .values({
                  conversationId: activeConvId,
                  userId,
                  role: 'user',
                  content: uText,
                })
                .returning();
              savedUser = insertedUser;
            }

            if (aText) {
              const [insertedAi] = await db
                .insert(messages)
                .values({
                  conversationId: activeConvId,
                  userId,
                  role: 'assistant',
                  content: aText,
                  metadata: { model: connectedModel || 'gemini-live', routingTier: 'FAST' },
                })
                .returning();
              savedAi = insertedAi;
            }

            await db
              .update(conversations)
              .set({ updatedAt: new Date() })
              .where(eq(conversations.id, activeConvId));

            sendWs({
              type: 'saved_turn',
              conversationId: activeConvId,
              userMessage: savedUser,
              assistantMessage: savedAi,
            });

            if (prefs.memoryEnabled && uText && aText) {
              void extractAndPersistMemories({
                userId,
                userMessage: uText,
                assistantMessage: aText,
              });
            }
          } catch (dbErr) {
            console.error('Failed to persist live voice turn:', dbErr);
          }
        });
        return flushQueue;
      };

      const liveModels = getLiveVoiceFallbackChain();
      let liveConnectErr: unknown = null;

      for (const keyCandidate of liveKeyCandidates) {
        const betaAi = createGeminiBetaClientForKey(keyCandidate.apiKey);
        for (const candidateModel of liveModels) {
          try {
            let openedReady = false;
            liveSession = await new Promise<
              Awaited<ReturnType<typeof betaAi.live.connect>>
            >((resolve, reject) => {
              const timeout = setTimeout(() => {
                if (!openedReady) reject(new Error('Live voice handshake timed out.'));
              }, 4500);

              betaAi.live
                .connect({
                  model: candidateModel,
                  config: {
                    responseModalities: [Modality.AUDIO],
                    speechConfig: {
                      voiceConfig: { prebuiltVoiceConfig: { voiceName } },
                    },
                    inputAudioTranscription: {},
                    outputAudioTranscription: {},
                    tools: [{ functionDeclarations: faizaFunctionDeclarations }],
                    systemInstruction,
                  },
                  callbacks: {
                    onopen: () => {
                      openedReady = true;
                      clearTimeout(timeout);
                    },
                    onmessage: (message: LiveServerMessage) => {
                      const sc = message.serverContent;
                      if (sc?.inputTranscription?.text) {
                        pendingUserText += sc.inputTranscription.text;
                        sendWs({
                          type: 'input_transcript',
                          text: pendingUserText.trim(),
                        });
                      }
                      if (sc?.outputTranscription?.text) {
                        pendingAiText += sc.outputTranscription.text;
                        sendWs({
                          type: 'output_transcript',
                          text: pendingAiText.trim(),
                        });
                      }
                      if (sc?.modelTurn?.parts) {
                        for (const part of sc.modelTurn.parts) {
                          if (part.inlineData?.data) {
                            sendWs({ type: 'audio', data: part.inlineData.data });
                          }
                        }
                      }
                      if (sc?.interrupted) {
                        sendWs({ type: 'interrupted' });
                        void flushTurnToDb();
                      }
                      if (sc?.turnComplete) {
                        sendWs({ type: 'turn_complete' });
                        void flushTurnToDb();
                      }
                      if (message.toolCall?.functionCalls?.length) {
                        void (async () => {
                          try {
                            const responses = [];
                            for (const call of message.toolCall!.functionCalls!) {
                              if (!call.name) continue;
                              sendWs({ type: 'status', state: 'TOOL_EXECUTING' });
                              let result: Record<string, unknown>;
                              let clientAction: Awaited<ReturnType<typeof executeFaizaTool>>['clientAction'];
                              try {
                                const executed = await executeFaizaTool(
                                  userId,
                                  call.name,
                                  (call.args || {}) as Record<string, unknown>
                                );
                                result = executed.result;
                                clientAction = executed.clientAction;
                              } catch (toolErr) {
                                result = {
                                  success: false,
                                  error:
                                    toolErr instanceof Error
                                      ? toolErr.message
                                      : 'Tool execution encountered an issue.',
                                };
                              }
                              sendWs({
                                type: 'tool',
                                tool: {
                                  name: call.name,
                                  args: call.args || {},
                                  result,
                                  phase: 'COMPLETED',
                                },
                              });
                              if (clientAction) {
                                sendWs({ type: 'action', action: clientAction });
                              }
                              responses.push({
                                id: call.id,
                                name: call.name,
                                response: result,
                              });
                            }
                            if (responses.length > 0 && liveSession) {
                              liveSession.sendToolResponse({ functionResponses: responses });
                            }
                          } catch (wsToolLoopErr) {
                            console.error('Live WS tool execution error:', wsToolLoopErr);
                          }
                        })();
                      }
                    },
                    onerror: (ev) => {
                      if (!openedReady) {
                        clearTimeout(timeout);
                        reject(new Error(ev?.message || 'Gemini Live connection error.'));
                      } else {
                        sendWs({ type: 'error', error: ev?.message || 'Live voice interrupted.' });
                      }
                    },
                    onclose: (ev) => {
                      if (!openedReady) {
                        clearTimeout(timeout);
                        reject(new Error(ev?.reason || `Live model ${candidateModel} closed.`));
                      } else if (!closed) {
                        sendWs({ type: 'closed', reason: ev?.reason || '' });
                      }
                    },
                  },
                })
                .then((sess) => {
                  clearTimeout(timeout);
                  resolve(sess);
                })
                .catch((err) => {
                  clearTimeout(timeout);
                  reject(err);
                });
            });

            connectedModel = candidateModel;
            void recordManagedKeyUsage(keyCandidate.id, keyCandidate.source, true);
            break;
          } catch (err) {
            liveConnectErr = err;
            const msg = err instanceof Error ? err.message : String(err);
            void recordManagedKeyUsage(keyCandidate.id, keyCandidate.source, false, msg);
            if (/not found|unsupported|not_found|404/i.test(msg)) {
              markModelUnsupported(candidateModel);
              continue;
            }
            if (/quota|resource_exhausted|429|403|401|api_key_invalid|permission_denied/i.test(msg)) {
              break;
            }
          }
        }
        if (liveSession) break;
      }

      if (!liveSession) {
        const msg =
          liveConnectErr instanceof Error
            ? liveConnectErr.message
            : 'Unable to connect Gemini Live voice engine.';
        sendWs({ type: 'fallback', error: msg });
        clientWs.close();
        return;
      }

      sendWs({ type: 'ready', model: connectedModel });

      clientWs.on('message', (raw) => {
        if (!liveSession || closed) return;
        try {
          const msg = JSON.parse(raw.toString()) as {
            type?: string;
            data?: string;
            text?: string;
          };
          if (msg.type === 'audio' && msg.data) {
            liveSession.sendRealtimeInput({
              audio: { data: msg.data, mimeType: 'audio/pcm;rate=16000' },
            });
          } else if (msg.type === 'text' && msg.text?.trim()) {
            pendingUserText = msg.text.trim();
            liveSession.sendClientContent({
              turns: [{ role: 'user', parts: [{ text: msg.text.trim() }] }],
              turnComplete: true,
            });
          }
        } catch {
          // ignore malformed frames
        }
      });

      clientWs.on('close', () => {
        closed = true;
        void flushTurnToDb();
        try {
          liveSession?.close();
        } catch {
          // ignore
        }
        liveSession = null;
      });
    } catch (err) {
      sendWs({
        type: 'fallback',
        error: err instanceof Error ? err.message : 'Live voice initialization error.',
      });
      clientWs.close();
    }
  });

  // Authenticated Native Companion Agent Bridge (/ws/agent)
  agentWss.on('connection', async (agentWs: WebSocket, request: http.IncomingMessage) => {
    try {
      const reqUrl = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
      const deviceId = reqUrl.searchParams.get('deviceId') || '';
      const token =
        reqUrl.searchParams.get('token') ||
        (typeof request.headers.authorization === 'string'
          ? request.headers.authorization.replace(/^Bearer\s+/i, '').trim()
          : '');

      const device = await authenticateAgentToken(deviceId, token);
      if (!device) {
        agentWs.send(JSON.stringify({ type: 'error', error: 'Invalid or revoked agent credentials.' }));
        agentWs.close(1008, 'Unauthorized');
        return;
      }

      await db
        .update(deviceConnections)
        .set({ status: 'ONLINE', lastHeartbeatAt: new Date() })
        .where(eq(deviceConnections.id, device.id));

      registerAgentSocket({
        deviceId: device.id,
        userId: device.userId,
        ws: agentWs,
        capabilities: device.capabilities,
      });

      agentWs.send(
        JSON.stringify({
          type: 'connected',
          deviceId: device.id,
          name: device.name,
          platform: device.platform,
        })
      );

      agentWs.on('message', (raw) => {
        try {
          const msg = JSON.parse(raw.toString()) as { type?: string };
          if (msg.type === 'heartbeat') {
            void db
              .update(deviceConnections)
              .set({ status: 'ONLINE', lastHeartbeatAt: new Date() })
              .where(eq(deviceConnections.id, device.id));
            agentWs.send(JSON.stringify({ type: 'heartbeat_ack', timestamp: new Date().toISOString() }));
          }
        } catch {
          // ignore malformed agent frames
        }
      });

      agentWs.on('close', () => {
        unregisterAgentSocket(device.id, agentWs);
        void db
          .update(deviceConnections)
          .set({ status: 'OFFLINE', lastHeartbeatAt: new Date() })
          .where(and(eq(deviceConnections.id, device.id), eq(deviceConnections.status, 'ONLINE')));
      });
    } catch {
      agentWs.close();
    }
  });

  attachArcadeMultiplayerWebSocket(arcadeWss);

  // Authenticated Multi-Agent Live Orchestration Stream (/ws/multi-agent)
  multiAgentWss.on('connection', async (clientWs: WebSocket, request: http.IncomingMessage) => {
    let conn: ReturnType<typeof registerMultiAgentSocket> | null = null;
    try {
      const reqUrl = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
      const token =
        reqUrl.searchParams.get('token') ||
        (typeof request.headers.authorization === 'string'
          ? request.headers.authorization.replace(/^Bearer\s+/i, '').trim()
          : '');

      if (!token) {
        clientWs.send(JSON.stringify({ type: 'error', timestamp: new Date().toISOString(), payload: { error: 'Unauthorized multi-agent stream.' } }));
        clientWs.close(1008, 'Unauthorized');
        return;
      }

      const decoded = await adminAuth.verifyIdToken(token);
      const email = decoded.email || `${decoded.uid}@faiza.local`;
      const dbUser = await getOrCreateUser(
        decoded.uid,
        email,
        typeof decoded.name === 'string' ? decoded.name : null
      );

      const profile = await ensureUserProfile(dbUser.id);
      if (profile?.forceLogoutAfter && typeof decoded.auth_time === 'number') {
        if (decoded.auth_time * 1000 < profile.forceLogoutAfter.getTime()) {
          clientWs.send(JSON.stringify({ type: 'error', timestamp: new Date().toISOString(), payload: { error: 'Session terminated.' } }));
          clientWs.close(1008, 'Session terminated');
          return;
        }
      }
      if (profile?.accountStatus === 'BANNED' || profile?.accountStatus === 'SUSPENDED') {
        clientWs.send(JSON.stringify({ type: 'error', timestamp: new Date().toISOString(), payload: { error: 'Account access restricted.' } }));
        clientWs.close(1008, 'Account restricted');
        return;
      }

      conn = registerMultiAgentSocket(dbUser.id, clientWs);
      clientWs.send(
        JSON.stringify({
          type: 'connected',
          timestamp: new Date().toISOString(),
          payload: { userId: dbUser.id },
        })
      );

      try {
        const recentRuns = await listUserMultiAgentRuns(dbUser.id, 10);
        if (clientWs.readyState === clientWs.OPEN) {
          clientWs.send(
            JSON.stringify({
              type: 'run:init',
              timestamp: new Date().toISOString(),
              payload: { runs: recentRuns },
            })
          );
        }
      } catch {
        // non-fatal initial hydration failure
      }

      clientWs.on('message', (raw) => {
        if (!conn) return;
        try {
          const msg = JSON.parse(raw.toString()) as { type?: string; runId?: string };
          if (msg.type === 'subscribe' && typeof msg.runId === 'string') {
            const cleaned = msg.runId.trim();
            if (cleaned === '*' || /^[0-9a-f-]{8,64}$/i.test(cleaned)) {
              conn.subscribedRunIds.add(cleaned);
            }
          } else if (msg.type === 'unsubscribe' && typeof msg.runId === 'string') {
            conn.subscribedRunIds.delete(msg.runId.trim());
          } else if (msg.type === 'ping') {
            if (clientWs.readyState === clientWs.OPEN) {
              clientWs.send(JSON.stringify({ type: 'connected', timestamp: new Date().toISOString() }));
            }
          }
        } catch {
          // ignore malformed frames
        }
      });

      clientWs.on('close', () => {
        if (conn) unregisterMultiAgentSocket(conn);
      });
    } catch {
      if (conn) unregisterMultiAgentSocket(conn);
      try {
        clientWs.close(1008, 'Authentication failed');
      } catch {
        // ignore close errors
      }
    }
  });

  // Authenticated Open Skydive Bridge (/ws/skydive) for UI subscribers & Desktop Companions
  skydiveWss.on('connection', async (clientWs: WebSocket, request: http.IncomingMessage) => {
    let uiUserId: number | null = null;
    let pairedCompanionId: string | null = null;
    try {
      const reqUrl = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
      const role = reqUrl.searchParams.get('role') || (reqUrl.searchParams.get('companionId') ? 'companion' : 'ui');
      const token =
        reqUrl.searchParams.get('token') ||
        (typeof request.headers.authorization === 'string'
          ? request.headers.authorization.replace(/^Bearer\s+/i, '').trim()
          : '');

      if (role === 'companion') {
        const companionId = reqUrl.searchParams.get('companionId') || '';
        const companion = await authenticateCompanionToken(companionId, token);
        if (!companion) {
          clientWs.send(JSON.stringify({ type: 'error', payload: 'Invalid or revoked companion credentials.' }));
          clientWs.close(1008, 'Unauthorized');
          return;
        }
        pairedCompanionId = companion.id;
        registerCompanionSocket({
          companionId: companion.id,
          userId: companion.userId,
          ws: clientWs,
          platform: companion.platform,
          capabilities: companion.capabilities,
          screenWidth: companion.screenWidth,
          screenHeight: companion.screenHeight,
          boundAppName: companion.boundAppName,
        });

        clientWs.send(
          JSON.stringify({
            type: 'connected',
            companionId: companion.id,
            platform: companion.platform,
          })
        );

        clientWs.on('message', (raw) => {
          void handleCompanionMessage(companion.id, companion.userId, raw.toString());
        });

        clientWs.on('close', () => {
          unregisterCompanionSocket(companion.id, clientWs);
        });
        return;
      }

      if (!token) {
        clientWs.close(1008, 'Unauthorized');
        return;
      }
      const decoded = await adminAuth.verifyIdToken(token);
      const dbUser = await getOrCreateUser(
        decoded.uid,
        decoded.email || `${decoded.uid}@firebase.local`,
        decoded.name || 'FAIZA User'
      );
      uiUserId = dbUser.id;
      registerUiSubscriber(dbUser.id, clientWs);

      const [settings, companions, tasks] = await Promise.all([
        getUserSkydiveSettings(dbUser.id),
        listUserCompanions(dbUser.id),
        listUserSkydiveTasks(dbUser.id),
      ]);
      const publicCompanions = companions.map((c) => toPublicCompanion(c, isCompanionConnected(c.id)));
      clientWs.send(
        JSON.stringify({
          type: 'snapshot',
          payload: {
            settings,
            companions: publicCompanions,
            activeCompanionConnected: publicCompanions.some((c) => c.connected),
            latestScreenshot: settings.allowScreenshots ? getLatestScreenshot(dbUser.id) : null,
            tasks,
          },
        })
      );

      clientWs.on('message', (raw) => {
        try {
          const msg = JSON.parse(raw.toString()) as { type?: string };
          if (msg.type === 'ping' && clientWs.readyState === clientWs.OPEN) {
            clientWs.send(JSON.stringify({ type: 'pong', timestamp: new Date().toISOString() }));
          }
        } catch {
          // ignore malformed messages
        }
      });

      clientWs.on('close', () => {
        if (uiUserId !== null) unregisterUiSubscriber(uiUserId, clientWs);
      });
    } catch {
      if (uiUserId !== null) unregisterUiSubscriber(uiUserId, clientWs);
      if (pairedCompanionId !== null) unregisterCompanionSocket(pairedCompanionId, clientWs);
      try {
        clientWs.close(1008, 'Authentication failed');
      } catch {
        // ignore
      }
    }
  });

  // Authenticated Auto Editor 2.0 Live Job Progress Stream (/ws/auto-editor)
  autoEditorWss.on('connection', async (clientWs: WebSocket, request: http.IncomingMessage) => {
    let conn: ReturnType<typeof registerAutoEditorSocket> | null = null;
    try {
      const reqUrl = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
      const token =
        reqUrl.searchParams.get('token') ||
        (typeof request.headers.authorization === 'string'
          ? request.headers.authorization.replace(/^Bearer\s+/i, '').trim()
          : '');
      if (!token) {
        clientWs.close(1008, 'Unauthorized');
        return;
      }
      const decoded = await adminAuth.verifyIdToken(token);
      const email = decoded.email || `${decoded.uid}@faiza.local`;
      const dbUser = await getOrCreateUser(
        decoded.uid,
        email,
        typeof decoded.name === 'string' ? decoded.name : null
      );
      conn = registerAutoEditorSocket(dbUser.id, clientWs);
      clientWs.send(
        JSON.stringify({
          type: 'connected',
          timestamp: new Date().toISOString(),
          payload: { userId: dbUser.id },
        })
      );
      clientWs.on('message', (raw) => {
        try {
          const msg = JSON.parse(raw.toString()) as { type?: string; projectId?: string };
          if (msg.type === 'ping' && clientWs.readyState === clientWs.OPEN) {
            clientWs.send(JSON.stringify({ type: 'pong', timestamp: new Date().toISOString(), payload: {} }));
          } else if (msg.type === 'subscribe' && typeof msg.projectId === 'string' && conn) {
            conn.subscribedProjectIds.add(msg.projectId);
          } else if (msg.type === 'unsubscribe' && typeof msg.projectId === 'string' && conn) {
            conn.subscribedProjectIds.delete(msg.projectId);
          }
        } catch {
          // ignore malformed messages
        }
      });
      clientWs.on('close', () => {
        if (conn) unregisterAutoEditorSocket(conn);
      });
    } catch {
      if (conn) unregisterAutoEditorSocket(conn);
      try {
        clientWs.close(1008, 'Authentication failed');
      } catch {
        // ignore
      }
    }
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`FAIZA server active on http://0.0.0.0:${PORT}`);
    void verifyMediaBinariesAtStartup();
    void recoverStaleAutoEditorJobs();
  });
}

startServer().catch((err) => {
  console.error('Fatal error starting FAIZA server:', err);
  process.exit(1);
});
