import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LOGO_CATEGORIES,
  VECTOR_LOGO_TEMPLATES,
  VISUAL_STYLE_CATEGORIES,
  applyTextCase,
  buildMascotLogoPrompt,
  canExportTrueVectorSvg,
  createDefaultLogoConfig,
  createDefaultLogoDocument,
  createShapeLayer,
  mapAspectRatioToGemini,
  resolveExportDimensions,
  sanitizeHexColor,
} from '../src/services/logoStudio/logoPromptEngine.ts';
import { buildTrueVectorSvg } from '../src/services/logoStudio/logoExportEngine.ts';
import { UNIVERSAL_FEATURE_REGISTRY } from '../src/services/appControl/featureRegistry.ts';
import type { ReferenceStyleAnalysis } from '../src/types/logoStudio.ts';

test('Prompt engine covers all 5 visual styles (A-E) and 10 logo categories', () => {
  assert.equal(VISUAL_STYLE_CATEGORIES.length, 5);
  assert.deepEqual(
    VISUAL_STYLE_CATEGORIES.map((s) => s.code),
    ['A', 'B', 'C', 'D', 'E']
  );
  assert.equal(LOGO_CATEGORIES.length, 10);

  for (const style of VISUAL_STYLE_CATEGORIES) {
    const prompt = buildMascotLogoPrompt(
      createDefaultLogoConfig({
        styleCategory: style.id,
        customPromptNotes: 'dramatic cyber energy arcs',
      })
    );
    assert.match(prompt, new RegExp(`Visual Style \\(${style.code} - ${style.label}\\)`));
    assert.match(prompt, /ORIGINALITY RULE/i);
    assert.match(prompt, /Do NOT depict copyrighted/i);
    assert.match(prompt, /CRITICAL TEXT RULE: Absolutely NO text/i);
    assert.match(prompt, /dramatic cyber energy arcs/);
  }

  for (const cat of LOGO_CATEGORIES) {
    const prompt = buildMascotLogoPrompt(createDefaultLogoConfig({ logoCategory: cat.id }));
    assert.match(prompt, new RegExp(cat.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
});

test('Prompt engine merges reference style analysis without leaking copyrighted cloning instructions', () => {
  const analysis: ReferenceStyleAnalysis = {
    characterStyle: 'sleek angular cel-shaded mascot',
    faceAndExpression: 'calm confident eyes',
    hairStyleAndColor: 'swept obsidian hair',
    outfitAndAccessories: 'techwear collar',
    mascotPositioning: 'centered symmetrical bust',
    backgroundComposition: 'dark arena radial haze',
    lightingDirection: 'dual rim light from upper left and right',
    colorPalette: ['#A855F7', '#22FF88', '#090910'],
    typographyStyle: 'bold condensed esports sans',
    brandPlacement: 'centered below bust',
    glowEffects: 'subtle neon violet halo',
    contrastAndHierarchy: 'high contrast dark void against luminous rim',
    suggestedStyleCategory: 'neon-anime-esports',
    suggestedLogoCategory: 'esports-gaming',
    originalAdaptationNote: 'Create a new original armored striker using this rim-light balance.',
  };

  const prompt = buildMascotLogoPrompt(createDefaultLogoConfig(), analysis);
  assert.match(prompt, /ORIGINAL STYLE INSPIRATION/);
  assert.match(prompt, /NEVER copy any existing character/i);
  assert.match(prompt, /sleek angular cel-shaded mascot/);
  assert.match(prompt, /#A855F7, #22FF88, #090910/);
});

test('Color sanitizer, text casing, aspect ratio mapping, and export dimension math', () => {
  assert.equal(sanitizeHexColor('#22FF88', '#000000'), '#22FF88');
  assert.equal(sanitizeHexColor('#abc', '#000000'), '#abc');
  assert.equal(sanitizeHexColor('not-a-color', '#A855F7'), '#A855F7');
  assert.equal(sanitizeHexColor('javascript:alert(1)', '#A855F7'), '#A855F7');

  assert.equal(applyTextCase('faiza esports', 'uppercase'), 'FAIZA ESPORTS');
  assert.equal(applyTextCase('FAIZA ESPORTS', 'lowercase'), 'faiza esports');
  assert.equal(applyTextCase('faiza esports', 'title'), 'Faiza Esports');
  assert.equal(applyTextCase('FaIzA', 'as-typed'), 'FaIzA');

  assert.equal(mapAspectRatioToGemini('1:1'), '1:1');
  assert.equal(mapAspectRatioToGemini('4:5'), '4:5');
  assert.equal(mapAspectRatioToGemini('16:9'), '16:9');
  assert.equal(mapAspectRatioToGemini('custom', 1920, 1080), '16:9');
  assert.equal(mapAspectRatioToGemini('custom', 800, 1200), '4:5');
  assert.equal(mapAspectRatioToGemini('custom', 1000, 1000), '1:1');

  assert.deepEqual(resolveExportDimensions('1:1', 1024, 1024, 1), { width: 1024, height: 1024 });
  assert.deepEqual(resolveExportDimensions('1:1', 1024, 1024, 2), { width: 2048, height: 2048 });
  assert.deepEqual(resolveExportDimensions('4:5', 0, 0, 1), { width: 1080, height: 1350 });
  assert.deepEqual(resolveExportDimensions('16:9', 0, 0, 2), { width: 3840, height: 2160 });
  assert.deepEqual(resolveExportDimensions('custom', 100, 99999, 1), { width: 256, height: 4096 });
});

test('True vector SVG export works only on pure vector documents and never wraps raster mascots', () => {
  assert.equal(VECTOR_LOGO_TEMPLATES.length, 4);

  for (const tpl of VECTOR_LOGO_TEMPLATES) {
    assert.equal(tpl.document.hasVectorOnlyContent, true);
    assert.equal(tpl.document.mascotImageDataUrl, null);
    assert.ok(tpl.document.shapes.length >= 2);
    assert.ok(tpl.document.brandText.text.trim().length > 0);
    assert.equal(canExportTrueVectorSvg(tpl.document), true);

    const svg = buildTrueVectorSvg(tpl.document, 1024, 1024);
    assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));
    assert.ok(svg.includes('<path d='));
    assert.ok(svg.includes(tpl.document.brandText.text.toUpperCase()));
    assert.ok(!svg.includes('<image'));
  }

  const rasterDoc = createDefaultLogoDocument({
    hasVectorOnlyContent: false,
    mascotImageDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
  });
  assert.equal(canExportTrueVectorSvg(rasterDoc), false);
  assert.throws(() => buildTrueVectorSvg(rasterDoc, 1024, 1024), /pure vector emblems/i);

  const mismatchedDoc = createDefaultLogoDocument({
    hasVectorOnlyContent: true,
    mascotImageDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
  });
  assert.equal(canExportTrueVectorSvg(mismatchedDoc), false);
});

test('Default document, shape factory, and Universal App Control registry wiring', () => {
  const doc = createDefaultLogoDocument({}, { brandName: 'APEX', tagline: 'GAMING' });
  assert.equal(doc.brandText.text, 'APEX');
  assert.equal(doc.taglineText.text, 'GAMING');
  assert.equal(doc.hasVectorOnlyContent, false);

  const shield = createShapeLayer('shield', { strokeColor: '#22FF88' });
  assert.equal(shield.type, 'shield');
  assert.equal(shield.strokeColor, '#22FF88');
  assert.equal(shield.visible, true);

  const feature = UNIVERSAL_FEATURE_REGISTRY.find((f) => f.id === 'logo_studio');
  assert.ok(feature, 'Expected logo_studio to be registered in UNIVERSAL_FEATURE_REGISTRY');
  assert.equal(feature.target, 'logo-studio');
  assert.ok(feature.banglishAliases.some((a) => /logo/i.test(a)));
  assert.ok(feature.bengaliName.includes('লোগো'));
  assert.ok(feature.banglishAliases.some((a) => a.includes('লোগো')));
});
