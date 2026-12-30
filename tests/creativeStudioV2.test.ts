import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MOTION_V2_CATEGORIES,
  MOTION_V2_PRESETS,
  getMotionV2PresetById,
} from '../src/services/motionStudio/motionV2Presets.ts';
import {
  DEFAULT_NEWS_BRAND_PROFILE,
  NEWS_V2_CATEGORIES,
  NEWS_V2_TEMPLATES,
  applyBrandProfileToDocument,
} from '../src/services/newsCardStudio/newsV2Catalog.ts';
import {
  POSTER_V2_CATEGORIES,
  POSTER_V2_TEMPLATES,
} from '../src/services/posterStudio/posterV2Catalog.ts';
import { NEWS_V3_TEMPLATES } from '../src/services/newsCardStudio/newsV3Data.ts';
import { POSTER_V3_TEMPLATES } from '../src/services/posterStudio/posterV3Data.ts';
import { POSTER_TEMPLATES } from '../src/services/posterStudio/templateCatalog.ts';
import { resolveCanvasDimensions } from '../src/services/motionStudio/presets.ts';

test('Motion Studio V2 has exactly 100 unique presets across 10 categories (10 each)', () => {
  assert.equal(MOTION_V2_CATEGORIES.length, 10);
  assert.equal(MOTION_V2_PRESETS.length, 100);

  const ids = new Set(MOTION_V2_PRESETS.map((p) => p.id));
  const names = new Set(MOTION_V2_PRESETS.map((p) => p.name));
  assert.equal(ids.size, 100, 'All Motion V2 preset IDs must be unique');
  assert.equal(names.size, 100, 'All Motion V2 preset names must be unique');

  for (const cat of MOTION_V2_CATEGORIES) {
    const count = MOTION_V2_PRESETS.filter((p) => p.category === cat.id).length;
    assert.equal(count, 10, `Category ${cat.id} should have exactly 10 presets`);
  }

  for (const p of MOTION_V2_PRESETS) {
    assert.ok(p.durationSec >= 1 && p.durationSec <= 60);
    assert.ok(p.typography.headline.trim().length > 0);
    assert.ok(p.palette.accent.startsWith('#'));
    assert.ok(getMotionV2PresetById(p.id));
  }
});

test('News Studio V2 has exactly 100 unique editable templates across 10 categories (10 each)', () => {
  assert.equal(NEWS_V2_CATEGORIES.length, 10);
  assert.equal(NEWS_V2_TEMPLATES.length, 100);

  const ids = new Set(NEWS_V2_TEMPLATES.map((t) => t.id));
  const names = new Set(NEWS_V2_TEMPLATES.map((t) => t.name));
  assert.equal(ids.size, 100, 'All News V2 template IDs must be unique');
  assert.equal(names.size, 100, 'All News V2 template names must be unique');

  for (const cat of NEWS_V2_CATEGORIES) {
    const count = NEWS_V2_TEMPLATES.filter((t) => t.referenceId === `v2-${cat.id}`).length;
    assert.equal(count, 10, `News V2 category ${cat.id} should have exactly 10 templates`);
  }

  for (const t of NEWS_V2_TEMPLATES) {
    assert.ok(t.document.layers.length >= 6, `${t.id} should have >= 6 layers`);
    const textLayers = t.document.layers.filter((l) => l.type === 'text');
    const imgLayers = t.document.layers.filter((l) => l.type === 'image');
    assert.ok(textLayers.length >= 3, `${t.id} should have >= 3 editable text layers`);
    assert.ok(imgLayers.length >= 1, `${t.id} should have >= 1 replaceable image layer`);
    assert.ok(t.fidelity.editability.passed);
  }
});

