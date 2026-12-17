import crypto from 'node:crypto';
import { and, desc, eq, gte, ilike, sql } from 'drizzle-orm';
import { db, pool } from '../../db/index.ts';
import {
  arcadeDailyChallengeCompletions,
  arcadeGameSessions,
  arcadeMultiplayerMatches,
  arcadePlayerProfiles,
  arcadeScoreEntries,
  arcadeUserAchievements,
  users,
} from '../../db/schema.ts';
import type { NokiaDifficulty, NokiaGameId } from '../../features/nokiaGames/types.ts';
import {
  ACHIEVEMENT_CATALOG,
  ALL_ARCADE_GAME_IDS,
  calculateLevelFromXp,
  getDailyChallengesForDate,
  getDhakaDateString,
  getMsUntilDhakaMidnight,
  getPreviousDhakaDateString,
  validateArcadeSubmission,
  type DailyChallengeTemplate,
} from './arcadeDefinitions.ts';

function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function buildDefaultUsername(email: string, displayName?: string | null): string {
  const clean = (displayName || '').trim();
  if (clean) return clean.slice(0, 32);
  const prefix = email.split('@')[0] || 'Player';
  return prefix.slice(0, 24);
}

export async function ensureArcadePlayerProfile(
  userId: number,
  opts?: { username?: string | null; avatarUrl?: string | null }
) {
  const existing = await db
    .select()
    .from(arcadePlayerProfiles)
    .where(eq(arcadePlayerProfiles.userId, userId))
    .limit(1);

  if (existing[0]) {
    return existing[0];
  }

  const userRows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const u = userRows[0];
  const username = buildDefaultUsername(
    u?.email || `player${userId}@faiza.local`,
    opts?.username ?? u?.displayName
  );

  const [created] = await db
    .insert(arcadePlayerProfiles)
    .values({
      userId,
      username,
      avatarUrl: opts?.avatarUrl ?? null,
    })
    .onConflictDoNothing()
    .returning();

  if (created) return created;

  const [retry] = await db
    .select()
    .from(arcadePlayerProfiles)
    .where(eq(arcadePlayerProfiles.userId, userId))
    .limit(1);
  return retry!;
}

export async function computeGlobalRank(userId: number): Promise<number> {
  const result = await pool.query<{ rank: string }>(
    `SELECT rank FROM (
      SELECT user_id, ROW_NUMBER() OVER (ORDER BY total_score DESC, xp DESC, updated_at ASC) AS rank
      FROM arcade_player_profiles
    ) ranked WHERE user_id = $1`,
    [userId]
  );
  const rankNum = Number(result.rows[0]?.rank || 0);
  return rankNum > 0 ? rankNum : 1;
}

export async function getOrSeedTodayChallenges(userId: number, now: Date = new Date()) {
  const dateStr = getDhakaDateString(now);
  const templates = getDailyChallengesForDate(dateStr);

  for (const tpl of templates) {
    await db
      .insert(arcadeDailyChallengeCompletions)
      .values({
        userId,
        challengeDate: dateStr,
        challengeKey: tpl.key,
        title: tpl.title,
        difficulty: tpl.difficulty,
        progress: 0,
        target: tpl.target,
        completed: false,
        rewardClaimed: false,
        xpReward: tpl.xpReward,
        coinsReward: tpl.coinsReward,
      })
      .onConflictDoNothing();
  }

  const rows = await db
    .select()
    .from(arcadeDailyChallengeCompletions)
    .where(
      and(
        eq(arcadeDailyChallengeCompletions.userId, userId),
        eq(arcadeDailyChallengeCompletions.challengeDate, dateStr)
      )
    );

  const templateMap = new Map(templates.map((t) => [t.key, t]));
  return {
    challengeDate: dateStr,
    resetCountdownMs: getMsUntilDhakaMidnight(now),
    missions: rows
      .filter((r) => templateMap.has(r.challengeKey))
      .map((r) => {
        const tpl = templateMap.get(r.challengeKey)!;
        return {
          key: r.challengeKey,
          title: r.title,
          description: tpl.description,
          gameId: tpl.gameId,
          difficulty: r.difficulty,
          progress: r.progress,
          target: r.target,
          completed: r.completed,
          completedAt: r.completedAt ? r.completedAt.toISOString() : null,
          rewardClaimed: r.rewardClaimed,
          xpReward: r.xpReward,
          coinsReward: r.coinsReward,
        };
      }),
  };
}

