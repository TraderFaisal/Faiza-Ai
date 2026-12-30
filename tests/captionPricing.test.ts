import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCaptionTeaser,
  hasCaptionPremiumAccess,
  isPremiumCaption,
  PREMIUM_CAPTION_PRICE_BDT,
  resolveCaptionPricingInfo,
} from '../src/services/captionStudio/captionPricing.ts';
import {
  getEffectiveStudioAccess,
  getPlanPresetByCode,
  STUDIO_PLAN_CATALOG,
} from '../src/services/licensing/planAccess.ts';
import type { UserEntitlement } from '../src/types/faiza.ts';

function makeEntitlement(planCode: string, isExpired = false): UserEntitlement {
  const preset = getPlanPresetByCode(planCode) || STUDIO_PLAN_CATALOG[0];
  return {
    effectivePlanCode: planCode,
    effectivePlanName: preset.name,
    accountPlanCode: planCode,
    accountPlanName: preset.name,
    badge: preset.badge,
    color: preset.color,
    isLifetime: preset.lifetimeAvailable && planCode !== 'FREE',
    isExpired,
    limits: preset.limits,
    dailyMessagesUsed: 0,
    memoryCount: 0,
    activeLicense: null,
    deviceAuthorized: true,
    deviceMismatchMessage: null,
    currentDeviceId: null,
    registeredDevices: [],
  };
}

test('single golden premium caption price is strictly ৳5', () => {
  assert.equal(PREMIUM_CAPTION_PRICE_BDT, 5);
  const pricing = resolveCaptionPricingInfo('romantic-love-001');
  assert.equal(pricing.studio, 'caption');
  assert.equal(pricing.singlePriceBdt, 5);
  assert.equal(pricing.isFree, false);
  assert.equal(pricing.isPro, true);
  assert.equal(pricing.shortBadge, 'PREMIUM');
  assert.equal(pricing.tier, 'PASS_7D');
});

test('isPremiumCaption selects author-flagged premium quotes and trending deep/classy/aesthetic lines', () => {
  assert.equal(
    isPremiumCaption({
      premiumQuote: true,
      trending: false,
      style: 'Warm',
      text: 'Short gold line.',
    }),
    true
  );

  assert.equal(
    isPremiumCaption({
      premiumQuote: false,
      trending: true,
      style: 'Deep',
      text: 'Some silences speak louder than every apology ever written.',
    }),
    true
  );

  assert.equal(
    isPremiumCaption({
      premiumQuote: false,
      trending: true,
      style: 'Funny',
      text: 'Just vibing with coffee and good playlists today.',
    }),
    false
  );

  assert.equal(
    isPremiumCaption({
      premiumQuote: false,
      trending: false,
      style: 'Aesthetic',
      text: 'Quiet evenings teach the heart what loud mornings ignore.',
    }),
    false
  );
});

test('buildCaptionTeaser exposes only opening words and hides the rest', () => {
  const longText = 'ভালোবাসা মানে শুধু পাশে থাকা নয়, বরং নীরবতাকেও বুঝে নেওয়ার গভীর সাহস।';
  const teaser = buildCaptionTeaser(longText);
  assert.ok(teaser.preview.endsWith('…'));
  assert.ok(teaser.hiddenWordCount >= 1);
  assert.ok(teaser.preview.length < longText.length);
  assert.equal(teaser.preview.includes('সাহস'), false);

  const shortText = 'Stay gold forever';
  const shortTeaser = buildCaptionTeaser(shortText);
  assert.ok(shortTeaser.preview.endsWith('…'));
  assert.ok(shortTeaser.hiddenWordCount >= 1);
  assert.equal(shortTeaser.preview.includes('forever'), false);
});

test('hasCaptionPremiumAccess unlocks on 7-Day Pass and above, locks on FREE and 1-Day Pass', () => {
  assert.equal(hasCaptionPremiumAccess(makeEntitlement('FREE'), false), false);
  assert.equal(hasCaptionPremiumAccess(makeEntitlement('PASS_1D'), false), false);
  assert.equal(hasCaptionPremiumAccess(makeEntitlement('PASS_7D'), false), true);
  assert.equal(hasCaptionPremiumAccess(makeEntitlement('PASS_15D'), false), true);
  assert.equal(hasCaptionPremiumAccess(makeEntitlement('PLAN_30D'), false), true);
  assert.equal(hasCaptionPremiumAccess(makeEntitlement('PLAN_365D'), false), true);
  assert.equal(hasCaptionPremiumAccess(makeEntitlement('PLUS'), false), true);
  assert.equal(hasCaptionPremiumAccess(makeEntitlement('PRO'), false), true);
  assert.equal(hasCaptionPremiumAccess(makeEntitlement('PLAN_30D', true), false), false);
  assert.equal(hasCaptionPremiumAccess(makeEntitlement('FREE'), true), true);
});

test('all 10 plans expose full-app limits including captions, motion, alerts, agentic, and 15-day device reset', () => {
  for (const plan of STUDIO_PLAN_CATALOG) {
    assert.equal(typeof plan.limits.captionPremiumAccess, 'boolean', `${plan.code} captionPremiumAccess`);
    assert.equal(typeof plan.limits.captionAiDaily, 'number', `${plan.code} captionAiDaily`);
    assert.equal(typeof plan.limits.motionV2Presets, 'number', `${plan.code} motionV2Presets`);
    assert.equal(typeof plan.limits.alertAiAccess, 'boolean', `${plan.code} alertAiAccess`);
    assert.equal(typeof plan.limits.agenticAccess, 'boolean', `${plan.code} agenticAccess`);
    assert.equal(plan.limits.deviceResetDays, 15, `${plan.code} deviceResetDays`);
    assert.ok(plan.features.length >= 6, `${plan.code} should document all core modules`);

    const access = getEffectiveStudioAccess(makeEntitlement(plan.code), false);
    assert.equal(access.deviceResetDays, 15);
    assert.equal(access.captionPremiumAccess, plan.limits.captionPremiumAccess);
    assert.equal(access.motionV2Presets, plan.limits.motionV2Presets);
  }
});
