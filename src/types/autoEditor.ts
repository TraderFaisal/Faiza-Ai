import type { AutoEditVfxPlan } from './vfxEngine.ts';

export type AutoEditorPlatform = 'reels' | 'shorts' | 'tiktok' | 'youtube' | 'podcast' | 'custom';
export type AutoEditorAspectRatio = '9:16' | '16:9' | '1:1' | '4:5';
export type AutoEditorOrientation = 'portrait' | 'landscape' | 'square';
export type AutoEditorColorProfile =
  | 'original'
  | 'cinema_teal'
  | 'emerald_cyber'
  | 'warm_golden'
  | 'noir_bw'
  | 'vivid_reels'
  | 'pastel_soft'
  | 'cool_slate';

export type AutoEditorTransition = 'none' | 'fade' | 'wipeleft' | 'wiperight' | 'slideleft' | 'slideright' | 'circleopen' | 'smoothleft';

export type AutoEditorProjectStatus =
  | 'draft'
  | 'uploading'
  | 'analyzing'
  | 'plan_ready'
  | 'rendering'
  | 'completed'
  | 'failed';

export type AutoEditorJobStage =
  | 'queued'
  | 'uploading'
  | 'analyzing'
  | 'creating_plan'
  | 'processing_audio'
  | 'creating_graphics'
  | 'rendering'
  | 'quality_checking'
  | 'completed'
  | 'failed'
  | 'cancelled';

export type AutoEditorAssetKind =
  | 'source_video'
  | 'bgm'
  | 'sfx'
  | 'logo'
  | 'image_overlay'
  | 'proxy_video'
  | 'rendered_output'
  | 'thumbnail';

export type AutoEditorStorageBackend = 'local_disk' | 'gcs';

export interface AutoEditorMediaProbe {
  valid: boolean;
  error?: string | null;
  containerFormat: string | null;
  durationSec: number;
  sizeBytes: number;
  bitRate: number | null;
  hasVideo: boolean;
  hasAudio: boolean;
  videoCodec: string | null;
  audioCodec: string | null;
  width: number;
  height: number;
  rotation: number;
  displayWidth: number;
  displayHeight: number;
  orientation: AutoEditorOrientation;
  fps: number;
  isVariableFrameRate: boolean;
  pixelFormat: string | null;
  audioSampleRate: number | null;
  audioChannels: number | null;
  source: 'ffprobe' | 'ffmpeg_stderr';
}

export interface AutoEditorSilenceRange {
  id: string;
  startSec: number;
  endSec: number;
  durationSec: number;
  noiseDb: number;
  suggestedAction: 'cut' | 'keep' | 'shorten';
  userOverride?: 'cut' | 'keep';
  reason: string;
  touchesSpeech: boolean;
}

export interface AutoEditorSceneCut {
  timeSec: number;
  score: number;
  source: 'ffmpeg_scdet';
}

export interface AutoEditorAudioMetrics {
  hasAudio: boolean;
  meanVolumeDb: number | null;
  maxVolumeDb: number | null;
  noiseFloorEstimateDb: number | null;
  clippingDetected: boolean;
  qualityRating: 'good' | 'fair' | 'noisy' | 'silent' | 'no_audio';
  backgroundNoiseLevel: 'low' | 'moderate' | 'high' | 'unknown';
  energyPeaksSec: number[];
  source: 'ffmpeg_measured' | 'unavailable';
}

export interface AutoEditorWordTiming {
  word: string;
  startSec: number;
  endSec: number;
}

export interface AutoEditorTranscriptSegment {
  id: string;
  startSec: number;
  endSec: number;
  speakerKey: string;
  text: string;
  language: string | null;
  confidence: number | null;
  isImportant?: boolean;
  /** Strictly populated ONLY when STT provider returns real word timestamps. */
  words: AutoEditorWordTiming[] | null;
  source: 'stt_provider' | 'manual_edit';
}

export interface NormalizedBox {
  x: number; // 0..1 left
  y: number; // 0..1 top
  w: number; // 0..1 width
  h: number; // 0..1 height
  label?: string;
  confidence: number;
  uncertain?: boolean;
}

export interface AutoEditorVisualMoment {
  timeSec: number;
  description: string;
  importance: 'hook' | 'key_point' | 'demo' | 'reaction' | 'ending' | 'b_roll';
  confidence: number;
}