export async function getUserAchievementsSnapshot(userId: number) {
  const rows = await db
    .select()
    .from(arcadeUserAchievements)
    .where(eq(arcadeUserAchievements.userId, userId));

  const map = new Map(rows.map((r) => [r.achievementKey, r]));

  return ACHIEVEMENT_CATALOG.map((def) => {
    const row = map.get(def.key);
    return {
      key: def.key,
      title: def.title,
      description: def.description,
      category: def.category,
      target: def.target,
      progress: Math.min(def.target, row?.progress ?? 0),
      unlocked: Boolean(row?.unlocked),
      unlockedAt: row?.unlockedAt ? row.unlockedAt.toISOString() : null,
      xpReward: def.xpReward,
      coinsReward: def.coinsReward,
      points: def.points,
    };
  });
}

export async function getFullPlayerProfile(userId: number) {
  const profile = await ensureArcadePlayerProfile(userId);
  const [rank, achievements, dailyState] = await Promise.all([
    computeGlobalRank(userId),
    getUserAchievementsSnapshot(userId),
    getOrSeedTodayChallenges(userId),
  ]);

  const lvlInfo = calculateLevelFromXp(profile.xp);
  const winRate =
    profile.totalGamesPlayed > 0
      ? Math.round((profile.totalWins / profile.totalGamesPlayed) * 100)
      : 0;

  return {
    userId: profile.userId,
    username: profile.username,
    avatarUrl: profile.avatarUrl,
    xp: profile.xp,
    level: lvlInfo.level,
    xpIntoLevel: lvlInfo.xpIntoLevel,
    xpNeededForNext: lvlInfo.xpNeededForNext,
    faizaCoins: profile.faizaCoins,
    totalGamesPlayed: profile.totalGamesPlayed,
    totalWins: profile.totalWins,
    winRate,
    multiplayerMatches: profile.multiplayerMatches,
    multiplayerWins: profile.multiplayerWins,
    totalScore: profile.totalScore,
    achievementPoints: profile.achievementPoints,
    favoriteGameId: (profile.favoriteGameId as NokiaGameId | null) ?? null,
    playedGames: profile.playedGamesJson || [],
    globalRank: rank,
    dailyStreak: profile.dailyStreak,
    longestStreak: profile.longestStreak,
    dailyChallengesCompletedCount: profile.dailyChallengesCompletedCount,
    companionEnabled: profile.companionEnabled,
    companionFrequency: (profile.companionFrequency as 'low' | 'normal' | 'high') || 'normal',
    companionLanguage: profile.companionLanguage || 'Auto',
    achievements,
    dailyState,
  };
}

export async function startArcadeSession(params: {
  userId: number;
  gameId: NokiaGameId;
  difficulty: NokiaDifficulty;
  mode?: 'solo' | 'multiplayer';
}) {
  await ensureArcadePlayerProfile(params.userId);
  const rawToken = crypto.randomBytes(24).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + 4 * 3600 * 1000); // 4 hours max active run

  const [session] = await db
    .insert(arcadeGameSessions)
    .values({
      userId: params.userId,
      sessionTokenHash: tokenHash,
      gameId: params.gameId,
      difficulty: params.difficulty,
      mode: params.mode || 'solo',
      expiresAt,
    })
    .returning();

  return {
    sessionId: session.id,
    sessionToken: rawToken,
    startedAt: session.startedAt.toISOString(),
    expiresAt: session.expiresAt.toISOString(),
  };
}

