export type LogoCategory =
  | 'esports-gaming'
  | 'anime-mascot'
  | 'youtube-creator'
  | 'personal-brand'
  | '3d-cartoon-mascot'
  | 'cinematic-character'
  | 'masked-character'
  | 'hacker-cyberpunk'
  | 'professional-emblem'
  | 'neon-gaming-avatar';

export type VisualStyleCategory =
  | 'neon-anime-esports' // A
  | '3d-cartoon-mascot' // B
  | 'cinematic-masked-mascot' // C
  | 'premium-character-portrait' // D
  | 'minimal-gaming-emblem'; // E

export type LogoAspectRatio = '1:1' | '4:5' | '16:9' | 'custom';

export type LogoExportFormat = 'png' | 'jpg' | 'webp' | 'transparent-png' | 'svg';

export type LogoTextCase = 'uppercase' | 'lowercase' | 'title' | 'as-typed';

export type LogoBackgroundStyle =
  | 'obsidian-void'
  | 'neon-radial'
  | 'cyber-grid'
  | 'halftone-pop'
  | 'energy-smoke'
  | 'diagonal-slash'
  | 'solid-color'
  | 'transparent';

export type LogoEffectId =
  | 'electric-rim'
  | 'neon-aura'
  | 'lightning-sparks'
  | 'ember-smoke'
  | 'sticker-outline'
  | 'chrome-sheen'
  | 'chromatic-edge'
  | 'clean-studio';

export type LogoShapeType =
  | 'shield'
  | 'hexagon'
  | 'circle-ring'
  | 'diamond'
  | 'crown'
  | 'lightning'
  | 'star-burst'
  | 'slash-bar'
  | 'bracket-frame'
  | 'crosshair';

export interface LogoCategoryMeta {
  id: LogoCategory;
  label: string;
  shortLabel: string;
  description: string;
  defaultStyle: VisualStyleCategory;
  promptHints: string;
}

export interface VisualStyleMeta {
  id: VisualStyleCategory;
  code: 'A' | 'B' | 'C' | 'D' | 'E';
  label: string;
  summary: string;
  keyTraits: string[];
  accentHex: string;
  secondaryHex: string;
  promptDirective: string;
  recommendedEffects: LogoEffectId[];
  recommendedBg: LogoBackgroundStyle;
}

export interface ColorPalettePreset {
  id: string;
  label: string;
  primary: string;
  secondary: string;
  glow: string;
  bgDark: string;
  textPrimary: string;
  textSecondary: string;
}

export type ReferenceMode = 'strict-reference' | 'balanced' | 'creative';

export type LogoConditioningMode = 'multimodal-image' | 'text-profile-only' | 'none';

export interface ReferenceStyleAnalysis {
  characterStyle: string;
  faceAndExpression: string;
  hairStyleAndColor: string;
  outfitAndAccessories: string;
  mascotPositioning: string;
  backgroundComposition: string;
  lightingDirection: string;
  colorPalette: string[];
  typographyStyle: string;
  brandPlacement: string;
  glowEffects: string;
  contrastAndHierarchy: string;
  suggestedStyleCategory: VisualStyleCategory;
  suggestedLogoCategory: LogoCategory;
  originalAdaptationNote: string;
  // Extended Reference Design Profile attributes
  logoStructure?: string;
  symbolConstruction?: string;
  fontWeightAndProportions?: string;
  negativeSpace?: string;
  geometricShapes?: string;
  lineThickness?: string;
  renderingMedium?: string; // 2D flat, 3D, metallic, embossed, illustrated, cel-shaded, vector-clean
  decorativeElements?: string;
  brandIdentityTraits?: string;
  designLanguage?: string;
  visualHierarchy?: string;
  isMascotReference?: boolean;
  confidence?: number;
}

export interface ReferenceImageItem {
  id: string;
  label: string;
  dataUrl: string;
  isPrimary: boolean;
  analysis?: ReferenceStyleAnalysis | null;
}

export interface UnifiedReferenceProfile {
  primaryRefId: string;
  referenceCount: number;
  referenceLabels: string[];
  commonTraits: string[];
  consistencyNotes: string;
  merged: ReferenceStyleAnalysis;
  individualAnalyses: Array<{
    id: string;
    label: string;
    isPrimary: boolean;
    analysis: ReferenceStyleAnalysis;
  }>;
}

export interface LogoFidelityValidation {
  styleSimilarity: number;
  compositionSimilarity: number;
  typographySimilarity: number;
  colorSimilarity: number;
  symbolStyleSimilarity: number;
  overallConsistency: number;
  passed: boolean;
  issues: string[];
  attempt: number;
  validatedBy: string;
}

export interface CharacterCreatorOptions {
  archetype: string;
  genderPresentation: 'neutral' | 'masculine' | 'feminine' | 'masked-anonymous';
  expression: string;
  hairStyle: string;
  hairColor: string;
  outfit: string;
  accessories: string;
  pose: string;
  maskOrVisor: string;
}

