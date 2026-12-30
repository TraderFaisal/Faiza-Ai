import type { CaptionItem } from '../../types/captionStudio.ts';

const FAVORITES_KEY = 'faiza_caption_studio_favorites_v1';
const RECENT_KEY = 'faiza_caption_studio_recent_v1';
const MAX_RECENT = 80;

function safeReadArray<T>(key: string): T[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function safeWriteArray<T>(key: string, value: T[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // quota exceeded or storage blocked
  }
}

export function loadFavoriteIds(): string[] {
  return safeReadArray<string>(FAVORITES_KEY).filter((v) => typeof v === 'string');
}

export function toggleFavoriteId(current: string[], captionId: string): string[] {
  const exists = current.includes(captionId);
  const next = exists ? current.filter((id) => id !== captionId) : [captionId, ...current];
  safeWriteArray(FAVORITES_KEY, next.slice(0, 500));
  return next;
}

export interface RecentCaptionEntry {
  id: string;
  usedAt: string;
  action: 'copy' | 'share' | 'poster' | 'news-editor' | 'news-poster';
}

export function loadRecentEntries(): RecentCaptionEntry[] {
  return safeReadArray<RecentCaptionEntry>(RECENT_KEY).filter(
    (entry) => entry && typeof entry.id === 'string'
  );
}

export function recordRecentCaption(
  current: RecentCaptionEntry[],
  captionId: string,
  action: RecentCaptionEntry['action']
): RecentCaptionEntry[] {
  const next: RecentCaptionEntry[] = [
    { id: captionId, usedAt: new Date().toISOString(), action },
    ...current.filter((item) => item.id !== captionId),
  ].slice(0, MAX_RECENT);
  safeWriteArray(RECENT_KEY, next);
  return next;
}

export async function copyCaptionClean(text: string): Promise<boolean> {
  const clean = text.trim();
  if (!clean) return false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(clean);
      return true;
    }
  } catch {
    // fall through to textarea fallback
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = clean;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export async function shareCaption(item: Pick<CaptionItem, 'text' | 'categoryLabel'>): Promise<'shared' | 'copied' | 'failed'> {
  const clean = item.text.trim();
  if (!clean) return 'failed';
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: `${item.categoryLabel} — FAIZA AI`,
        text: clean,
      });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'failed';
      }
    }
  }
  const copied = await copyCaptionClean(clean);
  return copied ? 'copied' : 'failed';
}
