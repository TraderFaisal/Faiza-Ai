import type { NokiaDifficulty, NokiaGameId } from '../../features/nokiaGames/types.ts';

export const ALL_ARCADE_GAME_IDS: readonly NokiaGameId[] = [
  'snake',
  'space-impact',
  'bounce',
  'tetris',
  'car-racing',
  'pixel-soccer',
  'ping-pong',
  'brick-breaker',
  'memory-match',
] as const;

export const MULTIPLAYER_GAME_IDS = [
  'ping-pong',
  'pixel-soccer',
  'snake',
  'car-racing',
] as const;

export type MultiplayerGameId = (typeof MULTIPLAYER_GAME_IDS)[number];

export type AchievementCategory = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'SPECIAL';

export interface AchievementDefinition {
  key: string;
  title: string;
  description: string;
  category: AchievementCategory;
  target: number;
  xpReward: number;
  coinsReward: number;
  points: number;
}

export const ACHIEVEMENT_CATALOG: AchievementDefinition[] = [
  // BEGINNER (6)
  {
    key: 'first_game',
    title: 'First Game',
    description: 'Play your first game on the Nokia Retro Arcade.',
    category: 'BEGINNER',
    target: 1,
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
    xpReward: 50,
    coinsReward: 20,
    points: 15,
  },
  {
    key: 'snake_starter',
    title: 'Serpent Snack',
    description: 'Reach 50 points in Snake Xenzia.',
    category: 'BEGINNER',
    target: 50,
    xpReward: 45,
    coinsReward: 15,
    points: 10,
  },
  {
    key: 'card_flipper',
    title: 'Sharp Memory',
    description: 'Complete a Memory Match puzzle.',
    category: 'BEGINNER',
    target: 1,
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
    xpReward: 75,
    coinsReward: 30,
    points: 20,
  },

  // INTERMEDIATE (6)
  {
    key: 'pro_gamer',
    title: 'Pro Gamer',
    description: 'Win 10 arcade or multiplayer matches.',
    category: 'INTERMEDIATE',
    target: 10,
    xpReward: 180,
    coinsReward: 75,
    points: 35,
  },
  {
    key: 'arcade_master',
    title: 'Arcade Master',
    description: 'Complete 50 total arcade game sessions.',
    category: 'INTERMEDIATE',
    target: 50,
    xpReward: 240,
    coinsReward: 100,
    points: 45,
  },
  {
    key: 'score_legend',
    title: 'Score Legend',
    description: 'Reach 1,000 points in a single game run.',
    category: 'INTERMEDIATE',
    target: 1000,
    xpReward: 200,
    coinsReward: 90,
    points: 40,
  },
  {
    key: 'level_climber',
    title: 'Level Climber',
    description: 'Clear 3 levels in a single arcade session.',
    category: 'INTERMEDIATE',
    target: 3,
    xpReward: 120,
    coinsReward: 50,
    points: 25,
  },
  {
    key: 'highway_survivor',
    title: 'Highway Ace',
    description: 'Score 350 points in Retro Car Racing.',
    category: 'INTERMEDIATE',
    target: 350,
    xpReward: 140,
    coinsReward: 60,
    points: 30,
  },
  {
    key: 'galaxy_defender',
    title: 'Galaxy Defender',
    description: 'Reach 500 points in Space Impact.',
    category: 'INTERMEDIATE',
    target: 500,
    xpReward: 150,
    coinsReward: 65,
    points: 30,
  },

  // ADVANCED (6)
  {
    key: 'elite_player',
    title: 'Elite Player',
    description: 'Win 50 arcade or multiplayer matches.',
    category: 'ADVANCED',
    target: 50,
    xpReward: 500,
    coinsReward: 250,
    points: 80,
  },
  {
    key: 'perfect_run',
    title: 'Perfect Run',
    description: 'Win a supported game without losing any lives.',
    category: 'ADVANCED',
    target: 1,
    xpReward: 250,
    coinsReward: 110,
    points: 55,
  },
  {
    key: 'daily_champion',
    title: 'Daily Champion',
    description: 'Complete 7 daily challenges.',
    category: 'ADVANCED',
    target: 7,
    xpReward: 350,
    coinsReward: 160,
    points: 65,
  },
  {
    key: 'tetris_architect',
    title: 'Block Architect',
    description: 'Reach 1,000 points in Tetris Classic.',
    category: 'ADVANCED',
    target: 1000,
    xpReward: 220,
    coinsReward: 100,
    points: 50,
  },
  {
    key: 'speed_memory',
    title: 'Lightning Recall',
    description: 'Finish a Memory Match game in under 60 seconds.',
    category: 'ADVANCED',
    target: 1,
    xpReward: 210,
    coinsReward: 90,
    points: 45,
  },
  {
    key: 'brick_demolisher',
    title: 'Brick Demolisher',
    description: 'Clear 3 levels in Brick Breaker.',
    category: 'ADVANCED',
    target: 3,
    xpReward: 240,
    coinsReward: 110,
    points: 50,
  },

  // SPECIAL (6)
  {
    key: 'nokia_legend',
    title: 'Nokia Legend',
    description: 'Play all 9 classic Nokia Retro Arcade games.',
    category: 'SPECIAL',
    target: 9,
    xpReward: 400,
    coinsReward: 200,
    points: 75,
  },
  {
    key: 'multiplayer_champ',
    title: 'Multiplayer Champion',
    description: 'Win 10 real-time multiplayer matches.',
    category: 'SPECIAL',
    target: 10,
    xpReward: 450,
    coinsReward: 220,
    points: 85,
  },
  {
    key: 'social_rival',
    title: 'Arena Challenger',
    description: 'Play 3 online multiplayer matches.',
    category: 'SPECIAL',
    target: 3,
    xpReward: 140,
    coinsReward: 60,
    points: 30,
  },
  {
    key: 'daily_streak_7',
    title: 'Streak Titan',
    description: 'Build a 7-day daily challenge streak.',
    category: 'SPECIAL',
    target: 7,
    xpReward: 420,
    coinsReward: 200,
    points: 80,
  },
  {
    key: 'coin_tycoon',
    title: 'FAIZA Coin Vault',
    description: 'Hold or earn 500 FAIZA Coins.',
    category: 'SPECIAL',
    target: 500,
    xpReward: 250,
    coinsReward: 100,
    points: 50,
  },
  {
    key: 'achievement_collector',
    title: 'Achievement Collector',
    description: 'Unlock 20 arcade achievements.',
    category: 'SPECIAL',
    target: 20,
    xpReward: 800,
    coinsReward: 400,
    points: 120,
  },
];

