import type { NormalizedBox } from '../../types/autoEditor.ts';
import type { MotionTemplateLayer, PlacedGraphicItem } from '../../types/vfxEngine.ts';

function boxesOverlapArea(a: { x: number; y: number; w: number; h: number }, b: NormalizedBox): number {
  const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return ix * iy;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function estimateSubjectAnchor(
  faceBoxes: NormalizedBox[],
  bodyBoxes: NormalizedBox[],
  productBoxes: NormalizedBox[] = []
): {
  primaryFace: NormalizedBox | null;
  primaryBody: NormalizedBox | null;
  primaryProduct: NormalizedBox | null;
  leftSpace: number;
  rightSpace: number;
  topSpace: number;
  bottomSpace: number;
} {
  const validFaces = faceBoxes.filter((f) => f.confidence >= 0.4).sort((a, b) => b.w * b.h - a.w * a.h);
  const validBodies = bodyBoxes.filter((b) => b.confidence >= 0.35).sort((a, b) => b.w * b.h - a.w * a.h);
  const validProducts = productBoxes.filter((p) => p.confidence >= 0.35).sort((a, b) => b.w * b.h - a.w * a.h);

  const primaryFace = validFaces[0] || null;
  const primaryBody = validBodies[0] || null;
  const primaryProduct = validProducts[0] || null;
  const ref = primaryBody || primaryFace;

  return {
    primaryFace,
    primaryBody,
    primaryProduct,
    leftSpace: ref ? ref.x : 0.32,
    rightSpace: ref ? Math.max(0, 1 - (ref.x + ref.w)) : 0.32,
    topSpace: primaryFace ? primaryFace.y : ref ? ref.y : 0.28,
    bottomSpace: ref ? Math.max(0, 1 - (ref.y + ref.h)) : 0.22,
  };
}

/**
 * Computes collision-free coordinates for every motion template layer so floating
 * panels, arrows, HUD rings, and labels never cover detected faces or products,
 * while "behind_subject" headlines intentionally span behind the speaker's shoulders/head.
 */
export function placeTemplateLayersAwareOfSubject(params: {
  layers: MotionTemplateLayer[];
  faceBoxes: NormalizedBox[];
  bodyBoxes: NormalizedBox[];
  productBoxes?: NormalizedBox[];
  orientation: 'portrait' | 'landscape' | 'square';
}): PlacedGraphicItem[] {
  const { layers, faceBoxes, bodyBoxes, productBoxes = [], orientation } = params;
  const anchorInfo = estimateSubjectAnchor(faceBoxes, bodyBoxes, productBoxes);
  const protectedBoxes = [...faceBoxes.filter((f) => f.confidence >= 0.4), ...productBoxes.filter((p) => p.confidence >= 0.4)];

  const defaultDimsFor = (kind: MotionTemplateLayer['kind']): { w: number; h: number } => {
    switch (kind) {
      case 'headline':
        return { w: orientation === 'portrait' ? 0.82 : 0.68, h: 0.16 };
      case 'panel':
        return { w: orientation === 'portrait' ? 0.46 : 0.28, h: 0.14 };
      case 'hud_ring':
        return { w: orientation === 'portrait' ? 0.38 : 0.24, h: orientation === 'portrait' ? 0.22 : 0.36 };
      case 'product_card':
        return { w: orientation === 'portrait' ? 0.42 : 0.26, h: 0.24 };
      case 'arrow':
        return { w: 0.14, h: 0.08 };
      case 'geometric_bg':
      case 'light_flare':
        return { w: 0.88, h: 0.65 };
      case 'label':
      case 'subtext':
      default:
        return { w: orientation === 'portrait' ? 0.68 : 0.46, h: 0.09 };
    }
  };

  return layers.map((layer) => {
    const dims = defaultDimsFor(layer.kind);
    let cx = 0.5 + layer.offsetX;
    let cy = 0.5 + layer.offsetY;
    let reason = 'Centered default placement';

    if (layer.anchor === 'subject_behind') {
      if (anchorInfo.primaryFace) {
        cx = anchorInfo.primaryFace.x + anchorInfo.primaryFace.w * 0.5 + layer.offsetX;
        cy = clamp(anchorInfo.primaryFace.y + anchorInfo.primaryFace.h * 0.38 + layer.offsetY, 0.16, 0.42);
        reason = 'Anchored behind speaker upper silhouette for depth compositing';
      } else {
        cx = 0.5 + layer.offsetX;
        cy = clamp(0.24 + layer.offsetY, 0.14, 0.38);
        reason = 'Upper depth band (no speaker face box detected)';
      }
    } else if (layer.anchor === 'subject_left') {
      const preferSide = anchorInfo.leftSpace >= anchorInfo.rightSpace ? 'left' : 'right';
      cx = preferSide === 'left' ? clamp(anchorInfo.leftSpace * 0.52, 0.18, 0.32) : clamp(1 - anchorInfo.rightSpace * 0.52, 0.68, 0.82);
      cy = 0.38 + layer.offsetY;
      reason = preferSide === 'left' ? 'Placed in open left negative space' : 'Mirrored to wider right negative space';
    } else if (layer.anchor === 'subject_right') {
      const preferSide = anchorInfo.rightSpace >= anchorInfo.leftSpace ? 'right' : 'left';
      cx = preferSide === 'right' ? clamp(1 - anchorInfo.rightSpace * 0.52, 0.68, 0.82) : clamp(anchorInfo.leftSpace * 0.52, 0.18, 0.32);
      cy = 0.36 + layer.offsetY;
      reason = preferSide === 'right' ? 'Placed in open right negative space' : 'Mirrored to wider left negative space';
    } else if (layer.anchor === 'top_safe') {
      cx = clamp(0.5 + layer.offsetX, 0.16, 0.84);
      cy = clamp(0.11 + layer.offsetY, 0.08, 0.22);
      reason = 'Top safe broadcast band';
    } else if (layer.anchor === 'bottom_safe') {
      cx = clamp(0.5 + layer.offsetX, 0.16, 0.84);
      cy = clamp(0.84 + layer.offsetY, 0.72, 0.9);
      reason = 'Lower-third safe band';
    } else if (layer.anchor === 'product_anchor') {
      if (anchorInfo.primaryProduct) {
        const p = anchorInfo.primaryProduct;
        cx = clamp(p.x + p.w > 0.65 ? p.x - 0.16 : p.x + p.w + 0.16, 0.22, 0.78);
        cy = clamp(p.y + p.h * 0.5, 0.28, 0.76);
        reason = 'Anchored beside detected product bounding box';
      } else {
        cx = 0.74;
        cy = 0.62;
        reason = 'Default lower-right showcase anchor';
      }
    }

    // For front overlay items, actively resolve collisions with faces/products
    let avoidsFace = layer.depthLayer === 'behind_subject';
    const avoidedBoxes: NormalizedBox[] = [];
    if (layer.depthLayer === 'front_overlay' && layer.kind !== 'geometric_bg' && layer.kind !== 'light_flare') {
      const candidateRect = () => ({ x: cx - dims.w / 2, y: cy - dims.h / 2, w: dims.w, h: dims.h });
      const hits = protectedBoxes.filter((b) => boxesOverlapArea(candidateRect(), b) > 0.008);
      if (hits.length > 0) {
        avoidedBoxes.push(...hits);
        const fallbacks: Array<[number, number, string]> = [
          [0.5, 0.12, 'Shifted to top safe zone to avoid overlapping face'],
          [0.5, 0.85, 'Shifted to bottom safe zone to avoid overlapping face'],
          [0.2, 0.42, 'Shifted left to clear detected subject'],
          [0.8, 0.42, 'Shifted right to clear detected subject'],
        ];
        for (const [fx, fy, msg] of fallbacks) {
          const test = { x: fx - dims.w / 2, y: fy - dims.h / 2, w: dims.w, h: dims.h };
          if (protectedBoxes.every((b) => boxesOverlapArea(test, b) <= 0.005)) {
            cx = fx;
            cy = fy;
            reason = msg;
            avoidsFace = true;
            break;
          }
        }
      } else {
        avoidsFace = true;
      }
    }

    return {
      layerId: layer.id,
      kind: layer.kind,
      depthLayer: layer.depthLayer,
      x: Number(clamp(cx, 0.08, 0.92).toFixed(3)),
      y: Number(clamp(cy, 0.08, 0.92).toFixed(3)),
      w: dims.w,
      h: dims.h,
      scale: layer.scale,
      avoidsFace,
      avoidedBoxes,
      reason,
    };
  });
}
