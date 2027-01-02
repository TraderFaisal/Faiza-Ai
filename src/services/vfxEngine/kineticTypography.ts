import type { AutoEditorWordTiming } from '../../types/autoEditor.ts';
import type { KineticAnimationId, VfxEasingId } from '../../types/vfxEngine.ts';
import { splitGraphemeClusters } from './typographyStyles.ts';

export const KINETIC_ANIMATION_LIST: Array<{
  id: KineticAnimationId;
  label: string;
  description: string;
}> = [
  { id: 'word_by_word', label: 'Word by Word', description: 'Reveals each word synced to word timestamps or pacing.' },
  { id: 'char_by_char', label: 'Character Reveal', description: 'Grapheme-safe reveal preserving Bengali conjuncts.' },
  { id: 'pop_in', label: 'Pop In', description: 'Snappy overshooting scale entrance.' },
  { id: 'bounce', label: 'Bounce', description: 'Springy vertical bounce settling softly.' },
  { id: 'slide', label: 'Slide', description: 'Directional horizontal sweep with slight motion lean.' },
  { id: 'scale', label: 'Scale', description: 'Smooth optical grow-in from compact core.' },
  { id: 'rotation', label: 'Rotation', description: 'Angled Z-tilt settling into clean alignment.' },
  { id: 'flip_3d', label: '3D Flip', description: 'Perspective X-axis flip into frame.' },
  { id: 'depth_reveal', label: 'Depth Reveal', description: 'Emerges out of Z-depth with growing clarity.' },
  { id: 'blur_to_sharp', label: 'Blur to Sharp', description: 'Focus-pull from soft blur to crisp vector edge.' },
  { id: 'mask_reveal', label: 'Mask Reveal', description: 'Clean editorial horizontal clip wipe.' },
  { id: 'gradient_anim', label: 'Gradient Wave', description: 'Sweeping specular color band across text.' },
  { id: 'glitch', label: 'Glitch', description: 'Controlled horizontal slice jitter settling cleanly.' },
  { id: 'elastic', label: 'Elastic', description: 'High-energy elastic overshoot settling smoothly.' },
];

export const EASING_LIST: Array<{ id: VfxEasingId; label: string }> = [
  { id: 'linear', label: 'Linear' },
  { id: 'ease_out_cubic', label: 'Ease Out Cubic' },
  { id: 'ease_in_out_quart', label: 'Ease In-Out Quart' },
  { id: 'spring', label: 'Spring' },
  { id: 'elastic_out', label: 'Elastic Out' },
  { id: 'bounce_out', label: 'Bounce Out' },
  { id: 'cinematic_slow', label: 'Cinematic Slow' },
  { id: 'snap_fast', label: 'Snap Fast' },
  { id: 'custom_bezier', label: 'Custom Bezier' },
];

function clamp01(t: number): number {
  return Math.max(0, Math.min(1, Number.isFinite(t) ? t : 0));
}

function solveCubicBezier(t: number, p1x: number, p1y: number, p2x: number, p2y: number): number {
  const x = clamp01(t);
  const sampleX = (u: number) => 3 * (1 - u) * (1 - u) * u * p1x + 3 * (1 - u) * u * u * p2x + u * u * u;
  const sampleY = (u: number) => 3 * (1 - u) * (1 - u) * u * p1y + 3 * (1 - u) * u * u * p2y + u * u * u;
  let lo = 0;
  let hi = 1;
  let u = x;
  for (let i = 0; i < 12; i += 1) {
    const sx = sampleX(u);
    if (Math.abs(sx - x) < 0.0005) break;
    if (sx < x) lo = u;
    else hi = u;
    u = (lo + hi) * 0.5;
  }
  return sampleY(u);
}