export type DailyChallengeRuleType =
  | 'snake_score'
  | 'pong_wins'
  | 'brick_levels'
  | 'distinct_games'
  | 'tetris_score'
  | 'multiplayer_win'
  | 'memory_under_60'
  | 'racing_score'
  | 'space_score'
  | 'soccer_win';

export interface DailyChallengeTemplate {
  key: string;
  rule: DailyChallengeRuleType;
  title: string;
  description: string;
  gameId: NokiaGameId | null;
  target: number;
  difficulty: NokiaDifficulty;
  xpReward: number;
  coinsReward: number;
}

export const DAILY_CHALLENGE_POOL: DailyChallengeTemplate[] = [
  {
    key: 'snake_500',
    rule: 'snake_score',
    title: 'Score 500 points in Snake',
    description: 'Reach at least 500 points in a single Snake Xenzia run.',
    gameId: 'snake',
    target: 500,
    difficulty: 'normal',
    xpReward: 140,
    coinsReward: 50,
  },
  {
    key: 'pong_win_3',
    rule: 'pong_wins',
    title: 'Win 3 Pocket Ping Pong matches',
    description: 'Defeat the AI or an online rival 3 times in Pocket Ping Pong.',
    gameId: 'ping-pong',
    target: 3,
    difficulty: 'normal',
    xpReward: 150,
    coinsReward: 55,
  },
  {
    key: 'brick_levels_2',
    rule: 'brick_levels',
    title: 'Complete 2 Brick Breaker levels',
    description: 'Break through 2 full stages in Brick Breaker.',
    gameId: 'brick-breaker',
    target: 2,
    difficulty: 'normal',
    xpReward: 130,
    coinsReward: 45,
  },
  {
    key: 'play_3_games',
    rule: 'distinct_games',
    title: 'Play 3 different games',
    description: 'Finish at least one run across 3 distinct Nokia Arcade titles today.',
    gameId: null,
    target: 3,
    difficulty: 'easy',
    xpReward: 110,
    coinsReward: 40,
  },
  {
    key: 'tetris_1000',
    rule: 'tetris_score',
    title: 'Reach 1,000 points in Tetris',
    description: 'Stack and clear lines to reach 1,000+ points in Tetris Classic.',
    gameId: 'tetris',
    target: 1000,
    difficulty: 'hard',
    xpReward: 180,
    coinsReward: 70,
  },
  {
    key: 'win_multiplayer_1',
    rule: 'multiplayer_win',
    title: 'Win 1 multiplayer match',
    description: 'Win an online 1v1 match in Ping Pong, Soccer, Snake, or Racing.',
    gameId: 'ping-pong',
    target: 1,
    difficulty: 'hard',
    xpReward: 200,
    coinsReward: 85,
  },
  {
    key: 'memory_under_60s',
    rule: 'memory_under_60',
    title: 'Complete Memory Match in under 60s',
    description: 'Win a round of Memory Match within 60 seconds.',
    gameId: 'memory-match',
    target: 1,
    difficulty: 'normal',
    xpReward: 150,
    coinsReward: 60,
  },
  {
    key: 'racing_400',
    rule: 'racing_score',
    title: 'Score 400 in Retro Car Racing',
    description: 'Hit turbo boosts and dodge traffic to reach 400+ points.',
    gameId: 'car-racing',
    target: 400,
    difficulty: 'normal',
    xpReward: 140,
    coinsReward: 50,
  },
  {
    key: 'space_600',
    rule: 'space_score',
    title: 'Score 600 in Space Impact',
    description: 'Blast enemy waves and survive to 600+ points in Space Impact.',
    gameId: 'space-impact',
    target: 600,
    difficulty: 'normal',
    xpReward: 145,
    coinsReward: 55,
  },
  {
    key: 'soccer_win_1',
    rule: 'soccer_win',
    title: 'Win a Pixel Soccer match',
    description: 'Outscore your rival in a 90-second Pixel Soccer showdown.',
    gameId: 'pixel-soccer',
    target: 1,
    difficulty: 'normal',
    xpReward: 150,
    coinsReward: 60,
  },
];