export interface AutoEditorVisualAnalysis {
  status: 'completed' | 'unavailable_no_key' | 'failed';
  providerUsed: string | null;
  framesAnalyzed: number;
  note: string;
  visiblePeopleCount: { value: number | null; confidence: number; uncertain: boolean };
  mainSpeakerBox: NormalizedBox | null;
  faceBoxes: NormalizedBox[];
  bodyBoxes: NormalizedBox[];
  objects: Array<{ label: string; confidence: number; uncertain: boolean; box?: NormalizedBox | null }>;
  productLocations: NormalizedBox[];
  safeTextZones: Array<{ zone: 'top' | 'bottom' | 'upper_left' | 'upper_right' | 'lower_third'; score: number }>;
  negativeSpaceHint: string | null;
  cameraMovement: { value: 'static' | 'pan' | 'tilt' | 'zoom' | 'handheld' | 'mixed' | 'unknown'; confidence: number };
  importantMoments: AutoEditorVisualMoment[];
  compositingRecommended: boolean;
  foregroundBackgroundNote: string | null;
}

export interface AutoEditorAnalysis {
  id: string;
  projectId: string;
  assetId: string;
  probe: AutoEditorMediaProbe;
  silenceRanges: AutoEditorSilenceRange[];
  sceneCuts: AutoEditorSceneCut[];
  audioMetrics: AutoEditorAudioMetrics;
  transcript: {
    status: 'completed' | 'no_audio' | 'unavailable' | 'failed';
    providerUsed: string | null;
    detectedLanguage: string | null;
    hasWordTimestamps: boolean;
    speakers: string[];
    segments: AutoEditorTranscriptSegment[];
    importantSentences: Array<{ segmentId: string; startSec: number; text: string; reason: string; confidence: number }>;
    errorMessage?: string | null;
  };
  visual: AutoEditorVisualAnalysis;
  uncertaintySummary: string[];
  createdAt: string;
}

export interface AutoEditCutSegment {
  id: string;
  sourceStartSec: number;
  sourceEndSec: number;
  timelineStartSec: number;
  durationSec: number;
  speed: number;
  transitionOut: AutoEditorTransition;
  transitionDurationSec: number;
  zoom: {
    enabled: boolean;
    startScale: number; // 1.0 - 1.35
    endScale: number;
    focusX: number; // 0..1 normalized
    focusY: number; // 0..1 normalized
    reason?: string;
  };
  keepAudio: boolean;
  reason?: string;
}

export interface AutoEditCaptionItem {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
  emphasisWords: string[];
  position: 'top' | 'bottom' | 'upper_center';
  marginYPercent: number;
  is3DAccent: boolean;
  words: AutoEditorWordTiming[] | null;
  speakerKey?: string;
}

export interface AutoEditTypographyOverlay {
  id: string;
  text: string;
  subtext?: string;
  style: 'title_3d' | 'kinetic_callout' | 'lower_third' | 'hook_badge' | 'outro_cta';
  startSec: number;
  endSec: number;
  position: 'top' | 'center' | 'bottom';
  xPercent: number;
  yPercent: number;
  accentColor: string;
  animation: 'pop' | 'slide' | 'fade' | 'zoom';
  reason?: string;
}

export interface AutoEditSfxCue {
  id: string;
  sfx: 'whoosh' | 'pop' | 'ding' | 'riser' | 'impact';
  timeSec: number;
  volume: number;
  reason?: string;
}

export interface AutoEditPlan {
  schemaVersion: '2.0';
  sourceMedia: {
    assetId: string;
    durationSec: number;
    width: number;
    height: number;
    fps: number;
    hasAudio: boolean;
    orientation: AutoEditorOrientation;
  };
  outputFormat: {
    aspectRatio: AutoEditorAspectRatio;
    targetPlatform: AutoEditorPlatform;
    resolution: '480p' | '720p' | '1080p' | '1440p' | '4k';
    fps: number;
    codec: 'h264' | 'vp9';
  };
  composition: {
    cropMode: 'smart_face_center' | 'center_fill' | 'blur_pad_fit';
    focusX: number; // 0..1
    focusY: number; // 0..1
    avoidFaceBoxes: NormalizedBox[];
    foregroundCompositing: boolean;
    compositingNote: string;
  };
  sceneBoundaries: number[];
  cuts: AutoEditCutSegment[];
  captions: {
    enabled: boolean;
    fontFamily: string;
    fontSize: number;
    primaryColor: string;
    highlightColor: string;
    outlineColor: string;
    useWordKaraoke: boolean;
    items: AutoEditCaptionItem[];
  };
  typography: AutoEditTypographyOverlay[];
  subjectMasks: Array<{
    startSec: number;
    endSec: number;
    box: NormalizedBox;
    purpose: 'reframe' | 'avoid_text' | 'product_focus';
  }>;
  colorProfile: AutoEditorColorProfile;
  audio: {
    denoise: boolean;
    normalizeLoudness: boolean;
    targetLufs: number;
    bgmAssetId: string | null;
    bgmMood: string;
    bgmVolume: number; // 0..1
    duckBgmUnderSpeech: boolean;
    sfxCues: AutoEditSfxCue[];
  };
  ending: {
    style: 'fade_out' | 'freeze_cta' | 'clean_cut';
    ctaText: string;
    durationSec: number;
  };
  timelineTracks: {
    videoClips: number;
    captionCount: number;
    overlayCount: number;
    sfxCount: number;
    estimatedOutputDurationSec: number;
    totalRemovedSec: number;
  };
  renderSettings: {
    quality: 'draft' | 'standard' | 'high';
    burnCaptions: boolean;
    watermark: boolean;
  };
  vfx?: AutoEditVfxPlan;
  warnings: string[];
}

