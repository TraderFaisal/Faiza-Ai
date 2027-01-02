import type { NormalizedBox } from '../../types/autoEditor.ts';
import type { SubjectCompositingConfig } from '../../types/vfxEngine.ts';

export function createDefaultCompositingConfig(): SubjectCompositingConfig {
  return {
    enabled: true,
    provider: 'auto',
    featherRadiusPx: 6,
    edgeRefineStrength: 0.65,
    temporalSmoothing: 0.72,
    matteThreshold: 0.42,
    subjectScaleCompensation: 1.0,
    bboxPadding: 0.08,
    protectFace: true,
    multiPersonMode: 'all_people',
    fallbackBehavior: 'behind_bbox',
    lowLightBoost: true,
  };
}

export interface TemporalMaskState {
  prevMask: Float32Array | null;
  width: number;
  height: number;
  trackedBoxes: NormalizedBox[];
}

export function createTemporalMaskState(): TemporalMaskState {
  return { prevMask: null, width: 0, height: 0, trackedBoxes: [] };
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * Exponential moving average (EMA) tracking for moving speaker bounding boxes
 * so behind-subject typography never jitters between frames.
 */
export function smoothBoundingBoxes(
  prevBoxes: NormalizedBox[],
  nextBoxes: NormalizedBox[],
  smoothing: number
): NormalizedBox[] {
  const alpha = 1 - Math.max(0, Math.min(0.95, smoothing));
  if (prevBoxes.length === 0 || nextBoxes.length === 0) return nextBoxes;
  return nextBoxes.map((nb, idx) => {
    const pb = prevBoxes[idx] || prevBoxes[0];
    if (!pb) return nb;
    return {
      ...nb,
      x: pb.x + (nb.x - pb.x) * alpha,
      y: pb.y + (nb.y - pb.y) * alpha,
      w: pb.w + (nb.w - pb.w) * alpha,
      h: pb.h + (nb.h - pb.h) * alpha,
    };
  });
}

/**
 * Generates a refined foreground subject alpha mask (values 0..1) from RGBA frame
 * pixels using adaptive background border-model subtraction + skin/chroma priors
 * + elliptical face/torso priors + edge-aware feathering + hair-edge contrast
 * refinement + EMA temporal smoothing across frames.
 *
 * Works identically in browser preview AND headless CPU/no-GPU environments.
 */
export function computeSubjectForegroundMask(params: {
  rgba: Uint8ClampedArray;
  width: number;
  height: number;
  faceBoxes: NormalizedBox[];
  bodyBoxes?: NormalizedBox[];
  config: SubjectCompositingConfig;
  state?: TemporalMaskState;
}): Float32Array {
  const { rgba, width, height, config } = params;
  const n = width * height;
  const rawMask = new Float32Array(n);

  const faces = params.faceBoxes.filter((f) => f.confidence >= 0.35);
  const bodies = (params.bodyBoxes || []).filter((b) => b.confidence >= 0.3);
  const activeBoxes =
    config.multiPersonMode === 'primary_speaker' && bodies.length > 0
      ? [bodies.sort((a, b) => b.w * b.h - a.w * a.h)[0]]
      : bodies;

  const trackedFaces = params.state ? smoothBoundingBoxes(params.state.trackedBoxes, faces, config.temporalSmoothing) : faces;
  if (params.state) params.state.trackedBoxes = trackedFaces;

  // Estimate ambient background color from outer left/right/top frame borders
  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  let bgLuma = 0;
  let bgCount = 0;
  const stepX = Math.max(1, Math.floor(width / 24));
  const stepY = Math.max(1, Math.floor(height / 24));

  for (let y = 0; y < height; y += stepY) {
    for (let x = 0; x < width; x += stepX) {
      const isBorder = x < width * 0.12 || x > width * 0.88 || y < height * 0.1;
      if (!isBorder) continue;
      const idx = (y * width + x) * 4;
      const r = rgba[idx];
      const g = rgba[idx + 1];
      const b = rgba[idx + 2];
      bgR += r;
      bgG += g;
      bgB += b;
      bgLuma += 0.299 * r + 0.587 * g + 0.114 * b;
      bgCount += 1;
    }
  }
  if (bgCount > 0) {
    bgR /= bgCount;
    bgG /= bgCount;
    bgB /= bgCount;
    bgLuma /= bgCount;
  }

  // Detect low-light scenes and relax color distance threshold gracefully
  const lowLightScale = config.lowLightBoost && bgLuma < 58 ? 0.65 : 1.0;

  // Derive fallback torso/head silhouette when no vision bbox is present
  const fallbackSilhouettes: Array<{ cx: number; cy: number; rx: number; ry: number; isHead?: boolean }> = [];
  if (trackedFaces.length === 0 && activeBoxes.length === 0) {
    fallbackSilhouettes.push(
      { cx: width * 0.5, cy: height * 0.37, rx: width * 0.16, ry: height * 0.19, isHead: true },
      { cx: width * 0.5, cy: height * 0.78, rx: width * 0.34, ry: height * 0.34 }
    );
  } else {
    for (const f of trackedFaces) {
      const pad = config.bboxPadding;
      const fx = (f.x - pad * 0.35) * width;
      const fy = (f.y - pad * 0.55) * height;
      const fw = (f.w + pad * 0.7) * width;
      const fh = (f.h + pad * 0.9) * height;
      // Head/hair ellipse
      fallbackSilhouettes.push({
        cx: fx + fw * 0.5,
        cy: fy + fh * 0.45,
        rx: Math.max(8, fw * 0.58),
        ry: Math.max(8, fh * 0.62),
        isHead: true,
      });
      // Derived shoulder/torso ellipse directly beneath face
      fallbackSilhouettes.push({
        cx: fx + fw * 0.5,
        cy: fy + fh * 1.95,
        rx: Math.max(18, fw * 1.55),
        ry: Math.max(20, fh * 1.75),
      });
    }
    for (const b of activeBoxes) {
      const pad = config.bboxPadding;
      fallbackSilhouettes.push({
        cx: (b.x + b.w * 0.5) * width,
        cy: (b.y + b.h * 0.52) * height,
        rx: Math.max(12, b.w * (0.52 + pad) * width),
        ry: Math.max(14, b.h * (0.54 + pad) * height),
      });
    }
  }

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const pIdx = y * width + x;
      const o = pIdx * 4;
      const r = rgba[o];
      const g = rgba[o + 1];
      const b = rgba[o + 2];

      // 1. Geometric prior from tracked face/body silhouettes
      let prior = 0;
      let insideFaceCore = false;
      for (const s of fallbackSilhouettes) {
        const dx = (x - s.cx) / s.rx;
        const dy = (y - s.cy) / s.ry;
        const d2 = dx * dx + dy * dy;
        if (d2 < 1.35) {
          const val = clamp01(1 - (d2 - 0.52) / 0.82);
          if (val > prior) prior = val;
          if (s.isHead && d2 < 0.72) insideFaceCore = true;
        }
      }

      // 2. Adaptive background color distance
      const dr = r - bgR;
      const dg = g - bgG;
      const db = b - bgB;
      const colorDist = Math.sqrt(dr * dr + dg * dg + db * db) / (255 * 1.15);
      const bgContrast = clamp01((colorDist - 0.14 * lowLightScale) / (0.28 * lowLightScale));

      // 3. YCbCr skin-tone likelihood (helps retain hands, neck, face edges)
      const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
      const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
      const isSkin = cb >= 75 && cb <= 129 && cr >= 131 && cr <= 175 ? 1 : 0;

      // 4. Fuse signals with strong protection for inner face core
      let alpha = insideFaceCore && config.protectFace ? Math.max(0.95, prior) : prior * 0.62 + bgContrast * 0.28 + isSkin * prior * 0.25;

      // Hair-edge & fine contour contrast push near silhouette transition band
      if (alpha > 0.12 && alpha < 0.88 && config.edgeRefineStrength > 0) {
        const push = (alpha - config.matteThreshold) * (1 + config.edgeRefineStrength * 1.8) + 0.5;
        alpha = alpha * (1 - config.edgeRefineStrength * 0.45) + clamp01(push) * (config.edgeRefineStrength * 0.45);
      }

      rawMask[pIdx] = clamp01(alpha);
    }
  }

  // Soft box-blur feathering for natural hair/shoulder alpha falloff
  const rad = Math.max(0, Math.min(8, Math.round(config.featherRadiusPx * 0.45)));
  let feathered = rawMask;
  if (rad > 0) {
    feathered = new Float32Array(n);
    const tmp = new Float32Array(n);
    // Horizontal pass
    for (let y = 0; y < height; y += 1) {
      const row = y * width;
      for (let x = 0; x < width; x += 1) {
        let sum = 0;
        let cnt = 0;
        for (let k = -rad; k <= rad; k += 1) {
          const nx = x + k;
          if (nx >= 0 && nx < width) {
            sum += rawMask[row + nx];
            cnt += 1;
          }
        }
        tmp[row + x] = sum / cnt;
      }
    }
    // Vertical pass
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        let sum = 0;
        let cnt = 0;
        for (let k = -rad; k <= rad; k += 1) {
          const ny = y + k;
          if (ny >= 0 && ny < height) {
            sum += tmp[ny * width + x];
            cnt += 1;
          }
        }
        feathered[y * width + x] = sum / cnt;
      }
    }
  }

  // EMA temporal smoothing across video frames to prevent edge flicker
  const state = params.state;
  if (state && config.temporalSmoothing > 0.01) {
    const tSmooth = Math.max(0, Math.min(0.92, config.temporalSmoothing));
    if (state.prevMask && state.width === width && state.height === height) {
      for (let i = 0; i < n; i += 1) {
        feathered[i] = state.prevMask[i] * tSmooth + feathered[i] * (1 - tSmooth);
      }
    }
    state.prevMask = new Float32Array(feathered);
    state.width = width;
    state.height = height;
  }

  return feathered;
}

