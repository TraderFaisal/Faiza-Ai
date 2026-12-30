import type {
  MotionAtmosphereConfig,
  MotionCameraConfig,
  MotionEasingName,
  MotionKeyframe,
} from './creativeCatalog.ts';

export type MotionAspectRatio = '9:16' | '16:9' | '1:1' | '4:5';

export type MotionCaptionAnimation =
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

export type MotionTemplateCategory =
  | 'viral_reels'
  | 'tiktok'
  | 'youtube_shorts'
  | 'podcast'
  | 'cinematic'
  | 'gaming'
  | 'minimal'
  | 'neon'
  | 'luxury'
  | 'bangla_creator'
  | 'business'
  | 'animated_gradient';

export type MotionCaptionMode = 'word' | 'sentence';

export interface MotionWordTiming {
  word: string;
  startSec: number;
  endSec: number;
}

export interface MotionCaptionStyle {
  fontFamily: string;
  fontSize: number; // px relative to 1080p height scale
  fontWeight: number;
  color: string;
  highlightColor: string;
  gradientColors?: [string, string] | null;
  strokeColor: string;
  strokeWidth: number;
  shadowColor: string;
  shadowBlur: number;
  glowColor: string;
  glowIntensity: number; // 0-30
  backgroundColor: string;
  backgroundOpacity: number; // 0-1
  borderColor: string;
  borderWidth: number;
  borderRadius: number;
  animation: MotionCaptionAnimation;
  positionX: number; // 0-100 (%)
  positionY: number; // 0-100 (%)
  lineSpacing: number; // 1.0 - 1.8
  uppercase: boolean;
  maxWordsPerLine: number;
  animationDurationSec: number;
}

export interface MotionCaptionTemplate {
  id: string;
  name: string;
  category: MotionTemplateCategory;
  description: string;
  sampleText: string;
  previewBg: string;
  style: MotionCaptionStyle;
}

export interface MotionCaptionSegment {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
  speaker?: string;
  language?: string;
  words: MotionWordTiming[];
  styleOverride?: Partial<MotionCaptionStyle>;
}

export type MotionGraphicType =
  | 'animated_text'
  | 'lower_third'
  | 'name_tag'
  | 'subscribe'
  | 'follow'
  | 'sticker'
  | 'shape'
  | 'callout'
  | 'arrow'
  | 'highlight_box'
  | 'logo'
  | 'intro'
  | 'outro'
  | 'bg_overlay';

export interface MotionGraphicItem {
  id: string;
  type: MotionGraphicType;
  label: string;
  text: string;
  subtext?: string;
  startSec: number;
  endSec: number;
  x: number; // % 0-100
  y: number; // % 0-100
  scale: number; // 0.3 - 2.5
  rotation: number; // deg
  accentColor: string;
  secondaryColor: string;
  opacity: number; // 0-1
  animation: 'slide' | 'pop' | 'fade' | 'zoom' | 'pulse';
  locked?: boolean;
  hidden?: boolean;
  keyframes?: MotionKeyframe[];
}

export type MotionTransitionType = 'none' | 'fade' | 'zoom' | 'slide' | 'flash';

export type MotionColorGradeId =
  | 'original'
  | 'cinema_teal'
  | 'emerald_cyber'
  | 'warm_golden'
  | 'noir_bw'
  | 'vivid_reels'
  | 'pastel_soft'
  | 'cool_slate';

export interface MotionVideoEffects {
  colorGrade: MotionColorGradeId;
  brightness: number; // 50 - 150 (%)
  contrast: number; // 50 - 150 (%)
  saturation: number; // 0 - 200 (%)
  blur: number; // 0 - 12 (px)
  backgroundBlur: boolean;
  backgroundBlurStrength: number; // 8 - 40
  smartCropFit: 'contain' | 'cover';
  transition: MotionTransitionType;
  transitionDurationSec: number;
  vignette: number; // 0 - 1
}

export interface MotionClipSegment {
  id: string;
  label: string;
  sourceStartSec: number;
  sourceEndSec: number;
  timelineStartSec: number;
  volume: number; // 0 - 2
  muted: boolean;
  speed: number; // 0.5 - 2
}

export type MotionSfxId = 'whoosh' | 'pop' | 'ding' | 'boom' | 'click' | 'riser';

export interface MotionAudioClip {
  id: string;
  kind: 'bgm' | 'sfx';
  label: string;
  sfxId?: MotionSfxId;
  startSec: number;
  endSec: number;
  volume: number; // 0 - 1.5
}

export interface MotionSilenceRange {
  startSec: number;
  endSec: number;
  durationSec: number;
}

export interface MotionSceneMarker {
  timeSec: number;
  score: number;
  label: string;
}

export type MotionExportResolution = '720p' | '1080p' | '1440p' | '4k';
export type MotionExportFormat = 'mp4' | 'webm' | 'gif' | 'png';
export type MotionExportQuality = 'draft' | 'standard' | 'high';

export interface MotionProject {
  id: string;
  title: string;
  updatedAt: string;
  createdAt: string;
  aspectRatio: MotionAspectRatio;
  durationSec: number;
  mediaName?: string;
  mediaSizeBytes?: number;
  mediaType?: string;
  voiceStudioProjectId?: string | null;
  captionMode: MotionCaptionMode;
  activeTemplateId: string;
  captionStyle: MotionCaptionStyle;
  captions: MotionCaptionSegment[];
  graphics: MotionGraphicItem[];
  clips: MotionClipSegment[];
  audioClips: MotionAudioClip[];
  effects: MotionVideoEffects;
  silenceRanges: MotionSilenceRange[];
  skipSilence: boolean;
  sceneMarkers: MotionSceneMarker[];
  bgmName?: string;
  bgmVolume: number;
  videoVolume: number;
  language: string;
  timelineZoom: number; // 20 - 180 px/sec
  thumbnailDataUrl?: string;
  // Motion Studio V2 optional properties
  activePresetId?: string | null;
  camera?: MotionCameraConfig;
  atmosphere?: MotionAtmosphereConfig;
  easing?: MotionEasingName;
  speed?: number; // 0.25 - 3
  snapToGrid?: boolean;
}

export interface MotionCapabilities {
  ffmpegAvailable: boolean;
  ffprobeAvailable?: boolean;
  captionsReady?: boolean;
  ffmpegVersion?: string | null;
  ffprobeVersion?: string | null;
  ffmpegSource?: string;
  ffprobeSource?: string;
  mp4TranscodeSupported: boolean;
  gifExportSupported?: boolean;
  bengaliFontAvailable: boolean;
  maxUploadBytes: number;
  supportedResolutions: MotionExportResolution[];
  codecs: string[];
}

export const MOTION_SUPPORTED_VIDEO_ACCEPT =
  'video/mp4,video/webm,video/quicktime,video/x-matroska,.mp4,.mov,.webm,.mkv';

export const MOTION_SUPPORTED_AUDIO_ACCEPT =
  'audio/mpeg,audio/wav,audio/mp4,audio/ogg,audio/aac,.mp3,.wav,.m4a,.ogg,.aac';
