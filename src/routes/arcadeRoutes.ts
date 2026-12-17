import express, { type Response } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { arcadePlayerProfiles } from '../db/schema.ts';
import { getUserPreferencesByUserId } from '../db/users.ts';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import type { NokiaDifficulty, NokiaGameId } from '../features/nokiaGames/types.ts';
import {
  ALL_ARCADE_GAME_IDS,
} from '../services/gaming/arcadeDefinitions.ts';
import {
  ensureArcadePlayerProfile,
  getDailyChallengeHistory,
  getFullPlayerProfile,
  getLeaderboardData,
  getOrSeedTodayChallenges,
  recordValidatedArcadeRun,
  startArcadeSession,
} from '../services/gaming/arcadeService.ts';
import { getMultiplayerLobbySnapshot } from '../services/gaming/multiplayerServer.ts';
import { resolveGeminiKeyCandidates } from '../services/gemini/apiKeyManager.ts';
import {
  DEFAULT_CHAT_MODEL,
  getTextFallbackChain,
  isModelNotFoundError,
  isTransientModelFallbackError,
  markModelUnsupported,
  resolveThinkingConfig,
  runWithGeminiFailover,
  withRetryAndTimeout,
} from '../services/gemini/serverClient.ts';

type CompanionEmotion = 'excited' | 'cheering' | 'helpful' | 'playful' | 'proud';

const FALLBACK_GAME_TIPS: Record<NokiaGameId, string> = {
  snake: 'Keep long turns along the outer wall first so you never trap yourself in the middle!',
  'space-impact': 'Stay near the left third of the screen to spot enemy laser patterns early and save missiles for bosses.',
  bounce: 'Hold jump slightly before hitting a bounce pad to clear high spiked ledges cleanly.',
  tetris: 'Keep a flat stack with one open side column so long 4-row line pieces score huge bonuses.',
  'car-racing': 'Save nitro bursts for open stretches and switch lanes early when two traffic cars align.',
  'pixel-soccer': 'Dribble diagonally toward the penalty box and tap 5 when the keeper slides away!',
  'ping-pong': 'Hit the ball near the edge of your paddle for sharp diagonal shots the opponent cannot reach.',
  'brick-breaker': 'Aim for a side gap to bounce the ball above the top bricks for automatic multi-brick clears.',
  'memory-match': 'Scan pairs row-by-row first and tap 1 for a quick peek if you lose track of two symbols.',
};

function isValidGameId(val: unknown): val is NokiaGameId {
  return typeof val === 'string' && ALL_ARCADE_GAME_IDS.includes(val as NokiaGameId);
}

function isValidDifficulty(val: unknown): val is NokiaDifficulty {
  return val === 'easy' || val === 'normal' || val === 'hard';
}