export async function evaluateAndGrantAchievements(params: {
  userId: number;
  gameId: NokiaGameId;
  score: number;
  won: boolean;
  perfectRun: boolean;
  durationSec: number;
  levelsCleared: number;
}) {
  const [profile] = await db
    .select()
    .from(arcadePlayerProfiles)
    .where(eq(arcadePlayerProfiles.userId, params.userId))
    .limit(1);
  if (!profile) return { newlyUnlocked: [], bonusXp: 0, bonusCoins: 0, bonusPoints: 0 };

  const existingRows = await db
    .select()
    .from(arcadeUserAchievements)
    .where(eq(arcadeUserAchievements.userId, params.userId));
  const rowMap = new Map(existingRows.map((r) => [r.achievementKey, r]));

  const playedDistinctCount = new Set(profile.playedGamesJson || []).size;
  let unlockedCount = existingRows.filter((r) => r.unlocked).length;

  const progressForKey = (key: string, prevProgress: number): number => {
    switch (key) {
      case 'first_game':
      case 'arcade_master':
        return profile.totalGamesPlayed;
      case 'first_victory':
      case 'pro_gamer':
      case 'elite_player':
        return profile.totalWins;
      case 'score_hunter':
      case 'score_legend':
        return Math.max(prevProgress, params.score);
      case 'snake_starter':
        return params.gameId === 'snake' ? Math.max(prevProgress, params.score) : prevProgress;
      case 'card_flipper':
        return params.gameId === 'memory-match' && params.won ? 1 : prevProgress;
      case 'arcade_explorer':
      case 'nokia_legend':
        return playedDistinctCount;
      case 'level_climber':
        return Math.max(prevProgress, params.levelsCleared);
      case 'highway_survivor':
        return params.gameId === 'car-racing' ? Math.max(prevProgress, params.score) : prevProgress;
      case 'galaxy_defender':
        return params.gameId === 'space-impact' ? Math.max(prevProgress, params.score) : prevProgress;
      case 'perfect_run':
        return params.perfectRun && params.won ? 1 : prevProgress;
      case 'daily_champion':
        return profile.dailyChallengesCompletedCount;
      case 'tetris_architect':
        return params.gameId === 'tetris' ? Math.max(prevProgress, params.score) : prevProgress;
      case 'speed_memory':
        return params.gameId === 'memory-match' && params.won && params.durationSec <= 60
          ? 1
          : prevProgress;
      case 'brick_demolisher':
        return params.gameId === 'brick-breaker'
          ? Math.max(prevProgress, params.levelsCleared)
          : prevProgress;
      case 'multiplayer_champ':
        return profile.multiplayerWins;
      case 'social_rival':
        return profile.multiplayerMatches;
      case 'daily_streak_7':
        return Math.max(profile.dailyStreak, profile.longestStreak);
      case 'coin_tycoon':
        return Math.max(prevProgress, profile.faizaCoins);
      case 'achievement_collector':
        return unlockedCount;
      default:
        return prevProgress;
    }
  };

  const newlyUnlocked: Array<{
    key: string;
    title: string;
    category: string;
    xpReward: number;
    coinsReward: number;
    points: number;
  }> = [];
  let bonusXp = 0;
  let bonusCoins = 0;
  let bonusPoints = 0;

  // Two passes so unlocking achievements on this run can satisfy achievement_collector if >= 20
  for (let pass = 0; pass < 2; pass++) {
    for (const def of ACHIEVEMENT_CATALOG) {
      if (pass === 1 && def.key !== 'achievement_collector') continue;

      const existing = rowMap.get(def.key);
      if (existing?.unlocked) continue;

      const nextProg = Math.min(def.target, progressForKey(def.key, existing?.progress ?? 0));
      const nowUnlocked = nextProg >= def.target;

      if (!existing) {
        const [inserted] = await db
          .insert(arcadeUserAchievements)
          .values({
            userId: params.userId,
            achievementKey: def.key,
            progress: nextProg,
            target: def.target,
            unlocked: nowUnlocked,
            unlockedAt: nowUnlocked ? new Date() : null,
            xpRewarded: nowUnlocked ? def.xpReward : 0,
            coinsRewarded: nowUnlocked ? def.coinsReward : 0,
          })
          .onConflictDoNothing()
          .returning();
        if (inserted) {
          rowMap.set(def.key, inserted);
          if (nowUnlocked) {
            unlockedCount += 1;
            bonusXp += def.xpReward;
            bonusCoins += def.coinsReward;
            bonusPoints += def.points;
            newlyUnlocked.push({
              key: def.key,
              title: def.title,
              category: def.category,
              xpReward: def.xpReward,
              coinsReward: def.coinsReward,
              points: def.points,
            });
          }
        }
      } else {
        const [updated] = await db
          .update(arcadeUserAchievements)
          .set({
            progress: nextProg,
            unlocked: nowUnlocked,
            unlockedAt: nowUnlocked ? new Date() : existing.unlockedAt,
            xpRewarded: nowUnlocked ? def.xpReward : existing.xpRewarded,
            coinsRewarded: nowUnlocked ? def.coinsReward : existing.coinsRewarded,
          })
          .where(
            and(
              eq(arcadeUserAchievements.id, existing.id),
              eq(arcadeUserAchievements.unlocked, false)
            )
          )
          .returning();
        if (updated) {
          rowMap.set(def.key, updated);
          if (nowUnlocked) {
            unlockedCount += 1;
            bonusXp += def.xpReward;
            bonusCoins += def.coinsReward;
            bonusPoints += def.points;
            newlyUnlocked.push({
              key: def.key,
              title: def.title,
              category: def.category,
              xpReward: def.xpReward,
              coinsReward: def.coinsReward,
              points: def.points,
            });
          }
        }
      }
    }
  }

  return { newlyUnlocked, bonusXp, bonusCoins, bonusPoints };
}