const DHAKA_OFFSET_MS = 6 * 3600 * 1000;

export function getDhakaDateString(now: Date = new Date()): string {
  const shifted = new Date(now.getTime() + DHAKA_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getPreviousDhakaDateString(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) - 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
    dt.getUTCDate()
  ).padStart(2, '0')}`;
}

export function getMsUntilDhakaMidnight(now: Date = new Date()): number {
  const msInDay = 24 * 3600 * 1000;
  const dhakaEpochMs = now.getTime() + DHAKA_OFFSET_MS;
  const msIntoDay = ((dhakaEpochMs % msInDay) + msInDay) % msInDay;
  return msInDay - msIntoDay;
}

export function getDailyChallengesForDate(dateStr: string): DailyChallengeTemplate[] {
  // Deterministic 3 daily missions per UTC+6 day (one explorer/score, one skill, one mastery/multiplayer)
  const parts = dateStr.split('-').map((n) => parseInt(n, 10) || 0);
  const daySeed = parts[0] * 372 + parts[1] * 31 + parts[2];

  const groupA = [DAILY_CHALLENGE_POOL[0], DAILY_CHALLENGE_POOL[4], DAILY_CHALLENGE_POOL[7], DAILY_CHALLENGE_POOL[8]];
  const groupB = [DAILY_CHALLENGE_POOL[1], DAILY_CHALLENGE_POOL[2], DAILY_CHALLENGE_POOL[6], DAILY_CHALLENGE_POOL[9]];
  const groupC = [DAILY_CHALLENGE_POOL[3], DAILY_CHALLENGE_POOL[5]];

  return [
    groupA[daySeed % groupA.length],
    groupB[(daySeed + 1) % groupB.length],
    groupC[daySeed % groupC.length],
  ];
}

export function calculateLevelFromXp(xp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  xpIntoLevel: number;
  xpNeededForNext: number;
} {
  const cleanXp = Math.max(0, Math.floor(xp));
  const level = Math.max(1, Math.floor(Math.sqrt(cleanXp / 80)) + 1);
  const currentLevelXp = (level - 1) * (level - 1) * 80;
  const nextLevelXp = level * level * 80;
  return {
    level,
    currentLevelXp,
    nextLevelXp,
    xpIntoLevel: Math.max(0, cleanXp - currentLevelXp),
    xpNeededForNext: Math.max(80, nextLevelXp - currentLevelXp),
  };
}

export interface ScoreValidationInput {
  gameId: NokiaGameId;
  score: number;
  durationSec: number;
  difficulty: NokiaDifficulty;
  won: boolean;
  levelsCleared: number;
  livesRemaining?: number | null;
}

const GAME_SCORE_RATE_CAPS: Record<
  NokiaGameId,
  { maxPerSec: number; baseAllowance: number; maxSingleRun: number; minWonScore?: number }
> = {
  snake: { maxPerSec: 45, baseAllowance: 120, maxSingleRun: 25_000 },
  'space-impact': { maxPerSec: 65, baseAllowance: 160, maxSingleRun: 50_000 },
  bounce: { maxPerSec: 55, baseAllowance: 150, maxSingleRun: 35_000 },
  tetris: { maxPerSec: 85, baseAllowance: 250, maxSingleRun: 120_000 },
  'car-racing': { maxPerSec: 50, baseAllowance: 140, maxSingleRun: 40_000 },
  'pixel-soccer': { maxPerSec: 30, baseAllowance: 120, maxSingleRun: 10_000 },
  'ping-pong': { maxPerSec: 35, baseAllowance: 150, maxSingleRun: 12_000 },
  'brick-breaker': { maxPerSec: 70, baseAllowance: 200, maxSingleRun: 45_000 },
  'memory-match': { maxPerSec: 90, baseAllowance: 300, maxSingleRun: 15_000 },
};

export function validateArcadeSubmission(input: ScoreValidationInput): {
  valid: boolean;
  reason?: string;
  sanitizedScore: number;
  sanitizedDurationSec: number;
} {
  if (!ALL_ARCADE_GAME_IDS.includes(input.gameId)) {
    return { valid: false, reason: 'Unsupported arcade game ID.', sanitizedScore: 0, sanitizedDurationSec: 0 };
  }
  if (!Number.isFinite(input.score) || input.score < 0 || !Number.isInteger(input.score)) {
    return { valid: false, reason: 'Score must be a non-negative integer.', sanitizedScore: 0, sanitizedDurationSec: 0 };
  }
  if (!Number.isFinite(input.durationSec) || input.durationSec < 0 || input.durationSec > 14_400) {
    return { valid: false, reason: 'Play session duration is out of range.', sanitizedScore: 0, sanitizedDurationSec: 0 };
  }

  const cap = GAME_SCORE_RATE_CAPS[input.gameId];
  const duration = Math.max(1, Math.floor(input.durationSec));
  if (input.score > cap.maxSingleRun) {
    return {
      valid: false,
      reason: `Score exceeds maximum valid limit for ${input.gameId}.`,
      sanitizedScore: 0,
      sanitizedDurationSec: duration,
    };
  }

  const diffMult = input.difficulty === 'hard' ? 1.35 : input.difficulty === 'easy' ? 1.0 : 1.15;
  const maxAllowedForDuration = Math.round((cap.baseAllowance + duration * cap.maxPerSec) * diffMult);
  if (input.score > maxAllowedForDuration) {
    return {
      valid: false,
      reason: 'Score rate exceeded anti-cheat validation threshold for session duration.',
      sanitizedScore: 0,
      sanitizedDurationSec: duration,
    };
  }

  if (input.levelsCleared < 0 || input.levelsCleared > 250) {
    return { valid: false, reason: 'Invalid levels cleared count.', sanitizedScore: 0, sanitizedDurationSec: duration };
  }

  return {
    valid: true,
    sanitizedScore: input.score,
    sanitizedDurationSec: duration,
  };
}
