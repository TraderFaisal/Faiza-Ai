import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import AdmZip from 'adm-zip';
import { PDFDocument } from 'pdf-lib';
import {
  computeBundlePrice,
  computeEffectivePriceWithSales,
  computeReadingStreak,
  scoreBookRecommendation,
} from '../src/services/books/priceAndSaleService.ts';
import { extractBulkZipSafely, parseCsvText } from '../src/services/books/bulkAndBackupService.ts';
import { buildSlicedPreviewPdf } from '../src/services/books/previewService.ts';

test('computeEffectivePriceWithSales prioritizes free and highest-priority flash sale without stacking', () => {
  const freePrice = computeEffectivePriceWithSales(
    { isFree: true, originalPriceBdt: 300, sellingPriceBdt: 200, salePriceBdt: null, saleStartsAt: null, saleEndsAt: null },
    [{ campaignId: 'c1', campaignTitle: 'Mega', campaignType: 'flash_sale', endsAt: new Date(Date.now() + 3600_000), priority: 10, discountPercent: 50, fixedPriceBdt: null }]
  );
  assert.equal(freePrice.isFree, true);
  assert.equal(freePrice.effectivePriceBdt, 0);

  const flashPrice = computeEffectivePriceWithSales(
    { isFree: false, originalPriceBdt: 500, sellingPriceBdt: 400, salePriceBdt: 350, saleStartsAt: null, saleEndsAt: null },
    [
      { campaignId: 'low', campaignTitle: 'Low', campaignType: 'daily_deal', endsAt: new Date(Date.now() + 3600_000), priority: 5, discountPercent: 10, fixedPriceBdt: null },
      { campaignId: 'high', campaignTitle: 'Eid Flash', campaignType: 'flash_sale', endsAt: new Date(Date.now() + 3600_000), priority: 50, discountPercent: null, fixedPriceBdt: 250 },
    ]
  );
  assert.equal(flashPrice.effectivePriceBdt, 250);
  assert.equal(flashPrice.activeCampaignId, 'high');
  assert.equal(flashPrice.activeCampaignType, 'flash_sale');
  assert.equal(flashPrice.discountPercent, 50);

  // Campaign more expensive than selling price is ignored
  const ignored = computeEffectivePriceWithSales(
    { isFree: false, originalPriceBdt: 500, sellingPriceBdt: 200, salePriceBdt: null, saleStartsAt: null, saleEndsAt: null },
    [{ campaignId: 'bad', campaignTitle: 'Bad', campaignType: 'flash_sale', endsAt: new Date(Date.now() + 3600_000), priority: 10, discountPercent: null, fixedPriceBdt: 350 }]
  );
  assert.equal(ignored.effectivePriceBdt, 200);
});

test('computeReadingStreak computes active, yesterday-grace, broken, and longest streaks accurately', () => {
  assert.deepEqual(computeReadingStreak([], '2026-04-10'), {
    currentStreak: 0,
    longestStreak: 0,
    lastStreakDate: null,
  });

  // Active ending today
  const s1 = computeReadingStreak(['2026-04-08', '2026-04-09', '2026-04-10'], '2026-04-10');
  assert.equal(s1.currentStreak, 3);
  assert.equal(s1.longestStreak, 3);

  // Active grace ending yesterday
  const s2 = computeReadingStreak(['2026-04-08', '2026-04-09'], '2026-04-10');
  assert.equal(s2.currentStreak, 2);

  // Broken streak preserves longest
  const s3 = computeReadingStreak(
    ['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-04', '2026-04-07'],
    '2026-04-10'
  );
  assert.equal(s3.currentStreak, 0);
  assert.equal(s3.longestStreak, 4);
});

