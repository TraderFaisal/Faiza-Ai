import type {
  CaptionCategoryId,
  CaptionLanguage,
  CaptionMood,
  CaptionStudioHandoff,
  CaptionStudioTarget,
  CaptionStyle,
} from '../../types/captionStudio.ts';

const HANDOFF_STORAGE_KEY = 'faiza_caption_studio_handoff_v1';
const HANDOFF_EVENT = 'faiza:caption-handoff';
const HANDOFF_TTL_MS = 10 * 60 * 1000;

let inMemoryHandoff: CaptionStudioHandoff | null = null;

function canUseSessionStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.sessionStorage !== 'undefined';
  } catch {
    return false;
  }
}

export function createCaptionHandoff(input: {
  target: CaptionStudioTarget;
  text: string;
  language: CaptionLanguage;
  category: CaptionCategoryId;
  categoryLabel: string;
  mood?: CaptionMood;
  style?: CaptionStyle;
}): CaptionStudioHandoff {
  return {
    id: `cap-ho-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    target: input.target,
    text: input.text.trim(),
    language: input.language,
    category: input.category,
    categoryLabel: input.categoryLabel,
    mood: input.mood,
    style: input.style,
    createdAt: new Date().toISOString(),
  };
}

export function setPendingCaptionHandoff(handoff: CaptionStudioHandoff): void {
  inMemoryHandoff = handoff;
  if (canUseSessionStorage()) {
    try {
      window.sessionStorage.setItem(HANDOFF_STORAGE_KEY, JSON.stringify(handoff));
    } catch {
      // sessionStorage full or unavailable — inMemoryHandoff still preserves it across SPA navigation
    }
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(HANDOFF_EVENT, { detail: handoff }));
  }
}

export function peekPendingCaptionHandoff(
  allowedTargets?: readonly CaptionStudioTarget[]
): CaptionStudioHandoff | null {
  let candidate: CaptionStudioHandoff | null = inMemoryHandoff;
  if (!candidate && canUseSessionStorage()) {
    try {
      const raw = window.sessionStorage.getItem(HANDOFF_STORAGE_KEY);
      if (raw) {
        candidate = JSON.parse(raw) as CaptionStudioHandoff;
      }
    } catch {
      candidate = null;
    }
  }
  if (!candidate || typeof candidate.text !== 'string' || !candidate.text.trim()) {
    return null;
  }
  const age = Date.now() - Date.parse(candidate.createdAt || '');
  if (Number.isFinite(age) && age > HANDOFF_TTL_MS) {
    clearPendingCaptionHandoff();
    return null;
  }
  if (allowedTargets && allowedTargets.length > 0 && !allowedTargets.includes(candidate.target)) {
    return null;
  }
  return candidate;
}

export function consumePendingCaptionHandoff(
  allowedTargets: readonly CaptionStudioTarget[]
): CaptionStudioHandoff | null {
  const match = peekPendingCaptionHandoff(allowedTargets);
  if (!match) return null;
  clearPendingCaptionHandoff();
  return match;
}

export function clearPendingCaptionHandoff(): void {
  inMemoryHandoff = null;
  if (canUseSessionStorage()) {
    try {
      window.sessionStorage.removeItem(HANDOFF_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}

export function subscribeCaptionHandoff(
  listener: (handoff: CaptionStudioHandoff) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (ev: Event) => {
    const custom = ev as CustomEvent<CaptionStudioHandoff>;
    if (custom.detail?.text) listener(custom.detail);
  };
  window.addEventListener(HANDOFF_EVENT, handler);
  return () => window.removeEventListener(HANDOFF_EVENT, handler);
}

export const POSTER_STUDIO_HANDOFF_TARGETS: readonly CaptionStudioTarget[] = ['poster-text'];
export const NEWS_CARD_STUDIO_HANDOFF_TARGETS: readonly CaptionStudioTarget[] = [
  'news-editor',
  'news-poster-headline',
  'news-poster-subtitle',
  'news-poster-caption',
];
