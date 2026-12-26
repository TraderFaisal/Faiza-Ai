import type {
  BackgroundPatternKind,
  CutoutOutlineStyle,
  ImageClipMask,
  PosterDocument,
  PosterHighlightStyle,
} from './posterStudio.ts';
import type {
  DesignStyleFamilyId,
  DesignStyleProfile,
  NewsCardCategory,
} from './visualDesign.ts';

export type RefCode =
  | 'REF01' | 'REF02' | 'REF03' | 'REF04' | 'REF05'
  | 'REF06' | 'REF07' | 'REF08' | 'REF09' | 'REF10'
  | 'REF11' | 'REF12' | 'REF13' | 'REF14' | 'REF15'
  | 'REF16' | 'REF17' | 'REF18' | 'REF19' | 'REF20';

export type TemplateVariantCode = 'T01' | 'T02' | 'T03' | 'T04' | 'T05';

export type FidelityMode = 'STRICT' | 'ADAPTIVE';

export type CompareViewMode = 'edit' | 'overlay' | 'split' | 'side-by-side';

export interface NormalizedRect {
  x: number; // 0..1
  y: number; // 0..1
  width: number; // 0..1
  height: number; // 0..1
}

export type SpatialSlotRole =
  | 'background'
  | 'bg-image'
  | 'subject'
  | 'headline'
  | 'subhead'
  | 'body'
  | 'badge'
  | 'accent-shape'
  | 'quote-mark'
  | 'logo'
  | 'attribution'
  | 'date'
  | 'footer'
  | 'cta'
  | 'watermark'
  | 'social'
  | 'side-card';

export interface SpatialElementSlot {
  id: string;
  role: SpatialSlotRole;
  label: string;
  rect: NormalizedRect;
  layerType: 'text' | 'image' | 'shape';
  colorHex?: string;
  align?: 'left' | 'center' | 'right';
  fontFamily?: DesignStyleProfile['bengaliFontStyle'];
  fontWeight?: number;
  notes?: string;
}

export interface ReferenceTypographySpec {
  bengaliFont: DesignStyleProfile['bengaliFontStyle'];
  englishFont: string;
  headlineSizeRatio: number; // relative to min(width, height)
  headlineWeight: number;
  headlineItalic: boolean;
  headlineAlign: 'left' | 'center' | 'right';
  lineHeight: number;
  letterSpacing: number;
  textColor: string;
  highlightColor: string;
  highlightTextColor: string;
  highlightStyle: PosterHighlightStyle;
  strokeColor: string;
  strokeWidth: number;
  shadowEnabled: boolean;
  shadowColor: string;
}

export interface ReferencePaletteSpec {
  bgPrimary: string;
  bgSecondary: string;
  gradientAngle: number;
  accent: string;
  accentSecondary: string;
  textPrimary: string;
  textSecondary: string;
  boxBg?: string;
  boxBorder?: string;
  splitRightColor?: string | null;
  splitRightWidthPct?: number;
}

export interface ReferenceSubjectTreatment {
  present: boolean;
  monochrome: boolean;
  brightness: number;
  contrast: number;
  saturation: number;
  outlineStyle: CutoutOutlineStyle;
  outlineColor: string;
  outlineWidth: number;
  clipMask: ImageClipMask;
  placeholderLabel: string;
}

export interface ReferenceDesignProfile {
  refNumber: number; // 1..20
  refCode: RefCode;
  referenceId: string; // 'ref-01'..'ref-20'
  title: string;
  subtitle: string;
  familyId: DesignStyleFamilyId;
  category: NewsCardCategory;
  imageUrl: string;
  originalWidth: number;
  originalHeight: number;
  canvasWidth: number; // scaled to 1080 preserving exact aspect ratio
  canvasHeight: number;
  aspectRatio: number; // width / height
  ratioLabel: string;
  backgroundPattern: BackgroundPatternKind;
  patternColor: string;
  patternOpacity: number;
  vignette: number;
  noise: number;
  typography: ReferenceTypographySpec;
  palette: ReferencePaletteSpec;
  subject: ReferenceSubjectTreatment;
  spatialMap: SpatialElementSlot[];
  defaultCopy: {
    kicker: string;
    headline: string;
    highlightPhrase: string;
    subhead: string;
    attribution: string;
    brandLabel: string;
    ctaLabel: string;
    footerLabel: string;
    dateLabel: string;
    sideCardTitle?: string;
    sideCardBody?: string;
    extraTag?: string;
  };
  aiCleanBgPrompt: string;
}

