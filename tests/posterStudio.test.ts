import test from 'node:test';
import assert from 'node:assert/strict';
import { POSTER_TEMPLATES, POSTER_CATEGORIES } from '../src/services/posterStudio/templateCatalog.ts';
import { CANVAS_SIZE_PRESETS } from '../src/services/posterStudio/canvasPresets.ts';
import {
  BUILT_IN_FONTS,
  cleanFontFamilyName,
  inferFontFormat,
} from '../src/services/posterStudio/fontRegistry.ts';
import {
  createDocumentFromTemplate,
  highlightPhraseInSegments,
  pushHistory,
  redoHistory,
  reorderLayerZ,
  segmentsToPlainText,
  tokenizeTextIntoSegments,
  undoHistory,
  updateSegmentsTextPreserveStyles,
} from '../src/services/posterStudio/documentUtils.ts';
import { removeBackgroundFromRgbaBuffer } from '../src/services/posterStudio/imageProcessing.ts';
import { ELEMENT_LIBRARY_ITEMS } from '../src/services/posterStudio/elementLibrary.ts';
import {
  POSTER_PALETTE_THEMES,
  applyPaletteThemeToDocument,
} from '../src/services/posterStudio/paletteThemes.ts';
import { QUICK_QUOTE_BANK } from '../src/services/posterStudio/quoteBank.ts';
import {
  formatPosterUtc6Timestamp,
  smartReflowDocument,
} from '../src/services/posterStudio/smartReflow.ts';
import type { TextLayer } from '../src/types/posterStudio.ts';

test('Template catalog ships 120+ unique editable templates across all categories', () => {
  assert.ok(
    POSTER_TEMPLATES.length >= 120,
    `Expected >= 120 templates, got ${POSTER_TEMPLATES.length}`
  );
  const ids = new Set(POSTER_TEMPLATES.map((t) => t.id));
  assert.equal(ids.size, POSTER_TEMPLATES.length, 'Template IDs must be unique');

  const archetypes = new Set(POSTER_TEMPLATES.map((t) => t.layoutArchetype));
  assert.ok(archetypes.size >= 10, `Expected >= 10 distinct layout archetypes, got ${archetypes.size}`);

  for (const tpl of POSTER_TEMPLATES) {
    assert.ok(tpl.layers.length >= 3, `Template ${tpl.id} must contain multiple editable layers`);
    assert.ok(tpl.width >= 320 && tpl.height >= 320);
    const serialized = JSON.stringify(tpl).toLowerCase();
    assert.equal(
      serialized.includes('sajib'),
      false,
      `Template ${tpl.id} must not contain reference watermark`
    );
  }

  for (const cat of POSTER_CATEGORIES) {
    if (cat === 'All' || cat === 'My Templates') continue;
    assert.ok(
      POSTER_TEMPLATES.some((t) => t.category === cat),
      `Category "${cat}" should have templates`
    );
  }
});

test('Word-level Bengali highlight engine preserves unstyled text and applies segment patches', () => {
  const segs = tokenizeTextIntoSegments('সত্য ও ন্যায়ের পথেই চিরস্থায়ী শান্তি।');
  const highlighted = highlightPhraseInSegments(segs, 'ন্যায়ের', {
    color: '#dc2626',
    highlightStyle: 'marker',
    highlightColor: '#facc15',
  });
  assert.equal(segmentsToPlainText(highlighted), 'সত্য ও ন্যায়ের পথেই চিরস্থায়ী শান্তি।');
  const target = highlighted.find((s) => s.text === 'ন্যায়ের');
  assert.ok(target);
  assert.equal(target.color, '#dc2626');
  assert.equal(target.highlightStyle, 'marker');
  assert.equal(target.highlightColor, '#facc15');

  const edited = updateSegmentsTextPreserveStyles(highlighted, 'সত্য ও ন্যায়ের পথেই প্রশান্তি।');
  assert.equal(segmentsToPlainText(edited), 'সত্য ও ন্যায়ের পথেই প্রশান্তি।');
  assert.equal(edited.find((s) => s.text === 'ন্যায়ের')?.color, '#dc2626');
});

test('Document creation, undo/redo, and z-order reordering work reliably', () => {
  const doc = createDocumentFromTemplate(POSTER_TEMPLATES[0]);
  assert.equal(doc.layers.length, POSTER_TEMPLATES[0].layers.length);

  const initial = { past: [], present: doc, future: [] };
  const renamed = { ...doc, title: 'Renamed Poster' };
  const s1 = pushHistory(initial, renamed);
  assert.equal(s1.present.title, 'Renamed Poster');

  const s2 = undoHistory(s1);
  assert.equal(s2.present.title, doc.title);

  const s3 = redoHistory(s2);
  assert.equal(s3.present.title, 'Renamed Poster');

  const sortedBefore = [...doc.layers].sort((a, b) => a.zIndex - b.zIndex);
  const bottomId = sortedBefore[0].id;
  const movedTop = reorderLayerZ(doc.layers, bottomId, 'top');
  const maxZ = Math.max(...movedTop.map((l) => l.zIndex));
  assert.equal(movedTop.find((l) => l.id === bottomId)?.zIndex, maxZ);
});

