import type {
  ImageLayer,
  PosterDocument,
  PosterLayer,
  ShapeLayer,
  TextLayer,
} from '../../types/posterStudio.ts';
import type {
  DesignDirectionKey,
  DesignUniquenessDimensionScores,
  SiblingComparisonResult,
  TemplateUniquenessReport,
  TemplateVariantCode,
} from '../../types/newsCardStudio.ts';

export interface DesignNoveltyProfile {
  archetypeIds: string[];
  backgroundModes: string[];
  headlineZones: Array<{ cx: number; cy: number; align: string; sizeRatio: number }>;
  imageZones: Array<{ cx: number; cy: number; areaRatio: number; clipMask: string }>;
  shapeSignatures: string[];
}

export interface SiblingEntry {
  id: string;
  variantCode: TemplateVariantCode;
  designDirection: DesignDirectionKey;
  archetypeId: string;
  document: PosterDocument;
}

function getHeadline(doc: PosterDocument): TextLayer | undefined {
  const texts = doc.layers.filter((l): l is TextLayer => l.type === 'text' && !l.hidden);
  return (
    texts.find((l) => l.role === 'heading') ||
    [...texts].sort((a, b) => b.fontSize - a.fontSize)[0]
  );
}

function getPrimaryImage(doc: PosterDocument): ImageLayer | undefined {
  const imgs = doc.layers.filter((l): l is ImageLayer => l.type === 'image' && !l.hidden);
  return (
    imgs.find((l) => !/logo/i.test(l.name)) ||
    [...imgs].sort((a, b) => b.width * b.height - a.width * a.height)[0]
  );
}

function getShapes(doc: PosterDocument): ShapeLayer[] {
  return doc.layers.filter((l): l is ShapeLayer => l.type === 'shape' && !l.hidden);
}

function centerOf(layer: PosterLayer, w: number, h: number): { cx: number; cy: number; wr: number; hr: number } {
  return {
    cx: (layer.x + layer.width / 2) / Math.max(1, w),
    cy: (layer.y + layer.height / 2) / Math.max(1, h),
    wr: layer.width / Math.max(1, w),
    hr: layer.height / Math.max(1, h),
  };
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.sqrt((ax - bx) ** 2 + (ay - by) ** 2);
}

