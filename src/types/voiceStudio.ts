export type VoiceStudioMediaKind = 'audio' | 'video';

export type VoiceStudioSttProviderId =
  | 'auto'
  | 'gemini_transcribe'
  | 'whisper_compat'
  | 'google_stt';

export type VoiceStudioJobStatus =
  | 'uploaded'
  | 'queued'
  | 'probing'
  | 'extracting_audio'
  | 'processing_audio'
  | 'chunking'
  | 'transcribing'
  | 'post_processing'
  | 'completed'
  | 'failed'
  | 'cancelled';

export type VoiceStudioExportFormat =
  | 'txt'
  | 'txt_timestamps'
  | 'txt_speakers'
  | 'txt_translated'
  | 'srt'
  | 'vtt'
  | 'docx'
  | 'pdf'
  | 'json'
  | 'csv'
  | 'chapters_txt'
  | 'summary_txt'
  | 'mp4_burned'
  | 'mp4_soft';

export type VoiceStudioCaptionPosition = 'bottom' | 'center' | 'top';

export type VoiceStudioCaptionAnimation =
  | 'none'
  | 'karaoke_pop'
  | 'fade'
  | 'slide_up'
  | 'glow_pulse';

export type VoiceStudioCaptionTemplateId =
  | 'neon_podcast'
  | 'yt_shorts'
  | 'fb_reels'
  | 'tiktok_bold'
  | 'ig_reels'
  | 'podcast_highlight'
  | 'cinematic_sub'
  | 'minimal_sub'
  | 'clean_broadcast'
  | 'edu_clarity'
  | 'motivational_gold'
  | 'bangla_cinema'
  | 'reels_punch';

export type VoiceStudioAspectRatio = 'original' | '9:16' | '16:9' | '1:1';
export type VoiceStudioVideoResolution = '480p' | '720p' | '1080p';
export type VoiceStudioVideoQuality = 'standard' | 'high';

export type VoiceStudioTranslationStyle =
  | 'natural'
  | 'formal'
  | 'conversational'
  | 'subtitle_friendly';

export type VoiceStudioTranscriptMode = 'edited' | 'original' | 'corrected';

export type VoiceStudioHighlightCategory =
  | 'important_discussion'
  | 'educational'
  | 'motivational'
  | 'interesting_question'
  | 'memorable_quote'
  | 'short_clip';

export interface VoiceStudioWordTiming {
  word: string;
  startSec: number;
  endSec: number;
  confidence?: number | null;
}

export interface VoiceStudioSpeaker {
  id: string;
  projectId: string;
  labelKey: string;
  displayName: string;
  color: string;
  segmentCount?: number;
}

export interface VoiceStudioSegment {
  id: string;
  projectId: string;
  segmentIndex: number;
  speakerKey: string;
  startSec: number;
  endSec: number;
  text: string;
  originalText: string;
  correctedText?: string | null;
  language?: string | null;
  confidence?: number | null;
  words?: VoiceStudioWordTiming[] | null;
}

export interface VoiceStudioTranslatedSegment {
  segmentId: string;
  segmentIndex: number;
  speakerKey: string;
  startSec: number;
  endSec: number;
  text: string;
  originalText: string;
}

export interface VoiceStudioTranslation {
  id: string;
  projectId: string;
  targetLanguage: string;
  translationStyle: VoiceStudioTranslationStyle;
  providerUsed: string;
  segments: VoiceStudioTranslatedSegment[];
  fullText: string;
  createdAt: string;
  updatedAt: string;
}

export interface VoiceStudioChapter {
  title: string;
  startSec: number;
  summary: string;
}

export interface VoiceStudioSpeakerSummary {
  speaker: string;
  summary: string;
}

export interface VoiceStudioQnaItem {
  question: string;
  answer: string;
}

export interface VoiceStudioPodcastTools {
  summary?: string;
  detailedNotes?: string;
  keyPoints?: string[];
  importantQuotes?: string[];
  topics?: string[];
  chapters?: VoiceStudioChapter[];
  speakerSummaries?: VoiceStudioSpeakerSummary[];
  qna?: VoiceStudioQnaItem[];
  actionItems?: string[];
  educationalNotes?: string[];
  titles?: string[];
  youtubeDescription?: string;
  socialCaption?: string;
  socialPosts?: string[];
  keywords?: string[];
  hashtags?: string[];
  providerUsed?: string;
  generatedAt?: string;
}

