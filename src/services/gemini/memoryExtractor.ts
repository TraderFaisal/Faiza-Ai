import { Type } from '@google/genai';
import { desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { memories } from '../../db/schema.ts';
import type { FaizaPersonalityMode, MemoryItem } from '../../types/faiza.ts';
import { tagMemoryContentForMode } from '../girlfriend/modeIsolation.ts';
import { getTextFallbackChain, markModelUnsupported, runWithGeminiFailover } from './serverClient.ts';

const VALID_CATEGORIES = new Set([
  'PROFILE',
  'USER_IDENTITY',
  'PREFERENCES',
  'PERSONAL_INFO',
  'GOALS',
  'INTERESTS',
  'PROJECTS',
  'CONVERSATIONS',
  'LEARNING_PROGRESS',
  'IMPORTANT_CONTEXT',
  'IMPORTANT_FACTS',
  'COMMUNICATION_STYLE',
  'BEHAVIORAL_INSTRUCTIONS',
  'COMEDY',
  'OTHER_MEMORIES',
]);

const SENSITIVE_PATTERN =
  /\b(AIza[0-9A-Za-z\-_]{20,}|sk-[0-9A-Za-z]{20,}|ghp_[0-9A-Za-z]{20,}|password\s*[:=]|otp\s*[:=]|\b\d{13,19}\b)\b/i;

export function selectRelevantMemories(
  allMemories: MemoryItem[],
  queryText: string,
  limit = 12
): MemoryItem[] {
  if (allMemories.length <= limit) return allMemories;

  const tokens = queryText
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((t) => t.length >= 2);

  const scored = allMemories.map((m) => {
    let score = (m.isPinned ? 50 : 0) + (m.importance || 3) * 4;
    if (m.memoryType === 'PROFILE' || m.memoryType === 'COMMUNICATION_STYLE') {
      score += 10;
    }
    const haystack = `${m.title} ${m.memoryContent} ${m.memoryType}`.toLowerCase();
    for (const token of tokens) {
      if (haystack.includes(token)) {
        score += 12;
      }
    }
    return { memory: m, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.memory);
}

export async function extractAndPersistMemories(params: {
  userId: number;
  userMessage: string;
  assistantMessage: string;
  allowComedyMemory?: boolean;
  mode?: FaizaPersonalityMode;
}) {
  const {
    userId,
    userMessage,
    assistantMessage,
    allowComedyMemory = false,
    mode = 'normal',
  } = params;
  if (!userMessage || userMessage.trim().length < 10) return;
  if (SENSITIVE_PATTERN.test(userMessage)) return;

  try {
    const existing = await db
      .select()
      .from(memories)
      .where(eq(memories.userId, userId))
      .orderBy(desc(memories.updatedAt))
      .limit(40);

    const existingSummary = existing
      .map((m) => `[${m.id}] (${m.memoryType}) ${m.title}: ${m.memoryContent}`)
      .join('\n');

    const response = await runWithGeminiFailover(userId, async ({ ai }) => {
      const chain = getTextFallbackChain('gemini-3.5-flash-lite');
      let lastErr: unknown = null;
      for (const candidateModel of chain) {
        try {
          return await ai.models.generateContent({
            model: candidateModel,
            contents: `Analyze this latest conversation turn and decide if there are any STABLE, USEFUL, NON-SENSITIVE facts worth remembering long-term about the user.

STRICT PRIVACY & QUALITY RULES:
- NEVER store passwords, API keys, tokens, OTPs, credit cards, financial account numbers, government IDs, or private secrets.
- NEVER store trivial one-off greetings ("hi", "ok", "thanks", "hmm", "accha") or ephemeral chit-chat.
- ONLY extract meaningful durable facts: user's name, background, preferences, goals, interests, active projects, learning progress (what they're studying or practicing), communication style (e.g. prefers Banglish, likes short replies), or important life context.${
              allowComedyMemory
                ? '\n- COMEDY MEMORY (Savage Mode): You MAY extract harmless running jokes, funny playful habits (e.g. "always delays studying until tomorrow", "jokes about becoming a billionaire before fixing sleep"), or preferred roast styles under memoryType "COMEDY". STRICTLY NEVER store private secrets, family issues, health/body insecurities, sad/vulnerable confessions, or painful topics under COMEDY.'
                : ''
            }
- If an existing memory already covers the same topic and needs updating, return action "update" with its existingId. If redundant, omit it.
- Return an empty array [] if nothing worth saving was shared.

EXISTING MEMORIES:
${existingSummary || '(none)'}

LATEST TURN:
User: ${userMessage}
FAIZA: ${assistantMessage}`,
            config: {
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    action: {
                      type: Type.STRING,
                      description: '"create" or "update"',
                    },
                    existingId: {
                      type: Type.STRING,
                      description: 'UUID of existing memory if action is "update", otherwise empty string',
                    },
                    title: {
                      type: Type.STRING,
                      description: 'Concise 2-5 word title',
                    },
                    memoryType: {
                      type: Type.STRING,
                      description:
                        'One of: PROFILE, PREFERENCES, GOALS, INTERESTS, PROJECTS, LEARNING_PROGRESS, IMPORTANT_CONTEXT, COMMUNICATION_STYLE, COMEDY',
                    },
                    memoryContent: {
                      type: Type.STRING,
                      description: 'Clear 1-2 sentence factual memory summary',
                    },
                    importance: {
                      type: Type.INTEGER,
                      description: 'Importance from 1 (low) to 5 (high)',
                    },
                  },
                  required: ['action', 'title', 'memoryType', 'memoryContent', 'importance'],
                },
              },
            },
          });
        } catch (err) {
          lastErr = err;
          const msg = err instanceof Error ? err.message : String(err);
          const status = (err as { status?: number })?.status;
          if (status === 404 || msg.includes('NOT_FOUND') || msg.includes('is not supported')) {
            markModelUnsupported(candidateModel);
            continue;
          }
          throw err;
        }
      }
      throw lastErr || new Error('No Gemini text model available for memory extraction.');
    });

    const raw = (response.text ?? '[]').trim();
    const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    let parsed: unknown = [];
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      const match = cleaned.match(/\[[\s\S]*\]/);
      if (match) {
        try {
          parsed = JSON.parse(match[0]);
        } catch {
          parsed = [];
        }
      }
    }
    if (!Array.isArray(parsed) || parsed.length === 0) return;

    for (const item of parsed.slice(0, 3)) {
      if (!item || typeof item !== 'object') continue;
      const rawType = VALID_CATEGORIES.has(item.memoryType)
        ? item.memoryType
        : 'IMPORTANT_CONTEXT';
      // Never persist Savage COMEDY memories outside Savage Mode
      if (rawType === 'COMEDY' && !allowComedyMemory) continue;
      const memoryType = rawType;
      const title = String(item.title || '').trim().slice(0, 120);
      const rawContent = String(item.memoryContent || '').trim().slice(0, 760);
      const isModeScopedType =
        memoryType === 'COMEDY' ||
        memoryType === 'COMMUNICATION_STYLE' ||
        memoryType === 'BEHAVIORAL_INSTRUCTIONS' ||
        memoryType === 'CONVERSATIONS';
      const memoryContent = isModeScopedType
        ? tagMemoryContentForMode(rawContent, mode)
        : rawContent;
      const importance = Math.min(5, Math.max(1, Number(item.importance) || 3));

      if (!title || !memoryContent) continue;
      if (SENSITIVE_PATTERN.test(title) || SENSITIVE_PATTERN.test(memoryContent)) continue;

      if (item.action === 'update' && typeof item.existingId === 'string' && item.existingId.length > 10) {
        const match = existing.find((e) => e.id === item.existingId);
        if (match) {
          await db
            .update(memories)
            .set({
              title,
              memoryType,
              memoryContent,
              importance,
              updatedAt: new Date(),
            })
            .where(eq(memories.id, match.id));
          continue;
        }
      }

      const duplicate = existing.find(
        (e) =>
          e.title.toLowerCase() === title.toLowerCase() ||
          e.memoryContent.toLowerCase() === memoryContent.toLowerCase()
      );
      if (duplicate) continue;

      await db.insert(memories).values({
        userId,
        title,
        memoryType,
        memoryContent,
        importance,
        isPinned: importance >= 5,
      });
    }
  } catch (error) {
    console.error('Background memory extraction error:', error);
  }
}
