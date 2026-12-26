import type { PosterCategory } from './posterStudio.ts';

export type DesignStyleFamilyId =
  | 'ban-marketing'
  | 'editorial-news'
  | 'dark-cinematic'
  | 'illustrated-3d'
  | 'minimal-typography';

export interface DesignStyleFamilyMeta {
  id: DesignStyleFamilyId;
  code: string;
  label: string;
  shortLabel: string;
  description: string;
  referenceIds: number[];
  characteristics: string[];
  accentHex: string;
  defaultPosterCategory: PosterCategory;
}

/**
 * 17-field structured Design Style Profile extracted from a reference image.
 * Contains strictly abstract visual design craft — never copies copyrighted brands or real news text.
 */
export interface DesignStyleProfile {
  composition: string;
  canvasRatio: '1:1' | '4:5' | '9:16' | '16:9';
  backgroundType: string;
  mainSubjectPosition: 'left' | 'right' | 'center' | 'bottom-center' | 'bottom-right' | 'bottom-left' | 'split' | 'none';
  subjectScale: 'small' | 'medium' | 'large' | 'full-bleed' | 'none';
  typographyHierarchy: string;
  bengaliFontStyle: 'Hind Siliguri' | 'Noto Serif Bengali' | 'Anek Bangla' | 'Baloo Da 2' | 'Tiro Bangla' | 'Noto Sans Bengali';
  colorPalette: string[];
  bgPrimary: string;
  bgSecondary: string;
  accentColor: string;
  accentSecondary: string;
  textColor: string;
  contrast: 'very-high' | 'high' | 'medium' | 'soft';
  lighting: string;
  imageTreatment: string;
  shapesAndElements: string[];
  logoPlacement: 'top-left' | 'top-right' | 'top-center' | 'bottom-left' | 'bottom-center' | 'bottom-right' | 'none';
  footerStructure: string;
  textAlignment: 'left' | 'center' | 'right' | 'split';
  negativeSpace: 'generous' | 'balanced' | 'compact';
  visualDensity: 'minimal' | 'moderate' | 'rich';
}

export interface DesignReferenceItem {
  id: string;
  refNumber?: number;
  title: string;
  familyId: DesignStyleFamilyId;
  imageUrl: string;
  tags: string[];
  summary: string;
  profile: DesignStyleProfile;
  isBuiltIn: boolean;
  isFavorite?: boolean;
  createdAt?: string;
}

export interface DesignPlanStepSummary {
  step: number;
  label: string;
  detail: string;
}

export interface DesignPlan {
  objective: string;
  mode: 'poster' | 'news-card';
  selectedReferenceIds: string[];
  familyId: DesignStyleFamilyId;
  canvasWidth: number;
  canvasHeight: number;
  canvasRatio: '1:1' | '4:5' | '9:16' | '16:9';
  compositionPlan: string;
  textHierarchy: {
    headlineFont: DesignStyleProfile['bengaliFontStyle'];
    headlineSize: number;
    headlineAlign: 'left' | 'center' | 'right';
    highlightWords: string[];
    highlightStyle: 'rect' | 'rounded' | 'underline' | 'marker' | 'pill' | 'none';
    supportingSize: number;
  };
  palette: {
    bgPrimary: string;
    bgSecondary: string;
    accent: string;
    accentSecondary: string;
    textPrimary: string;
    textSecondary: string;
  };
  subjectPlacement: {
    position: DesignStyleProfile['mainSubjectPosition'];
    scale: DesignStyleProfile['subjectScale'];
    treatment: string;
    outlineStyle: 'none' | 'white' | 'red' | 'black' | 'gold' | 'custom';
    outlineColor: string;
    showPlaceholder: boolean;
  };
  visualAssetPrompt: string;
  layerBlueprint: string[];
  steps: DesignPlanStepSummary[];
  brandNotes: string;
  isDark: boolean;
}

export type NewsCardCategory =
  | 'breaking'
  | 'political'
  | 'sports'
  | 'international'
  | 'business'
  | 'technology'
  | 'entertainment';

export interface NewsCardCategoryMeta {
  id: NewsCardCategory;
  label: string;
  bengaliLabel: string;
  accentHex: string;
  secondaryHex: string;
  defaultBg: string;
}

export interface NewsCardDraft {
  category: NewsCardCategory;
  headline: string;
  highlightPhrase: string;
  supportingText: string;
  brandName: string;
  sourceAttribution: string;
  dateTimeText: string;
  footerText: string;
  watermarkText: string;
  watermarkOpacity: number;
  logoDataUrl: string | null;
  mainImageDataUrl: string | null;
  imageOutlineEnabled: boolean;
  referenceId: string;
  width: number;
  height: number;
  fontFamily: DesignStyleProfile['bengaliFontStyle'];
  useCustomAccent: boolean;
  accentHex: string;
}

export interface NativeMediaResult {
  ok: boolean;
  method: 'android-mediastore' | 'android-share' | 'web-share' | 'browser-download' | 'failed';
  message: string;
  uri?: string;
}