/**
 * Composites (1) Background frame, (2) Behind-subject VFX layer RGBA,
 * and (3) Refined foreground subject layer above the typography.
 */
export function compositeBehindSubjectFrame(params: {
  baseRgba: Uint8ClampedArray;
  vfxRgba: Uint8ClampedArray;
  subjectMask: Float32Array;
  outRgba: Uint8ClampedArray;
  vfxOpacity?: number;
}): void {
  const { baseRgba, vfxRgba, subjectMask, outRgba } = params;
  const vfxOp = Math.max(0, Math.min(1, params.vfxOpacity ?? 1));
  const pixelCount = subjectMask.length;
  for (let i = 0; i < pixelCount; i += 1) {
    const o = i * 4;
    const va = (vfxRgba[o + 3] / 255) * vfxOp;
    if (va <= 0.004) {
      outRgba[o] = baseRgba[o];
      outRgba[o + 1] = baseRgba[o + 1];
      outRgba[o + 2] = baseRgba[o + 2];
      outRgba[o + 3] = 255;
      continue;
    }
    // Text is visible only through background gap (1 - subjectMask)
    const effectiveVfxAlpha = va * (1 - subjectMask[i]);
    const inv = 1 - effectiveVfxAlpha;
    outRgba[o] = Math.round(baseRgba[o] * inv + vfxRgba[o] * effectiveVfxAlpha);
    outRgba[o + 1] = Math.round(baseRgba[o + 1] * inv + vfxRgba[o + 1] * effectiveVfxAlpha);
    outRgba[o + 2] = Math.round(baseRgba[o + 2] * inv + vfxRgba[o + 2] * effectiveVfxAlpha);
    outRgba[o + 3] = 255;
  }
}

/**
 * Converts a normalized Float32 alpha mask into grayscale PNG-ready RGBA buffer
 * (used for visualizing the matte or piping into FFmpeg alphamerge).
 */
export function maskToGrayscaleRgba(mask: Float32Array): Uint8ClampedArray {
  const out = new Uint8ClampedArray(mask.length * 4);
  for (let i = 0; i < mask.length; i += 1) {
    const v = Math.round(clamp01(mask[i]) * 255);
    const o = i * 4;
    out[o] = v;
    out[o + 1] = v;
    out[o + 2] = v;
    out[o + 3] = 255;
  }
  return out;
}
