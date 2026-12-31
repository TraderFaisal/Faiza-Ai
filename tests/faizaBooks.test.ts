import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {
  canDownloadByPolicy,
  canReadByPolicy,
  computeCouponDiscount,
  computeEffectivePrice,
  formatCsvCell,
  isEntitlementActive,
  slugifyBookText,
} from '../src/services/books/pricingService.ts';
import {
  detectImageExtensionByMagic,
  isEpubMagicBytes,
  isPdfMagicBytes,
  resolveBookConfinedPath,
  safeContentDisposition,
  signBookAccessToken,
  verifyBookAccessToken,
} from '../src/services/books/storageService.ts';

describe('FAIZA BOOKS pricing & policy helpers', () => {
  it('computes free, discounted, and scheduled sale pricing accurately', () => {
    const now = Date.parse('2026-06-15T12:00:00Z');

    const free = computeEffectivePrice(
      {
        isFree: true,
        originalPriceBdt: 300,
        sellingPriceBdt: 250,
        salePriceBdt: null,
        saleStartsAt: null,
        saleEndsAt: null,
      },
      now
    );
    assert.equal(free.isFree, true);
    assert.equal(free.effectivePriceBdt, 0);
    assert.equal(free.discountPercent, 100);

    const activeSale = computeEffectivePrice(
      {
        isFree: false,
        originalPriceBdt: 500,
        sellingPriceBdt: 400,
        salePriceBdt: 250,
        saleStartsAt: '2026-06-01T00:00:00Z',
        saleEndsAt: '2026-06-30T23:59:59Z',
      },
      now
    );
    assert.equal(activeSale.isFree, false);
    assert.equal(activeSale.onScheduledSale, true);
    assert.equal(activeSale.effectivePriceBdt, 250);
    assert.equal(activeSale.discountPercent, 50);

    const expiredSale = computeEffectivePrice(
      {
        isFree: false,
        originalPriceBdt: 500,
        sellingPriceBdt: 400,
        salePriceBdt: 200,
        saleStartsAt: '2026-05-01T00:00:00Z',
        saleEndsAt: '2026-05-31T23:59:59Z',
      },
      now
    );
    assert.equal(expiredSale.onScheduledSale, false);
    assert.equal(expiredSale.effectivePriceBdt, 400);
    assert.equal(expiredSale.discountPercent, 20);
  });

  it('validates coupons with percent cap, fixed value, min order, usage limit, and expiry', () => {
    const now = Date.parse('2026-06-15T12:00:00Z');

    const capped = computeCouponDiscount(
      1000,
      {
        discountType: 'percent',
        discountValue: 50,
        minOrderBdt: 300,
        maxDiscountBdt: 250,
        usageLimit: 100,
        usedCount: 10,
        expiresAt: '2026-12-31T00:00:00Z',
        isActive: true,
      },
      now
    );
    assert.equal(capped.valid, true);
    assert.equal(capped.discountBdt, 250);

    const fixedClamped = computeCouponDiscount(
      120,
      {
        discountType: 'fixed',
        discountValue: 300,
        minOrderBdt: 0,
        maxDiscountBdt: null,
        usageLimit: null,
        usedCount: 0,
        expiresAt: null,
        isActive: true,
      },
      now
    );
    assert.equal(fixedClamped.valid, true);
    assert.equal(fixedClamped.discountBdt, 120);

    const minFail = computeCouponDiscount(
      199,
      {
        discountType: 'fixed',
        discountValue: 50,
        minOrderBdt: 200,
        maxDiscountBdt: null,
        usageLimit: null,
        usedCount: 0,
        expiresAt: null,
        isActive: true,
      },
      now
    );
    assert.equal(minFail.valid, false);

    const exhausted = computeCouponDiscount(
      500,
      {
        discountType: 'percent',
        discountValue: 10,
        minOrderBdt: 0,
        maxDiscountBdt: null,
        usageLimit: 5,
        usedCount: 5,
        expiresAt: null,
        isActive: true,
      },
      now
    );
    assert.equal(exhausted.valid, false);

    const expired = computeCouponDiscount(
      500,
      {
        discountType: 'percent',
        discountValue: 10,
        minOrderBdt: 0,
        maxDiscountBdt: null,
        usageLimit: null,
        usedCount: 0,
        expiresAt: '2026-06-01T00:00:00Z',
        isActive: true,
      },
      now
    );
    assert.equal(expired.valid, false);
  });

  it('enforces read/download policies and entitlement expiry', () => {
    assert.equal(canReadByPolicy('online_only'), true);
    assert.equal(canDownloadByPolicy('online_only'), false);
    assert.equal(canReadByPolicy('download_only'), false);
    assert.equal(canDownloadByPolicy('download_only'), true);
    assert.equal(canReadByPolicy('premium_reading'), true);
    assert.equal(canDownloadByPolicy('premium_reading'), false);
    assert.equal(canReadByPolicy('premium_download'), true);
    assert.equal(canDownloadByPolicy('premium_download'), true);

    const now = Date.parse('2026-06-15T12:00:00Z');
    assert.equal(isEntitlementActive({ isRevoked: false, expiresAt: null }, now), true);
    assert.equal(isEntitlementActive({ isRevoked: true, expiresAt: null }, now), false);
    assert.equal(
      isEntitlementActive({ isRevoked: false, expiresAt: '2026-06-20T00:00:00Z' }, now),
      true
    );
    assert.equal(
      isEntitlementActive({ isRevoked: false, expiresAt: '2026-06-10T00:00:00Z' }, now),
      false
    );
  });

  it('slugifies English & Bengali text and neutralizes spreadsheet formula CSV cells', () => {
    assert.equal(slugifyBookText('Deep Work: Rules for Focused Success!'), 'deep-work-rules-for-focused-success');
    assert.equal(slugifyBookText('বাংলা উপন্যাস সমগ্র'), 'বাংলা-উপন্যাস-সমগ্র');
    assert.equal(formatCsvCell('=CMD|"/C calc"!A0'), `"'=CMD|""/C calc""!A0"`);
    assert.equal(formatCsvCell('+SUM(A1:A2)'), `"'+SUM(A1:A2)"`);
    assert.equal(formatCsvCell('Dhaka, BD'), '"Dhaka, BD"');
  });
});

