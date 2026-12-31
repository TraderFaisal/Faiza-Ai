import type { BookAccessPolicy, BookEffectivePrice } from '../../types/books.ts';

export function slugifyBookText(input: string): string {
  const base = input
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{M}\p{N}\s-]+/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 72);
  return base || 'book';
}

export function computeEffectivePrice(
  params: {
    isFree: boolean;
    originalPriceBdt: number;
    sellingPriceBdt: number;
    salePriceBdt: number | null;
    saleStartsAt: Date | string | null;
    saleEndsAt: Date | string | null;
  },
  nowMs = Date.now()
): BookEffectivePrice {
  const orig = Math.max(0, Math.round(params.originalPriceBdt || 0));
  const sell = Math.max(0, Math.round(params.sellingPriceBdt || 0));

  if (params.isFree || sell === 0) {
    return {
      isFree: true,
      originalPriceBdt: orig,
      effectivePriceBdt: 0,
      discountPercent: orig > 0 ? 100 : 0,
      onScheduledSale: false,
    };
  }

  let onScheduledSale = false;
  let effective = sell;

  if (typeof params.salePriceBdt === 'number' && params.salePriceBdt >= 0 && params.salePriceBdt < sell) {
    const startOk =
      !params.saleStartsAt ||
      nowMs >= (params.saleStartsAt instanceof Date ? params.saleStartsAt.getTime() : Date.parse(params.saleStartsAt));
    const endOk =
      !params.saleEndsAt ||
      nowMs <= (params.saleEndsAt instanceof Date ? params.saleEndsAt.getTime() : Date.parse(params.saleEndsAt));
    if (startOk && endOk) {
      effective = Math.round(params.salePriceBdt);
      onScheduledSale = true;
    }
  }

  const baseForDiscount = Math.max(orig, sell);
  const discountPercent =
    baseForDiscount > 0 && effective < baseForDiscount
      ? Math.min(99, Math.round(((baseForDiscount - effective) / baseForDiscount) * 100))
      : 0;

  return {
    isFree: effective === 0,
    originalPriceBdt: baseForDiscount,
    effectivePriceBdt: effective,
    discountPercent,
    onScheduledSale,
  };
}

export function canReadByPolicy(policy: BookAccessPolicy): boolean {
  return policy !== 'download_only';
}

export function canDownloadByPolicy(policy: BookAccessPolicy): boolean {
  return policy !== 'online_only' && policy !== 'free_reading' && policy !== 'premium_reading';
}

export function isEntitlementActive(entitlement: {
  isRevoked: boolean;
  expiresAt: Date | string | null;
} | null | undefined, nowMs = Date.now()): boolean {
  if (!entitlement || entitlement.isRevoked) return false;
  if (!entitlement.expiresAt) return true;
  const expMs =
    entitlement.expiresAt instanceof Date
      ? entitlement.expiresAt.getTime()
      : Date.parse(entitlement.expiresAt);
  if (!Number.isFinite(expMs)) return true;
  return nowMs < expMs;
}

export function computeCouponDiscount(
  subtotalBdt: number,
  coupon: {
    discountType: 'percent' | 'fixed';
    discountValue: number;
    minOrderBdt: number;
    maxDiscountBdt: number | null;
    usageLimit: number | null;
    usedCount: number;
    expiresAt: Date | string | null;
    isActive: boolean;
  },
  nowMs = Date.now()
): { valid: boolean; discountBdt: number; reason?: string } {
  if (!coupon.isActive) return { valid: false, discountBdt: 0, reason: 'Coupon is inactive.' };
  if (coupon.expiresAt) {
    const exp = coupon.expiresAt instanceof Date ? coupon.expiresAt.getTime() : Date.parse(coupon.expiresAt);
    if (Number.isFinite(exp) && nowMs > exp) {
      return { valid: false, discountBdt: 0, reason: 'Coupon has expired.' };
    }
  }
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    return { valid: false, discountBdt: 0, reason: 'Coupon usage limit reached.' };
  }
  if (subtotalBdt < coupon.minOrderBdt) {
    return {
      valid: false,
      discountBdt: 0,
      reason: `Minimum order of ৳${coupon.minOrderBdt} required for this coupon.`,
    };
  }

  let discount =
    coupon.discountType === 'percent'
      ? Math.round((subtotalBdt * Math.min(100, Math.max(0, coupon.discountValue))) / 100)
      : Math.round(Math.max(0, coupon.discountValue));

  if (coupon.maxDiscountBdt !== null && discount > coupon.maxDiscountBdt) {
    discount = Math.round(coupon.maxDiscountBdt);
  }
  discount = Math.min(discount, subtotalBdt);

  return { valid: true, discountBdt: discount };
}

export function formatCsvCell(val: unknown): string {
  const str = String(val ?? '');
  // Neutralize spreadsheet formula injection characters
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}