export function evaluateEasing(
  easing: VfxEasingId,
  rawT: number,
  customBezier: [number, number, number, number] = [0.22, 1, 0.36, 1]
): number {
  const t = clamp01(rawT);
  switch (easing) {
    case 'linear':
      return t;
    case 'ease_out_cubic':
      return 1 - Math.pow(1 - t, 3);
    case 'ease_in_out_quart':
      return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
    case 'spring': {
      const c = 1.70158;
      return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
    }
    case 'elastic_out': {
      if (t === 0 || t === 1) return t;
      const c4 = (2 * Math.PI) / 3;
      return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
    }
    case 'bounce_out': {
      const n1 = 7.5625;
      const d1 = 2.75;
      if (t < 1 / d1) return n1 * t * t;
      if (t < 2 / d1) {
        const u = t - 1.5 / d1;
        return n1 * u * u + 0.75;
      }
      if (t < 2.5 / d1) {
        const u = t - 2.25 / d1;
        return n1 * u * u + 0.9375;
      }
      const u = t - 2.625 / d1;
      return n1 * u * u + 0.984375;
    }
    case 'cinematic_slow':
      return solveCubicBezier(t, 0.16, 0.84, 0.44, 1);
    case 'snap_fast':
      return solveCubicBezier(t, 0.08, 0.96, 0.24, 1);
    case 'custom_bezier':
      return solveCubicBezier(t, customBezier[0], customBezier[1], customBezier[2], customBezier[3]);
    default:
      return 1 - Math.pow(1 - t, 3);
  }
}

export interface KineticFrameState {
  visibleText: string;
  activeWordIndex: number;
  progressIn: number; // 0..1
  opacity: number;
  scaleX: number;
  scaleY: number;
  translateX: number; // normalized fraction of viewport width
  translateY: number; // normalized fraction of viewport height
  translateZ: number; // Three.js units
  rotXDeg: number;
  rotYDeg: number;
  rotZDeg: number;
  blurPx: number;
  clipRevealPct: number; // 0..100
  gradientPhase: number; // 0..1
  glitchShiftX: number;
}

