import type { BookEffectivePrice } from '../../types/books.ts';
import { computeEffectivePrice } from './pricingService.ts';

export interface ActiveFlashSaleMatch {
  campaignId: string;
  campaignTitle: string;
  campaignType: 'flash_sale' | 'daily_deal';
  endsAt: Date | string;
  priority: number;
  discountPercent: number | null;
  fixedPriceBdt: number | null;
}

/**
 * Authoritative server-side price resolver with explicit priority order:
 * 1. Free book => ৳0
 * 2. Active Flash Sale / Daily Deal campaign (highest priority, then lowest price)
 * 3. Scheduled book sale window
 * 4. Standard selling price
 * Discounts never stack conflictingly.
 */
export function computeEffectivePriceWithSales(
  book: {
    isFree: boolean;
    originalPriceBdt: number;
    sellingPriceBdt: number;
    salePriceBdt: number | null;
    saleStartsAt: Date | string | null;
    saleEndsAt: Date | string | null;
  },
  activeSales: ActiveFlashSaleMatch[] = [],
  nowMs = Date.now()
): BookEffectivePrice {
  const base = computeEffectivePrice(book, nowMs);
  if (base.isFree || activeSales.length === 0) return base;

  const baseForDiscount = Math.max(book.originalPriceBdt || 0, book.sellingPriceBdt || 0);
  const sellPrice = Math.max(0, Math.round(book.sellingPriceBdt || 0));

  const sorted = [...activeSales].sort((a, b) => b.priority - a.priority);
  const best = sorted[0];

  let campaignPrice = sellPrice;
  if (typeof best.fixedPriceBdt === 'number' && best.fixedPriceBdt >= 0) {
    campaignPrice = Math.round(best.fixedPriceBdt);
  } else if (typeof best.discountPercent === 'number' && best.discountPercent > 0) {
    const pct = Math.min(95, Math.max(1, best.discountPercent));
    campaignPrice = Math.round(sellPrice * (1 - pct / 100));
  }

  // Only apply flash sale if it is actually cheaper than standard selling price
  if (campaignPrice >= sellPrice) return base;

  const discountPercent =
    baseForDiscount > 0
      ? Math.min(99, Math.round(((baseForDiscount - campaignPrice) / baseForDiscount) * 100))
      : 0;

  return {
    isFree: campaignPrice === 0,
    originalPriceBdt: baseForDiscount,
    effectivePriceBdt: campaignPrice,
    discountPercent,
    onScheduledSale: true,
    activeCampaignId: best.campaignId,
    activeCampaignTitle: best.campaignTitle,
    activeCampaignType: best.campaignType,
    activeCampaignEndsAt:
      best.endsAt instanceof Date ? best.endsAt.toISOString() : String(best.endsAt),
  };
}

/**
 * Formats a Date into YYYY-MM-DD in the user's configured IANA timezone.
 */
export function dateKeyInTimezone(date: Date, timezone = 'Asia/Dhaka'): string {
  try {
    const fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return fmt.format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export function previousDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

/**
 * Pure reading streak calculator from qualifying calendar dates (YYYY-MM-DD).
 * A streak remains active if the user qualified today OR yesterday in their timezone.
 */
export function computeReadingStreak(
  qualifyingDates: string[],
  todayDateKey: string
): { currentStreak: number; longestStreak: number; lastStreakDate: string | null } {
  const uniqueSorted = [...new Set(qualifyingDates)].filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  if (uniqueSorted.length === 0) {
    return { currentStreak: 0, longestStreak: 0, lastStreakDate: null };
  }

  let longest = 1;
  let run = 1;
  for (let i = 1; i < uniqueSorted.length; i += 1) {
    if (previousDateKey(uniqueSorted[i]) === uniqueSorted[i - 1]) {
      run += 1;
      if (run > longest) longest = run;
    } else {
      run = 1;
    }
  }

  const last = uniqueSorted[uniqueSorted.length - 1];
  const yesterday = previousDateKey(todayDateKey);
  if (last !== todayDateKey && last !== yesterday) {
    return { currentStreak: 0, longestStreak: longest, lastStreakDate: last };
  }

  const set = new Set(uniqueSorted);
  let cursor = last;
  let current = 0;
  while (set.has(cursor)) {
    current += 1;
    cursor = previousDateKey(cursor);
  }

  return { currentStreak: current, longestStreak: Math.max(longest, current), lastStreakDate: last };
}

export function computeBundlePrice(params: {
  bundlePriceBdt: number;
  originalTotalBdt: number;
  reduceForOwned: boolean;
  items: Array<{ bookId: string; priceBdt: number }>;
  ownedBookIds: Set<string>;
}): { payableBdt: number; ownedCount: number; discountPercent: number } {
  const totalItems = params.items.length || 1;
  const ownedItems = params.items.filter((i) => params.ownedBookIds.has(i.bookId));
  let payable = Math.max(0, Math.round(params.bundlePriceBdt));

  if (params.reduceForOwned && ownedItems.length > 0) {
    if (ownedItems.length >= totalItems) {
      payable = 0;
    } else {
      const ratioRemaining = (totalItems - ownedItems.length) / totalItems;
      payable = Math.max(0, Math.round(payable * ratioRemaining));
    }
  }

  const discountPercent =
    params.originalTotalBdt > 0 && params.bundlePriceBdt < params.originalTotalBdt
      ? Math.min(99, Math.round(((params.originalTotalBdt - params.bundlePriceBdt) / params.originalTotalBdt) * 100))
      : 0;

  return { payableBdt: payable, ownedCount: ownedItems.length, discountPercent };
}

export function scoreBookRecommendation(
  candidate: {
    id: string;
    categoryId: string | null;
    authorId: string | null;
    tags: string[];
    salesCount: number;
    ratingAvg: number;
    isTrending: boolean;
    isFeatured: boolean;
  },
  signals: {
    preferredCategoryIds: Set<string>;
    preferredAuthorIds: Set<string>;
    preferredTags: Set<string>;
    pinnedIds: Set<string>;
  }
): number {
  let score = 0;
  if (signals.pinnedIds.has(candidate.id)) score += 1000;
  if (candidate.categoryId && signals.preferredCategoryIds.has(candidate.categoryId)) score += 45;
  if (candidate.authorId && signals.preferredAuthorIds.has(candidate.authorId)) score += 40;
  for (const t of candidate.tags || []) {
    if (signals.preferredTags.has(t.toLowerCase())) score += 8;
  }
  if (candidate.isTrending) score += 18;
  if (candidate.isFeatured) score += 12;
  score += Math.min(30, Math.log10(Math.max(1, candidate.salesCount + 1)) * 12);
  score += (candidate.ratingAvg || 0) * 3;
  return score;
}