export interface LogoGenerationConfig {
  brandName: string;
  tagline: string;
  initials?: string;
  symbolDescription?: string;
  industry?: string;
  logoCategory: LogoCategory;
  styleCategory: VisualStyleCategory;
  paletteId: string;
  primaryColor: string;
  secondaryColor: string;
  glowColor: string;
  backgroundStyle: LogoBackgroundStyle;
  backgroundColor: string;
  effects: LogoEffectId[];
  character: CharacterCreatorOptions;
  customPromptNotes: string;
  aspectRatio: LogoAspectRatio;
  preferTransparent: boolean;
  qualityTier: 'standard' | 'high';
  strictNoTextInArt: boolean;
  useHybridTextPipeline?: boolean;
  referenceFidelity?: number; // 0-100
  referenceMode?: ReferenceMode;
  variationCount?: 1 | 2 | 3 | 4;
  seedHint?: string;
}

export interface LogoTextLayerConfig {
  text: string;
  visible: boolean;
  fontFamily: string;
  fontSize: number; // relative to 1024px base
  fontWeight: 500 | 600 | 700 | 800;
  letterSpacing: number;
  textCase: LogoTextCase;
  fillMode: 'solid' | 'gradient';
  solidColor: string;
  gradientStart: string;
  gradientEnd: string;
  strokeColor: string;
  strokeWidth: number;
  glowColor: string;
  glowBlur: number;
  shadowColor: string;
  shadowOffsetY: number;
  shadowBlur: number;
  x: number; // percentage 0-100
  y: number; // percentage 0-100
  rotation: number; // degrees
  curveAmount: number; // -100 to 100
}

export interface LogoShapeLayer {
  id: string;
  type: LogoShapeType;
  label: string;
  x: number; // % 0-100
  y: number; // % 0-100
  scale: number; // 0.2 - 3
  rotation: number; // degrees
  fillColor: string;
  fillOpacity: number; // 0 - 1
  strokeColor: string;
  strokeWidth: number;
  glowColor: string;
  glowBlur: number;
  visible: boolean;
  layerOrder: 'behind' | 'front';
}

export interface MascotLayerTransform {
  x: number; // % 0-100
  y: number; // % 0-100
  scale: number; // 0.3 - 2.5
  rotation: number; // degrees
  flipX: boolean;
  opacity: number; // 0 - 1
  glowColor: string;
  glowBlur: number;
  brightness: number; // 50 - 150
  contrast: number; // 50 - 150
  saturation: number; // 0 - 200
  cropMode: 'none' | 'circle' | 'rounded' | 'shield' | 'hexagon';
}

export interface LogoCanvasDocument {
  id: string;
  title: string;
  mascotImageDataUrl: string | null;
  mascotOriginalDataUrl?: string | null;
  hasVectorOnlyContent: boolean;
  mascotTransform: MascotLayerTransform;
  backgroundStyle: LogoBackgroundStyle;
  backgroundColor: string;
  backgroundAccentColor: string;
  backgroundSecondaryColor: string;
  backdropWord: string;
  showBackdropWord: boolean;
  brandText: LogoTextLayerConfig;
  taglineText: LogoTextLayerConfig;
  shapes: LogoShapeLayer[];
  aspectRatio: LogoAspectRatio;
  customWidth: number;
  customHeight: number;
  effects: LogoEffectId[];
  logoCategory: LogoCategory;
  styleCategory: VisualStyleCategory;
  providerUsed?: string;
  modelUsed?: string;
  promptUsed?: string;
  updatedAt: string;
}

export interface SavedLogoProject {
  id: string;
  title: string;
  logoCategory: LogoCategory;
  styleCategory: VisualStyleCategory;
  sourceType: 'generated' | 'template' | 'user-created';
  isFavorite: boolean;
  thumbnailDataUrl: string | null;
  providerUsed: string | null;
  modelUsed: string | null;
  documentJson: LogoCanvasDocument;
  configJson?: Partial<LogoGenerationConfig> | null;
  createdAt: string;
  updatedAt: string;
}

export interface LogoProviderStatus {
  id: string;
  label: string;
  configured: boolean;
  supportsImageGen: boolean;
  supportsReferenceAnalysis: boolean;
  note: string;
}

export interface LogoVariationItem {
  id: string;
  imageDataUrl: string;
  mimeType: string;
  conceptNote: string;
  provider: string;
  model: string;
  promptUsed: string;
  transparentBackground: boolean;
  referenceConditioningUsed: boolean;
  conditioningMode: LogoConditioningMode;
  fidelityValidation?: LogoFidelityValidation | null;
  attemptsCount: number;
}

export interface LogoGenerationResult {
  imageDataUrl: string;
  mimeType: string;
  provider: string;
  model: string;
  promptUsed: string;
  transparentBackground: boolean;
  referenceConditioningUsed: boolean;
  conditioningMode: LogoConditioningMode;
  referenceCountUsed: number;
  attemptsCount: number;
  conceptNote?: string;
  fidelityValidation?: LogoFidelityValidation | null;
  unifiedProfile?: UnifiedReferenceProfile | null;
  variations?: LogoVariationItem[];
  attempts: Array<{ provider: string; model: string; status: 'success' | 'failed'; reason?: string }>;
}

export interface LogoExportOptions {
  format: LogoExportFormat;
  preset: '1:1' | '4:5' | '16:9' | 'custom';
  width: number;
  height: number;
  scale: 1 | 2;
  jpgQuality: number; // 0.6 - 1
  transparentBg: boolean;
}
