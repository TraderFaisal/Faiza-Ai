import type { NokiaDifficulty, NokiaGameId } from './types.ts';

const HIGHSCORES_KEY = 'faiza_nokia_highscores_v2';
const SOUND_KEY = 'faiza_nokia_sound_v1';
const DIFFICULTY_KEY = 'faiza_nokia_difficulty_v1';
const FAVORITES_KEY = 'faiza_nokia_favorites_v1';
const HISTORY_KEY = 'faiza_nokia_history_v1';
const PROGRESS_KEY = 'faiza_nokia_progress_v1';

export type NokiaHighScoreMap = Record<NokiaGameId, number>;

export interface NokiaGameHistoryEntry {
  id: string;
  gameId: NokiaGameId;
  title: string;
  score: number;
  difficulty: NokiaDifficulty;
  outcome: 'completed' | 'game-over';
  playedAt: string;
}

const ALL_GAME_IDS: NokiaGameId[] = [
  'snake',
  'space-impact',
  'bounce',
  'tetris',
  'car-racing',
  'pixel-soccer',
  'ping-pong',
  'brick-breaker',
  'memory-match',
];

const DEFAULT_HIGHSCORES: NokiaHighScoreMap = {
  snake: 0,
  'space-impact': 0,
  bounce: 0,
  tetris: 0,
  'car-racing': 0,
  'pixel-soccer': 0,
  'ping-pong': 0,
  'brick-breaker': 0,
  'memory-match': 0,
};

export function loadNokiaHighScores(): NokiaHighScoreMap {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_HIGHSCORES };
    const raw =
      localStorage.getItem(HIGHSCORES_KEY) ||
      localStorage.getItem('faiza_nokia_highscores_v1');
    if (!raw) return { ...DEFAULT_HIGHSCORES };
    const parsed = JSON.parse(raw) as Partial<NokiaHighScoreMap>;
    const map: NokiaHighScoreMap = { ...DEFAULT_HIGHSCORES };
    for (const id of ALL_GAME_IDS) {
      const val = parsed[id];
      map[id] = typeof val === 'number' && val > 0 ? Math.floor(val) : 0;
    }
    return map;
  } catch {
    return { ...DEFAULT_HIGHSCORES };
  }
}

export function saveNokiaHighScore(gameId: NokiaGameId, score: number): NokiaHighScoreMap {
  const current = loadNokiaHighScores();
  const cleanScore = Math.max(0, Math.floor(score));
  if (cleanScore > current[gameId]) {
    current[gameId] = cleanScore;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(HIGHSCORES_KEY, JSON.stringify(current));
      }
    } catch {
      // ignore storage quota errors
    }
  }
  return current;
}

export function loadNokiaSoundEnabled(): boolean {
  try {
    if (typeof localStorage === 'undefined') return true;
    return localStorage.getItem(SOUND_KEY) !== 'false';
  } catch {
    return true;
  }
}

export function saveNokiaSoundEnabled(enabled: boolean): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SOUND_KEY, String(enabled));
    }
  } catch {
    // ignore storage errors
  }
}

export function loadNokiaDifficulty(): NokiaDifficulty {
  try {
    if (typeof localStorage === 'undefined') return 'normal';
    const raw = localStorage.getItem(DIFFICULTY_KEY);
    if (raw === 'easy' || raw === 'normal' || raw === 'hard') return raw;
    return 'normal';
  } catch {
    return 'normal';
  }
}

export function saveNokiaDifficulty(difficulty: NokiaDifficulty): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(DIFFICULTY_KEY, difficulty);
    }
  } catch {
    // ignore storage errors
  }
}

export function loadNokiaFavorites(): NokiaGameId[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is NokiaGameId => ALL_GAME_IDS.includes(id as NokiaGameId));
  } catch {
    return [];
  }
}

export function toggleNokiaFavorite(gameId: NokiaGameId): NokiaGameId[] {
  const current = loadNokiaFavorites();
  const next = current.includes(gameId)
    ? current.filter((id) => id !== gameId)
    : [...current, gameId];
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore storage errors
  }
  return next;
}

export function loadNokiaGameHistory(): NokiaGameHistoryEntry[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, 15);
  } catch {
    return [];
  }
}

export function appendNokiaGameHistory(
  entry: Omit<NokiaGameHistoryEntry, 'id' | 'playedAt'>
): NokiaGameHistoryEntry[] {
  const current = loadNokiaGameHistory();
  const record: NokiaGameHistoryEntry = {
    ...entry,
    score: Math.max(0, Math.floor(entry.score)),
    id: `${entry.gameId}-${Date.now()}`,
    playedAt: new Date().toISOString(),
  };
  const next = [record, ...current].slice(0, 15);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore storage errors
  }
  return next;
}

export function saveNokiaGameProgress(gameId: NokiaGameId, state: unknown): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const raw = localStorage.getItem(PROGRESS_KEY);
    const map: Record<string, unknown> = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    map[gameId] = { savedAt: Date.now(), state };
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function loadNokiaGameProgress(gameId: NokiaGameId): unknown | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, { savedAt?: number; state?: unknown }>;
    return map[gameId]?.state ?? null;
  } catch {
    return null;
  }
}

export function clearNokiaGameProgress(gameId: NokiaGameId): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return;
    const map = JSON.parse(raw) as Record<string, unknown>;
    delete map[gameId];
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}