describe('FAIZA BOOKS private delivery & file security helpers', () => {
  it('signs, verifies, and rejects tampered or expired access tokens', () => {
    const token = signBookAccessToken(42, 'book-abc-123', 'read', 60);
    const decoded = verifyBookAccessToken(token);
    assert.ok(decoded);
    assert.equal(decoded.userId, 42);
    assert.equal(decoded.bookId, 'book-abc-123');
    assert.equal(decoded.mode, 'read');

    const tampered = `${token.slice(0, -1)}${token.endsWith('A') ? 'B' : 'A'}`;
    assert.equal(verifyBookAccessToken(tampered), null);

    const expired = signBookAccessToken(42, 'book-abc-123', 'download', -10);
    assert.equal(verifyBookAccessToken(expired), null);
  });

  it('validates PDF, EPUB, and cover image magic bytes strictly', () => {
    assert.equal(isPdfMagicBytes(Buffer.from('%PDF-1.7\n')), true);
    assert.equal(isPdfMagicBytes(Buffer.from('<html>not pdf</html>')), false);

    assert.equal(isEpubMagicBytes(Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14])), true);
    assert.equal(isEpubMagicBytes(Buffer.from('FAKE')), false);

    assert.equal(detectImageExtensionByMagic(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])), '.jpg');
    assert.equal(detectImageExtensionByMagic(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])), '.png');
    assert.equal(detectImageExtensionByMagic(Buffer.from('RIFF\x00\x00\x00\x00WEBP')), '.webp');
    assert.equal(detectImageExtensionByMagic(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg">')), null);
  });

  it('blocks path traversal and absolute storage keys', () => {
    const base = path.resolve('/tmp/faiza-books-test');
    const safe = resolveBookConfinedPath(base, '11111111-2222-3333-4444-555555555555.pdf');
    assert.equal(safe, path.join(base, '11111111-2222-3333-4444-555555555555.pdf'));

    assert.throws(() => resolveBookConfinedPath(base, '../secret.env'));
    assert.throws(() => resolveBookConfinedPath(base, 'sub/file.pdf'));
    assert.throws(() => resolveBookConfinedPath(base, '/etc/passwd'));
    assert.throws(() => resolveBookConfinedPath(base, 'bad\0name.pdf'));
  });

  it('formats RFC 5987 safe Content-Disposition headers', () => {
    const header = safeContentDisposition('বাংলা বই "Edition".pdf', false);
    assert.match(header, /^attachment; filename="[^"]*\.pdf"; filename\*=UTF-8''/);
  });
});
