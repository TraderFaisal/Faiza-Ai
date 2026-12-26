import type {
  ImageLayer,
  PosterDocument,
  PosterLayer,
  TextLayer,
} from '../../types/posterStudio.ts';
import type {
  EditabilityCheckResult,
  FidelityMode,
  FidelityValidationReport,
  NormalizedRect,
  ReferenceDesignProfile,
} from '../../types/newsCardStudio.ts';

function parseHexRgb(hex: string): [number, number, number] | null {
  if (!hex || typeof hex !== 'string') return null;
  const clean = hex.trim().replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
    return [r, g, b];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
    return [r, g, b];
  }
  return null;
}

function colorSimilarityScore(hexA: string, hexB: string): number {
  const a = parseHexRgb(hexA);
  const b = parseHexRgb(hexB);
  if (!a || !b) return 75;
  const dist = Math.sqrt(
    (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2
  );
  const maxDist = Math.sqrt(255 ** 2 * 3); // ~441.67
  return Math.max(0, Math.min(100, Math.round((1 - dist / maxDist) * 100)));
}

function layerToNormRect(layer: PosterLayer, w: number, h: number): NormalizedRect {
  return {
    x: layer.x / Math.max(1, w),
    y: layer.y / Math.max(1, h),
    width: layer.width / Math.max(1, w),
    height: layer.height / Math.max(1, h),
  };
}

function rectProximityScore(actual: NormalizedRect, target: NormalizedRect): number {
  const acx = actual.x + actual.width / 2;
  const acy = actual.y + actual.height / 2;
  const tcx = target.x + target.width / 2;
  const tcy = target.y + target.height / 2;
  const centerDist = Math.sqrt((acx - tcx) ** 2 + (acy - tcy) ** 2);

  const sizeDiffW = Math.abs(actual.width - target.width);
  const sizeDiffH = Math.abs(actual.height - target.height);
  const penalty = centerDist * 135 + (sizeDiffW + sizeDiffH) * 42;
  return Math.max(0, Math.min(100, Math.round(100 - penalty)));
}

function findPrimaryHeadline(doc: PosterDocument): TextLayer | undefined {
  const textLayers = doc.layers.filter((l): l is TextLayer => l.type === 'text' && !l.hidden);
  return (
    textLayers.find((l) => l.role === 'heading') ||
    [...textLayers].sort((a, b) => b.fontSize - a.fontSize)[0]
  );
}

function findPrimarySubject(doc: PosterDocument): ImageLayer | undefined {
  const imgs = doc.layers.filter((l): l is ImageLayer => l.type === 'image' && !l.hidden);
  return (
    imgs.find((l) => /subject|portrait|hero|visual|photo|cutout|doorway|arch|figure|hands/i.test(l.name)) ||
    [...imgs].sort((a, b) => b.width * b.height - a.width * a.height)[0]
  );
}

export function evaluateEditability(
  doc: PosterDocument,
  profile: ReferenceDesignProfile
): EditabilityCheckResult {
  const textLayers = doc.layers.filter((l): l is TextLayer => l.type === 'text');
  const imageLayers = doc.layers.filter((l): l is ImageLayer => l.type === 'image');
  const notFlattenedReferenceBg =
    !doc.background.imageUrl || doc.background.imageUrl !== profile.imageUrl;
  const noRefAsImageLayer = !imageLayers.some(
    (img) => img.src && img.src === profile.imageUrl
  );
  const noBakedTextOverlay = notFlattenedReferenceBg && noRefAsImageLayer;
  const hasEditableText = textLayers.some(
    (t) => t.segments.map((s) => s.text).join('').trim().length > 0 && !t.locked
  );
  const hasReplaceableImage = imageLayers.length > 0 && imageLayers.some((i) => !i.locked);
  const hasFunctionalLayers = doc.layers.length >= 3;

  const passed =
    hasEditableText &&
    hasFunctionalLayers &&
    noBakedTextOverlay &&
    (!profile.subject.present || hasReplaceableImage);

  return {
    hasEditableText,
    textLayerCount: textLayers.length,
    hasReplaceableImage,
    imageLayerCount: imageLayers.length,
    hasFunctionalLayers,
    totalLayers: doc.layers.length,
    noBakedTextOverlay,
    notFlattenedReferenceBg,
    passed,
  };
}

export function validateTemplateFidelity(
  doc: PosterDocument,
  profile: ReferenceDesignProfile,
  mode: FidelityMode = 'STRICT'
): FidelityValidationReport {
  const issues: string[] = [];
  const editability = evaluateEditability(doc, profile);

  if (!editability.notFlattenedReferenceBg) {
    issues.push('Original reference image cannot be used directly as the background.');
  }
  if (!editability.noBakedTextOverlay) {
    issues.push('Flattened reference artwork detected in an image layer; use clean assets only.');
  }
  if (!editability.hasEditableText) {
    issues.push('No unlocked editable text layer found.');
  }
  if (profile.subject.present && !editability.hasReplaceableImage) {
    issues.push('Missing replaceable subject/image layer required by this reference.');
  }

  // 1. Ratio & Layout Similarity
  const docRatio = doc.width / Math.max(1, doc.height);
  const ratioDiff = Math.abs(docRatio - profile.aspectRatio);
  const ratioScore = Math.max(0, Math.min(100, Math.round(100 - ratioDiff * 140)));

  const headlineSlot = profile.spatialMap.find((s) => s.role === 'headline');
  const subjectSlot = profile.spatialMap.find((s) => s.role === 'subject');
  const headlineLayer = findPrimaryHeadline(doc);
  const subjectLayer = findPrimarySubject(doc);

  const headlinePosScore =
    headlineSlot && headlineLayer
      ? rectProximityScore(layerToNormRect(headlineLayer, doc.width, doc.height), headlineSlot.rect)
      : headlineLayer
        ? 72
        : 20;

  const subjectPosScore =
    subjectSlot && subjectLayer
      ? rectProximityScore(layerToNormRect(subjectLayer, doc.width, doc.height), subjectSlot.rect)
      : !profile.subject.present
        ? 100
        : 30;

  const layoutSimilarity = Math.round(
    ratioScore * 0.3 + headlinePosScore * 0.4 + subjectPosScore * 0.3
  );
  if (ratioDiff > 0.06) {
    issues.push(`Canvas ratio (${docRatio.toFixed(2)}) drifts from ${profile.refCode} (${profile.aspectRatio.toFixed(2)}).`);
  }

  // 2. Color Similarity
  const bgSim = colorSimilarityScore(doc.background.color, profile.palette.bgPrimary);
  const headlineColorSim = headlineLayer
    ? colorSimilarityScore(headlineLayer.color, profile.typography.textColor)
    : 50;
  const splitMatch = profile.palette.splitRightColor
    ? doc.background.splitRightColor
      ? colorSimilarityScore(doc.background.splitRightColor, profile.palette.splitRightColor)
      : 45
    : 100;
  const colorSimilarity = Math.round(bgSim * 0.45 + headlineColorSim * 0.35 + splitMatch * 0.2);

  // 3. Typography Placement & Match
  let typographyPlacement = headlinePosScore;
  if (headlineLayer) {
    const alignBonus = headlineLayer.textAlign === profile.typography.headlineAlign ? 0 : -12;
    const fontBonus =
      headlineLayer.fontFamily === profile.typography.bengaliFont ? 0 : -10;
    const targetSize = Math.min(doc.width, doc.height) * profile.typography.headlineSizeRatio;
    const sizeRatioDiff = Math.abs(headlineLayer.fontSize - targetSize) / Math.max(1, targetSize);
    const sizePenalty = Math.min(24, Math.round(sizeRatioDiff * 40));
    typographyPlacement = Math.max(
      0,
      Math.min(100, headlinePosScore + alignBonus + fontBonus - sizePenalty)
    );
    if (headlineLayer.fontFamily !== profile.typography.bengaliFont && mode === 'STRICT') {
      issues.push(`Headline font (${headlineLayer.fontFamily}) differs from target (${profile.typography.bengaliFont}).`);
    }
  } else {
    issues.push('Missing primary Bengali headline layer.');
  }

  // 4. Subject Placement
  const subjectPlacement = subjectPosScore;

  // 5. Background Structure
  let backgroundStructure = Math.round(bgSim * 0.65 + splitMatch * 0.35);
  const shapeCount = doc.layers.filter((l) => l.type === 'shape').length;
  const expectedShapes = profile.spatialMap.filter(
    (s) => s.layerType === 'shape' && s.role !== 'background'
  ).length;
  if (expectedShapes > 0 && shapeCount === 0) {
    backgroundStructure = Math.max(20, backgroundStructure - 28);
    issues.push('Missing structural accent shapes defined in the reference profile.');
  }

  // 6. Visual Hierarchy
  const textLayers = doc.layers.filter((l): l is TextLayer => l.type === 'text' && !l.hidden);
  let visualHierarchy = 85;
  if (headlineLayer && textLayers.length >= 2) {
    const others = textLayers.filter((l) => l.id !== headlineLayer.id);
    const maxOther = Math.max(...others.map((o) => o.fontSize));
    const ratio = headlineLayer.fontSize / Math.max(1, maxOther);
    if (ratio >= 1.35) visualHierarchy = 96;
    else if (ratio >= 1.12) visualHierarchy = 84;
    else {
      visualHierarchy = 64;
      issues.push('Headline size contrast vs secondary text is low.');
    }
  } else if (!headlineLayer) {
    visualHierarchy = 30;
  }

  const overallScore = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        layoutSimilarity * 0.25 +
          colorSimilarity * 0.17 +
          typographyPlacement * 0.2 +
          subjectPlacement * 0.15 +
          backgroundStructure * 0.13 +
          visualHierarchy * 0.1
      )
    )
  );

  const minThreshold = mode === 'STRICT' ? 76 : 60;
  const passed = editability.passed && overallScore >= minThreshold;

  return {
    overallScore,
    passed,
    mode,
    breakdown: {
      layoutSimilarity,
      colorSimilarity,
      typographyPlacement,
      subjectPlacement,
      backgroundStructure,
      visualHierarchy,
    },
    editability,
    issues,
    validatedAt: new Date().toISOString(),
  };
}