function clampPct(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

function jaccardDistance(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 0;
  let inter = 0;
  for (const item of a) {
    if (b.has(item)) inter += 1;
  }
  const union = a.size + b.size - inter;
  return union === 0 ? 0 : 1 - inter / union;
}

/**
 * Inspects already-generated sibling templates from the same reference and builds
 * a Design Novelty Profile so the generator avoids repeating existing structures.
 */
export function computeDesignNoveltyProfile(siblings: SiblingEntry[]): DesignNoveltyProfile {
  const headlineZones: DesignNoveltyProfile['headlineZones'] = [];
  const imageZones: DesignNoveltyProfile['imageZones'] = [];
  const shapeSignatures: string[] = [];
  const backgroundModes: string[] = [];

  for (const s of siblings) {
    const { width: w, height: h } = s.document;
    const hl = getHeadline(s.document);
    if (hl) {
      const c = centerOf(hl, w, h);
      headlineZones.push({
        cx: c.cx,
        cy: c.cy,
        align: hl.textAlign,
        sizeRatio: hl.fontSize / Math.max(1, Math.min(w, h)),
      });
    }
    const img = getPrimaryImage(s.document);
    if (img) {
      const c = centerOf(img, w, h);
      imageZones.push({
        cx: c.cx,
        cy: c.cy,
        areaRatio: (img.width * img.height) / Math.max(1, w * h),
        clipMask: img.clipMask || 'none',
      });
    }
    const shapeKinds = Array.from(new Set(getShapes(s.document).map((sh) => sh.shapeKind))).sort();
    shapeSignatures.push(shapeKinds.join('+'));
    backgroundModes.push(
      `${s.document.background.mode}:${s.document.background.pattern}:${Boolean(s.document.background.splitRightColor)}`
    );
  }

  return {
    archetypeIds: siblings.map((s) => s.archetypeId),
    backgroundModes,
    headlineZones,
    imageZones,
    shapeSignatures,
  };
}

/**
 * Quantitatively compares TWO sibling designs strictly on STRUCTURAL visual
 * dimensions — text-only or pure color/font-only edits score ~0% unique!
 */
export function compareSiblingDocuments(
  a: SiblingEntry,
  b: SiblingEntry
): SiblingComparisonResult {
  const docA = a.document;
  const docB = b.document;

  // 1. Layout Structure (archetype + relative headline-vs-image spatial vector)
  const hlA = getHeadline(docA);
  const hlB = getHeadline(docB);
  const imA = getPrimaryImage(docA);
  const imB = getPrimaryImage(docB);

  let layoutScore = a.archetypeId !== b.archetypeId ? 58 : 0;
  if (hlA && hlB && imA && imB) {
    const vecAx = centerOf(imA, docA.width, docA.height).cx - centerOf(hlA, docA.width, docA.height).cx;
    const vecAy = centerOf(imA, docA.width, docA.height).cy - centerOf(hlA, docA.width, docA.height).cy;
    const vecBx = centerOf(imB, docB.width, docB.height).cx - centerOf(hlB, docB.width, docB.height).cx;
    const vecBy = centerOf(imB, docB.width, docB.height).cy - centerOf(hlB, docB.width, docB.height).cy;
    layoutScore += Math.min(42, dist(vecAx, vecAy, vecBx, vecBy) * 68);
  } else if (Boolean(imA) !== Boolean(imB)) {
    layoutScore += 42;
  }
  const layoutStructure = clampPct(layoutScore);

  // 2. Image Position, Scale & Framing
  let imageScore = 0;
  if (imA && imB) {
    const ca = centerOf(imA, docA.width, docA.height);
    const cb = centerOf(imB, docB.width, docB.height);
    const cDist = dist(ca.cx, ca.cy, cb.cx, cb.cy);
    const areaDiff = Math.abs(ca.wr * ca.hr - cb.wr * cb.hr);
    const maskDiff = (imA.clipMask || 'none') !== (imB.clipMask || 'none') ? 26 : 0;
    const outlineDiff = (imA.outlineStyle || 'none') !== (imB.outlineStyle || 'none') ? 14 : 0;
    imageScore = cDist * 135 + areaDiff * 120 + maskDiff + outlineDiff;
  } else if (Boolean(imA) !== Boolean(imB)) {
    imageScore = 95;
  }
  const imagePosition = clampPct(imageScore);

  // 3. Headline Position, Alignment & Scale
  let headlineScore = 0;
  if (hlA && hlB) {
    const ca = centerOf(hlA, docA.width, docA.height);
    const cb = centerOf(hlB, docB.width, docB.height);
    const cDist = dist(ca.cx, ca.cy, cb.cx, cb.cy);
    const alignDiff = hlA.textAlign !== hlB.textAlign ? 24 : 0;
    const sizeDiff =
      Math.abs(
        hlA.fontSize / Math.max(1, Math.min(docA.width, docA.height)) -
          hlB.fontSize / Math.max(1, Math.min(docB.width, docB.height))
      ) * 700;
    const widthDiff = Math.abs(ca.wr - cb.wr) * 75;
    headlineScore = cDist * 125 + alignDiff + sizeDiff + widthDiff;
  }
  const headlinePosition = clampPct(headlineScore);

  // 4. Background Composition (mode, pattern, split, art plate asset distinctness)
  let bgScore = 0;
  if (docA.background.mode !== docB.background.mode) bgScore += 28;
  if (docA.background.pattern !== docB.background.pattern) bgScore += 22;
  if (Boolean(docA.background.splitRightColor) !== Boolean(docB.background.splitRightColor)) bgScore += 22;
  if (
    docA.background.imageUrl &&
    docB.background.imageUrl &&
    docA.background.imageUrl !== docB.background.imageUrl
  ) {
    bgScore += 42;
  } else if (Boolean(docA.background.imageUrl) !== Boolean(docB.background.imageUrl)) {
    bgScore += 36;
  }
  if (Math.abs((docA.background.vignette || 0) - (docB.background.vignette || 0)) >= 0.15) {
    bgScore += 16;
  }
  const backgroundComposition = clampPct(bgScore);

  // 5. Graphic Structure (shape kinds, counts, radii, framing lines)
  const shapesA = getShapes(docA);
  const shapesB = getShapes(docB);
  const kindsA = new Set(shapesA.map((s) => `${s.shapeKind}:${Math.round(s.rotation || 0) !== 0 ? 'rot' : 'flat'}`));
  const kindsB = new Set(shapesB.map((s) => `${s.shapeKind}:${Math.round(s.rotation || 0) !== 0 ? 'rot' : 'flat'}`));
  const kindDist = jaccardDistance(kindsA, kindsB) * 75;
  const countDiff = Math.min(28, Math.abs(shapesA.length - shapesB.length) * 9);
  const graphicStructure = clampPct(kindDist + countDiff);

  // 6. Visual Hierarchy (layer count, headline-to-other text contrast, z-order stacking)
  const textA = docA.layers.filter((l): l is TextLayer => l.type === 'text' && !l.hidden);
  const textB = docB.layers.filter((l): l is TextLayer => l.type === 'text' && !l.hidden);
  const ratioA =
    hlA && textA.length > 1
      ? hlA.fontSize / Math.max(1, Math.max(...textA.filter((t) => t.id !== hlA.id).map((t) => t.fontSize)))
      : 1;
  const ratioB =
    hlB && textB.length > 1
      ? hlB.fontSize / Math.max(1, Math.max(...textB.filter((t) => t.id !== hlB.id).map((t) => t.fontSize)))
      : 1;
  const zOrderDiff = imA && hlA && imB && hlB && imA.zIndex > hlA.zIndex !== (imB.zIndex > hlB.zIndex) ? 28 : 0;
  const textBoxDiff =
    hlA && hlB && (hlA.backgroundColor !== 'transparent') !== (hlB.backgroundColor !== 'transparent')
      ? 24
      : 0;
  const layerBalanceDiff = Math.abs(docA.layers.length - docB.layers.length) * 6;
  const visualHierarchy = clampPct(
    Math.abs(ratioA - ratioB) * 34 + zOrderDiff + textBoxDiff + layerBalanceDiff + (a.designDirection !== b.designDirection ? 18 : 0)
  );

  const dimensions: DesignUniquenessDimensionScores = {
    layoutStructure,
    imagePosition,
    headlinePosition,
    backgroundComposition,
    graphicStructure,
    visualHierarchy,
  };

  const vals = Object.values(dimensions);
  // A major dimension counts as genuinely changed when structural difference >= 50%
  const changedDimensions = vals.filter((v) => v >= 50).length;

  const uniquenessScore = clampPct(
    layoutStructure * 0.24 +
      imagePosition * 0.18 +
      headlinePosition * 0.18 +
      backgroundComposition * 0.16 +
      graphicStructure * 0.14 +
      visualHierarchy * 0.1
  );

  // Strict novelty gate: >= 4 of 6 major design dimensions must differ AND overall >= 58%
  const passed = changedDimensions >= 4 && uniquenessScore >= 58;

  return {
    siblingId: b.id,
    siblingVariant: b.variantCode,
    siblingDirection: b.designDirection,
    uniquenessScore,
    changedDimensions,
    dimensions,
    passed,
  };
}

/**
 * Validates all 5 sibling templates for a single reference against each other.
 */
export function validateReferenceUniqueness(
  siblings: SiblingEntry[]
): Map<string, TemplateUniquenessReport> {
  const reports = new Map<string, TemplateUniquenessReport>();

  for (const current of siblings) {
    const comps: SiblingComparisonResult[] = [];
    for (const other of siblings) {
      if (other.id === current.id) continue;
      comps.push(compareSiblingDocuments(current, other));
    }

    const avg = comps.length
      ? Math.round(comps.reduce((sum, c) => sum + c.uniquenessScore, 0) / comps.length)
      : 100;
    const minScore = comps.length ? Math.min(...comps.map((c) => c.uniquenessScore)) : 100;
    const minDims = comps.length ? Math.min(...comps.map((c) => c.changedDimensions)) : 6;
    const passed = comps.every((c) => c.passed);

    reports.set(current.id, {
      averageUniqueness: avg,
      minUniqueness: minScore,
      minChangedDimensions: minDims,
      passed,
      rejectedAttempts: 0,
      siblingComparisons: comps,
    });
  }

  return reports;
}
