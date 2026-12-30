export type CaptionCategoryId =
  | 'romantic-love'
  | 'flirty-sensual'
  | 'islamic-spiritual'
  | 'sad-emotional'
  | 'attitude-savage'
  | 'friendship'
  | 'life-philosophy'
  | 'motivation-success'
  | 'self-love-confidence'
  | 'nature-travel'
  | 'birthday-celebration'
  | 'family-relationships'
  | 'social-media-aesthetic'
  | 'news-current-affairs'
  | 'funny-witty';

export type CaptionLanguage = 'Bangla' | 'English' | 'Banglish';

export type CaptionMood =
  | 'Romantic'
  | 'Playful'
  | 'Peaceful'
  | 'Emotional'
  | 'Bold'
  | 'Warm'
  | 'Reflective'
  | 'Inspired'
  | 'Confident'
  | 'Wanderlust'
  | 'Celebratory'
  | 'Aesthetic'
  | 'Informative'
  | 'Funny'
  | 'Classy';

export type CaptionLength = 'Short' | 'Medium' | 'Long';

export type CaptionStyle =
  | 'Classy'
  | 'Emotional'
  | 'Aesthetic'
  | 'Deep'
  | 'Funny'
  | 'Warm'
  | 'Playful'
  | 'Inspired';

/**
 * Compact authored tuple format to keep 2,500+ real unique captions crisp in source and bundle.
 * [text, language, mood, style, extraTags?, flags?]
 * flags bitmask: 1 = trending, 2 = premiumQuote
 */
export type CaptionRawTuple = readonly [
  text: string,
  language: CaptionLanguage,
  mood: CaptionMood,
  style: CaptionStyle,
  extraTags?: string,
  flags?: number,
];

export interface CaptionItem {
  id: string;
  text: string;
  category: CaptionCategoryId;
  categoryLabel: string;
  language: CaptionLanguage;
  mood: CaptionMood;
  length: CaptionLength;
  style: CaptionStyle;
  tags: string[];
  trending: boolean;
  premiumQuote: boolean;
  normalizedKey: string;
  searchBlob: string;
}

export interface CaptionCategoryMeta {
  id: CaptionCategoryId;
  label: string;
  labelBn: string;
  emoji: string;
  description: string;
  accentHex: string;
  softBgClass: string;
  keywords: string[];
  sampleCount: number;
}

export type CaptionViewTab =
  | 'browse'
  | 'search'
  | 'trending'
  | 'quotes'
  | 'recent'
  | 'favorites'
  | 'ai';

export type CaptionStudioTarget =
  | 'poster-text'
  | 'news-editor'
  | 'news-poster-headline'
  | 'news-poster-subtitle'
  | 'news-poster-caption';

export interface CaptionStudioHandoff {
  id: string;
  target: CaptionStudioTarget;
  text: string;
  language: CaptionLanguage;
  category: CaptionCategoryId;
  categoryLabel: string;
  mood?: CaptionMood;
  style?: CaptionStyle;
  createdAt: string;
}

export interface CaptionFilterState {
  query: string;
  category: CaptionCategoryId | 'all';
  language: CaptionLanguage | 'all';
  mood: CaptionMood | 'all';
  length: CaptionLength | 'all';
  style: CaptionStyle | 'all';
}

export interface AiCaptionRequest {
  topic: string;
  mood: CaptionMood;
  category: CaptionCategoryId;
  language: CaptionLanguage;
  length: CaptionLength;
  style: CaptionStyle;
  excludeTexts?: string[];
}

export interface AiGeneratedCaption {
  id: string;
  text: string;
  category: CaptionCategoryId;
  categoryLabel: string;
  language: CaptionLanguage;
  mood: CaptionMood;
  length: CaptionLength;
  style: CaptionStyle;
}

export interface AiCaptionResponse {
  captions: AiGeneratedCaption[];
  provider: string;
  model: string;
}