export interface FidelityBreakdown {
  layoutSimilarity: number;
  colorSimilarity: number;
  typographyPlacement: number;
  subjectPlacement: number;
  backgroundStructure: number;
  visualHierarchy: number;
}

export interface EditabilityCheckResult {
  hasEditableText: boolean;
  textLayerCount: number;
  hasReplaceableImage: boolean;
  imageLayerCount: number;
  hasFunctionalLayers: boolean;
  totalLayers: number;
  noBakedTextOverlay: boolean;
  notFlattenedReferenceBg: boolean;
  passed: boolean;
}

export interface FidelityValidationReport {
  overallScore: number; // 0..100
  passed: boolean;
  mode: FidelityMode;
  breakdown: FidelityBreakdown;
  editability: EditabilityCheckResult;
  issues: string[];
  validatedAt: string;
}

export type TemplateSaveStatus = 'saved' | 'modified' | 'draft';

export type DesignDirectionKey =
  | 'editorial'
  | 'cinematic'
  | 'typographic'
  | 'graphic'
  | 'premium';

export interface DesignUniquenessDimensionScores {
  layoutStructure: number; // 0..100 (higher = more different)
  imagePosition: number;
  headlinePosition: number;
  backgroundComposition: number;
  graphicStructure: number;
  visualHierarchy: number;
}

export interface SiblingComparisonResult {
  siblingId: string;
  siblingVariant: TemplateVariantCode;
  siblingDirection: DesignDirectionKey;
  uniquenessScore: number; // 0..100 (higher = more unique)
  changedDimensions: number; // 0..6 major dimensions differing significantly
  dimensions: DesignUniquenessDimensionScores;
  passed: boolean;
}

export interface TemplateUniquenessReport {
  averageUniqueness: number;
  minUniqueness: number;
  minChangedDimensions: number;
  passed: boolean;
  rejectedAttempts: number;
  siblingComparisons: SiblingComparisonResult[];
}

export interface NewsCardTemplateRecord {
  id: string; // e.g. 'NCST-REF01-T01'
  refCode: RefCode;
  referenceId: string;
  variantCode: TemplateVariantCode;
  variantLabel: string;
  designDirection: DesignDirectionKey;
  archetypeId: string;
  version: number; // 3 for V3 Unique Design Generation Engine
  name: string;
  description: string;
  category: NewsCardCategory;
  familyId: DesignStyleFamilyId;
  width: number;
  height: number;
  aspectRatio: number;
  referenceImageUrl: string;
  tags: string[];
  document: PosterDocument;
  fidelity: FidelityValidationReport;
  uniqueness?: TemplateUniquenessReport;
  isFavorite: boolean;
  isBuiltIn: boolean;
  isUserModified?: boolean;
  saveStatus: TemplateSaveStatus;
  updatedAt: string;
}

export type QueueItemStatus = 'pending' | 'running' | 'completed' | 'failed' | 'retrying';

export interface ReferenceQueueItem {
  refCode: RefCode;
  referenceId: string;
  title: string;
  analysisStatus: QueueItemStatus;
  templateStatuses: Record<TemplateVariantCode, QueueItemStatus>;
  completedCount: number;
  failedCount: number;
  retryCount: number;
  lastError: string | null;
  fidelityAverage: number;
  uniquenessAverage?: number;
  updatedAt: string;
}

export interface NewsCardQueueState {
  version: number;
  fidelityMode: FidelityMode;
  lastRunAt: string | null;
  items: ReferenceQueueItem[];
}

