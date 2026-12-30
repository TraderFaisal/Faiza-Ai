import {
  buildCaptionSearchBlob,
  inferCaptionLength,
  normalizeCaptionKey,
} from '../../services/captionStudio/captionSearch.ts';
import type {
  CaptionCategoryId,
  CaptionItem,
  CaptionRawTuple,
} from '../../types/captionStudio.ts';
import { CAPTION_CATEGORIES, CAPTION_CATEGORY_MAP } from './categoriesMeta.ts';

export { CAPTION_CATEGORIES, CAPTION_CATEGORY_MAP };

type TupleLoader = () => Promise<CaptionRawTuple[]>;

const CATEGORY_LOADERS: Record<CaptionCategoryId, TupleLoader> = {
  'romantic-love': () => import('./categories/romanticLove.ts').then((m) => m.ROMANTIC_LOVE_CAPTIONS),
  'flirty-sensual': () => import('./categories/flirtySensual.ts').then((m) => m.FLIRTY_SENSUAL_CAPTIONS),
  'islamic-spiritual': () => import('./categories/islamicSpiritual.ts').then((m) => m.ISLAMIC_SPIRITUAL_CAPTIONS),
  'sad-emotional': () => import('./categories/sadEmotional.ts').then((m) => m.SAD_EMOTIONAL_CAPTIONS),
  'attitude-savage': () => import('./categories/attitudeSavage.ts').then((m) => m.ATTITUDE_SAVAGE_CAPTIONS),
  'friendship': () => import('./categories/friendship.ts').then((m) => m.FRIENDSHIP_CAPTIONS),
  'life-philosophy': () => import('./categories/lifePhilosophy.ts').then((m) => m.LIFE_PHILOSOPHY_CAPTIONS),
  'motivation-success': () => import('./categories/motivationSuccess.ts').then((m) => m.MOTIVATION_SUCCESS_CAPTIONS),
  'self-love-confidence': () => import('./categories/selfLoveConfidence.ts').then((m) => m.SELF_LOVE_CONFIDENCE_CAPTIONS),
  'nature-travel': () => import('./categories/natureTravel.ts').then((m) => m.NATURE_TRAVEL_CAPTIONS),
  'birthday-celebration': () => import('./categories/birthdayCelebration.ts').then((m) => m.BIRTHDAY_CELEBRATION_CAPTIONS),
  'family-relationships': () => import('./categories/familyRelationships.ts').then((m) => m.FAMILY_RELATIONSHIPS_CAPTIONS),
  'social-media-aesthetic': () => import('./categories/socialMediaAesthetic.ts').then((m) => m.SOCIAL_MEDIA_AESTHETIC_CAPTIONS),
  'news-current-affairs': () => import('./categories/newsCurrentAffairs.ts').then((m) => m.NEWS_CURRENT_AFFAIRS_CAPTIONS),
  'funny-witty': () => import('./categories/funnyWitty.ts').then((m) => m.FUNNY_WITTY_CAPTIONS),
};

const hydratedCategoryCache = new Map<CaptionCategoryId, CaptionItem[]>();
let allCaptionsPromise: Promise<CaptionItem[]> | null = null;
let allCaptionsCache: CaptionItem[] | null = null;

function hydrateCategoryTuples(
  categoryId: CaptionCategoryId,
  tuples: CaptionRawTuple[]
): CaptionItem[] {
  const meta = CAPTION_CATEGORY_MAP[categoryId];
  return tuples.map((tuple, idx) => {
    const [text, language, mood, style, extraTags = '', flags = 0] = tuple;
    const cleanText = text.trim();
    const tags = extraTags
      .split(/\s+/)
      .map((t) => t.trim())
      .filter(Boolean);
    return {
      id: `${categoryId}-${String(idx + 1).padStart(3, '0')}`,
      text: cleanText,
      category: categoryId,
      categoryLabel: meta.label,
      language,
      mood,
      length: inferCaptionLength(cleanText),
      style,
      tags,
      trending: (flags & 1) === 1,
      premiumQuote: (flags & 2) === 2,
      normalizedKey: normalizeCaptionKey(cleanText),
      searchBlob: buildCaptionSearchBlob(cleanText, meta, language, mood, style, tags),
    };
  });
}

export async function loadCategoryCaptions(categoryId: CaptionCategoryId): Promise<CaptionItem[]> {
  const cached = hydratedCategoryCache.get(categoryId);
  if (cached) return cached;
  const tuples = await CATEGORY_LOADERS[categoryId]();
  const items = hydrateCategoryTuples(categoryId, tuples);
  hydratedCategoryCache.set(categoryId, items);
  return items;
}

export async function loadAllCaptions(): Promise<CaptionItem[]> {
  if (allCaptionsCache) return allCaptionsCache;
  if (allCaptionsPromise) return allCaptionsPromise;
  allCaptionsPromise = (async () => {
    const lists = await Promise.all(
      CAPTION_CATEGORIES.map((meta) => loadCategoryCaptions(meta.id))
    );
    const merged = lists.flat();
    allCaptionsCache = merged;
    return merged;
  })();
  return allCaptionsPromise;
}

export interface DuplicateAuditReport {
  total: number;
  unique: number;
  duplicateGroups: Array<{ normalizedKey: string; ids: string[]; sample: string }>;
}

export function detectDuplicateCaptions(items: CaptionItem[]): DuplicateAuditReport {
  const byKey = new Map<string, CaptionItem[]>();
  for (const item of items) {
    const key = item.normalizedKey || normalizeCaptionKey(item.text);
    const bucket = byKey.get(key);
    if (bucket) bucket.push(item);
    else byKey.set(key, [item]);
  }
  const duplicateGroups: DuplicateAuditReport['duplicateGroups'] = [];
  for (const [normalizedKey, bucket] of byKey.entries()) {
    if (bucket.length > 1) {
      duplicateGroups.push({
        normalizedKey,
        ids: bucket.map((b) => b.id),
        sample: bucket[0].text,
      });
    }
  }
  return {
    total: items.length,
    unique: byKey.size,
    duplicateGroups,
  };
}