export async function evaluateDailyChallengesForRun(params: {
  userId: number;
  gameId: NokiaGameId;
  score: number;
  won: boolean;
  durationSec: number;
  levelsCleared: number;
  source: 'solo' | 'multiplayer';
  now?: Date;
}) {
  const now = params.now ?? new Date();
  const dateStr = getDhakaDateString(now);
  await getOrSeedTodayChallenges(params.userId, now);

  const templates = getDailyChallengesForDate(dateStr);
  const templateMap = new Map<string, DailyChallengeTemplate>(templates.map((t) => [t.key, t]));

  // Count distinct games played today in Asia/Dhaka
  const todayStartDhakaMs =
    Date.UTC(
      Number(dateStr.slice(0, 4)),
      Number(dateStr.slice(5, 7)) - 1,
      Number(dateStr.slice(8, 10))
    ) -
    6 * 3600 * 1000;
  const todayStartDate = new Date(todayStartDhakaMs);

  const todayScores = await db
    .select({ gameId: arcadeScoreEntries.gameId })
    .from(arcadeScoreEntries)
    .where(
      and(
        eq(arcadeScoreEntries.userId, params.userId),
        gte(arcadeScoreEntries.createdAt, todayStartDate)
      )
    );
  const distinctGamesToday = new Set([...todayScores.map((s) => s.gameId), params.gameId]).size;

  const existingRows = await db
    .select()
    .from(arcadeDailyChallengeCompletions)
    .where(
      and(
        eq(arcadeDailyChallengeCompletions.userId, params.userId),
        eq(arcadeDailyChallengeCompletions.challengeDate, dateStr)
      )
    );

  const completedTodayNow: Array<{
    key: string;
    title: string;
    xpReward: number;
    coinsReward: number;
  }> = [];
  let dailyXp = 0;
  let dailyCoins = 0;

  for (const row of existingRows) {
    if (row.rewardClaimed) continue;
    const tpl = templateMap.get(row.challengeKey);
    if (!tpl) continue;

    let nextProgress = row.progress;
    switch (tpl.rule) {
      case 'snake_score':
        if (params.gameId === 'snake') nextProgress = Math.max(row.progress, params.score);
        break;
      case 'pong_wins':
        if (params.gameId === 'ping-pong' && params.won) nextProgress = row.progress + 1;
        break;
      case 'brick_levels':
        if (params.gameId === 'brick-breaker') {
          nextProgress = Math.max(row.progress, params.levelsCleared);
        }
        break;
      case 'distinct_games':
        nextProgress = Math.max(row.progress, distinctGamesToday);
        break;
      case 'tetris_score':
        if (params.gameId === 'tetris') nextProgress = Math.max(row.progress, params.score);
        break;
      case 'multiplayer_win':
        if (params.source === 'multiplayer' && params.won) nextProgress = row.progress + 1;
        break;
      case 'memory_under_60':
        if (params.gameId === 'memory-match' && params.won && params.durationSec <= 60) {
          nextProgress = 1;
        }
        break;
      case 'racing_score':
        if (params.gameId === 'car-racing') nextProgress = Math.max(row.progress, params.score);
        break;
      case 'space_score':
        if (params.gameId === 'space-impact') nextProgress = Math.max(row.progress, params.score);
        break;
      case 'soccer_win':
        if (params.gameId === 'pixel-soccer' && params.won) nextProgress = row.progress + 1;
        break;
    }

    nextProgress = Math.min(row.target, nextProgress);
    const isComplete = nextProgress >= row.target;

    if (isComplete) {
      // Atomic single-claim guard: only awards rewards if reward_claimed was false!
      const [claimed] = await db
        .update(arcadeDailyChallengeCompletions)
        .set({
          progress: nextProgress,
          completed: true,
          completedAt: new Date(),
          rewardClaimed: true,
        })
        .where(
          and(
            eq(arcadeDailyChallengeCompletions.id, row.id),
            eq(arcadeDailyChallengeCompletions.rewardClaimed, false)
          )
        )
        .returning();

      if (claimed) {
        dailyXp += claimed.xpReward;
        dailyCoins += claimed.coinsReward;
        completedTodayNow.push({
          key: claimed.challengeKey,
          title: claimed.title,
          xpReward: claimed.xpReward,
          coinsReward: claimed.coinsReward,
        });
      }
    } else if (nextProgress !== row.progress) {
      await db
        .update(arcadeDailyChallengeCompletions)
        .set({ progress: nextProgress })
        .where(eq(arcadeDailyChallengeCompletions.id, row.id));
    }
  }

  // Update daily streak strictly once per Dhaka calendar date
  if (completedTodayNow.length > 0) {
    const [profile] = await db
      .select()
      .from(arcadePlayerProfiles)
      .where(eq(arcadePlayerProfiles.userId, params.userId))
      .limit(1);

    if (profile) {
      const yesterdayStr = getPreviousDhakaDateString(dateStr);
      let nextStreak = profile.dailyStreak;
      if (profile.lastChallengeCompletedDate !== dateStr) {
        nextStreak =
          profile.lastChallengeCompletedDate === yesterdayStr ? profile.dailyStreak + 1 : 1;
      }
      const nextLongest = Math.max(profile.longestStreak, nextStreak);
      await db
        .update(arcadePlayerProfiles)
        .set({
          dailyStreak: nextStreak,
          longestStreak: nextLongest,
          lastChallengeCompletedDate: dateStr,
          dailyChallengesCompletedCount:
            profile.dailyChallengesCompletedCount + completedTodayNow.length,
          updatedAt: new Date(),
        })
        .where(eq(arcadePlayerProfiles.userId, params.userId));
    }
  }

  return { completedTodayNow, dailyXp, dailyCoins };
}

