import type {
  ArcadeAchievementItem,
  ArcadeDailyChallengeState,
  ArcadePlayerProfileData,
} from '../../types/faiza.ts';
import type { NokiaGameId } from './types.ts';

const GUEST_ARCADE_PROFILE_KEY = 'faiza_nokia_guest_arcade_v1';

interface GuestArcadeStore {
  username: string;
  xp: number;
  faizaCoins: number;
  totalGamesPlayed: number;
  totalWins: number;
  totalScore: number;
  playedGames: NokiaGameId[];
  bestScores: Partial<Record<NokiaGameId, number>>;
  unlockedAchievementKeys: string[];
  dailyStreak: number;
  lastChallengeDate: string | null;
}

const DEFAULT_GUEST_STORE: GuestArcadeStore = {
  username: 'Guest Player',
  xp: 0,
  faizaCoins: 25,
  totalGamesPlayed: 0,
  totalWins: 0,
  totalScore: 0,
  playedGames: [],
  bestScores: {},
  unlockedAchievementKeys: [],
  dailyStreak: 0,
  lastChallengeDate: null,
};

function readGuestStore(): GuestArcadeStore {
  try {
    const raw = localStorage.getItem(GUEST_ARCADE_PROFILE_KEY);
    if (!raw) return { ...DEFAULT_GUEST_STORE };
    const parsed = JSON.parse(raw) as Partial<GuestArcadeStore>;
    return {
      ...DEFAULT_GUEST_STORE,
      ...parsed,
      playedGames: Array.isArray(parsed.playedGames) ? parsed.playedGames : [],
      bestScores: parsed.bestScores && typeof parsed.bestScores === 'object' ? parsed.bestScores : {},
      unlockedAchievementKeys: Array.isArray(parsed.unlockedAchievementKeys)
        ? parsed.unlockedAchievementKeys
        : [],
    };
  } catch {
    return { ...DEFAULT_GUEST_STORE };
  }
}

function writeGuestStore(store: GuestArcadeStore) {
  try {
    localStorage.setItem(GUEST_ARCADE_PROFILE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage errors
  }
}

export function recordGuestArcadeRun(params: {
  gameId: NokiaGameId;
  score: number;
  won: boolean;
}): ArcadePlayerProfileData {
  const store = readGuestStore();
  store.totalGamesPlayed += 1;
  if (params.won) store.totalWins += 1;
  store.totalScore += Math.max(0, Math.floor(params.score));
  if (!store.playedGames.includes(params.gameId)) {
    store.playedGames.push(params.gameId);
  }
  const prevBest = store.bestScores[params.gameId] ?? 0;
  if (params.score > prevBest) {
    store.bestScores[params.gameId] = params.score;
  }

  const gainedXp = Math.min(100, Math.max(15, Math.round(params.score / 20) + (params.won ? 20 : 8)));
  const gainedCoins = Math.min(30, Math.max(5, Math.round(params.score / 80) + (params.won ? 8 : 2)));
  store.xp += gainedXp;
  store.faizaCoins += gainedCoins;

  const unlocked = new Set(store.unlockedAchievementKeys);
  if (store.totalGamesPlayed >= 1) unlocked.add('first_game');
  if (store.totalWins >= 1) unlocked.add('first_victory');
  if (params.score >= 100) unlocked.add('score_hunter');
  if (params.score >= 1000) unlocked.add('score_legend');
  if (store.playedGames.length >= 3) unlocked.add('arcade_explorer');
  if (store.playedGames.length >= 9) unlocked.add('nokia_legend');
  store.unlockedAchievementKeys = Array.from(unlocked);

  writeGuestStore(store);
  return getGuestArcadeProfile();
}

export function getGuestArcadeProfile(): ArcadePlayerProfileData {
  const s = readGuestStore();
  const level = Math.max(1, Math.floor(Math.sqrt(s.xp / 80)) + 1);
  const currentLevelXp = (level - 1) * (level - 1) * 80;
  const nextLevelXp = level * level * 80;

  const unlockedSet = new Set(s.unlockedAchievementKeys);
  const sampleAchievements: ArcadeAchievementItem[] = [
    {
      key: 'first_game',
      title: 'First Game',
      description: 'Play your first game on the Nokia Retro Arcade.',
      category: 'BEGINNER',
      target: 1,
      progress: Math.min(1, s.totalGamesPlayed),
      unlocked: unlockedSet.has('first_game'),
      unlockedAt: null,
      xpReward: 40,
      coinsReward: 15,
      points: 10,
    },
    {
      key: 'first_victory',
      title: 'First Victory',
      description: 'Win your first match or clear a stage.',
      category: 'BEGINNER',
      target: 1,
      progress: Math.min(1, s.totalWins),
      unlocked: unlockedSet.has('first_victory'),
      unlockedAt: null,
      xpReward: 60,
      coinsReward: 25,
      points: 15,
    },
    {
      key: 'score_hunter',
      title: 'Score Hunter',
      description: 'Reach 100 points in a single run.',
      category: 'BEGINNER',
      target: 100,
      progress: unlockedSet.has('score_hunter') ? 100 : 0,
      unlocked: unlockedSet.has('score_hunter'),
      unlockedAt: null,
      xpReward: 50,
      coinsReward: 20,
      points: 15,
    },
    {
      key: 'arcade_explorer',
      title: 'Arcade Explorer',
      description: 'Play 3 different Nokia Retro Arcade titles.',
      category: 'BEGINNER',
      target: 3,
      progress: Math.min(3, s.playedGames.length),
      unlocked: unlockedSet.has('arcade_explorer'),
      unlockedAt: null,
      xpReward: 75,
      coinsReward: 30,
      points: 20,
    },
    {
      key: 'nokia_legend',
      title: 'Nokia Legend',
      description: 'Play all 9 classic Nokia Retro Arcade games.',
      category: 'SPECIAL',
      target: 9,
      progress: Math.min(9, s.playedGames.length),
      unlocked: unlockedSet.has('nokia_legend'),
      unlockedAt: null,
      xpReward: 400,
      coinsReward: 200,
      points: 75,
    },
  ];

  const todayStr = new Date(Date.now() + 6 * 3600 * 1000).toISOString().slice(0, 10);
  const dailyState: ArcadeDailyChallengeState = {
    challengeDate: todayStr,
    resetCountdownMs: 3600 * 1000,
    missions: [],
  };

  return {
    userId: 0,
    username: s.username,
    avatarUrl: null,
    xp: s.xp,
    level,
    xpIntoLevel: Math.max(0, s.xp - currentLevelXp),
    xpNeededForNext: Math.max(80, nextLevelXp - currentLevelXp),
    faizaCoins: s.faizaCoins,
    totalGamesPlayed: s.totalGamesPlayed,
    totalWins: s.totalWins,
    winRate: s.totalGamesPlayed > 0 ? Math.round((s.totalWins / s.totalGamesPlayed) * 100) : 0,
    multiplayerMatches: 0,
    multiplayerWins: 0,
    totalScore: s.totalScore,
    achievementPoints: unlockedSet.size * 15,
    favoriteGameId: s.playedGames[0] ?? null,
    playedGames: s.playedGames,
    globalRank: 1,
    dailyStreak: s.dailyStreak,
    longestStreak: s.dailyStreak,
    dailyChallengesCompletedCount: 0,
    companionEnabled: true,
    companionFrequency: 'normal',
    companionLanguage: 'Auto',
    achievements: sampleAchievements,
    dailyState,
  };
}
