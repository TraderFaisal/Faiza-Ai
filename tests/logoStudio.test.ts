import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LOGO_CATEGORIES,
  VECTOR_LOGO_TEMPLATES,
  VISUAL_STYLE_CATEGORIES,
  applyTextCase,
  buildMascotLogoPrompt,
  buildReferenceGuidedLogoPrompt,
  canExportTrueVectorSvg,
  createDefaultLogoConfig,
  createDefaultLogoDocument,
  createShapeLayer,
  isLikelyMascotAnalysis,
  mapAspectRatioToGemini,
  resolveExportDimensions,
  sanitizeHexColor,
  synthesizeUnifiedReferenceProfile,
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

test('synthesizeUnifiedReferenceProfile merges multiple references with primary priority and detects non-mascot marks', () => {
  const monogramPrimary: ReferenceStyleAnalysis = {
    characterStyle: '2D flat geometric monogram',
    faceAndExpression: 'N/A (non-mascot mark)',
    hairStyleAndColor: 'N/A (non-mascot mark)',
    outfitAndAccessories: 'N/A (non-mascot mark)',
    mascotPositioning: 'centered square lockup',
    backgroundComposition: 'solid matte charcoal',
    lightingDirection: 'flat even illumination',
    colorPalette: ['#D4AF37', '#111111'],
    typographyStyle: 'high-contrast geometric sans',
    brandPlacement: 'centered below symbol',
    glowEffects: 'none',
    contrastAndHierarchy: 'gold mark on deep matte dark',
    suggestedStyleCategory: 'minimal-gaming-emblem',
    suggestedLogoCategory: 'professional-emblem',
    originalAdaptationNote: 'Create a sharp original monogram with clean chamfered cuts.',
    logoStructure: 'interlocking hexagonal monogram',
    symbolConstruction: 'uniform chamfered ribbon strokes',
    renderingMedium: '2D flat vector with subtle bevel',
    lineThickness: 'uniform bold strokes',
    negativeSpace: 'carved inner diagonal gap',
    isMascotReference: false,
    confidence: 92,
  };

  const secondaryRef: ReferenceStyleAnalysis = {
    ...monogramPrimary,
    colorPalette: ['#D4AF37', '#FFFFFF', '#0A192F'],
    glowEffects: 'subtle rim sheen',
    renderingMedium: '3D brushed metallic embossed',
    isMascotReference: false,
    confidence: 86,
  };

  assert.equal(isLikelyMascotAnalysis(monogramPrimary), false);
  const unified = synthesizeUnifiedReferenceProfile(
    [
      { id: 'sec', label: 'Secondary Metallic', isPrimary: false, analysis: secondaryRef },
      { id: 'pri', label: 'Primary Monogram', isPrimary: true, analysis: monogramPrimary },
    ],
    'pri'
  );
  assert.ok(unified);
  assert.equal(unified.primaryRefId, 'pri');
  assert.equal(unified.referenceCount, 2);
  assert.equal(unified.merged.isMascotReference, false);
  assert.equal(unified.merged.renderingMedium, '2D flat vector with subtle bevel');
  assert.deepEqual(unified.merged.colorPalette, ['#D4AF37', '#111111', '#FFFFFF', '#0A192F']);
  assert.match(unified.consistencyNotes, /Primary Monogram/);
  assert.match(unified.consistencyNotes, /Secondary Metallic/);
});

test('buildReferenceGuidedLogoPrompt prevents mascot leakage on non-mascot refs, supports variations, and applies retry boost', () => {
  const nonMascotRef: ReferenceStyleAnalysis = {
    characterStyle: 'minimal geometric icon',
    faceAndExpression: 'N/A',
    hairStyleAndColor: 'N/A',
    outfitAndAccessories: 'N/A',
    mascotPositioning: 'centered minimal mark',
    backgroundComposition: 'clean solid white',
    lightingDirection: 'flat',
    colorPalette: ['#0F172A', '#38BDF8'],
    typographyStyle: 'geometric grotesque sans',
    brandPlacement: 'below mark',
    glowEffects: 'none',
    contrastAndHierarchy: 'ultra crisp flat contrast',
    suggestedStyleCategory: 'minimal-gaming-emblem',
    suggestedLogoCategory: 'professional-emblem',
    originalAdaptationNote: 'Original minimal tech mark.',
    logoStructure: 'symmetrical hexagonal letterform',
    symbolConstruction: 'interlocking clean negative-space lines',
    renderingMedium: '2D flat vector',
    lineThickness: 'uniform medium stroke',
    negativeSpace: 'high intentional internal spacing',
    designLanguage: 'Ultra-clean flat geometric SaaS monogram',
    isMascotReference: false,
  };

  const unified = synthesizeUnifiedReferenceProfile([
    { id: 'r1', label: 'Tech Mark', isPrimary: true, analysis: nonMascotRef },
  ]);

  const config = createDefaultLogoConfig({
    brandName: 'NEXORA',
    initials: 'NX',
    industry: 'Technology & AI',
    symbolDescription: 'interlocking angular N and X geometric symbol',
    referenceFidelity: 90,
    referenceMode: 'strict-reference',
    useHybridTextPipeline: true,
    strictNoTextInArt: true,
  });

  const p1 = buildReferenceGuidedLogoPrompt(config, unified, {
    variationIndex: 0,
    hasInlineReferenceImages: true,
  });
  const p2 = buildReferenceGuidedLogoPrompt(config, unified, {
    variationIndex: 1,
    hasInlineReferenceImages: true,
  });
  const pRetry = buildReferenceGuidedLogoPrompt(config, unified, {
    variationIndex: 0,
    hasInlineReferenceImages: true,
    retryBoost: true,
    validationIssues: ['Stroke weight was too thin compared to primary reference'],
  });

  // Must NOT leak default anime/mascot anatomy when reference is non-mascot
  assert.doesNotMatch(p1, /Spiky swept-back white hair/i);
  assert.doesNotMatch(p1, /High-collar techwear jacket/i);
  assert.match(p1, /NON-MASCOT LOCK/i);
  assert.match(p1, /PRIORITY 1 — USER BRAND BRIEF/);
  assert.match(p1, /NEXORA/);
  assert.match(p1, /NX/);
  assert.match(p1, /NO mockups/i);
  assert.match(p1, /NO business cards/i);
  assert.match(p1, /NO watermarks/i);
  assert.match(p1, /2D flat vector/);
  assert.match(p1, /Image 1 is the PRIMARY style reference/);

  // Distinct structural variation concepts
  assert.match(p1, /Concept 1 — Signature Primary Mark/);
  assert.match(p2, /Concept 2 — Negative Space & Interlocking Geometry/);
  assert.notEqual(p1, p2);

  // Retry boost injects exact validation feedback
  assert.match(pRetry, /RETRY CORRECTION/);
  assert.match(pRetry, /Stroke weight was too thin/);

  // Non-hybrid text mode explicitly asks for exact requested spelling
  const integrated = buildReferenceGuidedLogoPrompt(
    createDefaultLogoConfig({
      brandName: 'AURORA',
      tagline: 'STUDIO',
      useHybridTextPipeline: false,
      strictNoTextInArt: false,
    }),
    unified
  );
  assert.match(integrated, /EXACT TYPOGRAPHY RULE/);
  assert.match(integrated, /"AURORA"/);
  assert.match(integrated, /"STUDIO"/);
});

