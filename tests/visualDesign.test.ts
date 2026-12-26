import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  BUILT_IN_REFERENCES,
  DESIGN_STYLE_FAMILIES,
  NEWS_CARD_CATEGORIES,
  buildDocumentFromDesignPlan,
  buildLocalDesignPlan,
  buildNewsCardDocument,
  combineReferenceProfiles,
  getEditorialReferences,
} from '../src/services/visualDesign/referenceLibrary.ts';
import { formatCurrentUtc6Timestamp } from '../src/services/visualDesign/nativeExport.ts';
import { UNIVERSAL_FEATURE_REGISTRY } from '../src/services/appControl/featureRegistry.ts';
import type { NewsCardDraft } from '../src/types/visualDesign.ts';

test('defines 5 structured reference style families covering all 20 references', () => {
  assert.equal(DESIGN_STYLE_FAMILIES.length, 5);
  const familyIds = new Set(DESIGN_STYLE_FAMILIES.map((f) => f.id));
  assert.equal(familyIds.size, 5);

  assert.equal(BUILT_IN_REFERENCES.length, 20);
  const refIds = new Set(BUILT_IN_REFERENCES.map((r) => r.id));
  assert.equal(refIds.size, 20);

  for (const ref of BUILT_IN_REFERENCES) {
    assert.ok(familyIds.has(ref.familyId), `Unknown family for ${ref.id}`);
    assert.ok(ref.imageUrl.startsWith('/assets/aistudio/'), `Expected local asset path for ${ref.id}`);
    const diskPath = path.join(process.cwd(), 'public', ref.imageUrl.replace(/^\/+/, ''));
    assert.ok(fs.existsSync(diskPath), `Reference asset missing on disk: ${diskPath}`);

    const p = ref.profile;
    assert.ok(p.composition.length > 5);
    assert.ok(p.backgroundType.length > 3);
    assert.ok(p.typographyHierarchy.length > 5);
    assert.ok(p.colorPalette.length >= 2);
    assert.ok(p.lighting.length > 5);
    assert.ok(p.imageTreatment.length > 3);
    assert.ok(p.shapesAndElements.length >= 1);
    assert.ok(p.footerStructure.length > 3);
  }
});

test('combineReferenceProfiles mixes multiple references safely', () => {
  const pair = [BUILT_IN_REFERENCES[0], BUILT_IN_REFERENCES[3]];
  const mixed = combineReferenceProfiles(pair);
  assert.ok(mixed.colorPalette.length >= 2);
  assert.ok(mixed.colorPalette.length <= 6);
  assert.ok(mixed.shapesAndElements.length >= 1);
  assert.equal(mixed.bengaliFontStyle, pair[0].profile.bengaliFontStyle);
});

test('AI Design Planner produces 10 steps and preserves exact Bengali headline verbatim', () => {
  const headline = 'সফলতার কোনো শর্টকাট নেই, চেষ্টা করলেই পথ খুলে যায়।';
  const plan = buildLocalDesignPlan({
    objective: 'Clean motivational Bengali social poster',
    mode: 'poster',
    headline,
    supportingText: 'দৈনিক অনুপ্রেরণা',
    canvasWidth: 1080,
    canvasHeight: 1350,
    references: [BUILT_IN_REFERENCES[0]],
  });

  assert.equal(plan.steps.length, 10);
  assert.equal(plan.canvasWidth, 1080);
  assert.equal(plan.canvasHeight, 1350);

  const doc = buildDocumentFromDesignPlan({
    plan,
    headline,
    supportingText: 'দৈনিক অনুপ্রেরণা',
    brandLabel: 'FAIZA STUDIO',
  });
  const textLayers = doc.layers.filter((l) => l.type === 'text');
  const joinedText = textLayers
    .map((l) => (l.type === 'text' ? l.segments.map((s) => s.text).join('') : ''))
    .join('\n');
  assert.ok(joinedText.includes(headline), 'Exact Bengali headline must be preserved in editable layer');
});

test('News Card Studio supports all 7 categories and never fabricates dates or sources', () => {
  assert.equal(NEWS_CARD_CATEGORIES.length, 7);
  const editorial = getEditorialReferences();
  assert.ok(editorial.length >= 3);

  for (const cat of NEWS_CARD_CATEGORIES) {
    const draft: NewsCardDraft = {
      category: cat.id,
      headline: `টেস্ট শিরোনাম (${cat.label})`,
      highlightPhrase: 'টেস্ট',
      supportingText: '',
      brandName: '',
      sourceAttribution: '',
      dateTimeText: '',
      footerText: '',
      watermarkText: '',
      watermarkOpacity: 0.14,
      logoDataUrl: null,
      mainImageDataUrl: null,
      imageOutlineEnabled: true,
      referenceId: editorial[0].id,
      width: 1080,
      height: 1350,
      fontFamily: 'Hind Siliguri',
      useCustomAccent: false,
      accentHex: cat.accentHex,
    };

    const doc = buildNewsCardDocument(draft, editorial[0]);
    const layerNames = doc.layers.map((l) => l.name);
    assert.ok(!layerNames.includes('Date & Time'), 'Must not fabricate date/time when blank');
    assert.ok(!layerNames.includes('Source Attribution'), 'Must not fabricate source attribution when blank');
    assert.ok(layerNames.includes('News Headline'));
  }
});

test('formatCurrentUtc6Timestamp returns UTC+6 12-hour AM/PM Bengali formatted string', () => {
  const sample = new Date('2026-05-10T08:15:00.000Z'); // 2:15 PM UTC+6
  const formatted = formatCurrentUtc6Timestamp(sample);
  assert.ok(formatted.includes('UTC+6'));
  assert.ok(formatted.includes('PM'));
  assert.ok(formatted.includes('২:১৫'));
});

test('Universal App Control registers news_card_studio targeting news-card-studio', () => {
  const entry = UNIVERSAL_FEATURE_REGISTRY.find((f) => f.id === 'news_card_studio');
  assert.ok(entry, 'Expected news_card_studio in UNIVERSAL_FEATURE_REGISTRY');
  assert.equal(entry.target, 'news-card-studio');
  assert.ok(entry.bengaliName.includes('নিউজ কার্ড'));
  assert.ok(entry.banglishAliases.includes('news card studio'));
});
