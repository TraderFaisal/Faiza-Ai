import type { ProductAnimationConfig } from '../../types/vfxEngine.ts';
import { evaluateEasing } from './kineticTypography.ts';

export function createDefaultProductAnimation(): ProductAnimationConfig {
  return {
    enabled: false,
    imageDataUrl: null,
    productAssetId: null,
    productName: 'Signature Product',
    priceText: '৳ 2,490',
    promoText: 'LIMITED LAUNCH',
    backgroundRemoval: true,
    cutoutTolerance: 0.2,
    floatAmplitude: 0.02,
    floatSpeedHz: 0.65,
    rotationYDeg: 14,
    rotationSpeed: 0.45,
    scaleFrom: 0.72,
    scaleTo: 1.0,
    shadowEnabled: true,
    reflectionEnabled: true,
    reflectionOpacity: 0.28,
    posX: 0.74,
    posY: 0.56,
    accentColor: '#F5C953',
    startSec: 0.4,
    durationSec: 4.0,
  };
}

export interface ProductMotionPose {
  opacity: number;
  offsetYNorm: number;
  scale: number;
  rotYDeg: number;
  shadowScale: number;
  shadowOpacity: number;
}

export function evaluateProductPose(config: ProductAnimationConfig, localTimeSec: number): ProductMotionPose {
  if (!config.enabled || localTimeSec < 0 || localTimeSec > config.durationSec) {
    return { opacity: 0, offsetYNorm: 0, scale: config.scaleFrom, rotYDeg: 0, shadowScale: 0.6, shadowOpacity: 0 };
  }
  const inDur = Math.min(0.65, Math.max(0.25, config.durationSec * 0.22));
  const outDur = Math.min(0.45, Math.max(0.2, config.durationSec * 0.14));
  const rawIn = Math.max(0, Math.min(1, localTimeSec / inDur));
  const rawOut = localTimeSec > config.durationSec - outDur ? Math.max(0, (config.durationSec - localTimeSec) / outDur) : 1;
  const easedIn = evaluateEasing('spring', rawIn);
  const floatWave = Math.sin(localTimeSec * Math.PI * 2 * config.floatSpeedHz);
  const rotWave = Math.sin(localTimeSec * Math.PI * 2 * Math.max(0.08, config.rotationSpeed * 0.35));

  return {
    opacity: Math.max(0, Math.min(1, rawIn * 1.4)) * Math.max(0, Math.min(1, rawOut)),
    offsetYNorm: floatWave * config.floatAmplitude,
    scale: config.scaleFrom + (config.scaleTo - config.scaleFrom) * easedIn,
    rotYDeg: rotWave * config.rotationYDeg,
    shadowScale: 1 - floatWave * 0.14,
    shadowOpacity: config.shadowEnabled ? 0.42 - floatWave * 0.08 : 0,
  };
}

/**
 * Removes uniform studio/solid backgrounds from an uploaded product image via
 * edge-sampled color distance matting and soft alpha feathering (zero external deps).
 */
export function removeSolidProductBackground(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  tolerance = 0.2
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(rgba);
  // Sample 4 corners to estimate studio backdrop color
  const samples = [
    0,
    (width - 1) * 4,
    (height - 1) * width * 4,
    ((height - 1) * width + (width - 1)) * 4,
  ];
  let br = 0;
  let bg = 0;
  let bb = 0;
  for (const s of samples) {
    br += rgba[s];
    bg += rgba[s + 1];
    bb += rgba[s + 2];
  }
  br /= samples.length;
  bg /= samples.length;
  bb /= samples.length;

  const low = Math.max(0.03, tolerance * 0.6) * 255;
  const high = Math.max(low + 10, tolerance * 1.45 * 255);
  const span = high - low;

  for (let i = 0; i < width * height; i += 1) {
    const o = i * 4;
    const dr = out[o] - br;
    const dg = out[o + 1] - bg;
    const db = out[o + 2] - bb;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);
    if (dist <= low) {
      out[o + 3] = 0;
    } else if (dist < high) {
      const feather = (dist - low) / span;
      out[o + 3] = Math.round(out[o + 3] * feather);
    }
  }
  return out;
}