test('Font registry, canvas presets, and element library cover required specs', () => {
  assert.ok(CANVAS_SIZE_PRESETS.some((p) => p.id === 'fb-post' && p.width === 1080 && p.height === 1080));
  assert.ok(CANVAS_SIZE_PRESETS.some((p) => p.id === 'ig-portrait' && p.width === 1080 && p.height === 1350));
  assert.ok(CANVAS_SIZE_PRESETS.some((p) => p.id === 'yt-thumb' && p.width === 1280 && p.height === 720));
  assert.ok(BUILT_IN_FONTS.filter((f) => f.script === 'bengali').length >= 10);
  assert.ok(BUILT_IN_FONTS.filter((f) => f.script === 'arabic').length >= 2);
  assert.equal(inferFontFormat('Kalpurush.ttf'), 'ttf');
  assert.equal(inferFontFormat('Custom-Bold.WOFF2'), 'woff2');
  assert.equal(inferFontFormat('malware.exe'), null);
  assert.equal(cleanFontFamilyName('Hind_Siliguri-Bold.ttf'), 'Hind Siliguri Bold');
  assert.ok(ELEMENT_LIBRARY_ITEMS.length >= 25);
});

test('Edge flood-fill background remover clears white border while preserving enclosed white interior', () => {
  // 5x5 RGBA image: white border (background), red ring, white center pixel (subject shirt/eye)
  const width = 5;
  const height = 5;
  const data = new Uint8ClampedArray(width * height * 4);
  const setPx = (x: number, y: number, r: number, g: number, b: number, a = 255) => {
    const i = (y * width + x) * 4;
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    data[i + 3] = a;
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const onRing = (x === 1 || x === 3 || y === 1 || y === 3) && x >= 1 && x <= 3 && y >= 1 && y <= 3;
      if (onRing) {
        setPx(x, y, 200, 20, 20);
      } else {
        setPx(x, y, 255, 255, 255);
      }
    }
  }

  const res = removeBackgroundFromRgbaBuffer(data, width, height, {
    tolerance: 30,
    feather: 0,
    mode: 'flood',
  });
  assert.equal(res.removedPixels, 16); // outer ring only
  assert.equal(data[(0 * width + 0) * 4 + 3], 0); // outer corner cleared
  assert.equal(data[(2 * width + 2) * 4 + 3], 255); // enclosed white center preserved
  assert.equal(data[(1 * width + 1) * 4 + 3], 255); // red border preserved
});

test('1-Click Palette Theme switcher updates colors while preserving text & highlights', () => {
  const doc = createDocumentFromTemplate(POSTER_TEMPLATES[0]);
  const originalTextLayer = doc.layers.find((l) => l.type === 'text') as TextLayer;
  const originalPlain = segmentsToPlainText(originalTextLayer.segments);
  const darkTheme = POSTER_PALETTE_THEMES.find((t) => t.id === 'madinah-emerald');
  assert.ok(darkTheme, 'Expected Madinah Emerald theme');
  assert.ok(POSTER_PALETTE_THEMES.length >= 10);

  const themed = applyPaletteThemeToDocument(doc, darkTheme);
  const themedTextLayer = themed.layers.find((l) => l.id === originalTextLayer.id) as TextLayer;
  assert.equal(segmentsToPlainText(themedTextLayer.segments), originalPlain);
  assert.equal(themed.background.mode, darkTheme.background.mode);
  assert.equal(themedTextLayer.color, darkTheme.primaryText);
});

test('Smart reflow proportionally scales text and layers across aspect ratios', () => {
  const squareTpl = POSTER_TEMPLATES.find((t) => t.width === 1080 && t.height === 1080)!;
  const doc = createDocumentFromTemplate(squareTpl);
  const origText = doc.layers.find((l) => l.type === 'text') as TextLayer;

  const landscape = smartReflowDocument(doc, 1280, 720);
  assert.equal(landscape.width, 1280);
  assert.equal(landscape.height, 720);
  const reflowTextL = landscape.layers.find((l) => l.id === origText.id) as TextLayer;
  assert.ok(reflowTextL.fontSize < origText.fontSize, 'Text should scale down for 1280x720');
  assert.ok(reflowTextL.x >= 0 && reflowTextL.x < 1280);
  assert.ok(reflowTextL.y >= 0 && reflowTextL.y < 720);

  const story = smartReflowDocument(doc, 1080, 1920);
  assert.equal(story.width, 1080);
  assert.equal(story.height, 1920);
  const reflowTextS = story.layers.find((l) => l.id === origText.id) as TextLayer;
  assert.ok(reflowTextS.y > origText.y, 'Content should center vertically on 9:16 story');
});

test('Quick Quote Bank and UTC+6 12-hour AM/PM timestamp formatter work reliably', () => {
  assert.ok(QUICK_QUOTE_BANK.length >= 25);
  for (const q of QUICK_QUOTE_BANK) {
    assert.ok(q.text.trim().length > 0);
    assert.ok(q.author.trim().length > 0);
    assert.ok(Array.isArray(q.highlightWords));
    assert.equal(q.text.toLowerCase().includes('sajib'), false);
  }

  const fixed = new Date('2026-12-25T13:30:00Z'); // 7:30 PM BST (UTC+6)
  const formatted = formatPosterUtc6Timestamp(fixed);
  assert.match(formatted, /7:30\sPM/i);
  assert.ok(formatted.includes('(BST)'));
});

