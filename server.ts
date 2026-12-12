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
import { isAdminEmail, requireAdmin, requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { createLicensingRouter } from './src/routes/licensingRoutes.ts';
import { createAdminApiKeyAndUserRouter } from './src/routes/adminApiKeyAndUserRoutes.ts';
import { createPublicApisRouter } from './src/routes/publicApisRoutes.ts';
import { createBrowserRouter } from './src/routes/browserRoutes.ts';
import { createVisionDeviceRouter } from './src/routes/visionDeviceRoutes.ts';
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
  recordManagedKeyUsage,
  refreshApiKeyCache,
  resolveGeminiKeyCandidates,
} from './src/services/gemini/apiKeyManager.ts';
import { buildFaizaSystemPrompt } from './src/services/gemini/promptBuilder.ts';
import { executeFaizaTool, faizaFunctionDeclarations } from './src/services/gemini/tools.ts';
import { extractAndPersistMemories, selectRelevantMemories } from './src/services/gemini/memoryExtractor.ts';
import { analyzeEmotionalContext } from './src/services/gemini/emotionAnalyzer.ts';
import { selectModelRoute } from './src/services/gemini/modelRouter.ts';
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
  ToolExecutionRecord,
  UserPreferences,
} from './src/types/faiza.ts';

const APP_VERSION = '2.1.0';
const PORT = Number(process.env.PORT || 3000);

