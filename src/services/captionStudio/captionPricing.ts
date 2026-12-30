import type { CaptionItem } from '../../types/captionStudio.ts';
import type { UserEntitlement } from '../../types/faiza.ts';
import {
  PREMIUM_CAPTION_PRICE_BDT,
  resolveTemplatePricing,
  type TemplatePricingInfo,
} from '../creativeCatalog/templatePricing.ts';
import { getEffectiveStudioAccess } from '../licensing/planAccess.ts';

export { PREMIUM_CAPTION_PRICE_BDT };

const PREMIUM_STYLES = new Set(['Deep', 'Classy', 'Aesthetic']);

/**
 * Selects the strongest, most compelling captions across all 15 categories as Golden Premium (৳5):
 * - All author-flagged `premiumQuote` captions
 * - Trending captions with evocative Deep / Classy / Aesthetic style
 */
export function isPremiumCaption(
  item: Partial<Pick<CaptionItem, 'premiumQuote' | 'trending'>> &
    Pick<CaptionItem, 'style' | 'text'>
): boolean {
  if (item.premiumQuote) return true;
  if (item.trending && PREMIUM_STYLES.has(item.style) && item.text.trim().length >= 28) {
    return true;
  }
  return false;
}

/**
 * Returns a short, curiosity-sparking teaser showing ONLY the opening few words
 * (never exposing the full premium line or punchline before purchase/unlock).
 */
export function buildCaptionTeaser(text: string): {
  preview: string;
  hiddenWordCount: number;
  totalWordCount: number;
} {
  const clean = text.replace(/\s+/g, ' ').trim();
  const words = clean.split(' ').filter(Boolean);
  const total = words.length;

  if (total <= 3) {
    const halfChars = Math.max(4, Math.floor(clean.length * 0.42));
    return {
      preview: `${clean.slice(0, halfChars).trim()}…`,
      hiddenWordCount: Math.max(1, total - 1),
      totalWordCount: total,
    };
  }

  // Reveal only 3–4 words for short/medium captions, or up to 5 words for long ones
  const revealCount =
    total <= 6
      ? 2
      : total <= 10
        ? 3
        : total <= 16
          ? 4
          : 5;

  const shownWords = words.slice(0, revealCount);
  const preview = shownWords.join(' ').replace(/[,;:\-–—।]+$/g, '');
  return {
    preview: `${preview}…`,
    hiddenWordCount: Math.max(1, total - revealCount),
    totalWordCount: total,
  };
}

export function resolveCaptionPricingInfo(captionId: string): TemplatePricingInfo {
  return resolveTemplatePricing({
    studio: 'caption',
    templateId: captionId,
    globalIndex: 999,
    tags: ['premium', 'caption-gold'],
  });
}

/**
 * Plans with 7-Day Pass and above (or any plan explicitly granted captionPremiumAccess)
 * unlock all Golden Premium ৳5 captions automatically.
 */
export function hasCaptionPremiumAccess(
  entitlement?: UserEntitlement | null,
  isAdmin = false
): boolean {
  if (isAdmin) return true;
  const access = getEffectiveStudioAccess(entitlement, isAdmin);
  if (!access.isPaid || access.isExpired) return false;
  if (typeof entitlement?.limits?.captionPremiumAccess === 'boolean') {
    return entitlement.limits.captionPremiumAccess;
  }
  const code = access.planCode.toUpperCase();
  return code !== 'FREE' && code !== 'PASS_1D';
}