export interface VoiceStudioHighlight {
  id: string;
  title: string;
  category: VoiceStudioHighlightCategory;
  startSec: number;
  endSec: number;
  reason: string;
  captionSuggestion: string;
}

export interface VoiceStudioSilenceRange {
  startSec: number;
  endSec: number;
  durationSec: number;
}

export interface VoiceStudioAudioProcessingOptions {
  noiseReduction: boolean;
  voiceEnhancement: boolean;
  normalization: boolean;
  detectSilence: boolean;
  autoTrimSilence: boolean;
  silenceThresholdDb?: number;
  minSilenceDurationSec?: number;
}

export interface VoiceStudioAudioProcessingReport {
  applied: VoiceStudioAudioProcessingOptions;
  silenceRanges: VoiceStudioSilenceRange[];
  speechSegmentsCount: number;
  totalSilenceSec: number;
  trimmedDurationSec?: number | null;
  analyzedAt: string;
}

export interface VoiceStudioProcessingLog {
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  stage: string;
  message: string;
}

export interface VoiceStudioUsageStats {
  providerUsed?: string | null;
  audioDurationSec: number;
  chunksProcessed: number;
  retriesUsed: number;
  elapsedMs: number;
  estimatedCostUsd?: number | null;
  hasRealWordTimings: boolean;
  wordCount: number;
}

export interface VoiceStudioCaptionStyle {
  templateId: VoiceStudioCaptionTemplateId;
  fontFamily: string;
  fontSize: number;
  fontWeight: '400' | '500' | '600' | '700' | '800';
  textColor: string;
  backgroundColor: string;
  backgroundOpacity: number;
  outlineColor: string;
  outlineWidth: number;
  shadow: boolean;
  position: VoiceStudioCaptionPosition;
  safeAreaMarginPct: number; // 4..20
  animation: VoiceStudioCaptionAnimation;
  animationSpeed: number; // 0.5..2
  highlightActiveWord: boolean;
  highlightColor: string;
  showSpeakerLabel: boolean;
  useTranslation: boolean;
  maxCharsPerLine: number;
  maxWordsPerLine: number;
  maxCaptionDurationSec: number;
  aspectRatio: VoiceStudioAspectRatio;
  videoResolution: VoiceStudioVideoResolution;
  videoQuality: VoiceStudioVideoQuality;
}

export interface VoiceStudioMediaMetadata {
  originalFilename: string;
  mimeType: string;
  extension: string;
  mediaKind: VoiceStudioMediaKind;
  sizeBytes: number;
  durationSec: number;
  sampleRate?: number | null;
  channels?: number | null;
  audioCodec?: string | null;
  videoCodec?: string | null;
  width?: number | null;
  height?: number | null;
  hasVideo: boolean;
  hasAudio: boolean;
  waveformPeaks: number[];
}

export interface VoiceStudioExportRecord {
  id: string;
  projectId: string;
  format: VoiceStudioExportFormat;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  language?: string | null;
  status: 'ready' | 'processing' | 'failed';
  errorMessage?: string | null;
  createdAt: string;
  expiresAt?: string | null;
}

export interface VoiceStudioTranscribeOptions {
  language?: string;
  provider?: VoiceStudioSttProviderId;
  providerPriority?: Exclude<VoiceStudioSttProviderId, 'auto'>[];
  enableDiarization?: boolean;
  removeFillerWords?: boolean;
  autoCorrectGrammar?: boolean;
  chunkDurationSec?: number;
  audioProcessing?: Partial<VoiceStudioAudioProcessingOptions>;
}

