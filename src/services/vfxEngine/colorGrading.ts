import type { ColorGradePresetId, ColorGradingControls } from '../../types/vfxEngine.ts';

export interface ColorGradePresetDefinition {
  id: ColorGradePresetId;
  label: string;
  swatch: [string, string];
  mood: string;
  controls: Omit<ColorGradingControls, 'preset' | 'intensity' | 'skinToneProtection'>;
}

export const COLOR_GRADE_PRESETS: Record<ColorGradePresetId, ColorGradePresetDefinition> = {
  none: {
    id: 'none',
    label: 'Neutral',
    swatch: ['#64748B', '#94A3B8'],
    mood: 'Untouched source color.',
    controls: { exposure: 0, contrast: 0, saturation: 0, temperature: 0, tint: 0, highlights: 0, shadows: 0, whites: 0, blacks: 0, vibrance: 0, sharpness: 0, vignette: 0 },
  },
  royal: {
    id: 'royal',
    label: 'Royal',
    swatch: ['#1E3A8A', '#D4AF37'],
    mood: 'Deep navy shadows with warm gold highlights.',
    controls: { exposure: 0.05, contrast: 18, saturation: 8, temperature: 12, tint: -4, highlights: 14, shadows: -12, whites: 6, blacks: -10, vibrance: 14, sharpness: 18, vignette: 24 },
  },
  pulse: {
    id: 'pulse',
    label: 'Pulse',
    swatch: ['#EF4444', '#1E293B'],
    mood: 'Punchy high-energy social contrast.',
    controls: { exposure: 0.08, contrast: 24, saturation: 18, temperature: 6, tint: 4, highlights: 8, shadows: -8, whites: 10, blacks: -12, vibrance: 20, sharpness: 24, vignette: 18 },
  },
  fresh: {
    id: 'fresh',
    label: 'Fresh',
    swatch: ['#34D399', '#E0F2FE'],
    mood: 'Airy clean daylight with lifted shadows.',
    controls: { exposure: 0.18, contrast: 6, saturation: 10, temperature: -6, tint: -4, highlights: -8, shadows: 18, whites: 10, blacks: 4, vibrance: 16, sharpness: 14, vignette: 0 },
  },
  prime: {
    id: 'prime',
    label: 'Prime',
    swatch: ['#0F172A', '#38BDF8'],
    mood: 'Balanced commercial clarity protecting skin.',
    controls: { exposure: 0.06, contrast: 14, saturation: 6, temperature: 2, tint: 0, highlights: -4, shadows: 8, whites: 6, blacks: -6, vibrance: 12, sharpness: 26, vignette: 12 },
  },
  classic: {
    id: 'classic',
    label: 'Classic',
    swatch: ['#78350F', '#FDE68A'],
    mood: 'Warm Kodak-style filmic balance.',
    controls: { exposure: 0.04, contrast: 12, saturation: -4, temperature: 16, tint: -2, highlights: -10, shadows: 10, whites: -4, blacks: 8, vibrance: 8, sharpness: 10, vignette: 22 },
  },
  crystal: {
    id: 'crystal',
    label: 'Crystal',
    swatch: ['#E2E8F0', '#0EA5E9'],
    mood: 'Ultra-crisp cool studio polish.',
    controls: { exposure: 0.14, contrast: 16, saturation: 4, temperature: -16, tint: -2, highlights: 12, shadows: 6, whites: 14, blacks: -4, vibrance: 10, sharpness: 34, vignette: 6 },
  },
  glow: {
    id: 'glow',
    label: 'Glow',
    swatch: ['#FBBF24', '#F472B6'],
    mood: 'Soft golden-hour warmth with gentle shadows.',
    controls: { exposure: 0.15, contrast: 4, saturation: 12, temperature: 22, tint: 6, highlights: 16, shadows: 16, whites: 8, blacks: 2, vibrance: 18, sharpness: 4, vignette: 14 },
  },
  volt: {
    id: 'volt',
    label: 'Volt',
    swatch: ['#06B6D4', '#A855F7'],
    mood: 'Electric tech cyan-violet punch.',
    controls: { exposure: 0.02, contrast: 22, saturation: 20, temperature: -14, tint: 12, highlights: 10, shadows: -10, whites: 12, blacks: -14, vibrance: 22, sharpness: 28, vignette: 20 },
  },
  lime: {
    id: 'lime',
    label: 'Lime',
    swatch: ['#84CC16', '#064E3B'],
    mood: 'Fresh editorial greens with natural skin guard.',
    controls: { exposure: 0.1, contrast: 10, saturation: 12, temperature: -4, tint: -16, highlights: 4, shadows: 10, whites: 6, blacks: -2, vibrance: 18, sharpness: 16, vignette: 8 },
  },
  cocoa: {
    id: 'cocoa',
    label: 'Cocoa',
    swatch: ['#5C3A21', '#D6B89C'],
    mood: 'Rich warm espresso shadows for luxury products.',
    controls: { exposure: -0.04, contrast: 16, saturation: -6, temperature: 24, tint: 2, highlights: -6, shadows: -8, whites: -2, blacks: 10, vibrance: 6, sharpness: 18, vignette: 28 },
  },
  mint: {
    id: 'mint',
    label: 'Mint',
    swatch: ['#2DD4BF', '#0F172A'],
    mood: 'Cool pastel teal highlights with calm midtones.',
    controls: { exposure: 0.1, contrast: 6, saturation: 4, temperature: -18, tint: -10, highlights: 2, shadows: 12, whites: 6, blacks: 2, vibrance: 14, sharpness: 12, vignette: 10 },
  },
  berry: {
    id: 'berry',
    label: 'Berry',
    swatch: ['#BE123C', '#581C87'],
    mood: 'Subtle magenta-rose cinematic tint.',
    controls: { exposure: 0.04, contrast: 16, saturation: 10, temperature: 4, tint: 18, highlights: 8, shadows: -6, whites: 4, blacks: -6, vibrance: 16, sharpness: 16, vignette: 20 },
  },
  sky: {
    id: 'sky',
    label: 'Sky',
    swatch: ['#38BDF8', '#1D4ED8'],
    mood: 'Crisp blue skies and clean neutral highlights.',
    controls: { exposure: 0.12, contrast: 10, saturation: 8, temperature: -22, tint: 2, highlights: 6, shadows: 8, whites: 8, blacks: -2, vibrance: 18, sharpness: 18, vignette: 8 },
  },
  grape: {
    id: 'grape',
    label: 'Grape',
    swatch: ['#7C3AED', '#1E1B4B'],
    mood: 'Moody violet shadows with soft highlight roll-off.',
    controls: { exposure: 0.0, contrast: 18, saturation: 8, temperature: -8, tint: 20, highlights: -4, shadows: -12, whites: 2, blacks: -8, vibrance: 14, sharpness: 16, vignette: 24 },
  },
};

