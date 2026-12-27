import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STUDIO_PLAN_CATALOG,
  canUseStudioFeature,
  computeLicenseExpiry,
  formatPlanPriceBdt,
  getEffectiveStudioAccess,
  getPlanPresetByCode,
  getRemainingDaysLabel,
  isLogoTemplateUnlocked,
  isNewsTemplateUnlocked,
  isPosterTemplateUnlocked,
} from '../src/services/licensing/planAccess.ts';
import type { UserEntitlement } from '../src/types/faiza.ts';

function makeEntitlement(overrides: Partial<UserEntitlement>): UserEntitlement {
  return {
    effectivePlanCode: 'FREE',
    effectivePlanName: 'FAIZA Free',
    accountPlanCode: 'FREE',
    accountPlanName: 'FAIZA Free',
    badge: 'Starter',
    color: '#8E9BB2',
    isLifetime: false,
    limits: STUDIO_PLAN_CATALOG[0].limits,
    dailyMessagesUsed: 0,
    memoryCount: 0,
    activeLicense: null,
    deviceAuthorized: true,
    deviceMismatchMessage: null,
    currentDeviceId: null,
    registeredDevices: [],
    ...overrides,
  };
}

test('STUDIO_PLAN_CATALOG contains FREE, all 7 duration plans, PLUS, and PRO with BDT/USD prices', () => {
  const expectedCodes = [
    'FREE',
    'PASS_1D',
    'PASS_7D',
    'PASS_15D',
    'PLAN_30D',
    'PLAN_60D',
    'PLAN_180D',
    'PLAN_365D',
    'PLUS',
    'PRO',
  ];
  const actualCodes = STUDIO_PLAN_CATALOG.map((p) => p.code);
  assert.deepEqual(actualCodes, expectedCodes);

  assert.equal(getPlanPresetByCode('PASS_1D')?.durationDays, 1);
  assert.equal(getPlanPresetByCode('PASS_7D')?.durationDays, 7);
  assert.equal(getPlanPresetByCode('PASS_15D')?.durationDays, 15);
  assert.equal(getPlanPresetByCode('PLAN_30D')?.durationDays, 30);
  assert.equal(getPlanPresetByCode('PLAN_60D')?.durationDays, 60);
  assert.equal(getPlanPresetByCode('PLAN_180D')?.durationDays, 180);
  assert.equal(getPlanPresetByCode('PLAN_365D')?.durationDays, 365);

  assert.equal(getPlanPresetByCode('FREE')?.priceBdt, 0);
  assert.equal(getPlanPresetByCode('PLUS')?.lifetimeAvailable, true);
  assert.equal(getPlanPresetByCode('PRO')?.lifetimeAvailable, true);
  assert.equal(formatPlanPriceBdt(0), '৳0');
  assert.equal(formatPlanPriceBdt(29), '৳29');
  assert.equal(formatPlanPriceBdt(2199), '৳2,199');
});

test('computeLicenseExpiry handles active duration pass, expired pass, and lifetime plans', () => {
  const startMs = Date.UTC(2026, 0, 1, 0, 0, 0);
  const active = computeLicenseExpiry({
    activationDate: new Date(startMs),
    isLifetime: false,
    durationDays: 7,
    nowMs: startMs + 2 * 24 * 60 * 60 * 1000,
  });
  assert.equal(active.isExpired, false);
  assert.equal(active.daysRemaining, 5);
  assert.ok(active.expiresAt);

  const expired = computeLicenseExpiry({
    activationDate: new Date(startMs),
    isLifetime: false,
    durationDays: 7,
    nowMs: startMs + 8 * 24 * 60 * 60 * 1000,
  });
  assert.equal(expired.isExpired, true);
  assert.equal(expired.daysRemaining, 0);

  const lifetime = computeLicenseExpiry({
    activationDate: new Date(startMs),
    isLifetime: true,
    durationDays: null,
    nowMs: startMs + 500 * 24 * 60 * 60 * 1000,
  });
  assert.equal(lifetime.isExpired, false);
  assert.equal(lifetime.expiresAt, null);
  assert.equal(lifetime.daysRemaining, null);
});