export interface VoiceStudioProject {
  id: string;
  title: string;
  thumbnailDataUrl?: string | null;
  status: VoiceStudioJobStatus;
  stageLabel: string;
  progressPct: number;
  chunksTotal: number;
  chunksDone: number;
  sourceLanguage: string;
  detectedLanguage?: string | null;
  sttProviderRequested: VoiceStudioSttProviderId;
  sttProviderUsed?: string | null;
  removeFillerWords: boolean;
  enableDiarization: boolean;
  mediaExpired: boolean;
  retentionHours: number;
  hasCorrectedTranscript: boolean;
  exportCount: number;
  media: VoiceStudioMediaMetadata;
  captionStyle: VoiceStudioCaptionStyle;
  podcastTools: VoiceStudioPodcastTools;
  highlights: VoiceStudioHighlight[];
  audioProcessingReport?: VoiceStudioAudioProcessingReport | null;
  processingLogs: VoiceStudioProcessingLog[];
  usageStats?: VoiceStudioUsageStats | null;
  lastJobOptions?: VoiceStudioTranscribeOptions | null;
  errorMessage?: string | null;
  expiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface VoiceStudioProjectDetail extends VoiceStudioProject {
  speakers: VoiceStudioSpeaker[];
  segments: VoiceStudioSegment[];
  translations: VoiceStudioTranslation[];
  exports: VoiceStudioExportRecord[];
}

export interface VoiceStudioProviderInfo {
  id: VoiceStudioSttProviderId;
  label: string;
  configured: boolean;
  supportsDiarization: boolean;
  supportsTimestamps: boolean;
  supportsWordTimings: boolean;
  note: string;
}

export const VOICE_STUDIO_SUPPORTED_AUDIO_EXTS = [
  '.mp3',
  '.wav',
  '.m4a',
  '.aac',
  '.flac',
  '.ogg',
] as const;

export const VOICE_STUDIO_SUPPORTED_VIDEO_EXTS = [
  '.mp4',
  '.mov',
  '.mkv',
  '.webm',
] as const;

export const VOICE_STUDIO_SUPPORTED_EXTS = [
  ...VOICE_STUDIO_SUPPORTED_AUDIO_EXTS,
  ...VOICE_STUDIO_SUPPORTED_VIDEO_EXTS,
] as const;

export const VOICE_STUDIO_MAX_FILE_BYTES = 200 * 1024 * 1024; // 200 MB

export const VOICE_STUDIO_LANGUAGES: Array<{ code: string; label: string; nativeLabel: string }> = [
  { code: 'auto', label: 'Auto Detect', nativeLabel: 'Auto' },
  { code: 'bn', label: 'Bengali', nativeLabel: 'বাংলা' },
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'bn-en', label: 'Banglish (Mixed)', nativeLabel: 'বাংলা + EN' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { code: 'ur', label: 'Urdu', nativeLabel: 'اردو' },
  { code: 'ar', label: 'Arabic', nativeLabel: 'العربية' },
  { code: 'es', label: 'Spanish', nativeLabel: 'Español' },
  { code: 'fr', label: 'French', nativeLabel: 'Français' },
  { code: 'ja', label: 'Japanese', nativeLabel: '日本語' },
  { code: 'tr', label: 'Turkish', nativeLabel: 'Türkçe' },
  { code: 'id', label: 'Indonesian', nativeLabel: 'Bahasa' },
];

export const TRANSLATION_STYLES: Array<{
  id: VoiceStudioTranslationStyle;
  label: string;
  desc: string;
}> = [
  { id: 'natural', label: 'Natural', desc: 'Balanced everyday accuracy.' },
  { id: 'formal', label: 'Formal', desc: 'Broadcast & newsroom tone.' },
  { id: 'conversational', label: 'Conversational', desc: 'Warm podcast/creator speech.' },
  { id: 'subtitle_friendly', label: 'Subtitle-Friendly', desc: 'Concise readable captions.' },
];

export const DEFAULT_AUDIO_PROCESSING: VoiceStudioAudioProcessingOptions = {
  noiseReduction: false,
  voiceEnhancement: false,
  normalization: false,
  detectSilence: true,
  autoTrimSilence: false,
  silenceThresholdDb: -32,
  minSilenceDurationSec: 0.7,
};

export const SPEAKER_PALETTE = [
  '#4ade80',
  '#38bdf8',
  '#fbbf24',
  '#f472b6',
  '#a78bfa',
  '#fb7185',
  '#2dd4bf',
  '#fb923c',
];

export const DEFAULT_CAPTION_STYLE: VoiceStudioCaptionStyle = {
  templateId: 'neon_podcast',
  fontFamily: 'Noto Sans Bengali',
  fontSize: 30,
  fontWeight: '700',
  textColor: '#F8FAFC',
  backgroundColor: '#0A0D0C',
  backgroundOpacity: 0.72,
  outlineColor: '#000000',
  outlineWidth: 2,
  shadow: true,
  position: 'bottom',
  safeAreaMarginPct: 9,
  animation: 'karaoke_pop',
  animationSpeed: 1,
  highlightActiveWord: true,
  highlightColor: '#4ADE80',
  showSpeakerLabel: false,
  useTranslation: false,
  maxCharsPerLine: 42,
  maxWordsPerLine: 6,
  maxCaptionDurationSec: 4,
  aspectRatio: 'original',
  videoResolution: '720p',
  videoQuality: 'standard',
};

export const CAPTION_TEMPLATES: Array<{
  id: VoiceStudioCaptionTemplateId;
  name: string;
  category: string;
  description: string;
  style: Partial<VoiceStudioCaptionStyle>;
}> = [
  {
    id: 'neon_podcast',
    name: 'Neon Podcast',
    category: 'Podcast',
    description: 'Dark pill with neon green active word highlight.',
    style: {
      fontFamily: 'Noto Sans Bengali',
      fontSize: 30,
      fontWeight: '700',
      textColor: '#F8FAFC',
      backgroundColor: '#0B0F0D',
      backgroundOpacity: 0.78,
      outlineColor: '#000000',
      outlineWidth: 2,
      shadow: true,
      position: 'bottom',
      animation: 'karaoke_pop',
      highlightActiveWord: true,
      highlightColor: '#4ADE80',
      maxWordsPerLine: 6,
    },
  },
  {
    id: 'yt_shorts',
    name: 'YouTube Shorts',
    category: 'Short Video',
    description: 'High-energy vertical 9:16 bold captions.',
    style: {
      fontFamily: 'Baloo Da 2',
      fontSize: 38,
      fontWeight: '800',
      textColor: '#FFFFFF',
      backgroundColor: '#050505',
      backgroundOpacity: 0.55,
      outlineColor: '#000000',
      outlineWidth: 4,
      shadow: true,
      position: 'center',
      animation: 'karaoke_pop',
      highlightActiveWord: true,
      highlightColor: '#22C55E',
      aspectRatio: '9:16',
      maxWordsPerLine: 4,
    },
  },
  {
    id: 'fb_reels',
    name: 'Facebook Reels',
    category: 'Short Video',
    description: 'Readable mobile-first Reels captions with soft dark box.',
    style: {
      fontFamily: 'Hind Siliguri',
      fontSize: 34,
      fontWeight: '700',
      textColor: '#FFFFFF',
      backgroundColor: '#0F172A',
      backgroundOpacity: 0.75,
      outlineColor: '#000000',
      outlineWidth: 2,
      shadow: true,
      position: 'bottom',
      animation: 'slide_up',
      highlightActiveWord: true,
      highlightColor: '#38BDF8',
      aspectRatio: '9:16',
      maxWordsPerLine: 5,
    },
  },
  {
    id: 'tiktok_bold',
    name: 'TikTok Punch',
    category: 'Short Video',
    description: 'Heavy outlined yellow highlight for fast cuts.',
    style: {
      fontFamily: 'Outfit',
      fontSize: 40,
      fontWeight: '800',
      textColor: '#FFFFFF',
      backgroundColor: '#000000',
      backgroundOpacity: 0,
      outlineColor: '#000000',
      outlineWidth: 5,
      shadow: true,
      position: 'center',
      animation: 'karaoke_pop',
      highlightActiveWord: true,
      highlightColor: '#FDE047',
      aspectRatio: '9:16',
      maxWordsPerLine: 3,
    },
  },
  {
    id: 'ig_reels',
    name: 'Instagram Reels',
    category: 'Short Video',
    description: 'Clean editorial sans with glow active word.',
    style: {
      fontFamily: 'Plus Jakarta Sans',
      fontSize: 32,
      fontWeight: '600',
      textColor: '#F8FAFC',
      backgroundColor: '#0B0E0D',
      backgroundOpacity: 0.45,
      outlineColor: '#000000',
      outlineWidth: 1,
      shadow: true,
      position: 'center',
      animation: 'glow_pulse',
      highlightActiveWord: true,
      highlightColor: '#A78BFA',
      aspectRatio: '9:16',
      maxWordsPerLine: 4,
    },
  },
  {
    id: 'podcast_highlight',
    name: 'Podcast Highlight',
    category: 'Podcast',
    description: 'Square 1:1 clip layout with speaker label visible.',
    style: {
      fontFamily: 'Noto Sans Bengali',
      fontSize: 32,
      fontWeight: '700',
      textColor: '#FFFFFF',
      backgroundColor: '#111827',
      backgroundOpacity: 0.85,
      outlineColor: '#000000',
      outlineWidth: 2,
      shadow: true,
      position: 'bottom',
      showSpeakerLabel: true,
      animation: 'fade',
      highlightActiveWord: true,
      highlightColor: '#4ADE80',
      aspectRatio: '1:1',
      maxWordsPerLine: 6,
    },
  },
  {
    id: 'cinematic_sub',
    name: 'Cinematic',
    category: 'Film',
    description: 'Refined wide 16:9 serif film subtitle feel.',
    style: {
      fontFamily: 'Noto Serif Bengali',
      fontSize: 28,
      fontWeight: '500',
      textColor: '#F1F5F9',
      backgroundColor: '#000000',
      backgroundOpacity: 0,
      outlineColor: '#000000',
      outlineWidth: 2,
      shadow: true,
      position: 'bottom',
      animation: 'fade',
      highlightActiveWord: false,
      highlightColor: '#F1F5F9',
      aspectRatio: '16:9',
      maxWordsPerLine: 8,
    },
  },
  {
    id: 'minimal_sub',
    name: 'Minimal',
    category: 'Clean',
    description: 'Quiet edge-less captions for documentaries.',
    style: {
      fontFamily: 'Plus Jakarta Sans',
      fontSize: 26,
      fontWeight: '500',
      textColor: '#E5E7EB',
      backgroundColor: '#000000',
      backgroundOpacity: 0.32,
      outlineColor: '#000000',
      outlineWidth: 1,
      shadow: true,
      position: 'bottom',
      animation: 'none',
      highlightActiveWord: false,
      highlightColor: '#4ADE80',
      maxWordsPerLine: 7,
    },
  },
  {
    id: 'clean_broadcast',
    name: 'Pro Interview',
    category: 'Broadcast',
    description: 'Lower-third newsroom bar with speaker names.',
    style: {
      fontFamily: 'Hind Siliguri',
      fontSize: 28,
      fontWeight: '600',
      textColor: '#FFFFFF',
      backgroundColor: '#111827',
      backgroundOpacity: 0.9,
      outlineColor: '#000000',
      outlineWidth: 0,
      shadow: false,
      position: 'bottom',
      showSpeakerLabel: true,
      animation: 'none',
      highlightActiveWord: false,
      highlightColor: '#38BDF8',
      maxWordsPerLine: 7,
    },
  },
  {
    id: 'edu_clarity',
    name: 'Educational',
    category: 'Learning',
    description: 'High-contrast top/bottom crisp study captions.',
    style: {
      fontFamily: 'Anek Bangla',
      fontSize: 30,
      fontWeight: '600',
      textColor: '#F8FAFC',
      backgroundColor: '#0D1915',
      backgroundOpacity: 0.88,
      outlineColor: '#000000',
      outlineWidth: 1,
      shadow: false,
      position: 'bottom',
      animation: 'fade',
      highlightActiveWord: true,
      highlightColor: '#2DD4BF',
      maxWordsPerLine: 7,
    },
  },
  {
    id: 'motivational_gold',
    name: 'Motivational',
    category: 'Creator',
    description: 'Warm amber spotlight for quotes & speeches.',
    style: {
      fontFamily: 'Oswald',
      fontSize: 36,
      fontWeight: '700',
      textColor: '#FEF9C3',
      backgroundColor: '#000000',
      backgroundOpacity: 0.5,
      outlineColor: '#000000',
      outlineWidth: 3,
      shadow: true,
      position: 'center',
      animation: 'slide_up',
      highlightActiveWord: true,
      highlightColor: '#FBBF24',
      maxWordsPerLine: 5,
    },
  },
  {
    id: 'bangla_cinema',
    name: 'Bangla Classic',
    category: 'Film',
    description: 'Classic yellow subtitle with sharp black stroke.',
    style: {
      fontFamily: 'Noto Serif Bengali',
      fontSize: 32,
      fontWeight: '600',
      textColor: '#FDE047',
      backgroundColor: '#000000',
      backgroundOpacity: 0,
      outlineColor: '#000000',
      outlineWidth: 3,
      shadow: true,
      position: 'bottom',
      animation: 'none',
      highlightActiveWord: false,
      highlightColor: '#FDE047',
      maxWordsPerLine: 7,
    },
  },
];

export const CAPTION_FONT_OPTIONS = [
  'Noto Sans Bengali',
  'Noto Serif Bengali',
  'Hind Siliguri',
  'Anek Bangla',
  'Baloo Da 2',
  'Tiro Bangla',
  'Plus Jakarta Sans',
  'Outfit',
  'Oswald',
  'Bebas Neue',
  'Cairo',
  'Amiri',
  'JetBrains Mono',
];