test('computeBundlePrice supports reduceForOwned proportionally and zero for fully owned', () => {
  const res = computeBundlePrice({
    bundlePriceBdt: 400,
    originalTotalBdt: 800,
    reduceForOwned: true,
    items: [
      { bookId: 'b1', priceBdt: 200 },
      { bookId: 'b2', priceBdt: 200 },
      { bookId: 'b3', priceBdt: 200 },
      { bookId: 'b4', priceBdt: 200 },
    ],
    ownedBookIds: new Set(['b1']),
  });
  assert.equal(res.ownedCount, 1);
  assert.equal(res.payableBdt, 300);
  assert.equal(res.discountPercent, 50);

  const allOwned = computeBundlePrice({
    bundlePriceBdt: 400,
    originalTotalBdt: 400,
    reduceForOwned: true,
    items: [{ bookId: 'b1', priceBdt: 200 }, { bookId: 'b2', priceBdt: 200 }],
    ownedBookIds: new Set(['b1', 'b2']),
  });
  assert.equal(allOwned.payableBdt, 0);
});

test('scoreBookRecommendation prioritizes pinned books and personal signals', () => {
  const signals = {
    preferredCategoryIds: new Set(['cat-islamic']),
    preferredAuthorIds: new Set(['auth-1']),
    preferredTags: new Set(['bangla']),
    pinnedIds: new Set(['b-pinned']),
  };
  const pinnedScore = scoreBookRecommendation(
    { id: 'b-pinned', categoryId: null, authorId: null, tags: [], salesCount: 0, ratingAvg: 0, isTrending: false, isFeatured: false },
    signals
  );
  const matchScore = scoreBookRecommendation(
    { id: 'b-match', categoryId: 'cat-islamic', authorId: 'auth-1', tags: ['Bangla'], salesCount: 100, ratingAvg: 4.8, isTrending: true, isFeatured: true },
    signals
  );
  const plainScore = scoreBookRecommendation(
    { id: 'b-plain', categoryId: 'cat-other', authorId: null, tags: [], salesCount: 1, ratingAvg: 2, isTrending: false, isFeatured: false },
    signals
  );
  assert.ok(pinnedScore > matchScore);
  assert.ok(matchScore > plainScore);
});

test('parseCsvText handles BOM, quoted commas, and escaped quotes', () => {
  const rows = parseCsvText('\uFEFFTitle,Author,Price\n"Life, ""Faith"" & Work",Faisal Ahmed,250\nMindset,Carol Dweck,300');
  assert.equal(rows.length, 2);
  assert.equal(rows[0].title, 'Life, "Faith" & Work');
  assert.equal(rows[0].author, 'Faisal Ahmed');
  assert.equal(rows[0].price, '250');
  assert.equal(rows[1].title, 'Mindset');
});

test('buildSlicedPreviewPdf returns strictly bounded page count from real PDF', async () => {
  const tmpFile = path.join(os.tmpdir(), `faiza-preview-test-${Date.now()}.pdf`);
  try {
    const doc = await PDFDocument.create();
    for (let i = 0; i < 5; i += 1) {
      doc.addPage([400, 600]);
    }
    fs.writeFileSync(tmpFile, await doc.save());

    const sliced = await buildSlicedPreviewPdf({
      sourcePath: tmpFile,
      startPage: 1,
      pageLimit: 2,
      watermark: true,
      storeName: 'FAIZA BOOKS',
    });
    assert.equal(sliced.totalSourcePages, 5);
    assert.equal(sliced.includedPages, 2);

    const parsedOut = await PDFDocument.load(sliced.buffer);
    assert.equal(parsedOut.getPageCount(), 2);
  } finally {
    if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  }
});

test('extractBulkZipSafely blocks ZIP-slip traversal entries and parses safe CSV', () => {
  const zip = new AdmZip();
  zip.addFile('evil.pdf', Buffer.from('%PDF-1.4 malicious'));
  const evilEntry = zip.getEntry('evil.pdf');
  assert.ok(evilEntry);
  evilEntry.entryName = '../evil.pdf';
  zip.addFile('manifest.csv', Buffer.from('Title,Price\nSafe Book,199\n'));

  const result = extractBulkZipSafely(zip.toBuffer());
  assert.equal(result.csvRows.length, 1);
  assert.equal(result.csvRows[0].title, 'Safe Book');
  assert.equal(result.savedPdfs.size, 0);
  assert.ok(result.errors.some((e) => e.includes('unsafe entry path')));
});
