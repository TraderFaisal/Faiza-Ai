import type { AutoEditorWordTiming, NormalizedBox } from './autoEditor.ts';

export type TypographyStyleId =
  | 'gold_metallic'
  | 'chrome'
  | 'silver'
  | 'neon'
  | 'glass'
  | 'liquid'
  | 'ice'
  | 'fire'
  | 'gradient'
  | 'holographic'
  | 'extruded_bold'
  | 'premium_cinematic'
  | 'glossy'
  | 'metallic_gradient';

export type KineticAnimationId =
  | 'word_by_word'
  | 'char_by_char'
  | 'pop_in'
  | 'bounce'
  | 'slide'
  | 'scale'
  | 'rotation'
  | 'flip_3d'
  | 'depth_reveal'
  | 'blur_to_sharp'
  | 'mask_reveal'
  | 'gradient_anim'
  | 'glitch'
  | 'elastic';

export type VfxEasingId =
  | 'linear'
  | 'ease_out_cubic'
  | 'ease_in_out_quart'
  | 'spring'
  | 'elastic_out'
  | 'bounce_out'
  | 'cinematic_slow'
  | 'snap_fast'
  | 'custom_bezier';

export type MotionTemplateCategory =
  | 'cinematic'
  | 'technology'
  | 'business'
  | 'finance'
  | 'educational'
  | 'news'
  | 'lifestyle'
  | 'product_ad'
  | 'social_media'
  | 'luxury'
  | 'islamic_geometric'
  | 'futuristic_hud';

export type ColorGradePresetId =
  | 'none'
  | 'royal'
  | 'pulse'
  | 'fresh'
  | 'prime'
  | 'classic'
  | 'crystal'
  | 'glow'
  | 'volt'
  | 'lime'
  | 'cocoa'
  | 'mint'
  | 'berry'
  | 'sky'
  | 'grape';

export type VfxTransitionId =
  | 'smooth_zoom'
  | 'whip_pan'
  | 'directional_blur'
  | 'light_leak'
  | 'glitch'
  | 'flash'
  | 'motion_blur'
  | 'mask_transition'
  | 'push_transition'
  | 'cinematic_dissolve';

export type VfxSfxKind =
  | 'whoosh'
  | 'impact'
  | 'pop'
  | 'riser'
  | 'ding'
  | 'hud_beep'
  | 'shimmer'
  | 'glitch_tick';

export type VfxSfxTrigger =
  | 'typography_entrance'
  | 'text_impact'
  | 'transition'
  | 'product_appearance'
  | 'hud_animation'
  | 'scene_change';

export interface TypographyStyleSpec {
  id: TypographyStyleId;
  label: string;
  description: string;
  depth: number;
  bevelSize: number;
  bevelThickness: number;
  frontColor: string;
  frontColorSecondary: string;
  sideColor: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
  ior: number;
  transmission: number;
  iridescence: number;
  emissiveColor: string;
  emissiveIntensity: number;
  reflectionIntensity: number;
  shadowEnabled: boolean;
  glowIntensity: number;
  glowColor: string;
  defaultDurationSec: number;
  isGradient?: boolean;
  isAnimatedMaterial?: boolean;
}

export interface TypographyLayerConfig {
  id: string;
  text: string;
  subtext?: string;
  fontFamily: string;
  language: 'auto' | 'bn' | 'en';
  styleId: TypographyStyleId;
  depthLayer: 'behind_subject' | 'front_overlay';
  renderMode: 'auto' | 'three_3d' | 'svg_25d';
  extrusionDepth: number; // 0..1.2
  bevelSize: number; // 0..0.15
  bevelThickness: number; // 0..0.2
  reflectionIntensity: number; // 0..2
  shadowEnabled: boolean;
  glowIntensity: number; // 0..2
  rotationX: number; // deg -45..45
  rotationY: number; // deg -45..45
  rotationZ: number; // deg -20..20
  perspective: number; // 300..1800 px equivalent
  scale: number; // 0.4..2.2
  posX: number; // normalized 0..1
  posY: number; // normalized 0..1
  opacity: number; // 0..1
  startSec: number;
  durationSec: number;
  kineticAnimation: KineticAnimationId;
  easing: VfxEasingId;
  customBezier?: [number, number, number, number];
  wordTimings?: AutoEditorWordTiming[] | null;
  frontColorOverride?: string;
  sideColorOverride?: string;
  glowColorOverride?: string;
}

export interface SubjectCompositingConfig {
  enabled: boolean;
  provider: 'auto' | 'mediapipe_preferred' | 'pixel_heuristic';
  featherRadiusPx: number; // 0..24
  edgeRefineStrength: number; // 0..1 (hair & fine edge contrast)
  temporalSmoothing: number; // 0..0.95 (EMA smoothing across frames)
  matteThreshold: number; // 0.1..0.9
  subjectScaleCompensation: number; // 0.9..1.15
  bboxPadding: number; // 0..0.2
  protectFace: boolean;
  multiPersonMode: 'primary_speaker' | 'all_people';
  fallbackBehavior: 'upper_safe_zone' | 'behind_bbox';
  lowLightBoost: boolean;
}