export function createArcadeRouter(
  checkRateLimit: (key: string, maxRequests?: number, windowMs?: number) => boolean
) {
  const router = express.Router();

  router.get('/arcade/profile', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const profile = await getFullPlayerProfile(req.dbUser!.id);
      res.json({ profile });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load arcade profile.',
      });
    }
  });

  router.patch('/arcade/profile', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      await ensureArcadePlayerProfile(userId);
      const b = req.body || {};

      const patch: Partial<typeof arcadePlayerProfiles.$inferInsert> = {
        updatedAt: new Date(),
      };

      if (typeof b.username === 'string') {
        const cleanName = b.username.replace(/[\r\n\t<>]/g, '').trim().slice(0, 28);
        if (cleanName.length >= 2) {
          patch.username = cleanName;
        }
      }

      if (b.favoriteGameId === null) {
        patch.favoriteGameId = null;
      } else if (isValidGameId(b.favoriteGameId)) {
        patch.favoriteGameId = b.favoriteGameId;
      }

      if (typeof b.companionEnabled === 'boolean') {
        patch.companionEnabled = b.companionEnabled;
      }

      if (b.companionFrequency === 'low' || b.companionFrequency === 'normal' || b.companionFrequency === 'high') {
        patch.companionFrequency = b.companionFrequency;
      }

      if (
        b.companionLanguage === 'Auto' ||
        b.companionLanguage === 'Bangla' ||
        b.companionLanguage === 'Banglish' ||
        b.companionLanguage === 'English'
      ) {
        patch.companionLanguage = b.companionLanguage;
      }

      await db
        .update(arcadePlayerProfiles)
        .set(patch)
        .where(eq(arcadePlayerProfiles.userId, userId));

      const updated = await getFullPlayerProfile(userId);
      res.json({ profile: updated });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to update arcade profile.',
      });
    }
  });

  router.get('/arcade/leaderboard', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const periodRaw = String(req.query.period || 'all').toLowerCase();
      const period: 'all' | 'weekly' | 'monthly' =
        periodRaw === 'weekly' || periodRaw === 'monthly' ? periodRaw : 'all';

      const gameIdRaw = String(req.query.gameId || 'all');
      const gameId: 'all' | NokiaGameId = isValidGameId(gameIdRaw) ? gameIdRaw : 'all';

      const search = typeof req.query.search === 'string' ? req.query.search.slice(0, 40) : '';
      const page = Math.max(1, Math.min(10, Number(req.query.page) || 1));
      const limit = Math.max(10, Math.min(50, Number(req.query.limit) || 20));

      const data = await getLeaderboardData({
        currentUserId: req.dbUser!.id,
        period,
        gameId,
        search,
        page,
        limit,
      });

      res.json(data);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load leaderboard.',
      });
    }
  });

  router.post('/arcade/session/start', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`arcade-start:${userId}`, 60, 60_000)) {
      return res.status(429).json({ error: 'Too many game starts. Please wait briefly.' });
    }

    try {
      const b = req.body || {};
      const gameId = isValidGameId(b.gameId) ? b.gameId : null;
      if (!gameId) {
        return res.status(400).json({ error: 'Invalid Nokia arcade gameId.' });
      }
      const difficulty = isValidDifficulty(b.difficulty) ? b.difficulty : 'normal';
      const mode = b.mode === 'multiplayer' ? 'multiplayer' : 'solo';

      const session = await startArcadeSession({
        userId,
        gameId,
        difficulty,
        mode,
      });

      res.status(201).json(session);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to start arcade session.',
      });
    }
  });

  router.post('/arcade/session/submit', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`arcade-submit:${userId}`, 60, 60_000)) {
      return res.status(429).json({ error: 'Too many score submissions.' });
    }

    try {
      const b = req.body || {};
      if (!isValidGameId(b.gameId)) {
        return res.status(400).json({ error: 'Invalid Nokia arcade gameId.' });
      }

      const difficulty = isValidDifficulty(b.difficulty) ? b.difficulty : 'normal';
      const score = Number(b.score);
      const durationSec = Number(b.durationSec);
      const won = Boolean(b.won);
      const levelsCleared =
        typeof b.levelsCleared === 'number' && Number.isFinite(b.levelsCleared)
          ? Math.floor(b.levelsCleared)
          : 0;
      const livesRemaining =
        typeof b.livesRemaining === 'number' && Number.isFinite(b.livesRemaining)
          ? Math.floor(b.livesRemaining)
          : null;
      const sessionToken = typeof b.sessionToken === 'string' ? b.sessionToken : null;

      const result = await recordValidatedArcadeRun({
        userId,
        sessionToken,
        gameId: b.gameId,
        difficulty,
        score,
        won,
        durationSec,
        livesRemaining,
        levelsCleared,
        source: 'solo',
      });

      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Score submission rejected.';
      const isClientErr = /invalid|expired|already|threshold|missing|unsupported|range/i.test(msg);
      res.status(isClientErr ? 400 : 500).json({ error: msg });
    }
  });

  router.get('/arcade/daily-challenges', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const [profile, todayState, history] = await Promise.all([
        ensureArcadePlayerProfile(userId),
        getOrSeedTodayChallenges(userId),
        getDailyChallengeHistory(userId),
      ]);

      res.json({
        ...todayState,
        dailyStreak: profile.dailyStreak,
        longestStreak: profile.longestStreak,
        completedTotal: profile.dailyChallengesCompletedCount,
        history,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load daily challenges.',
      });
    }
  });

  router.post('/arcade/companion/comment', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`arcade-companion:${userId}`, 35, 60_000)) {
      return res.status(429).json({ error: 'Companion cooldown active. Try again shortly.' });
    }

    try {
      const b = req.body || {};
      const gameId: NokiaGameId = isValidGameId(b.gameId) ? b.gameId : 'snake';
      const trigger = typeof b.trigger === 'string' ? b.trigger.slice(0, 40) : 'tip';
      const score = Math.max(0, Math.floor(Number(b.score) || 0));
      const lives = typeof b.lives === 'number' ? Math.max(0, Math.floor(b.lives)) : null;
      const level = typeof b.level === 'number' ? Math.max(1, Math.floor(b.level)) : null;
      const difficulty = isValidDifficulty(b.difficulty) ? b.difficulty : 'normal';
      const playerMessage =
        typeof b.playerMessage === 'string' ? b.playerMessage.trim().slice(0, 300) : '';

      const [profile, prefs, keyResolution] = await Promise.all([
        ensureArcadePlayerProfile(userId),
        getUserPreferencesByUserId(userId),
        resolveGeminiKeyCandidates(userId),
      ]);

      const language =
        typeof b.language === 'string' && b.language.trim()
          ? b.language.trim()
          : profile.companionLanguage || prefs.language || 'Auto';

      if (keyResolution.maintenanceMode || keyResolution.candidates.length === 0) {
        const fallback = buildLocalFallbackCommentary({
          gameId,
          trigger,
          score,
          lives,
          level,
          username: profile.username,
        });
        return res.json({
          text: fallback.text,
          emotion: fallback.emotion,
          language,
          source: 'local',
        });
      }

      const langDirective =
        language === 'Bangla'
          ? 'Respond in natural friendly Bangla (বাংলা script).'
          : language === 'Banglish'
            ? 'Respond in natural friendly Banglish (Bengali written in English letters mixed with gaming words).'
            : language === 'English'
              ? 'Respond in crisp friendly English.'
              : 'Respond naturally in English, Bengali, or Banglish matching the player message (default friendly English/Banglish mix).';

      const prompt = [
        `You are FAIZA, an energetic intelligent Nokia Retro Arcade gaming companion coaching ${profile.username}.`,
        langDirective,
        `Active game: ${gameId} (${difficulty} difficulty).`,
        `Current telemetry -> Score: ${score}${lives !== null ? `, Lives: ${lives}` : ''}${level !== null ? `, Level: ${level}` : ''}.`,
        `Trigger event: ${trigger}.`,
        playerMessage ? `Player said: "${playerMessage}"` : '',
        'Return ONLY valid JSON: {"text":"1-2 short lively spoken sentences max 220 chars with real game strategy or encouragement","emotion":"excited|cheering|helpful|playful|proud"}',
      ]
        .filter(Boolean)
        .join('\n');

      const preferredModel = prefs.model || DEFAULT_CHAT_MODEL;
      const chain = getTextFallbackChain(preferredModel);

      try {
        const { result } = await runWithGeminiFailover(userId, async ({ ai }) => {
          let lastErr: unknown = null;
          for (const candidate of chain) {
            try {
              const resp = await withRetryAndTimeout(
                () =>
                  ai.models.generateContent({
                    model: candidate,
                    contents: prompt,
                    config: {
                      thinkingConfig: resolveThinkingConfig(candidate, 'MINIMAL'),
                      responseMimeType: 'application/json',
                    },
                  }),
                { timeoutMs: 12_000, maxRetries: 1 }
              );
              return { result: resp, model: candidate };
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
          throw lastErr || new Error('Gemini unavailable');
        });

        const raw = (result.text || '').trim();
        let text = '';
        let emotion: CompanionEmotion = 'helpful';
        try {
          const parsed = JSON.parse(raw) as { text?: string; emotion?: string };
          if (typeof parsed.text === 'string' && parsed.text.trim()) {
            text = parsed.text.trim().slice(0, 260);
          }
          if (
            parsed.emotion === 'excited' ||
            parsed.emotion === 'cheering' ||
            parsed.emotion === 'helpful' ||
            parsed.emotion === 'playful' ||
            parsed.emotion === 'proud'
          ) {
            emotion = parsed.emotion;
          }
        } catch {
          text = raw.replace(/```json|```/g, '').trim().slice(0, 260);
        }

        if (!text) {
          const fallback = buildLocalFallbackCommentary({
            gameId,
            trigger,
            score,
            lives,
            level,
            username: profile.username,
          });
          return res.json({
            text: fallback.text,
            emotion: fallback.emotion,
            language,
            source: 'local',
          });
        }

        return res.json({ text, emotion, language, source: 'gemini' });
      } catch {
        const fallback = buildLocalFallbackCommentary({
          gameId,
          trigger,
          score,
          lives,
          level,
          username: profile.username,
        });
        return res.json({
          text: fallback.text,
          emotion: fallback.emotion,
          language,
          source: 'local',
        });
      }
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Companion commentary failed.',
      });
    }
  });

  router.get('/arcade/multiplayer/snapshot', requireAuth, (_req: AuthRequest, res: Response) => {
    res.json(getMultiplayerLobbySnapshot());
  });

  return router;
}

function buildLocalFallbackCommentary(params: {
  gameId: NokiaGameId;
  trigger: string;
  score: number;
  lives: number | null;
  level: number | null;
  username: string;
}): { text: string; emotion: CompanionEmotion } {
  const tip = FALLBACK_GAME_TIPS[params.gameId];
  switch (params.trigger) {
    case 'game_start':
      return {
        text: `Good luck ${params.username}! Ready up on the keypad — ${tip}`,
        emotion: 'excited',
      };
    case 'score_milestone':
      return {
        text: `Awesome rhythm! You're sitting at ${params.score} points — keep that focus locked!`,
        emotion: 'cheering',
      };
    case 'score_check':
      return {
        text: `You have ${params.score} points right now${params.level ? ` on level ${params.level}` : ''}. Stay sharp!`,
        emotion: 'helpful',
      };
    case 'game_over':
      return {
        text: `Final score: ${params.score}! Solid run — jump right back in and beat that record!`,
        emotion: 'proud',
      };
    case 'explain':
      return {
        text: `${tip}`,
        emotion: 'helpful',
      };
    default:
      return {
        text: tip,
        emotion: 'helpful',
      };
  }
}
