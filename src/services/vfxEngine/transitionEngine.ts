import type { VfxTransitionConfig, VfxTransitionId } from '../../types/vfxEngine.ts';
import { evaluateEasing } from './kineticTypography.ts';

export interface VfxTransitionSpec {
  id: VfxTransitionId;
  label: string;
  description: string;
  ffmpegXfadeName: string;
  defaultDurationSec: number;
  hasOverlayEffect: 'none' | 'flash' | 'light_leak' | 'glitch' | 'blur';
}

export const VFX_TRANSITIONS: Record<VfxTransitionId, VfxTransitionSpec> = {
  smooth_zoom: {
    id: 'smooth_zoom',
    label: 'Smooth Zoom',
    description: 'Optical zoom-in dissolve bridging scenes seamlessly.',
    ffmpegXfadeName: 'circlecrop',
    defaultDurationSec: 0.45,
    hasOverlayEffect: 'none',
  },
  whip_pan: {
    id: 'whip_pan',
    label: 'Whip Pan',
    description: 'High-velocity horizontal whip sweep.',
    ffmpegXfadeName: 'smoothleft',
    defaultDurationSec: 0.3,
    hasOverlayEffect: 'blur',
  },
  directional_blur: {
    id: 'directional_blur',
    label: 'Directional Blur',
    description: 'Soft directional smear glide across the cut.',
    ffmpegXfadeName: 'hblur',
    defaultDurationSec: 0.38,
    hasOverlayEffect: 'blur',
  },
  light_leak: {
    id: 'light_leak',
    label: 'Light Leak',
    description: 'Warm organic amber lens flare washing across the frame.',
    ffmpegXfadeName: 'fadewhite',
    defaultDurationSec: 0.55,
    hasOverlayEffect: 'light_leak',
  },
  glitch: {
    id: 'glitch',
    label: 'Glitch',
    description: 'Digital slice distortion with crisp snap cut.',
    ffmpegXfadeName: 'pixelize',
    defaultDurationSec: 0.28,
    hasOverlayEffect: 'glitch',
  },
  flash: {
    id: 'flash',
    label: 'Flash',
    description: 'Punchy white exposure flash timed to impacts.',
    ffmpegXfadeName: 'fadewhite',
    defaultDurationSec: 0.22,
    hasOverlayEffect: 'flash',
  },
  motion_blur: {
    id: 'motion_blur',
    label: 'Motion Blur',
    description: 'Silky high-speed slide with trailing softness.',
    ffmpegXfadeName: 'slideleft',
    defaultDurationSec: 0.32,
    hasOverlayEffect: 'blur',
  },
  mask_transition: {
    id: 'mask_transition',
    label: 'Mask Transition',
    description: 'Geometric iris reveal expanding outward.',
    ffmpegXfadeName: 'circleopen',
    defaultDurationSec: 0.48,
    hasOverlayEffect: 'none',
  },
  push_transition: {
    id: 'push_transition',
    label: 'Push Transition',
    description: 'Incoming scene physically pushes out the previous clip.',
    ffmpegXfadeName: 'wiperight',
    defaultDurationSec: 0.36,
    hasOverlayEffect: 'none',
  },
  cinematic_dissolve: {
    id: 'cinematic_dissolve',
    label: 'Cinematic Dissolve',
    description: 'Film-grade cross-dissolve with gentle luminance balance.',
    ffmpegXfadeName: 'dissolve',
    defaultDurationSec: 0.65,
    hasOverlayEffect: 'none',
  },
};

export const VFX_TRANSITION_LIST: VfxTransitionSpec[] = Object.values(VFX_TRANSITIONS);

export function createDefaultTransition(id: VfxTransitionId = 'smooth_zoom'): VfxTransitionConfig {
  return {
    id,
    durationSec: VFX_TRANSITIONS[id].defaultDurationSec,
    easing: 'ease_out_cubic',
    direction: 'left',
    intensity: 0.8,
  };
}

/**
 * Evaluates normalized transition visual state at progress p in [0, 1] for live preview.
 */