test('News Brand Identity Profile applies cleanly to News V2 documents', () => {
  const sample = NEWS_V2_TEMPLATES[0];
  const branded = applyBrandProfileToDocument(sample.document, {
    ...DEFAULT_NEWS_BRAND_PROFILE,
    organizationName: 'Daily Bengal Desk',
    websiteUrl: 'dailybengal.example',
    facebookPage: 'fb.com/dailybengal',
    primaryColor: '#059669',
    brandFont: 'Anek Bangla',
    footerStyle: 'bar',
  });
  const brandLayer = branded.layers.find(
    (l) => l.type === 'text' && l.name.toLowerCase().includes('brand')
  );
  assert.ok(brandLayer && brandLayer.type === 'text');
  assert.equal(brandLayer.segments[0].text, 'Daily Bengal Desk');
  assert.equal(brandLayer.fontFamily, 'Anek Bangla');

  const footerLayer = branded.layers.find(
    (l) => l.type === 'text' && l.name.toLowerCase().includes('footer')
  );
  assert.ok(footerLayer && footerLayer.type === 'text');
  assert.ok(footerLayer.segments[0].text.includes('dailybengal.example'));
});

test('Poster Studio V2 has 100 unique templates merged cleanly with classic 122 + V3 50 (272 total)', () => {
  assert.equal(POSTER_V2_CATEGORIES.length, 10);
  assert.equal(POSTER_V2_TEMPLATES.length, 100);
  assert.equal(POSTER_TEMPLATES.length, 272);

  const ids = new Set(POSTER_V2_TEMPLATES.map((t) => t.id));
  const names = new Set(POSTER_V2_TEMPLATES.map((t) => t.name));
  assert.equal(ids.size, 100, 'All Poster V2 template IDs must be unique');
  assert.equal(names.size, 100, 'All Poster V2 template names must be unique');

  const mergedIds = new Set(POSTER_TEMPLATES.map((t) => t.id));
  assert.equal(mergedIds.size, 272, 'No ID collisions between classic 122, V2 100, and V3 50 poster templates');

  for (const cat of POSTER_V2_CATEGORIES) {
    const count = POSTER_V2_TEMPLATES.filter((t) => t.tags.includes(cat.id)).length;
    assert.equal(count, 10, `Poster V2 category ${cat.id} should have exactly 10 templates`);
  }

  for (const t of POSTER_V2_TEMPLATES) {
    assert.ok(t.layers.length >= 5, `${t.id} should have >= 5 editable layers`);
    assert.ok(t.layers.some((l) => l.type === 'text'));
  }
});

test('Unified V2 catalog contains exactly 300 unique IDs and supports 1440p export sizing', () => {
  const allIds = new Set([
    ...MOTION_V2_PRESETS.map((p) => p.id),
    ...NEWS_V2_TEMPLATES.map((t) => t.id),
    ...POSTER_V2_TEMPLATES.map((t) => t.id),
  ]);
  assert.equal(allIds.size, 300);

  const d1440 = resolveCanvasDimensions('16:9', '1440p');
  assert.equal(d1440.height, 1440);
  assert.equal(d1440.width, 2560);
});

test('V3 Signature Collection adds exactly 50 unique News + 50 unique Poster templates tagged paid & pro', () => {
  assert.equal(NEWS_V3_TEMPLATES.length, 50);
  assert.equal(POSTER_V3_TEMPLATES.length, 50);

  const newsIds = new Set(NEWS_V3_TEMPLATES.map((t) => t.id));
  const newsNames = new Set(NEWS_V3_TEMPLATES.map((t) => t.name));
  assert.equal(newsIds.size, 50);
  assert.equal(newsNames.size, 50);

  const posterIds = new Set(POSTER_V3_TEMPLATES.map((t) => t.id));
  const posterNames = new Set(POSTER_V3_TEMPLATES.map((t) => t.name));
  assert.equal(posterIds.size, 50);
  assert.equal(posterNames.size, 50);

  for (const t of NEWS_V3_TEMPLATES) {
    assert.ok(t.tags.includes('signature-v3'));
    assert.ok(t.tags.includes('paid'));
    assert.ok(!t.tags.includes('free'));
    assert.ok(t.document.layers.length >= 6);
  }

  for (const t of POSTER_V3_TEMPLATES) {
    assert.ok(t.tags.includes('signature-v3'));
    assert.ok(t.tags.includes('paid'));
    assert.ok(!t.tags.includes('free'));
    assert.ok(t.layers.length >= 5);
  }
});