export async function recordValidatedArcadeRun(params: {
  userId: number;
  sessionToken?: string | null;
  gameId: NokiaGameId;
  difficulty: NokiaDifficulty;
  score: number;
  won: boolean;
  durationSec: number;
  livesRemaining?: number | null;
  levelsCleared?: number;
  source?: 'solo' | 'multiplayer';
}) {
  const source = params.source || 'solo';
  const levelsCleared = Math.max(0, Math.floor(params.levelsCleared ?? 0));
  const check = validateArcadeSubmission({
    gameId: params.gameId,
    score: params.score,
    durationSec: params.durationSec,
    difficulty: params.difficulty,
    won: params.won,
    levelsCleared,
    livesRemaining: params.livesRemaining,
  });

  if (!check.valid) {
    throw new Error(check.reason || 'Invalid game score submission.');
  }

  let verifiedSessionId: string | null = null;
  if (source === 'solo') {
    if (!params.sessionToken || typeof params.sessionToken !== 'string') {
      throw new Error('Missing game session token. Start a match from the console first.');
    }
    const tokenHash = hashSessionToken(params.sessionToken);
    const now = new Date();

    // Atomic single-use session verification to block replay/duplicate submissions
    const [consumedSession] = await db
      .update(arcadeGameSessions)
      .set({
        isCompleted: true,
        submittedAt: now,
        submittedScore: check.sanitizedScore,
      })
      .where(
        and(
          eq(arcadeGameSessions.userId, params.userId),
          eq(arcadeGameSessions.sessionTokenHash, tokenHash),
          eq(arcadeGameSessions.gameId, params.gameId),
          eq(arcadeGameSessions.isCompleted, false),
          gte(arcadeGameSessions.expiresAt, now)
        )
      )
      .returning();

    if (!consumedSession) {
      throw new Error('Game session token is invalid, expired, or already submitted.');
    }
    verifiedSessionId = consumedSession.id;
  }

  const profile = await ensureArcadePlayerProfile(params.userId);
  const perfectRun =
    Boolean(params.won) &&
    typeof params.livesRemaining === 'number' &&
    params.livesRemaining >= 3;

  await db.insert(arcadeScoreEntries).values({
    userId: params.userId,
    sessionId: verifiedSessionId,
    gameId: params.gameId,
    difficulty: params.difficulty,
    score: check.sanitizedScore,
    won: Boolean(params.won),
    perfectRun,
    durationSec: check.sanitizedDurationSec,
    livesRemaining: params.livesRemaining ?? null,
    levelsCleared,
    source,
  });

  // Base participation XP + coin reward
  const baseXp = Math.min(120, Math.max(15, Math.round(check.sanitizedScore / 20) + (params.won ? 25 : 10)));
  const baseCoins = Math.min(35, Math.max(5, Math.round(check.sanitizedScore / 80) + (params.won ? 10 : 2)));

  const updatedPlayedSet = new Set(profile.playedGamesJson || []);
  updatedPlayedSet.add(params.gameId);

  await db
    .update(arcadePlayerProfiles)
    .set({
      totalGamesPlayed: profile.totalGamesPlayed + 1,
      totalWins: profile.totalWins + (params.won ? 1 : 0),
      multiplayerMatches: profile.multiplayerMatches + (source === 'multiplayer' ? 1 : 0),
      multiplayerWins: profile.multiplayerWins + (source === 'multiplayer' && params.won ? 1 : 0),
      totalScore: profile.totalScore + check.sanitizedScore,
      playedGamesJson: Array.from(updatedPlayedSet),
      xp: profile.xp + baseXp,
      faizaCoins: profile.faizaCoins + baseCoins,
      updatedAt: new Date(),
    })
    .where(eq(arcadePlayerProfiles.userId, params.userId));

  // Evaluate daily challenges first (streak increments), then achievements
  const dailyRes = await evaluateDailyChallengesForRun({
    userId: params.userId,
    gameId: params.gameId,
    score: check.sanitizedScore,
    won: params.won,
    durationSec: check.sanitizedDurationSec,
    levelsCleared,
    source,
  });

  if (dailyRes.dailyXp > 0 || dailyRes.dailyCoins > 0) {
    await db
      .update(arcadePlayerProfiles)
      .set({
        xp: sql`${arcadePlayerProfiles.xp} + ${dailyRes.dailyXp}`,
        faizaCoins: sql`${arcadePlayerProfiles.faizaCoins} + ${dailyRes.dailyCoins}`,
        updatedAt: new Date(),
      })
      .where(eq(arcadePlayerProfiles.userId, params.userId));
  }

  const achRes = await evaluateAndGrantAchievements({
    userId: params.userId,
    gameId: params.gameId,
    score: check.sanitizedScore,
    won: params.won,
    perfectRun,
    durationSec: check.sanitizedDurationSec,
    levelsCleared,
  });

  const [freshProfile] = await db
    .select()
    .from(arcadePlayerProfiles)
    .where(eq(arcadePlayerProfiles.userId, params.userId))
    .limit(1);

  const totalExtraXp = achRes.bonusXp;
  const totalExtraCoins = achRes.bonusCoins;
  const totalNewXp = (freshProfile?.xp ?? profile.xp) + totalExtraXp;
  const nextLevel = calculateLevelFromXp(totalNewXp).level;

  await db
    .update(arcadePlayerProfiles)
    .set({
      xp: totalNewXp,
      level: nextLevel,
      faizaCoins: (freshProfile?.faizaCoins ?? profile.faizaCoins) + totalExtraCoins,
      achievementPoints: (freshProfile?.achievementPoints ?? profile.achievementPoints) + achRes.bonusPoints,
      updatedAt: new Date(),
    })
    .where(eq(arcadePlayerProfiles.userId, params.userId));

  const updatedProfile = await getFullPlayerProfile(params.userId);
  return {
    accepted: true,
    score: check.sanitizedScore,
    xpGained: baseXp + dailyRes.dailyXp + achRes.bonusXp,
    coinsGained: baseCoins + dailyRes.dailyCoins + achRes.bonusCoins,
    newlyUnlockedAchievements: achRes.newlyUnlocked,
    completedDailyChallenges: dailyRes.completedTodayNow,
    profile: updatedProfile,
  };
}