export function evaluateTransitionPreviewStyle(
  config: VfxTransitionConfig,
  rawProgress: number
): {
  transform: string;
  filter: string;
  flashOpacity: number;
  lightLeakOpacity: number;
  maskClipPath?: string;
} {
  const p = Math.max(0, Math.min(1, rawProgress));
  const eased = evaluateEasing(config.easing, p);
  const bell = Math.sin(p * Math.PI); // peaks at midpoint 0.5
  const k = Math.max(0, Math.min(1, config.intensity ?? 0.8));
  const dirSign = config.direction === 'right' || config.direction === 'down' ? 1 : -1;

  switch (config.id) {
    case 'smooth_zoom':
      return {
        transform: `scale(${(1 + bell * 0.24 * k).toFixed(3)})`,
        filter: `blur(${(bell * 2.5 * k).toFixed(1)}px)`,
        flashOpacity: 0,
        lightLeakOpacity: 0,
      };
    case 'whip_pan':
      return {
        transform: `translateX(${(dirSign * (1 - eased) * 18 * k).toFixed(1)}%) scaleX(${(1 + bell * 0.08 * k).toFixed(3)})`,
        filter: `blur(${(bell * 6 * k).toFixed(1)}px)`,
        flashOpacity: 0,
        lightLeakOpacity: 0,
      };
    case 'directional_blur':
    case 'motion_blur':
      return {
        transform: `translateX(${(dirSign * bell * 8 * k).toFixed(1)}%)`,
        filter: `blur(${(bell * 8 * k).toFixed(1)}px)`,
        flashOpacity: 0,
        lightLeakOpacity: 0,
      };
    case 'light_leak':
      return {
        transform: `scale(${(1 + bell * 0.05).toFixed(3)})`,
        filter: `brightness(${(1 + bell * 0.25 * k).toFixed(2)})`,
        flashOpacity: 0,
        lightLeakOpacity: bell * 0.72 * k,
      };
    case 'flash':
      return {
        transform: 'none',
        filter: `brightness(${(1 + bell * 0.4 * k).toFixed(2)})`,
        flashOpacity: bell * 0.88 * k,
        lightLeakOpacity: 0,
      };
    case 'glitch':
      return {
        transform: `translateX(${(Math.sin(p * 42) * bell * 6 * k).toFixed(1)}%) skewX(${(Math.cos(p * 30) * bell * 8 * k).toFixed(1)}deg)`,
        filter: `contrast(${(1 + bell * 0.45 * k).toFixed(2)}) saturate(${(1 + bell * 0.6 * k).toFixed(2)})`,
        flashOpacity: 0,
        lightLeakOpacity: 0,
      };
    case 'mask_transition':
      return {
        transform: 'none',
        filter: 'none',
        flashOpacity: 0,
        lightLeakOpacity: 0,
        maskClipPath: `circle(${Math.round(eased * 130)}% at 50% 50%)`,
      };
    case 'push_transition':
      return {
        transform: `translateX(${(dirSign * (1 - eased) * 28 * k).toFixed(1)}%)`,
        filter: 'none',
        flashOpacity: 0,
        lightLeakOpacity: 0,
      };
    case 'cinematic_dissolve':
    default:
      return {
        transform: `scale(${(1 + bell * 0.03 * k).toFixed(3)})`,
        filter: `brightness(${(1 - bell * 0.1 * k).toFixed(2)})`,
        flashOpacity: 0,
        lightLeakOpacity: 0,
      };
  }
}

export function resolveFfmpegXfadeForTransition(id: string): string {
  if (id in VFX_TRANSITIONS) {
    return VFX_TRANSITIONS[id as VfxTransitionId].ffmpegXfadeName;
  }
  const legacyAllowed = new Set(['fade', 'wipeleft', 'wiperight', 'slideleft', 'slideright', 'circleopen', 'circlecrop', 'smoothleft', 'dissolve', 'fadewhite', 'pixelize', 'hblur', 'horzopen']);
  return legacyAllowed.has(id) ? id : 'fade';
}

/**
 * Generates an FFmpeg post-filter snippet for real flash / light-leak cut cues.
 */
export function buildFfmpegTransitionOverlayFilters(
  cutBoundaryTimesSec: number[],
  config: VfxTransitionConfig
): string[] {
  const spec = VFX_TRANSITIONS[config.id];
  if (!spec || cutBoundaryTimesSec.length === 0) return [];
  const half = Math.max(0.06, Math.min(0.45, config.durationSec * 0.5));
  const filters: string[] = [];
  for (const t of cutBoundaryTimesSec.slice(0, 12)) {
    const start = Math.max(0, t - half);
    const end = t + half;
    if (spec.hasOverlayEffect === 'flash') {
      filters.push(`eq=brightness=${(0.42 * config.intensity).toFixed(2)}:enable='between(t,${start.toFixed(3)},${end.toFixed(3)})'`);
    } else if (spec.hasOverlayEffect === 'light_leak') {
      filters.push(
        `colorbalance=rh=${(0.28 * config.intensity).toFixed(2)}:gh=${(0.14 * config.intensity).toFixed(2)}:bh=-0.12:enable='between(t,${start.toFixed(3)},${end.toFixed(3)})'`
      );
    } else if (spec.hasOverlayEffect === 'blur') {
      filters.push(`boxblur=luma_radius=6:luma_power=1:enable='between(t,${(t - 0.08).toFixed(3)},${(t + 0.08).toFixed(3)})'`);
    } else if (spec.hasOverlayEffect === 'glitch') {
      filters.push(`rgbashift=rh=8:bh=-8:enable='between(t,${start.toFixed(3)},${(t + 0.14).toFixed(3)})'`);
    }
  }
  return filters;
}
