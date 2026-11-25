import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { and, desc, eq, ilike, lt, or, sql } from 'drizzle-orm';
import type { Content, Part } from '@google/genai';
import { db, pool } from './src/db/index.ts';
import {
  assistantItems,
  conversations,
  memories,
  messages,
  usageLogs,
  userPreferences,
} from './src/db/schema.ts';
import { getUserPreferencesByUserId } from './src/db/users.ts';
import { isAdminEmail, requireAdmin, requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  DEFAULT_CHAT_MODEL,
  getGeminiBetaClient,
  getGeminiClient,
  isGeminiConfigured,
  resolveChatModel,
  resolveThinkingConfig,
  sanitizeGeminiError,
  TRANSCRIBE_MODEL,
  TTS_MODEL,
  withRetryAndTimeout,
} from './src/services/gemini/serverClient.ts';
import { buildFaizaSystemPrompt } from './src/services/gemini/promptBuilder.ts';
import { executeFaizaTool, faizaFunctionDeclarations } from './src/services/gemini/tools.ts';
import { extractAndPersistMemories, selectRelevantMemories } from './src/services/gemini/memoryExtractor.ts';
import { analyzeEmotionalContext } from './src/services/gemini/emotionAnalyzer.ts';
import { selectModelRoute } from './src/services/gemini/modelRouter.ts';
import { searchYouTubeVideos } from './src/services/youtubeSearch.ts';
import type {
  AssistantItem,
  ChatAttachment,
  GroundingSource,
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

async function maybeRefreshConversationSummary(conversationId: string, userId: number) {
  try {
    if (!isGeminiConfigured()) return;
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

    const ai = getGeminiClient();
    const resp = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite',
      contents: `Summarize the key topics, decisions, user preferences, and unresolved context from these earlier messages in 3-5 concise bullet points so FAIZA keeps full continuity:\n\n${transcript}`,
      config: { thinkingConfig: resolveThinkingConfig('gemini-3.1-flash-lite', 'MINIMAL') },
    });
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
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', async (_req: Request, res: Response) => {
    let dbConnected = false;
    try {
      await pool.query('SELECT 1');
      dbConnected = true;
    } catch {
      dbConnected = false;
    }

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

  app.get('/api/me', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const dbUser = req.dbUser!;
      const prefs = await getUserPreferencesByUserId(dbUser.id);
      res.json({
        user: {
          ...dbUser,
          isAdmin: isAdminEmail(dbUser.email),
        },
        preferences: prefs,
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

      const uiDesign = pickString(b.uiDesign, ['cinematic', 'minimal', 'neural', 'command']);
      if (uiDesign) updateValues.uiDesign = uiDesign;

      const hudIntensity = pickString(b.hudIntensity, ['Low', 'Balanced', 'High']);
      if (hudIntensity) updateValues.hudIntensity = hudIntensity;

      const accentColor = pickString(b.accentColor, ['violet', 'cyan', 'rose']);
      if (accentColor) updateValues.accentColor = accentColor;

      const animationIntensity = pickString(b.animationIntensity, ['Low', 'Balanced', 'High']);
      if (animationIntensity) updateValues.animationIntensity = animationIntensity;

      const defaultPage = pickString(b.defaultPage, [
        'hud',
        'designlab',
        'tasks',
        'memory',
        'personality',
        'settings',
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
      if (!isGeminiConfigured()) {
        sendEvent('error', { error: 'GEMINI_API_KEY is not configured in Settings > Secrets.' });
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

      // Parallel context loading + instant zero-blocking emotion signal + intelligent model routing
      const [allUserMemories, userItems, emotionSignal] = await Promise.all([
        prefs.memoryEnabled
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
        analyzeEmotionalContext(effectiveUserPrompt),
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
      activeModel = route.model;

      sendEvent('emotion', emotionSignal);

      const systemInstruction = buildFaizaSystemPrompt({
        preferences: prefs as unknown as Partial<UserPreferences>,
        memories: relevantMemories,
        assistantItems: userItems,
        conversationSummary,
        userName: req.dbUser?.displayName,
        emotionSignal,
        routingTier: route.tier,
        isVoiceOrCallMode: Boolean(isVoiceOrCallMode),
      });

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

      const ai = getGeminiClient();
      const tools: Array<Record<string, unknown>> = [
        { functionDeclarations: faizaFunctionDeclarations },
      ];
      if (enableSearch) tools.unshift({ googleSearch: {} });
      if (hasUrlsInPrompt) tools.push({ urlContext: {} });

      const config: Record<string, unknown> = {
        systemInstruction,
        thinkingConfig: resolveThinkingConfig(activeModel, route.thinkingLevel),
        tools,
        ...(enableSearch || hasUrlsInPrompt
          ? { toolConfig: { includeServerSideToolInvocations: true } }
          : {}),
      };

      let assistantText = '';
      const executedTools: ToolExecutionRecord[] = [];
      const groundingMap = new Map<string, GroundingSource>();

      const runTurnStream = async (turnContents: Content[]) => {
        let modelToUse = activeModel;
        let stream: AsyncIterable<Awaited<ReturnType<typeof ai.models.generateContentStream>> extends AsyncIterable<infer T> ? T : never>;
        try {
          stream = await withRetryAndTimeout(
            () =>
              ai.models.generateContentStream({
                model: modelToUse,
                contents: turnContents,
                config: config as never,
              }),
            { timeoutMs: 28000, maxRetries: 0 }
          );
        } catch (primaryErr) {
          const fallbackModel =
            modelToUse === 'gemini-3.1-flash-lite' ? 'gemini-4-hydrogen' : 'gemini-3.1-flash-lite';
          const status = (primaryErr as { status?: number })?.status;
          const msg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
          if (
            status === 503 ||
            status === 500 ||
            status === 429 ||
            msg.includes('timed out') ||
            msg.includes('UNAVAILABLE')
          ) {
            modelToUse = fallbackModel;
            activeModel = fallbackModel;
            stream = await withRetryAndTimeout(
              () =>
                ai.models.generateContentStream({
                  model: fallbackModel,
                  contents: turnContents,
                  config: {
                    ...config,
                    thinkingConfig: resolveThinkingConfig(
                      fallbackModel,
                      fallbackModel === 'gemini-3.1-flash-lite' ? 'MINIMAL' : 'LOW'
                    ),
                  } as never,
                }),
              { timeoutMs: 32000, maxRetries: 1 }
            );
          } else {
            throw primaryErr;
          }
        }

        let modelParts: Part[] = [];
        const pendingFunctionCalls: Array<{ id?: string; name: string; args: Record<string, unknown> }> = [];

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
            assistantText += textChunk;
            sendEvent('chunk', { text: textChunk });
          }

          const candParts = chunk.candidates?.[0]?.content?.parts;
          if (candParts && candParts.length > 0) {
            modelParts = modelParts.concat(candParts);
          }

          if (chunk.functionCalls && chunk.functionCalls.length > 0) {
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

        return { modelParts, pendingFunctionCalls };
      };

      let turnContents = [...contents];
      for (let step = 0; step < 3; step++) {
        if (abortController.signal.aborted) break;
        const { modelParts, pendingFunctionCalls } = await runTurnStream(turnContents);

        if (pendingFunctionCalls.length === 0) break;

        sendEvent('status', { state: 'TOOL_EXECUTING' });
        const responseParts: Part[] = [];
        for (const fc of pendingFunctionCalls) {
          const { result, clientAction } = await executeFaizaTool(userId, fc.name, fc.args);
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

  // Proactive silence check-in during active Call Mode (only when user opted into proactive conversation & not Quiet Mode)
  app.post('/api/call/proactive-prompt', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    const { conversationId } = req.body || {};

    try {
      const prefs = await getUserPreferencesByUserId(userId);
      if (prefs.quietMode || prefs.proactiveConversation === false || prefs.silenceBehavior === 'Silent') {
        return res.json({ shouldSpeak: false, text: '' });
      }
      if (!isGeminiConfigured()) {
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

      const ai = getGeminiClient();
      const response = await withRetryAndTimeout(() =>
        ai.models.generateContent({
          model: 'gemini-3.1-flash-lite',
          contents: `The user has been silent for ${prefs.silenceTimeoutSec} seconds on an active voice call with FAIZA.
Decide if a short, gentle, natural check-in fits the context, OR if staying quiet is better.
If the user was wrapping up or already answered completely and no prompt is needed, return exactly: SILENCE
Otherwise return ONE warm, brief sentence (max 14 words) in the user's language (${prefs.language}) to gently check in or offer a helpful next thought.

Recent conversation:
${transcriptSnippet || '(Call just started)'}`,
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

    try {
      if (!isGeminiConfigured()) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
        });
      }
      const ai = getGeminiClient();
      const systemInstruction = buildFaizaSystemPrompt({
        preferences: previewPrefs,
        userName: req.dbUser?.displayName,
      });

      const response = await withRetryAndTimeout(() =>
        ai.models.generateContent({
          model: DEFAULT_CHAT_MODEL,
          contents: samplePrompt,
          config: {
            systemInstruction,
            thinkingConfig: resolveThinkingConfig(DEFAULT_CHAT_MODEL, 'LOW'),
          },
        })
      );

      await logUsage({
        userId,
        model: DEFAULT_CHAT_MODEL,
        endpoint: '/api/personality/preview',
        status: 'success',
        latencyMs: Date.now() - startTime,
      });

      res.json({ preview: response.text || '' });
    } catch (err: unknown) {
      const sanitized = sanitizeGeminiError(err);
      await logUsage({
        userId,
        model: DEFAULT_CHAT_MODEL,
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

    if (!checkRateLimit(`tts:${userId}`, 35, 60_000)) {
      return res.status(429).json({ error: 'Voice rate limit reached. Please wait a moment.' });
    }

    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const styleHint =
      typeof req.body?.style === 'string' && req.body.style.trim()
        ? req.body.style.trim()
        : 'Sweet, soft, warm, calm, gentle, natural and expressive feminine voice';

    if (!text) return res.status(400).json({ error: 'Text is required for speech generation.' });

    const spokenText = text
      .replace(/```[\s\S]*?```/g, ' code snippet omitted ')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/[*_~#>]/g, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/https?:\/\/[^\s]+/g, '')
      .slice(0, 1600);

    try {
      if (!isGeminiConfigured()) {
        return res.status(503).json({ error: 'GEMINI_API_KEY is not configured.' });
      }

      const prefs = await getUserPreferencesByUserId(userId);
      const voiceName =
        typeof req.body?.voiceId === 'string' &&
        ['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir'].includes(req.body.voiceId)
          ? req.body.voiceId
          : prefs.voiceId || 'Kore';

      const betaAi = getGeminiBetaClient();
      const defaultAi = getGeminiClient();

      const extractAudioPart = (resp: Awaited<ReturnType<typeof betaAi.models.generateContent>>) => {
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

      let inlineAudio: { data?: string; mimeType?: string } | null = null;
      let lastTtsErr: unknown = null;

      const attempts = [
        () =>
          betaAi.models.generateContent({
            model: TTS_MODEL,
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
          defaultAi.models.generateContent({
            model: TTS_MODEL,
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
        () =>
          betaAi.models.generateContent({
            model: TTS_MODEL,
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
          const response = await withRetryAndTimeout(runAttempt, { timeoutMs: 30000, maxRetries: 1 });
          const found = extractAudioPart(response);
          if (found?.data) {
            inlineAudio = found;
            break;
          }
        } catch (err) {
          lastTtsErr = err;
        }
      }

      if (!inlineAudio?.data) {
        if (lastTtsErr) throw lastTtsErr;
        return res.status(502).json({ error: 'No audio returned from voice synthesis engine.' });
      }

      const wavBase64 = wrapPcmIfNeeded(inlineAudio.data, inlineAudio.mimeType);

      await logUsage({
        userId,
        model: TTS_MODEL,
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

  app.post('/api/voice/transcribe', requireAuth, async (req: AuthRequest, res: Response) => {
    const startTime = Date.now();
    const userId = req.dbUser!.id;
    const { audioBase64, mimeType = 'audio/webm' } = req.body || {};

    if (typeof audioBase64 !== 'string' || !audioBase64) {
      return res.status(400).json({ error: 'Audio payload is required.' });
    }

    const normalizedMime =
      typeof mimeType === 'string' && mimeType.includes(';')
        ? mimeType.split(';')[0].trim()
        : typeof mimeType === 'string' && mimeType.trim()
          ? mimeType.trim()
          : 'audio/webm';

    const transcribePrompt =
      'Transcribe the spoken words in this audio accurately in its original language (English, Bengali, or Banglish). Return ONLY the exact transcribed text with no commentary. If there is only background noise or silence, return an empty string.';

    let usedModel = TRANSCRIBE_MODEL;

    try {
      if (!isGeminiConfigured()) {
        return res.status(503).json({ error: 'GEMINI_API_KEY is not configured.' });
      }

      const betaAi = getGeminiBetaClient();
      const defaultAi = getGeminiClient();

      const candidates: Array<{ model: string; client: typeof defaultAi }> = [
        { model: TRANSCRIBE_MODEL, client: betaAi },
        { model: 'gemini-3.1-flash-lite', client: defaultAi },
        { model: DEFAULT_CHAT_MODEL, client: defaultAi },
      ];

      let transcript: string | null = null;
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
              }),
            { timeoutMs: 14000, maxRetries: 0 }
          );
          const rawText = (response.text || '').trim();
          const cleanedText = rawText
            .replace(/^(\[.*?\]|\(.*?\)|\.{1,4}|no speech.*|silence|background noise\.?)$/i, '')
            .trim();
          transcript = cleanedText;
          break;
        } catch (err) {
          lastErr = err;
          const msg = err instanceof Error ? err.message : String(err);
          const status = (err as { status?: number })?.status;
          // Fall back to multimodal Gemini Flash/Hydrogen on 404/503/500/429/timeout errors
          if (
            status === 404 ||
            status === 503 ||
            status === 500 ||
            status === 429 ||
            msg.includes('NOT_FOUND') ||
            msg.includes('is not supported') ||
            msg.includes('UNAVAILABLE') ||
            msg.includes('timed out')
          ) {
            continue;
          }
          throw err;
        }
      }

      if (transcript === null) {
        throw lastErr || new Error('Audio transcription failed across all available models.');
      }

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

  const isProduction =
    process.env.NODE_ENV === 'production' ||
    process.env.npm_lifecycle_event === 'start' ||
    Boolean(process.env.K_SERVICE);

  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProduction) {
    try {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } catch {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FAIZA server active on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal error starting FAIZA server:', err);
  process.exit(1);
});