export const COLOR_GRADE_PRESET_LIST: ColorGradePresetDefinition[] = Object.values(COLOR_GRADE_PRESETS);

export function createDefaultColorGrading(): ColorGradingControls {
  return {
    preset: 'none',
    exposure: 0,
    contrast: 0,
    saturation: 0,
    temperature: 0,
    tint: 0,
    highlights: 0,
    shadows: 0,
    whites: 0,
    blacks: 0,
    vibrance: 0,
    sharpness: 0,
    vignette: 0,
    skinToneProtection: true,
    intensity: 0.75,
  };
}

export function applyColorPreset(
  presetId: ColorGradePresetId,
  intensity = 0.75,
  skinToneProtection = true
): ColorGradingControls {
  const def = COLOR_GRADE_PRESETS[presetId] || COLOR_GRADE_PRESETS.none;
  return {
    preset: presetId,
    ...def.controls,
    intensity: Math.max(0, Math.min(1, intensity)),
    skinToneProtection,
  };
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Number.isFinite(n) ? n : 0));
}

/**
 * Computes a fast, live CSS filter string matching the grading controls for
 * responsive real-time preview without stalling software WebGL.
 */
export function buildCssPreviewFilter(g: ColorGradingControls): string {
  const k = clamp(g.intensity ?? 1, 0, 1);
  if (k <= 0.01) return 'none';
  const skinGuard = g.skinToneProtection ? 0.78 : 1.0;

  const brightness = Math.pow(2, clamp(g.exposure, -2, 2) * k * 0.65) + ((g.highlights + g.shadows * 0.6 + g.whites * 0.4) / 500) * k;
  const contrast = 1 + ((g.contrast + g.whites * 0.25 - g.blacks * 0.3) / 160) * k;
  const sat = 1 + ((g.saturation + g.vibrance * 0.55) / 130) * k * skinGuard;
  const sepia = clamp(g.temperature, 0, 100) * 0.0028 * k;
  const hueRotate = (clamp(g.tint, -100, 100) * 0.14 + Math.min(0, g.temperature) * 0.08) * k * skinGuard;

  const parts = [
    `brightness(${Math.max(0.45, Math.min(1.8, brightness)).toFixed(3)})`,
    `contrast(${Math.max(0.55, Math.min(1.65, contrast)).toFixed(3)})`,
    `saturate(${Math.max(0, Math.min(2.1, sat)).toFixed(3)})`,
  ];
  if (sepia > 0.005) parts.push(`sepia(${sepia.toFixed(3)})`);
  if (Math.abs(hueRotate) > 0.2) parts.push(`hue-rotate(${hueRotate.toFixed(1)}deg)`);
  return parts.join(' ');
}

