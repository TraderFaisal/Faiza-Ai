import { DEFAULT_RETRO_DESIGN, cloneDesign } from '../constants/retroSmsPresets.ts';
import type { RetroSmsDesign, SavedRetroDesign } from '../types/retroSms.ts';

const AUTOSAVE_KEY = 'faiza_retro_sms_autosave_v1';
const SAVED_LIST_KEY = 'faiza_retro_sms_saved_designs_v1';
const MAX_SAVED_DESIGNS = 24;

function canUseStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function mergeWithDefaults(partial: unknown): RetroSmsDesign {
  const base = cloneDesign(DEFAULT_RETRO_DESIGN);
  if (!partial || typeof partial !== 'object') return base;
  const p = partial as Partial<RetroSmsDesign>;
  return {
    name: typeof p.name === 'string' && p.name.trim() ? p.name.trim().slice(0, 64) : base.name,
    background: { ...base.background, ...(p.background || {}) },
    text: { ...base.text, ...(p.text || {}) },
    footer: { ...base.footer, ...(p.footer || {}) },
    statusBar: { ...base.statusBar, ...(p.statusBar || {}) },
    image:
      p.image && typeof p.image === 'object' && typeof p.image.dataUrl === 'string'
        ? { ...p.image }
        : null,
    effects: { ...base.effects, ...(p.effects || {}) },
  };
}

export function loadAutosavedDesign(): RetroSmsDesign {
  if (!canUseStorage()) return cloneDesign(DEFAULT_RETRO_DESIGN);
  try {
    const raw = window.localStorage.getItem(AUTOSAVE_KEY);
    if (!raw) return cloneDesign(DEFAULT_RETRO_DESIGN);
    return mergeWithDefaults(JSON.parse(raw));
  } catch {
    return cloneDesign(DEFAULT_RETRO_DESIGN);
  }
}

export function persistAutosavedDesign(design: RetroSmsDesign): boolean {
  if (!canUseStorage()) return false;
  try {
    window.localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(design));
    return true;
  } catch {
    // Handle storage quota gracefully when a large image is uploaded
    try {
      const withoutImage = { ...design, image: null };
      window.localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(withoutImage));
    } catch {
      // ignore
    }
    return false;
  }
}

export function loadSavedDesigns(): SavedRetroDesign[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(SAVED_LIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.id === 'string' && item.design)
      .map((item) => ({
        id: String(item.id),
        name: typeof item.name === 'string' ? item.name : 'Saved Design',
        savedAt: typeof item.savedAt === 'string' ? item.savedAt : new Date().toISOString(),
        design: mergeWithDefaults(item.design),
      }));
  } catch {
    return [];
  }
}

export function saveNamedDesign(name: string, design: RetroSmsDesign): {
  ok: boolean;
  items: SavedRetroDesign[];
  error?: string;
} {
  const existing = loadSavedDesigns();
  const cleanName = name.trim().slice(0, 60) || design.name || 'Untitled Retro SMS';
  const entry: SavedRetroDesign = {
    id: `retro_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: cleanName,
    savedAt: new Date().toISOString(),
    design: cloneDesign({ ...design, name: cleanName }),
  };
  const next = [entry, ...existing].slice(0, MAX_SAVED_DESIGNS);
  if (!canUseStorage()) {
    return { ok: false, items: existing, error: 'Browser storage is unavailable.' };
  }
  try {
    window.localStorage.setItem(SAVED_LIST_KEY, JSON.stringify(next));
    return { ok: true, items: next };
  } catch {
    return {
      ok: false,
      items: existing,
      error: 'Storage is full. Try removing an old design or using a smaller image.',
    };
  }
}

export function deleteSavedDesign(id: string): SavedRetroDesign[] {
  const next = loadSavedDesigns().filter((d) => d.id !== id);
  if (canUseStorage()) {
    try {
      window.localStorage.setItem(SAVED_LIST_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}