export async function recordMultiplayerMatchResult(params: {
  roomCode: string;
  gameId: NokiaGameId;
  hostUserId: number;
  guestUserId: number;
  hostScore: number;
  guestScore: number;
  winnerUserId: number | null;
  isDraw: boolean;
  durationSec: number;
  endedReason: 'normal' | 'forfeit' | 'timeout';
}) {
  await db.insert(arcadeMultiplayerMatches).values({
    roomCode: params.roomCode,
    gameId: params.gameId,
    hostUserId: params.hostUserId,
    guestUserId: params.guestUserId,
    winnerUserId: params.winnerUserId,
    isDraw: params.isDraw,
    hostScore: Math.max(0, Math.round(params.hostScore)),
    guestScore: Math.max(0, Math.round(params.guestScore)),
    durationSec: Math.max(1, Math.round(params.durationSec)),
    endedReason: params.endedReason,
  });

  const hostWon = !params.isDraw && params.winnerUserId === params.hostUserId;
  const guestWon = !params.isDraw && params.winnerUserId === params.guestUserId;

  const [hostSummary, guestSummary] = await Promise.all([
    recordValidatedArcadeRun({
      userId: params.hostUserId,
      gameId: params.gameId,
      difficulty: 'normal',
      score: Math.max(0, Math.round(params.hostScore)),
      won: hostWon,
      durationSec: Math.max(5, Math.round(params.durationSec)),
      levelsCleared: hostWon ? 1 : 0,
      source: 'multiplayer',
    }).catch(() => null),
    recordValidatedArcadeRun({
      userId: params.guestUserId,
      gameId: params.gameId,
      difficulty: 'normal',
      score: Math.max(0, Math.round(params.guestScore)),
      won: guestWon,
      durationSec: Math.max(5, Math.round(params.durationSec)),
      levelsCleared: guestWon ? 1 : 0,
      source: 'multiplayer',
    }).catch(() => null),
  ]);

  return { hostSummary, guestSummary };
}

