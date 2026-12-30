export type TemplateStudioKind = 'poster' | 'news' | 'caption';

export type TemplatePlanTier = 'FREE' | 'PASS_1D' | 'PASS_7D' | 'PASS_15D' | 'PLAN_30D';

export interface TemplatePricingInfo {
  studio: TemplateStudioKind;
  templateId: string;
  tier: TemplatePlanTier;
  tierLabel: string;
  shortBadge: string;
  isFree: boolean;
  isPro: boolean;
  singlePriceBdt: number;
  planCode: string;
  planPriceBdt: number;
  colorClass: string;
  borderClass: string;
}

export const FREE_POSTER_STARTER_COUNT = 8;
export const FREE_NEWS_STARTER_COUNT = 6;
export const PREMIUM_CAPTION_PRICE_BDT = 5;

export const TEMPLATE_PLAN_TIER_META: Record<
  TemplatePlanTier,
  {
    label: string;
    shortBadge: string;
    singlePriceBdt: number;
    planCode: string;
    planPriceBdt: number;
    isPro: boolean;
    colorClass: string;
    borderClass: string;
  }
> = {
  FREE: {
    label: 'Free Starter',
    shortBadge: 'FREE',
    singlePriceBdt: 0,
    planCode: 'FREE',
    planPriceBdt: 0,
    isPro: false,
    colorClass: 'bg-emerald-500/95 text-slate-950',
    borderClass: 'border-emerald-500/35',
  },
  PASS_1D: {
    label: '1-Day Pass',
    shortBadge: 'PAID',
    singlePriceBdt: 9,
    planCode: 'PASS_1D',
    planPriceBdt: 29,
    isPro: false,
    colorClass: 'faiza-gold-badge faiza-gold-paid',
    borderClass: 'border-amber-400/40',
  },
  PASS_7D: {
    label: '7-Day Plan',
    shortBadge: 'PAID',
    singlePriceBdt: 15,
    planCode: 'PASS_7D',
    planPriceBdt: 99,
    isPro: false,
    colorClass: 'faiza-gold-badge faiza-gold-paid',
    borderClass: 'border-amber-400/45',
  },
  PASS_15D: {
    label: '15-Day Pro',
    shortBadge: 'PRO',
    singlePriceBdt: 19,
    planCode: 'PASS_15D',
    planPriceBdt: 179,
    isPro: true,
    colorClass: 'faiza-gold-badge faiza-gold-pro',
    borderClass: 'border-yellow-300/55',
  },
  PLAN_30D: {
    label: '30-Day Pro',
    shortBadge: 'PRO',
    singlePriceBdt: 29,
    planCode: 'PLAN_30D',
    planPriceBdt: 299,
    isPro: true,
    colorClass: 'faiza-gold-badge faiza-gold-pro',
    borderClass: 'border-yellow-300/60',
  },
};

export const TEMPLATE_TIER_ORDER: TemplatePlanTier[] = [
  'FREE',
  'PASS_1D',
  'PASS_7D',
  'PASS_15D',
  'PLAN_30D',
];

/**
 * Deterministic plan-wise pricing & tier assignment for both Poster Studio and News Studio.
 * Keeps starter templates free (matches STUDIO_PLAN_CATALOG FREE limits), spreads remaining
 * templates across low-cost single-buy prices (৳9 / ৳15 / ৳19 / ৳29) and plan tiers.
 */
export function resolveTemplatePricing(params: {
  studio: TemplateStudioKind;
  templateId: string;
  globalIndex: number;
  tags?: string[];
  isCustom?: boolean;
}): TemplatePricingInfo {
  const { studio, templateId, globalIndex, tags = [], isCustom = false } = params;
  const freeCap = studio === 'poster' ? FREE_POSTER_STARTER_COUNT : FREE_NEWS_STARTER_COUNT;

  const build = (tier: TemplatePlanTier): TemplatePricingInfo => {
    const meta = TEMPLATE_PLAN_TIER_META[tier];
    return {
      studio,
      templateId,
      tier,
      tierLabel: meta.label,
      shortBadge: meta.shortBadge,
      isFree: tier === 'FREE',
      isPro: meta.isPro,
      singlePriceBdt: meta.singlePriceBdt,
      planCode: meta.planCode,
      planPriceBdt: meta.planPriceBdt,
      colorClass: meta.colorClass,
      borderClass: meta.borderClass,
    };
  };

  if (isCustom) return build('FREE');

  // Premium single captions are always priced strictly at ৳5
  if (studio === 'caption') {
    const meta = TEMPLATE_PLAN_TIER_META.PASS_7D;
    return {
      studio: 'caption',
      templateId,
      tier: 'PASS_7D',
      tierLabel: 'Golden Premium Caption',
      shortBadge: 'PREMIUM',
      isFree: false,
      isPro: true,
      singlePriceBdt: PREMIUM_CAPTION_PRICE_BDT,
      planCode: meta.planCode,
      planPriceBdt: meta.planPriceBdt,
      colorClass: 'faiza-gold-badge faiza-gold-pro',
      borderClass: 'border-yellow-300/65',
    };
  }

  const isV3 =
    templateId.startsWith('PSTV3-') ||
    templateId.startsWith('NEWSV3-') ||
    tags.includes('signature-v3');
  const isV2 =
    templateId.startsWith('PSTV2-') ||
    templateId.startsWith('NEWSV2-') ||
    tags.includes('poster-v2') ||
    tags.includes('news-v2');
  const hasPremiumTag = tags.includes('premium');

  // V3 Signature Collection: 100% PAID / PRO (never FREE)
  if (isV3) {
    if (hasPremiumTag) return build('PLAN_30D');
    const numMatch = templateId.match(/(\d+)$/);
    const num = numMatch ? Number(numMatch[1]) : 1;
    // Flagship V3 distribution: ~30% PAID (৳15 / PASS_7D), ~35% PRO (৳19 / PASS_15D), ~35% PRO (৳29 / PLAN_30D)
    if (num % 3 === 1) return build('PASS_7D');
    if (num % 3 === 2) return build('PASS_15D');
    return build('PLAN_30D');
  }

  // Starter free set (always matches plan index cap for first N templates)
  if (globalIndex >= 0 && globalIndex < freeCap) {
    return build('FREE');
  }

  // V2 templates get clean tiering: premium -> 30D Pro (৳29), standard -> 7D Paid (৳15) or 15D Pro (৳19)
  if (isV2) {
    if (hasPremiumTag) return build('PLAN_30D');
    const numMatch = templateId.match(/(\d+)$/);
    const num = numMatch ? Number(numMatch[1]) : 1;
    // First 2 non-premium per category are accessible at ৳9 (PASS_1D), next at ৳15 (PASS_7D), rest at ৳19 (PASS_15D)
    if (num <= 2) return build('PASS_1D');
    if (num <= 5) return build('PASS_7D');
    return build('PASS_15D');
  }

  // Classic template library mapped cleanly to STUDIO_PLAN_CATALOG limits
  if (globalIndex < 40) return build('PASS_1D');
  if (globalIndex < 60) return build('PASS_7D');
  if (globalIndex < 80) return build('PASS_15D');
  return build('PLAN_30D');
}

export function makeTemplatePurchaseKey(studio: TemplateStudioKind, templateId: string): string {
  return `${studio}:${templateId}`;
}

export function formatBdt(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return 'FREE';
  return `৳${Math.round(amount).toLocaleString('en-US')}`;
}
