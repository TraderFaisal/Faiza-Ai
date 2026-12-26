export type PosterCategory =
  | 'Islamic'
  | 'Motivational'
  | 'Social Media'
  | 'Business'
  | 'Educational'
  | 'News & Awareness'
  | 'Minimalist'
  | 'Typography'
  | 'Character'
  | 'Cinematic'
  | 'Premium Editorial';

export type PosterHighlightStyle = 'none' | 'rounded' | 'rect' | 'underline' | 'marker' | 'pill';

export interface TextSegment {
  id: string;
  text: string;
  color?: string;
  highlightColor?: string;
  highlightGradient?: string;
  highlightStyle?: PosterHighlightStyle;
  highlightPaddingX?: number;
  highlightPaddingY?: number;
  highlightRadius?: number;
  highlightBorderColor?: string;
  highlightBorderWidth?: number;
  highlightOpacity?: number;
  fontWeight?: number;
  fontStyle?: 'normal' | 'italic';
  fontFamily?: string;
  strokeColor?: string;
  strokeWidth?: number;
  underline?: boolean;
  scale?: number;
}

export interface ShadowConfig {
  enabled: boolean;
  color: string;
  offsetX: number;
  offsetY: number;
  blur: number;
}

export interface GlowConfig {
  enabled: boolean;
  color: string;
  blur: number;
  spread: number;
}

export interface BasePosterLayer {
  id: string;
  name: string;
  type: 'text' | 'image' | 'shape';
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  locked: boolean;
  hidden: boolean;
  zIndex: number;
  groupId?: string | null;
}

export type PosterTextRole = 'heading' | 'subheading' | 'body' | 'quote' | 'author' | 'custom';

export interface TextLayer extends BasePosterLayer {
  type: 'text';
  role: PosterTextRole;
  segments: TextSegment[];
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  fontStyle: 'normal' | 'italic';
  color: string;
  textGradient?: string | null;
  textAlign: 'left' | 'center' | 'right' | 'justify';
  direction: 'ltr' | 'rtl' | 'auto';
  lineHeight: number;
  letterSpacing: number;
  paragraphSpacing: number;
  strokeColor: string;
  strokeWidth: number;
  backgroundColor: string;
  backgroundPaddingX: number;
  backgroundPaddingY: number;
  backgroundRadius: number;
  backgroundBorderColor: string;
  backgroundBorderWidth: number;
  shadow: ShadowConfig;
  glow: GlowConfig;
  uppercase?: boolean;
}

export type ImageClipMask = 'none' | 'circle' | 'rounded' | 'arch' | 'hexagon' | 'diamond';
export type CutoutOutlineStyle = 'none' | 'white' | 'red' | 'black' | 'gold' | 'double' | 'custom';

export interface ImageLayer extends BasePosterLayer {
  type: 'image';
  src: string;
  isCharacterPlaceholder?: boolean;
  placeholderLabel?: string;
  flipX: boolean;
  flipY: boolean;
  objectFit: 'contain' | 'cover';
  clipMask: ImageClipMask;
  borderRadius: number;
  cropTop: number;
  cropRight: number;
  cropBottom: number;
  cropLeft: number;
  brightness: number;
  contrast: number;
  saturation: number;
  outlineStyle: CutoutOutlineStyle;
  outlineColor: string;
  outlineOuterColor: string;
  outlineWidth: number;
  shadow: ShadowConfig;
  glow: GlowConfig;
  hasCutoutApplied?: boolean;
}

export type ShapeElementKind =
  | 'rect'
  | 'rounded-rect'
  | 'circle'
  | 'ellipse'
  | 'line'
  | 'arrow'
  | 'star'
  | 'triangle'
  | 'quote-ribbon'
  | 'quote-mark-classic'
  | 'quote-mark-bold'
  | 'quote-mark-double'
  | 'divider-ornate'
  | 'divider-dots'
  | 'divider-diamond'
  | 'islamic-arch'
  | 'islamic-rosette'
  | 'islamic-star-8'
  | 'islamic-crescent'
  | 'islamic-lantern'
  | 'corner-frame'
  | 'border-frame'
  | 'ribbon-banner'
  | 'abstract-blob'
  | 'halo-circle'
  | 'gradient-orb'
  | 'textured-strip'
  | 'badge-pill'
  | 'social-facebook'
  | 'social-instagram'
  | 'social-youtube'
  | 'social-whatsapp'
  | 'social-tiktok';

export interface ShapeLayer extends BasePosterLayer {
  type: 'shape';
  shapeKind: ShapeElementKind;
  fillColor: string;
  fillGradient?: string | null;
  strokeColor: string;
  strokeWidth: number;
  borderRadius: number;
  shadow: ShadowConfig;
  glow: GlowConfig;
  flipX?: boolean;
  flipY?: boolean;
  dashed?: boolean;
  labelText?: string;
}

export type PosterLayer = TextLayer | ImageLayer | ShapeLayer;

export type BackgroundPatternKind =
  | 'none'
  | 'islamic-grid'
  | 'dots'
  | 'diagonal-lines'
  | 'arabesque'
  | 'paper-grain'
  | 'cross-hatch'
  | 'radial-rays';

