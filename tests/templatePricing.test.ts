import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FREE_NEWS_STARTER_COUNT,
  FREE_POSTER_STARTER_COUNT,
  formatBdt,
  makeTemplatePurchaseKey,
  resolveTemplatePricing,
  TEMPLATE_PLAN_TIER_META,
  TEMPLATE_TIER_ORDER,
} from '../src/services/creativeCatalog/templatePricing.ts';
import { NEWS_V3_TEMPLATES } from '../src/services/newsCardStudio/newsV3Data.ts';
import { POSTER_V3_TEMPLATES } from '../src/services/posterStudio/posterV3Data.ts';

test('starter free template counts match catalog expectations', () => {
  assert.equal(FREE_POSTER_STARTER_COUNT, 8);
  assert.equal(FREE_NEWS_STARTER_COUNT, 6);

  for (let i = 0; i < FREE_POSTER_STARTER_COUNT; i++) {
    const info = resolveTemplatePricing({
      studio: 'poster',
      templateId: `PST-${i}`,
      globalIndex: i,
    });
    assert.equal(info.tier, 'FREE');
    assert.equal(info.isFree, true);
    assert.equal(info.isPro, false);
    assert.equal(info.singlePriceBdt, 0);
    assert.equal(info.shortBadge, 'FREE');
  }

  for (let i = 0; i < FREE_NEWS_STARTER_COUNT; i++) {
    const info = resolveTemplatePricing({
      studio: 'news',
      templateId: `NCST-REF01-T0${i + 1}`,
      globalIndex: i,
    });
    assert.equal(info.tier, 'FREE');
    assert.equal(info.isFree, true);
    assert.equal(info.singlePriceBdt, 0);
  }
});

test('classic templates map deterministically to plan tiers and low-cost prices', () => {
  const poster8 = resolveTemplatePricing({
    studio: 'poster',
    templateId: 'PST-CLASSIC-08',
    globalIndex: 8,
  });
  assert.equal(poster8.tier, 'PASS_1D');
  assert.equal(poster8.singlePriceBdt, 9);
  assert.equal(poster8.shortBadge, 'PAID');
  assert.equal(poster8.isPro, false);

  const poster45 = resolveTemplatePricing({
    studio: 'poster',
    templateId: 'PST-CLASSIC-45',
    globalIndex: 45,
  });
  assert.equal(poster45.tier, 'PASS_7D');
  assert.equal(poster45.singlePriceBdt, 15);
  assert.equal(poster45.shortBadge, 'PAID');

  const news65 = resolveTemplatePricing({
    studio: 'news',
    templateId: 'NCST-REF14-T01',
    globalIndex: 65,
  });
  assert.equal(news65.tier, 'PASS_15D');
  assert.equal(news65.singlePriceBdt, 19);
  assert.equal(news65.shortBadge, 'PRO');
  assert.equal(news65.isPro, true);

  const news88 = resolveTemplatePricing({
    studio: 'news',
    templateId: 'NCST-REF18-T04',
    globalIndex: 88,
  });
  assert.equal(news88.tier, 'PLAN_30D');
  assert.equal(news88.singlePriceBdt, 29);
  assert.equal(news88.shortBadge, 'PRO');
  assert.equal(news88.isPro, true);
});

