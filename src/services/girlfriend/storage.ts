import type {
  GirlfriendEmotionHistoryEntry,
  GirlfriendUltraSettings,
} from '../../types/faiza.ts';
import {
  DEFAULT_GIRLFRIEND_RITUALS_ENABLED,
  DEFAULT_GIRLFRIEND_ULTRA_SETTINGS,
} from './girlfriendEngine.ts';
import type { MiniGameHistoryEntry } from './miniGamesEngine.ts';

const SETTINGS_KEY = 'faiza_gf_ultra_settings_v1';
const GAME_HISTORY_KEY = 'faiza_gf_ultra_game_history_v1';
const GAME_SCORES_KEY = 'faiza_gf_ultra_game_scores_v1';
const EMOTION_HISTORY_KEY = 'faiza_gf_ultra_emotion_history_v1';

function hasStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function loadGirlfriendUltraSettings(): GirlfriendUltraSettings {
  if (!hasStorage()) return { ...DEFAULT_GIRLFRIEND_ULTRA_SETTINGS };
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_GIRLFRIEND_ULTRA_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GirlfriendUltraSettings>;
    return {
      ...DEFAULT_GIRLFRIEND_ULTRA_SETTINGS,
      ...parsed,
      personalityPreset:
        parsed.personalityPreset === 'savage'
          ? 'cute'
          : parsed.personalityPreset || DEFAULT_GIRLFRIEND_ULTRA_SETTINGS.personalityPreset,
      blushIntensity: Math.max(
        0,
        Math.min(100, Number(parsed.blushIntensity ?? DEFAULT_GIRLFRIEND_ULTRA_SETTINGS.blushIntensity))
      ),
      personalityIntensity: Math.max(
        0,
        Math.min(
          100,
          Number(parsed.personalityIntensity ?? DEFAULT_GIRLFRIEND_ULTRA_SETTINGS.personalityIntensity)
        )
      ),
      voiceSpeedPct: Math.max(
        75,
        Math.min(130, Number(parsed.voiceSpeedPct ?? DEFAULT_GIRLFRIEND_ULTRA_SETTINGS.voiceSpeedPct))
      ),
      voiceVolumePct: Math.max(
        0,
        Math.min(100, Number(parsed.voiceVolumePct ?? DEFAULT_GIRLFRIEND_ULTRA_SETTINGS.voiceVolumePct))
      ),
      avatarScalePct: Math.max(
        85,
        Math.min(118, Number(parsed.avatarScalePct ?? DEFAULT_GIRLFRIEND_ULTRA_SETTINGS.avatarScalePct))
      ),
      pitchOffset: Math.max(
        -0.15,
        Math.min(0.15, Number(parsed.pitchOffset ?? DEFAULT_GIRLFRIEND_ULTRA_SETTINGS.pitchOffset))
      ),
      enabledRituals: {
        ...DEFAULT_GIRLFRIEND_RITUALS_ENABLED,
        ...(parsed.enabledRituals || {}),
      },
    };
  } catch {
    return { ...DEFAULT_GIRLFRIEND_ULTRA_SETTINGS };
  }
}

export function saveGirlfriendUltraSettings(settings: GirlfriendUltraSettings): void {
  if (!hasStorage()) return;
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function loadGirlfriendGameScores(): Record<string, number> {
  if (!hasStorage()) return {};
  try {
    const raw = window.localStorage.getItem(GAME_SCORES_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export function saveGirlfriendGameScores(scores: Record<string, number>): void {
  if (!hasStorage()) return;
  try {
    window.localStorage.setItem(GAME_SCORES_KEY, JSON.stringify(scores));
  } catch {
    // ignore
  }
}

export function loadGirlfriendGameHistory(): MiniGameHistoryEntry[] {
  if (!hasStorage()) return [];
  try {
    const raw = window.localStorage.getItem(GAME_HISTORY_KEY);
    return raw ? (JSON.parse(raw) as MiniGameHistoryEntry[]).slice(0, 20) : [];
  } catch {
    return [];
  }
}

export function saveGirlfriendGameHistory(entries: MiniGameHistoryEntry[]): void {
  if (!hasStorage()) return;
  try {
    window.localStorage.setItem(GAME_HISTORY_KEY, JSON.stringify(entries.slice(0, 20)));
  } catch {
    // ignore
  }
}

export function loadGirlfriendEmotionHistory(): GirlfriendEmotionHistoryEntry[] {
  if (!hasStorage()) return [];
  try {
    const raw = window.localStorage.getItem(EMOTION_HISTORY_KEY);
    return raw ? (JSON.parse(raw) as GirlfriendEmotionHistoryEntry[]).slice(-30) : [];
  } catch {
    return [];
  }
}

export function saveGirlfriendEmotionHistory(entries: GirlfriendEmotionHistoryEntry[]): void {
  if (!hasStorage()) return;
  try {
    window.localStorage.setItem(EMOTION_HISTORY_KEY, JSON.stringify(entries.slice(-30)));
  } catch {
    // ignore
  }
}