const rateLimitMap = new Map<string, number[]>();
function checkRateLimit(key: string, maxRequests = 40, windowMs = 60_000): boolean {
  const now = Date.now();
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
  model: string;
  endpoint: string;
  status: 'success' | 'error';
  latencyMs: number;
  errorMessage?: string | null;
}) {
  try {
    await db.insert(usageLogs).values({
      userId: params.userId ?? null,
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
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (
      origin &&
      (origin === 'https://localhost' ||
        origin === 'http://localhost' ||
        origin === 'capacitor://localhost' ||
        origin.startsWith('https://localhost:') ||
        origin.startsWith('http://localhost:') ||
        origin.startsWith('http://127.0.0.1:'))
    ) {
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Authorization,Content-Type,X-Device-Id,X-Device-Proof,X-Gmail-Access-Token'
      );
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
    }
    next();
  });
  app.use(express.json({ limit: '15mb' }));
  void ensurePlansAndAdminSeeded();
  void refreshApiKeyCache();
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

    res.json({
      aiCore: 'ACTIVE',
      geminiApi: geminiOk ? 'CONNECTED' : 'DISCONNECTED',
      database: dbConnected ? 'CONNECTED' : 'DISCONNECTED',
      voiceEngine: geminiOk ? 'READY' : 'ERROR',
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
      ]);
      if (accentColor) updateValues.accentColor = accentColor;

      const animationIntensity = pickString(b.animationIntensity, ['Low', 'Balanced', 'High']);
      if (animationIntensity) updateValues.animationIntensity = animationIntensity;

      const defaultPage = pickString(b.defaultPage, [
        'hud',
        'companion',
        'tools',
        'browser',
        'vision',
        'device',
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

      const rows = q
        ? await db
            .select()
            .from(conversations)
            .where(and(eq(conversations.userId, userId), ilike(conversations.title, `%${q}%`)))
            .orderBy(desc(conversations.isPinned), desc(conversations.updatedAt))
            .limit(100)
        : await db
            .select()
            .from(conversations)
            .where(eq(conversations.userId, userId))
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
              : undefined;

      const allowMemoriesForTurn =
        prefs.memoryEnabled &&
        (parsedCompanionContext?.mode !== 'companion' || prefs.companionMemoryEnabled !== false);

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

      const systemInstruction =
        buildFaizaSystemPrompt({
          preferences: prefs as unknown as Partial<UserPreferences>,
          memories: relevantMemories,
          assistantItems: userItems,
          conversationSummary,
          userName: req.dbUser?.displayName,
          emotionSignal,
          routingTier: route.tier,
          isVoiceOrCallMode: Boolean(isVoiceOrCallMode),
          companionContext: parsedCompanionContext,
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

      const runTurnStream = async (turnContents: Content[]) => {
        const candidateModels = getTextFallbackChain(activeModel);
        let lastErr: unknown = null;

        for (const keyCandidate of keyCandidates) {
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
                  sendEvent('chunk', { text: textChunk });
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

            try {
              activeModel = modelToUse;
              await runWithClient(attemptConfig);
              void recordManagedKeyUsage(keyCandidate.id, keyCandidate.source, true);
              return { modelParts, pendingFunctionCalls };
            } catch (err) {
              lastErr = err;
              const status = (err as { status?: number })?.status;
              const msg = err instanceof Error ? err.message : String(err);
              void recordManagedKeyUsage(keyCandidate.id, keyCandidate.source, false, msg);

              if (status === 404 || msg.includes('NOT_FOUND') || msg.includes('is not supported')) {
                markModelUnsupported(modelToUse);
                continue;
              }
              if (status === 400 && msg.toLowerCase().includes('thinking')) {
                const withoutThinking = { ...attemptConfig };
                delete withoutThinking.thinkingConfig;
                try {
                  await runWithClient(withoutThinking);
                  void recordManagedKeyUsage(keyCandidate.id, keyCandidate.source, true);
                  return { modelParts, pendingFunctionCalls };
                } catch (retryErr) {
                  lastErr = retryErr;
                  continue;
                }
              }
              if (
                !emittedAnyOutput &&
                (status === 503 ||
                  status === 500 ||
                  status === 429 ||
                  status === 403 ||
                  status === 401 ||
                  msg.includes('timed out') ||
                  msg.includes('RESOURCE_EXHAUSTED') ||
                  msg.includes('API_KEY_INVALID') ||
                  msg.includes('UNAVAILABLE'))
              ) {
                if (status === 429 || status === 403 || status === 401 || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('API_KEY_INVALID')) {
                  // Try next API key candidate immediately
                  break;
                }
                continue;
              }
              throw err;
            }
          }
        }

        throw lastErr || new Error('FAIZA AI models are temporarily busy. Please try again.');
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
        const groundingSources = Array.from(groundingMap.values());
        const [savedAssistant] = await db
          .insert(messages)
          .values({
            conversationId,
            userId,
            role: 'assistant',
            content: assistantText,
            metadata: {
              model: activeModel,
              routingTier: route.tier,
              emotion: emotionSignal,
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
          emotion: emotionSignal,
          routingTier: route.tier,
        });

        await logUsage({
          userId,
          model: activeModel,
          endpoint: '/api/chat/stream',
          status: 'success',
          latencyMs: Date.now() - startTime,
        });

        if (prefs.memoryEnabled && effectiveUserPrompt) {
          void extractAndPersistMemories({
            userId,
            userMessage: effectiveUserPrompt,
            assistantMessage: assistantText,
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
      });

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
      if (!title || !memoryContent) {
        return res.status(400).json({ error: 'Memory title and content are required.' });
      }
      const [created] = await db
        .insert(memories)
        .values({
          userId,
          title: String(title).trim().slice(0, 120),
          memoryType: String(memoryType || 'IMPORTANT_CONTEXT'),
          memoryContent: String(memoryContent).trim().slice(0, 1000),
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
      const patch: Partial<typeof memories.$inferInsert> = { updatedAt: new Date() };
      if (typeof b.title === 'string' && b.title.trim()) patch.title = b.title.trim().slice(0, 120);
      if (typeof b.memoryType === 'string') patch.memoryType = b.memoryType;
      if (typeof b.memoryContent === 'string' && b.memoryContent.trim()) {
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
    const gmailScopes = ${JSON.stringify([
      'https://www.googleapis.com/auth/gmail.readonly',
      'https://www.googleapis.com/auth/gmail.compose',
      'https://www.googleapis.com/auth/gmail.send',
      'https://www.googleapis.com/auth/gmail.modify',
    ])};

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

  if (!viteMiddlewareAttached) {
    if (hasDistBuild) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(distIndexPath);
      });
    } else {
      app.get('*', (_req: Request, res: Response) => {
        res.status(503).send('Frontend build is initializing. Please refresh in a moment.');
      });
    }
  }

  const httpServer = http.createServer(app);
  const liveWss = new WebSocketServer({ noServer: true });
  const agentWss = new WebSocketServer({ noServer: true });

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

      const systemInstruction =
        buildFaizaSystemPrompt({
          preferences: prefs as unknown as Partial<UserPreferences>,
          memories: userMemories,
          assistantItems: userItems,
          userName: dbUser.displayName,
          routingTier: 'FAST',
          isVoiceOrCallMode: true,
          companionContext: liveBusinessMode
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
              : undefined,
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

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`FAIZA server active on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal error starting FAIZA server:', err);
  process.exit(1);
});