test('V2 templates respect premium tag and numeric tiering', () => {
  const v2Premium = resolveTemplatePricing({
    studio: 'poster',
    templateId: 'PSTV2-POL-01',
    globalIndex: 120,
    tags: ['poster-v2', 'premium'],
  });
  assert.equal(v2Premium.tier, 'PLAN_30D');
  assert.equal(v2Premium.singlePriceBdt, 29);
  assert.equal(v2Premium.isPro, true);

  const v2Low = resolveTemplatePricing({
    studio: 'news',
    templateId: 'NEWSV2-BRK-02',
    globalIndex: 110,
    tags: ['news-v2'],
  });
  assert.equal(v2Low.tier, 'PASS_1D');
  assert.equal(v2Low.singlePriceBdt, 9);

  const v2Mid = resolveTemplatePricing({
    studio: 'news',
    templateId: 'NEWSV2-BRK-04',
    globalIndex: 112,
    tags: ['news-v2'],
  });
  assert.equal(v2Mid.tier, 'PASS_7D');
  assert.equal(v2Mid.singlePriceBdt, 15);

  const v2High = resolveTemplatePricing({
    studio: 'poster',
    templateId: 'PSTV2-BIZ-08',
    globalIndex: 150,
    tags: ['poster-v2'],
  });
  assert.equal(v2High.tier, 'PASS_15D');
  assert.equal(v2High.singlePriceBdt, 19);
  assert.equal(v2High.isPro, true);
});

test('custom templates are always free', () => {
  const info = resolveTemplatePricing({
    studio: 'poster',
    templateId: 'custom-123',
    globalIndex: 250,
    isCustom: true,
  });
  assert.equal(info.tier, 'FREE');
  assert.equal(info.isFree, true);
  assert.equal(info.singlePriceBdt, 0);
});

test('tier metadata ordering, purchase keys, and BDT formatting are consistent', () => {
  assert.deepEqual(TEMPLATE_TIER_ORDER, ['FREE', 'PASS_1D', 'PASS_7D', 'PASS_15D', 'PLAN_30D']);
  let prevPrice = -1;
  for (const tier of TEMPLATE_TIER_ORDER) {
    const price = TEMPLATE_PLAN_TIER_META[tier].singlePriceBdt;
    assert.ok(price > prevPrice, `expected ${tier} price ${price} > ${prevPrice}`);
    prevPrice = price;
  }

  assert.equal(makeTemplatePurchaseKey('poster', 'PSTV2-01'), 'poster:PSTV2-01');
  assert.equal(makeTemplatePurchaseKey('news', 'NCST-REF02-T01'), 'news:NCST-REF02-T01');
  assert.equal(formatBdt(0), 'FREE');
  assert.equal(formatBdt(-5), 'FREE');
  assert.equal(formatBdt(9), '৳9');
  assert.equal(formatBdt(29), '৳29');
});

test('all 100 V3 Signature templates (50 News + 50 Poster) are strictly PAID/PRO and never FREE', () => {
  for (let i = 0; i < NEWS_V3_TEMPLATES.length; i++) {
    const t = NEWS_V3_TEMPLATES[i];
    const info = resolveTemplatePricing({
      studio: 'news',
      templateId: t.id,
      globalIndex: 0, // even at index 0, V3 must NEVER be free
      tags: t.tags,
    });
    assert.equal(info.isFree, false, `${t.id} must not be free`);
    assert.notEqual(info.tier, 'FREE');
    assert.ok(info.singlePriceBdt >= 15, `${t.id} price must be >= 15`);
  }

  for (let i = 0; i < POSTER_V3_TEMPLATES.length; i++) {
    const t = POSTER_V3_TEMPLATES[i];
    const info = resolveTemplatePricing({
      studio: 'poster',
      templateId: t.id,
      globalIndex: 0, // even at index 0, V3 must NEVER be free
      tags: t.tags,
    });
    assert.equal(info.isFree, false, `${t.id} must not be free`);
    assert.notEqual(info.tier, 'FREE');
    assert.ok(info.singlePriceBdt >= 15, `${t.id} price must be >= 15`);
  }
});

test('caption studio single unlocks are fixed at ৳5 PREMIUM', () => {
  const cap = resolveTemplatePricing({
    studio: 'caption',
    templateId: 'romantic-love-002',
    globalIndex: 0,
  });
  assert.equal(cap.isFree, false);
  assert.equal(cap.isPro, true);
  assert.equal(cap.shortBadge, 'PREMIUM');
  assert.equal(cap.singlePriceBdt, 5);
  assert.equal(cap.tier, 'PASS_7D');
});