export function evaluateKineticFrame(params: {
  text: string;
  animation: KineticAnimationId;
  easing: VfxEasingId;
  customBezier?: [number, number, number, number];
  localTimeSec: number;
  durationSec: number;
  wordTimings?: AutoEditorWordTiming[] | null;
  baseStartSec?: number;
}): KineticFrameState {
  const { text, animation, easing, customBezier, durationSec } = params;
  const dur = Math.max(0.4, durationSec);
  const tLocal = params.localTimeSec;
  const inDur = Math.min(0.85, Math.max(0.25, dur * 0.28));
  const outDur = Math.min(0.5, Math.max(0.18, dur * 0.16));

  const rawIn = clamp01(tLocal / inDur);
  const rawOut = tLocal > dur - outDur ? clamp01((dur - tLocal) / outDur) : 1;
  const eased = evaluateEasing(easing, rawIn, customBezier);
  const inv = 1 - eased;

  const base: KineticFrameState = {
    visibleText: text,
    activeWordIndex: -1,
    progressIn: eased,
    opacity: clamp01(tLocal < 0 || tLocal > dur ? 0 : Math.min(1, rawIn * 1.4) * rawOut),
    scaleX: 1,
    scaleY: 1,
    translateX: 0,
    translateY: 0,
    translateZ: 0,
    rotXDeg: 0,
    rotYDeg: 0,
    rotZDeg: 0,
    blurPx: 0,
    clipRevealPct: 100,
    gradientPhase: clamp01((tLocal % 2.4) / 2.4),
    glitchShiftX: 0,
  };

  if (tLocal < 0 || tLocal > dur) {
    return { ...base, opacity: 0, visibleText: '' };
  }

  switch (animation) {
    case 'word_by_word': {
      const words = text.trim().split(/\s+/).filter(Boolean);
      const timings = params.wordTimings;
      if (timings && timings.length > 0) {
        const absT = (params.baseStartSec || 0) + tLocal;
        let activeIdx = -1;
        for (let i = 0; i < timings.length; i += 1) {
          if (absT >= timings[i].startSec) activeIdx = i;
        }
        const shown = timings.slice(0, Math.max(1, activeIdx + 1)).map((w) => w.word);
        base.visibleText = shown.join(' ');
        base.activeWordIndex = Math.max(0, activeIdx);
      } else {
        const count = Math.max(1, Math.min(words.length, Math.ceil(clamp01(tLocal / Math.max(0.4, dur * 0.65)) * words.length)));
        base.visibleText = words.slice(0, count).join(' ');
        base.activeWordIndex = count - 1;
      }
      base.opacity = rawOut;
      base.translateY = 0.015 * (1 - clamp01((tLocal * 5) % 1));
      break;
    }
    case 'char_by_char': {
      const clusters = splitGraphemeClusters(text);
      const count = Math.max(1, Math.min(clusters.length, Math.ceil(clamp01(tLocal / Math.max(0.4, dur * 0.6)) * clusters.length)));
      base.visibleText = clusters.slice(0, count).join('');
      base.opacity = rawOut;
      break;
    }
    case 'pop_in':
      base.scaleX = Math.max(0.01, 0.55 + 0.45 * eased);
      base.scaleY = Math.max(0.01, 0.55 + 0.45 * eased);
      break;
    case 'bounce':
      base.translateY = -0.14 * (1 - evaluateEasing('bounce_out', rawIn, customBezier));
      base.scaleX = 0.92 + 0.08 * eased;
      base.scaleY = 0.92 + 0.08 * eased;
      break;
    case 'slide':
      base.translateX = -0.26 * inv;
      base.rotZDeg = -3 * inv;
      break;
    case 'scale':
      base.scaleX = Math.max(0.05, 0.3 + 0.7 * eased);
      base.scaleY = Math.max(0.05, 0.3 + 0.7 * eased);
      break;
    case 'rotation':
      base.rotZDeg = 18 * inv;
      base.scaleX = 0.78 + 0.22 * eased;
      base.scaleY = 0.78 + 0.22 * eased;
      break;
    case 'flip_3d':
      base.rotXDeg = 82 * inv;
      base.translateZ = -0.8 * inv;
      break;
    case 'depth_reveal':
      base.translateZ = -2.4 * inv;
      base.scaleX = 0.72 + 0.28 * eased;
      base.scaleY = 0.72 + 0.28 * eased;
      base.blurPx = Math.max(0, 8 * inv);
      break;
    case 'blur_to_sharp':
      base.blurPx = Math.max(0, 14 * inv);
      base.scaleX = 1.08 - 0.08 * eased;
      base.scaleY = 1.08 - 0.08 * eased;
      break;
    case 'mask_reveal':
      base.clipRevealPct = Math.round(clamp01(eased) * 100);
      base.opacity = rawOut;
      break;
    case 'gradient_anim':
      base.gradientPhase = (tLocal * 0.65) % 1;
      base.scaleX = 0.96 + 0.04 * eased;
      base.scaleY = 0.96 + 0.04 * eased;
      break;
    case 'glitch': {
      const settling = 1 - clamp01(tLocal / Math.max(0.35, inDur));
      const jitter = Math.sin(tLocal * 68) * Math.cos(tLocal * 41);
      base.glitchShiftX = settling > 0.05 ? jitter * 0.038 * settling : 0;
      base.translateX = base.glitchShiftX;
      base.opacity = settling > 0.2 ? (jitter > -0.6 ? 0.95 : 0.45) : rawOut;
      break;
    }
    case 'elastic': {
      const el = evaluateEasing('elastic_out', rawIn, customBezier);
      base.scaleX = Math.max(0.1, 0.4 + 0.6 * el);
      base.scaleY = Math.max(0.1, 0.4 + 0.6 * el);
      break;
    }
  }
  return base;
}