/**
 * Compiles the full 12-control color grade into a real FFmpeg filtergraph chain.
 * Compatible with FFmpeg 4.4+ without requiring external .cube LUT files.
 * Skin tone protection gently moderates red/orange saturation & tint shifts.
 */
export function buildFfmpegColorGradeChain(g: ColorGradingControls): string | null {
  const k = clamp(g.intensity ?? 1, 0, 1);
  if (k <= 0.01) return null;

  const skinGuard = g.skinToneProtection ? 0.72 : 1.0;
  const isNeutral =
    Math.abs(g.exposure) < 0.01 &&
    Math.abs(g.contrast) < 0.5 &&
    Math.abs(g.saturation) < 0.5 &&
    Math.abs(g.temperature) < 0.5 &&
    Math.abs(g.tint) < 0.5 &&
    Math.abs(g.highlights) < 0.5 &&
    Math.abs(g.shadows) < 0.5 &&
    Math.abs(g.whites) < 0.5 &&
    Math.abs(g.blacks) < 0.5 &&
    Math.abs(g.vibrance) < 0.5 &&
    Math.abs(g.sharpness) < 0.5 &&
    Math.abs(g.vignette) < 0.5;
  if (isNeutral) return null;

  const filters: string[] = [];

  // 1. Exposure, Contrast, Saturation, Gamma (eq)
  const brightness = clamp((g.exposure * 0.16 + (g.blacks * 0.0008)) * k, -0.35, 0.35);
  const contrast = clamp(1 + ((g.contrast + g.whites * 0.25 - g.blacks * 0.25) / 170) * k, 0.6, 1.55);
  const gamma = clamp(1 + (g.shadows / 260) * k - (g.highlights / 360) * k, 0.72, 1.38);
  const satRaw = 1 + ((g.saturation * 0.85 + g.vibrance * 0.45) / 120) * k * skinGuard;
  const saturation = clamp(satRaw, 0, 1.85);
  filters.push(
    `eq=brightness=${brightness.toFixed(3)}:contrast=${contrast.toFixed(3)}:saturation=${saturation.toFixed(3)}:gamma=${gamma.toFixed(3)}`
  );

  // 2. Temperature & Tint + Shadows/Highlights color balance (clamped safely for natural skin tones)
  const temp = clamp(g.temperature, -100, 100) / 100 * k;
  const tint = clamp(g.tint, -100, 100) / 100 * k;
  const hi = clamp(g.highlights, -100, 100) / 100 * k;
  const sh = clamp(g.shadows, -100, 100) / 100 * k;

  const rs = clamp(temp * 0.06 * skinGuard + sh * 0.03, -0.2, 0.2);
  const gs = clamp(-tint * 0.045 * skinGuard, -0.2, 0.2);
  const bs = clamp(-temp * 0.075 - sh * 0.02, -0.22, 0.22);
  const rm = clamp(temp * 0.045 * skinGuard + tint * 0.03 * skinGuard, -0.15, 0.15);
  const gm = clamp(-tint * 0.04 * skinGuard, -0.15, 0.15);
  const bm = clamp(-temp * 0.045 * skinGuard, -0.15, 0.15);
  const rh = clamp(temp * 0.07 * skinGuard + hi * 0.04, -0.2, 0.2);
  const gh = clamp(-tint * 0.035 * skinGuard + hi * 0.02, -0.2, 0.2);
  const bh = clamp(-temp * 0.065 + hi * 0.02, -0.2, 0.2);

  if (
    Math.abs(rs) + Math.abs(gs) + Math.abs(bs) + Math.abs(rm) + Math.abs(gm) + Math.abs(bm) + Math.abs(rh) + Math.abs(gh) + Math.abs(bh) > 0.015
  ) {
    filters.push(
      `colorbalance=rs=${rs.toFixed(3)}:gs=${gs.toFixed(3)}:bs=${bs.toFixed(3)}:rm=${rm.toFixed(3)}:gm=${gm.toFixed(3)}:bm=${bm.toFixed(3)}:rh=${rh.toFixed(3)}:gh=${gh.toFixed(3)}:bh=${bh.toFixed(3)}`
    );
  }

  // 3. Sharpness (unsharp mask)
  const sharp = clamp(g.sharpness, 0, 100) / 100 * k;
  if (sharp > 0.05) {
    const lumaAmt = clamp(sharp * 1.15, 0.08, 1.25);
    filters.push(`unsharp=5:5:${lumaAmt.toFixed(2)}:5:5:0.0`);
  }

  // 4. Vignette
  const vig = clamp(g.vignette, 0, 100) / 100 * k;
  if (vig > 0.04) {
    const angle = clamp(vig * 0.52, 0.08, 0.62);
    filters.push(`vignette=angle=${angle.toFixed(3)}`);
  }

  return filters.join(',');
}