export interface AutoEditorQualityReport {
  passed: boolean;
  checkedAt: string;
  fileExists: boolean;
  fileSizeBytes: number;
  containerValid: boolean;
  videoCodec: string | null;
  audioCodec: string | null;
  width: number;
  height: number;
  expectedWidth: number;
  expectedHeight: number;
  durationSec: number;
  expectedDurationSec: number;
  durationDriftSec: number;
  audioVideoSyncDeltaSec: number | null;
  blackFrameRatio: number | null;
  hasAudio: boolean;
  expectedAudio: boolean;
  accessible: boolean;
  issues: string[];
}

export interface AutoEditorAssetRecord {
  id: string;
  projectId: string;
  kind: AutoEditorAssetKind;
  storageBackend: AutoEditorStorageBackend;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  probe: AutoEditorMediaProbe | null;
  streamUrl: string;
  expiresAt: string | null;
  createdAt: string;
}

export interface AutoEditorEditPlanRecord {
  id: string;
  projectId: string;
  version: number;
  prompt: string;
  generatedBy: 'ai' | 'rule_fallback' | 'user_edit';
  providerUsed: string | null;
  summary: string;
  plan: AutoEditPlan;
  isLocked: boolean;
  createdAt: string;
}

export interface AutoEditorJobLog {
  timestamp: string;
  stage: AutoEditorJobStage;
  level: 'info' | 'warn' | 'error';
  message: string;
}

export interface AutoEditorRenderJobRecord {
  id: string;
  projectId: string;
  planId: string | null;
  jobType: 'analyze' | 'proxy' | 'preview_render' | 'final_render';
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
  stage: AutoEditorJobStage;
  stageLabel: string;
  progressPct: number;
  attempt: number;
  maxAttempts: number;
  outputAssetId: string | null;
  downloadUrl: string | null;
  qualityReport: AutoEditorQualityReport | null;
  errorMessage: string | null;
  logs: AutoEditorJobLog[];
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AutoEditorProjectSummary {
  id: string;
  title: string;
  targetPlatform: AutoEditorPlatform;
  aspectRatio: AutoEditorAspectRatio;
  targetDurationSec: number | null;
  stylePreset: string;
  language: string;
  status: AutoEditorProjectStatus;
  activePlanId: string | null;
  silenceThresholdDb: number;
  silenceMinSec: number;
  sourceAssetId: string | null;
  sourceFilename: string | null;
  sourceDurationSec: number | null;
  latestJobStatus: string | null;
  latestJobProgressPct: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface AutoEditorProjectDetail extends AutoEditorProjectSummary {
  description: string;
  voiceStudioProjectId: string | null;
  assets: AutoEditorAssetRecord[];
  latestAnalysis: AutoEditorAnalysis | null;
  plans: AutoEditorEditPlanRecord[];
  jobs: AutoEditorRenderJobRecord[];
}

export interface AutoEditorCapabilities {
  ffmpegAvailable: boolean;
  ffprobeAvailable: boolean;
  ffmpegVersion: string | null;
  ffprobeVersion: string | null;
  hasLibass: boolean;
  hasXfade: boolean;
  hasScdet: boolean;
  hasSidechainCompress: boolean;
  hasBengaliFont: boolean;
  hevcSupported: boolean;
  storageBackend: AutoEditorStorageBackend;
  gcsBucketConfigured: string | null;
  maxUploadBytes: number;
  chunkSizeBytes: number;
  maxConcurrentJobs: number;
  aiProvidersConfigured: {
    gemini: boolean;
    sttProviders: Array<{ id: string; label: string; configured: boolean; supportsWordTimings: boolean }>;
  };
  supportedFormats: string[];
  supportedAspectRatios: AutoEditorAspectRatio[];
  supportedResolutions: Array<'480p' | '720p' | '1080p' | '1440p' | '4k'>;
}

export interface AutoEditorWsEvent {
  type: 'job_progress' | 'job_completed' | 'job_failed' | 'job_cancelled' | 'connected' | 'pong' | 'error';
  projectId?: string;
  jobId?: string;
  timestamp: string;
  payload: Record<string, unknown>;
}