export interface ColorGradingControls {
  preset: ColorGradePresetId;
  exposure: number; // -2.0 .. +2.0 EV
  contrast: number; // -100 .. +100
  saturation: number; // -100 .. +100
  temperature: number; // -100 (cool) .. +100 (warm)
  tint: number; // -100 (green) .. +100 (magenta)
  highlights: number; // -100 .. +100
  shadows: number; // -100 .. +100
  whites: number; // -100 .. +100
  blacks: number; // -100 .. +100
  vibrance: number; // -100 .. +100
  sharpness: number; // 0 .. 100
  vignette: number; // 0 .. 100
  skinToneProtection: boolean;
  intensity: number; // 0 .. 1
}

export interface VfxTransitionConfig {
  id: VfxTransitionId;
  durationSec: number; // 0.15 .. 1.6
  easing: VfxEasingId;
  direction: 'left' | 'right' | 'up' | 'down';
  intensity: number; // 0..1
  timeSec?: number;
}

export interface MotionTemplateLayer {
  id: string;
  kind: 'headline' | 'subtext' | 'panel' | 'arrow' | 'hud_ring' | 'label' | 'geometric_bg' | 'light_flare' | 'product_card';
  depthLayer: 'behind_subject' | 'front_overlay';
  anchor: 'subject_behind' | 'subject_left' | 'subject_right' | 'top_safe' | 'bottom_safe' | 'center' | 'product_anchor';
  defaultText?: string;
  colorRole: 'primary' | 'secondary' | 'accent' | 'neutral';
  scale: number;
  offsetX: number;
  offsetY: number;
  rotationDeg?: number;
  opacity: number;
}

export interface MotionTemplateDefinition {
  id: string;
  name: string;
  category: MotionTemplateCategory;
  purpose: string;
  durationSec: number;
  editableFields: {
    headline: string;
    subtitle: string;
    badge?: string;
    cta?: string;
  };
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    backgroundStart: string;
    backgroundEnd: string;
    text: string;
  };
  motion: {
    typographyStyle: TypographyStyleId;
    kineticAnimation: KineticAnimationId;
    easing: VfxEasingId;
    entrance: VfxTransitionId | KineticAnimationId;
    exit: 'fade' | 'slide_out' | 'zoom_out' | 'dissolve';
    energy: 'calm' | 'balanced' | 'dynamic';
  };
  background: {
    kind: 'transparent' | 'gradient' | 'grid' | 'islamic_star' | 'hud_radar' | 'bokeh' | 'editorial_lines' | 'luxury_velvet';
    opacity: number;
  };
  layers: MotionTemplateLayer[];
  recommendedSfx: Array<{ kind: VfxSfxKind; trigger: VfxSfxTrigger; offsetSec: number; volume: number }>;
  supportsBengali: boolean;
}

export interface ProductAnimationConfig {
  enabled: boolean;
  imageDataUrl?: string | null;
  productAssetId?: string | null;
  productName: string;
  priceText: string;
  promoText: string;
  backgroundRemoval: boolean;
  cutoutTolerance: number; // 0.05..0.5
  floatAmplitude: number; // 0..0.06
  floatSpeedHz: number; // 0.2..2.0
  rotationYDeg: number; // -35..35
  rotationSpeed: number; // 0..1.5
  scaleFrom: number; // 0.5..1.2
  scaleTo: number; // 0.8..1.5
  shadowEnabled: boolean;
  reflectionEnabled: boolean;
  reflectionOpacity: number; // 0..0.6
  posX: number; // 0..1
  posY: number; // 0..1
  accentColor: string;
  startSec: number;
  durationSec: number;
}

export interface VfxSfxEvent {
  id: string;
  kind: VfxSfxKind;
  trigger: VfxSfxTrigger;
  timeSec: number;
  volume: number; // 0..1
  source: 'procedural_synth' | 'user_asset';
  assetId?: string | null;
  label?: string;
}

export interface PlacedGraphicItem {
  layerId: string;
  kind: MotionTemplateLayer['kind'];
  depthLayer: 'behind_subject' | 'front_overlay';
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  w: number;
  h: number;
  scale: number;
  avoidsFace: boolean;
  avoidedBoxes: NormalizedBox[];
  reason: string;
}

export interface AutoEditVfxPlan {
  enabled: boolean;
  previewQuality: 'draft' | 'balanced' | 'high';
  forceNoGpuFallback: boolean;
  activeTemplateId: string | null;
  typographyLayers: TypographyLayerConfig[];
  compositing: SubjectCompositingConfig;
  colorGrading: ColorGradingControls;
  defaultTransition: VfxTransitionConfig;
  productAnimation: ProductAnimationConfig;
  sfxSyncEnabled: boolean;
  sfxEvents: VfxSfxEvent[];
  overlayAssetIds?: string[];
}