test('FREE plan allows curated starter templates but locks premium features', () => {
  const free = makeEntitlement({});
  const access = getEffectiveStudioAccess(free, false);

  assert.equal(access.isPaid, false);
  assert.equal(access.newsCardMaxTemplates, 6);
  assert.equal(access.posterMaxTemplates, 8);
  assert.equal(access.logoMaxTemplates, 2);
  assert.equal(access.logoMultiReference, false);
  assert.equal(access.hdExport, false);
  assert.equal(access.svgExport, false);

  assert.equal(isNewsTemplateUnlocked(0, free, false), true);
  assert.equal(isNewsTemplateUnlocked(5, free, false), true);
  assert.equal(isNewsTemplateUnlocked(6, free, false), false);

  assert.equal(isPosterTemplateUnlocked(7, free, false), true);
  assert.equal(isPosterTemplateUnlocked(8, free, false), false);

  assert.equal(isLogoTemplateUnlocked(1, free, false), true);
  assert.equal(isLogoTemplateUnlocked(2, free, false), false);

  assert.equal(canUseStudioFeature('logo_ai_generate', free, false), true);
  assert.equal(canUseStudioFeature('logo_multi_reference', free, false), false);
  assert.equal(canUseStudioFeature('news_card_ai', free, false), false);
  assert.equal(canUseStudioFeature('news_card_hd_export', free, false), false);
  assert.equal(canUseStudioFeature('poster_ai', free, false), false);
  assert.equal(canUseStudioFeature('logo_svg_export', free, false), false);
  assert.equal(canUseStudioFeature('photo_tools', free, false), false);
});

test('Duration plans scale access progressively across PASS_1D, PASS_7D, PASS_15D, and PLAN_30D', () => {
  const pass1d = makeEntitlement({
    effectivePlanCode: 'PASS_1D',
    limits: getPlanPresetByCode('PASS_1D')!.limits,
  });
  assert.equal(canUseStudioFeature('news_card_hd_export', pass1d, false), true);
  assert.equal(canUseStudioFeature('photo_tools', pass1d, false), true);
  assert.equal(canUseStudioFeature('logo_multi_reference', pass1d, false), false);
  assert.equal(canUseStudioFeature('logo_svg_export', pass1d, false), false);

  const pass7d = makeEntitlement({
    effectivePlanCode: 'PASS_7D',
    limits: getPlanPresetByCode('PASS_7D')!.limits,
  });
  assert.equal(canUseStudioFeature('logo_multi_reference', pass7d, false), true);
  assert.equal(canUseStudioFeature('logo_svg_export', pass7d, false), false);

  const pass15d = makeEntitlement({
    effectivePlanCode: 'PASS_15D',
    limits: getPlanPresetByCode('PASS_15D')!.limits,
  });
  assert.equal(canUseStudioFeature('logo_svg_export', pass15d, false), true);
  assert.equal(isNewsTemplateUnlocked(79, pass15d, false), true);
  assert.equal(isNewsTemplateUnlocked(80, pass15d, false), false);

  const plan30d = makeEntitlement({
    effectivePlanCode: 'PLAN_30D',
    limits: getPlanPresetByCode('PLAN_30D')!.limits,
  });
  assert.equal(isNewsTemplateUnlocked(99, plan30d, false), true);
  assert.equal(canUseStudioFeature('logo_svg_export', plan30d, false), true);
});

test('Expired plan falls back to FREE limits while admin always bypasses locks', () => {
  const expired = makeEntitlement({
    effectivePlanCode: 'PLAN_30D',
    limits: getPlanPresetByCode('PLAN_30D')!.limits,
    isExpired: true,
    daysRemaining: 0,
  });

  const userAccess = getEffectiveStudioAccess(expired, false);
  assert.equal(userAccess.planCode, 'FREE');
  assert.equal(userAccess.isPaid, false);
  assert.equal(userAccess.hdExport, false);
  assert.equal(isNewsTemplateUnlocked(10, expired, false), false);
  assert.equal(getRemainingDaysLabel(expired), 'Expired · Free');

  const adminAccess = getEffectiveStudioAccess(expired, true);
  assert.equal(adminAccess.isAdmin, true);
  assert.equal(adminAccess.svgExport, true);
  assert.equal(isNewsTemplateUnlocked(99, expired, true), true);
  assert.equal(canUseStudioFeature('logo_multi_reference', expired, true), true);
});