export interface PosterBackground {
  mode: 'solid' | 'gradient' | 'image';
  color: string;
  gradient: string;
  imageUrl?: string | null;
  imageFit: 'cover' | 'contain';
  blur: number;
  opacity: number;
  overlayColor: string;
  overlayOpacity: number;
  pattern: BackgroundPatternKind;
  patternColor: string;
  patternOpacity: number;
  vignette: number;
  noise: number;
  splitRightColor?: string | null;
  splitRightWidthPct?: number;
}

export interface PosterDocument {
  id: string;
  title: string;
  category: PosterCategory;
  width: number;
  height: number;
  background: PosterBackground;
  layers: PosterLayer[];
  updatedAt: string;
  sourceTemplateId?: string;
}

export interface PosterTemplate {
  id: string;
  name: string;
  category: PosterCategory;
  subCategory: string;
  tags: string[];
  width: number;
  height: number;
  layoutArchetype: string;
  background: PosterBackground;
  layers: PosterLayer[];
  isCustom?: boolean;
}

export interface PosterSizePreset {
  id: string;
  label: string;
  shortLabel: string;
  platform: string;
  width: number;
  height: number;
  ratioLabel: string;
}

export interface PosterFontDef {
  id: string;
  family: string;
  displayName: string;
  script: 'bengali' | 'arabic' | 'english' | 'display' | 'handwritten';
  category: 'sans' | 'serif' | 'display' | 'handwritten' | 'arabic';
  weights: number[];
  sampleText: string;
  cssFallback: string;
  isSystemFallback?: boolean;
  note?: string;
  isCustom?: boolean;
  customFormat?: 'ttf' | 'otf' | 'woff' | 'woff2';
  dataUrl?: string;
  isFavorite?: boolean;
}

export interface SavedPosterProjectMeta {
  id: string;
  title: string;
  category: string;
  width: number;
  height: number;
  thumbnailDataUrl?: string | null;
  documentJson: PosterDocument;
  createdAt: string;
  updatedAt: string;
}

export interface SavedPosterAsset {
  id: string;
  name: string;
  assetType: 'character' | 'background' | 'element';
  mimeType: string;
  dataUrl: string;
  width?: number | null;
  height?: number | null;
  createdAt: string;
}

export interface SavedCustomFont {
  id: string;
  familyName: string;
  format: 'ttf' | 'otf' | 'woff' | 'woff2';
  dataUrl: string;
  isFavorite: boolean;
  createdAt: string;
}

export type PosterExportFormat = 'png' | 'jpeg' | 'webp';

export interface PosterExportOptions {
  format: PosterExportFormat;
  scale: 1 | 2 | 3;
  quality: number;
  transparentBackground: boolean;
  filename: string;
}

export type LeftDockTab = 'templates' | 'references' | 'text' | 'uploads' | 'backgrounds' | 'elements' | 'fonts';
export type RightDockTab = 'properties' | 'layers' | 'export';

export const DEFAULT_SHADOW: ShadowConfig = {
  enabled: false,
  color: 'rgba(0,0,0,0.45)',
  offsetX: 0,
  offsetY: 8,
  blur: 20,
};

export const DEFAULT_GLOW: GlowConfig = {
  enabled: false,
  color: '#ef4444',
  blur: 24,
  spread: 0,
};

export const HIGHLIGHT_SWATCHES = [
  { label: 'Crimson Red', value: '#dc2626' },
  { label: 'Ruby', value: '#b91c1c' },
  { label: 'Emerald', value: '#059669' },
  { label: 'Forest Green', value: '#15803d' },
  { label: 'Amber Gold', value: '#d97706' },
  { label: 'Sun Yellow', value: '#facc15' },
  { label: 'Cyan Glow', value: '#22d3ee' },
  { label: 'Royal Blue', value: '#2563eb' },
  { label: 'Deep Indigo', value: '#4338ca' },
  { label: 'Sunset Orange', value: '#ea580c' },
  { label: 'Rose Magenta', value: '#e11d48' },
  { label: 'Charcoal', value: '#111827' },
  { label: 'Pure White', value: '#ffffff' },
  { label: 'Soft Cream', value: '#fef3c7' },
];

export const HIGHLIGHT_GRADIENTS = [
  { label: 'Crimson Fire', value: 'linear-gradient(90deg, #b91c1c 0%, #ef4444 100%)' },
  { label: 'Emerald Gold', value: 'linear-gradient(90deg, #047857 0%, #10b981 100%)' },
  { label: 'Royal Amber', value: 'linear-gradient(90deg, #d97706 0%, #facc15 100%)' },
  { label: 'Ocean Cyan', value: 'linear-gradient(90deg, #0284c7 0%, #22d3ee 100%)' },
  { label: 'Sunset Pulse', value: 'linear-gradient(90deg, #ea580c 0%, #e11d48 100%)' },
  { label: 'Midnight Violet', value: 'linear-gradient(90deg, #4338ca 0%, #7c3aed 100%)' },
];