export async function getLeaderboardData(params: {
  currentUserId: number;
  period: 'all' | 'weekly' | 'monthly';
  gameId: 'all' | NokiaGameId;
  search?: string;
  page?: number;
  limit?: number;
}) {
  await ensureArcadePlayerProfile(params.currentUserId);
  const page = Math.max(1, Math.min(10, Math.floor(params.page ?? 1)));
  const limit = Math.max(10, Math.min(50, Math.floor(params.limit ?? 20)));
  const offset = (page - 1) * limit;
  const search = (params.search || '').trim();

  if (params.period === 'all' && params.gameId === 'all') {
    const whereClause = search ? ilike(arcadePlayerProfiles.username, `%${search}%`) : undefined;
    const allRows = await db
      .select()
      .from(arcadePlayerProfiles)
      .where(whereClause)
      .orderBy(
        desc(arcadePlayerProfiles.totalScore),
        desc(arcadePlayerProfiles.xp),
        arcadePlayerProfiles.createdAt
      )
      .limit(100);

    const sliced = allRows.slice(offset, offset + limit).map((r, i) => ({
      rank: offset + i + 1,
      userId: r.userId,
      username: r.username,
      avatarUrl: r.avatarUrl,
      level: r.level,
      totalScore: r.totalScore,
      wins: r.totalWins,
      achievementPoints: r.achievementPoints,
      isCurrentUser: r.userId === params.currentUserId,
    }));

    const currentUserRank = await computeGlobalRank(params.currentUserId);
    const [me] = await db
      .select()
      .from(arcadePlayerProfiles)
      .where(eq(arcadePlayerProfiles.userId, params.currentUserId))
      .limit(1);

    return {
      entries: sliced,
      totalEntries: allRows.length,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(allRows.length / limit)),
      currentUserEntry: me
        ? {
            rank: currentUserRank,
            userId: me.userId,
            username: me.username,
            avatarUrl: me.avatarUrl,
            level: me.level,
            totalScore: me.totalScore,
            wins: me.totalWins,
            achievementPoints: me.achievementPoints,
            isCurrentUser: true,
          }
        : null,
    };
  }

  // Period or game-specific aggregation via parameterized SQL
  const now = new Date();
  const sinceDate =
    params.period === 'weekly'
      ? new Date(now.getTime() - 7 * 24 * 3600 * 1000)
      : params.period === 'monthly'
        ? new Date(now.getTime() - 30 * 24 * 3600 * 1000)
        : null;

  const gameFilter =
    params.gameId !== 'all' && ALL_ARCADE_GAME_IDS.includes(params.gameId)
      ? params.gameId
      : null;

  const values: unknown[] = [];
  const conds: string[] = [];

  if (sinceDate) {
    values.push(sinceDate);
    conds.push(`s.created_at >= $${values.length}`);
  }
  if (gameFilter) {
    values.push(gameFilter);
    conds.push(`s.game_id = $${values.length}`);
  }

  const scoreWhere = conds.length > 0 ? `WHERE ${conds.join(' AND ')}` : '';
  const searchCond = search
    ? (() => {
        values.push(`%${search}%`);
        return `WHERE p.username ILIKE $${values.length}`;
      })()
    : '';

  const orderClause = gameFilter
    ? 'ORDER BY best_score DESC, total_score DESC, wins DESC, p.achievement_points DESC'
    : 'ORDER BY total_score DESC, best_score DESC, wins DESC, p.achievement_points DESC';

  const sqlQuery = `
    SELECT
      p.user_id,
      p.username,
      p.avatar_url,
      p.level,
      p.achievement_points,
      COALESCE(SUM(s.score), 0)::int AS total_score,
      COALESCE(MAX(s.score), 0)::int AS best_score,
      COALESCE(SUM(CASE WHEN s.won THEN 1 ELSE 0 END), 0)::int AS wins
    FROM arcade_player_profiles p
    LEFT JOIN arcade_score_entries s ON s.user_id = p.user_id ${
      conds.length > 0 ? `AND ${conds.join(' AND ')}` : ''
    }
    ${searchCond}
    GROUP BY p.user_id, p.username, p.avatar_url, p.level, p.achievement_points
    ${orderClause}
    LIMIT 100
  `;

  // Note: reuse scoreWhere only for clarity—above puts conditions safely in JOIN
  void scoreWhere;
  const result = await pool.query<{
    user_id: number;
    username: string;
    avatar_url: string | null;
    level: number;
    achievement_points: number;
    total_score: number;
    best_score: number;
    wins: number;
  }>(sqlQuery, values);

  const ranked = result.rows.map((row, idx) => ({
    rank: idx + 1,
    userId: row.user_id,
    username: row.username,
    avatarUrl: row.avatar_url,
    level: row.level,
    totalScore: gameFilter ? row.best_score : row.total_score,
    bestScore: row.best_score,
    wins: row.wins,
    achievementPoints: row.achievement_points,
    isCurrentUser: row.user_id === params.currentUserId,
  }));

  const currentUserEntry = ranked.find((r) => r.userId === params.currentUserId) ?? null;

  return {
    entries: ranked.slice(offset, offset + limit),
    totalEntries: ranked.length,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(ranked.length / limit)),
    currentUserEntry,
  };
}

export async function getDailyChallengeHistory(userId: number) {
  const rows = await db
    .select()
    .from(arcadeDailyChallengeCompletions)
    .where(eq(arcadeDailyChallengeCompletions.userId, userId))
    .orderBy(desc(arcadeDailyChallengeCompletions.challengeDate))
    .limit(45);

  return rows.map((r) => ({
    id: r.id,
    challengeDate: r.challengeDate,
    challengeKey: r.challengeKey,
    title: r.title,
    difficulty: r.difficulty,
    progress: r.progress,
    target: r.target,
    completed: r.completed,
    completedAt: r.completedAt ? r.completedAt.toISOString() : null,
    rewardClaimed: r.rewardClaimed,
    xpReward: r.xpReward,
    coinsReward: r.coinsReward,
  }));
}
