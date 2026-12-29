export type CreativeAssetTier = 'free' | 'premium';
export type CreativeAssetType = 'motion' | 'news' | 'poster';

export type MotionV2PresetCategory =
  | 'cinematic_intro'
  | 'logo_reveal'
  | 'typography_animation'
  | 'social_media_motion'
  | 'news_motion_graphics'
  | 'business_promo'
  | 'neon_futuristic'
  | 'cinematic_photo_animation'
  | 'transition_effects'
  | 'outro_end_screen';

export type MotionEasingName =
  | 'linear'
  | 'easeInOut'
  | 'easeOutCubic'
  | 'easeInOutQuart'
  | 'spring'
  | 'bounce'
  | 'cinematicSlow'
  | 'snapFast';

export type MotionCameraMoveType =
  | 'static'
  | 'zoom_in'
  | 'zoom_out'
  | 'pan_left'
  | 'pan_right'
  | 'pan_up'
  | 'parallax_drift'
  | 'cinematic_push'
  | 'handheld_shake'
  | 'dolly_tilt';

export type MotionBgStyle =
  | 'dark_mesh'
  | 'radial_glow'
  | 'neon_grid'
  | 'crimson_pulse'
  | 'gold_luxury'
  | 'aurora_wave'
  | 'news_studio_bars'
  | 'minimal_slate'
  | 'cyber_scanlines'
  | 'vignette_noir';

export type MotionParticleStyle = 'none' | 'dust' | 'sparks' | 'bokeh' | 'matrix' | 'snow' | 'embers';
export type MotionShapeStyle = 'none' | 'rings' | 'lines' | 'brackets' | 'hexgrid' | 'stripes' | 'globe_arcs';

export interface MotionCameraConfig {
  type: MotionCameraMoveType;
  zoomFrom: number;
  zoomTo: number;
  panX: number; // % offset
  panY: number; // % offset
  shakeIntensity: number; // 0..10
  parallaxDepth: number; // 0..1
}

export interface MotionAtmosphereConfig {
  bgStyle: MotionBgStyle;
  particles: MotionParticleStyle;
  particleDensity: number; // 0..100
  lightStreaks: boolean;
  smokeDust: boolean;
  glowIntensity: number; // 0..30
  shapes: MotionShapeStyle;
  audioReactive: boolean;
  beatBpm: number; // 60..160
}

export interface MotionKeyframe {
  id: string;
  timeSec: number;
  x: number; // % 0..100
  y: number; // % 0..100
  scale: number; // 0.2..3
  rotation: number; // deg
  opacity: number; // 0..1
  easing: MotionEasingName;
}

export interface MotionV2Preset {
  id: string;
  name: string;
  category: MotionV2PresetCategory;
  categoryLabel: string;
  description: string;
  tier: CreativeAssetTier;
  durationSec: number;
  easing: MotionEasingName;
  aspectRatio: '9:16' | '16:9' | '1:1' | '4:5';
  transition: 'none' | 'fade' | 'zoom' | 'slide' | 'flash';
  palette: {
    bgPrimary: string;
    bgSecondary: string;
    accent: string;
    accentSecondary: string;
    textPrimary: string;
    textSecondary: string;
  };
  typography: {
    headline: string;
    subtitle: string;
    badge: string;
    fontFamily: string;
    fontWeight: number;
    animation:
      | 'kinetic_word'
      | 'pop_up'
      | 'bounce'
      | 'zoom_in'
      | 'zoom_out'
      | 'shake'
      | 'glow'
      | 'neon'
      | 'gradient'
      | 'text_3d'
      | 'typewriter'
      | 'karaoke'
      | 'slide_in'
      | 'elastic'
      | 'rotate'
      | 'emphasis'
      | 'dynamic_scale'
      | 'viral_punch';
    uppercase: boolean;
  };
  camera: MotionCameraConfig;
  atmosphere: MotionAtmosphereConfig;
  tags: string[];
}

export type NewsV2CategoryId =
  | 'breaking_news'
  | 'bangladesh_national'
  | 'international_news'
  | 'political_news'
  | 'sports_news'
  | 'newspaper_editorial'
  | 'tv_channel_news'
  | 'online_news_portal'
  | 'quote_interview'
  | 'special_announcement';

export interface NewsBrandProfile {
  organizationName: string;
  tagline: string;
  websiteUrl: string;
  facebookPage: string;
  primaryColor: string;
  secondaryColor: string;
  brandFont:
    | 'Hind Siliguri'
    | 'Noto Serif Bengali'
    | 'Anek Bangla'
    | 'Tiro Bangla'
    | 'Baloo Da 2'
    | 'Noto Sans Bengali';
  footerStyle: 'bar' | 'minimal' | 'split' | 'bordered';
  logoDataUrl: string | null;
  watermarkText: string;
  autoApply: boolean;
  updatedAt: string;
}

export type PosterV2CategoryId =
  | 'business_corporate'
  | 'social_digital_marketing'
  | 'music_album_cover'
  | 'event_concert'
  | 'education_coaching'
  | 'islamic_ramadan'
  | 'fashion_lifestyle'
  | 'food_restaurant'
  | 'cinematic_creative_art'
  | 'personal_branding';

export interface CreativeCatalogItemMeta {
  id: string;
  name: string;
  type: CreativeAssetType;
  category: string;
  categoryLabel: string;
  description: string;
  tier: CreativeAssetTier;
  width: number;
  height: number;
  palette: string[];
  tags: string[];
  featured: boolean;
  previewHint: string;
}

export interface CreativeCatalogSummary {
  motion: number;
  news: number;
  poster: number;
  total: number;
  categories: {
    motion: Array<{ id: string; label: string; count: number }>;
    news: Array<{ id: string; label: string; count: number }>;
    poster: Array<{ id: string; label: string; count: number }>;
  };
}
