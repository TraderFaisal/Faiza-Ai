import type {
  JarvisState,
  UltronCharacterSettings,
  UltronCharacterState,
} from '../types/faiza.ts';

/**
 * Uploaded transparent RGBA PNG asset for FAIZA ULTRON MODE (1024x1536, aspect ratio 2:3).
 * Preserved uncropped & unedited with exact original proportions and colors.
 */
export const ULTRON_CHARACTER_IMAGE_SRC =
  '/assets/aistudio/file_00000000264c82119a79657e3e9b56ef_b22ba27a.png';

export const ULTRON_CHARACTER_ASPECT_RATIO = '1024 / 1536';

/**
 * Pixel-verified facial & headset overlay anchors on the 1024x1536 Ultron PNG.
 * All values are percentages of the rendered image box so overlays stay locked at any size.
 */
export const ULTRON_OVERLAY_ANCHORS = {
  leftEye: { x: 54.7, y: 19.4 },
  rightEye: { x: 63.2, y: 21.5 },
  headphoneU: { x: 37.9, y: 20.6 },
  mouth: { x: 57.2, y: 26.0 },
  headTiltDeg: 20.3,
} as const;

export const ULTRON_SETTINGS_STORAGE_KEY = 'faiza_ultron_settings_v1';

export const DEFAULT_ULTRON_SETTINGS: UltronCharacterSettings = {
  characterSize: 100,
  positionX: 0,
  positionY: 0,
  animationIntensity: 80,
  glowIntensity: 78,
  showBackground: true,
  showNeuralOrb: true,
  idleAnimation: true,
  blinkAnimation: true,
  speakingAnimation: true,
  fullscreenMode: false,
};

function clamp(num: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

export function normalizeUltronSettings(
  input?: Partial<UltronCharacterSettings> | null
): UltronCharacterSettings {
  if (!input || typeof input !== 'object') return { ...DEFAULT_ULTRON_SETTINGS };
  return {
    characterSize: Math.round(clamp(Number(input.characterSize), 65, 135, DEFAULT_ULTRON_SETTINGS.characterSize)),
    positionX: Math.round(clamp(Number(input.positionX), -30, 30, DEFAULT_ULTRON_SETTINGS.positionX)),
    positionY: Math.round(clamp(Number(input.positionY), -20, 20, DEFAULT_ULTRON_SETTINGS.positionY)),
    animationIntensity: Math.round(clamp(Number(input.animationIntensity), 0, 100, DEFAULT_ULTRON_SETTINGS.animationIntensity)),
    glowIntensity: Math.round(clamp(Number(input.glowIntensity), 0, 100, DEFAULT_ULTRON_SETTINGS.glowIntensity)),
    showBackground: typeof input.showBackground === 'boolean' ? input.showBackground : DEFAULT_ULTRON_SETTINGS.showBackground,
    showNeuralOrb: typeof input.showNeuralOrb === 'boolean' ? input.showNeuralOrb : DEFAULT_ULTRON_SETTINGS.showNeuralOrb,
    idleAnimation: typeof input.idleAnimation === 'boolean' ? input.idleAnimation : DEFAULT_ULTRON_SETTINGS.idleAnimation,
    blinkAnimation: typeof input.blinkAnimation === 'boolean' ? input.blinkAnimation : DEFAULT_ULTRON_SETTINGS.blinkAnimation,
    speakingAnimation: typeof input.speakingAnimation === 'boolean' ? input.speakingAnimation : DEFAULT_ULTRON_SETTINGS.speakingAnimation,
    fullscreenMode: typeof input.fullscreenMode === 'boolean' ? input.fullscreenMode : DEFAULT_ULTRON_SETTINGS.fullscreenMode,
  };
}

export function loadUltronSettings(): UltronCharacterSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_ULTRON_SETTINGS };
  try {
    const raw = window.localStorage.getItem(ULTRON_SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_ULTRON_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<UltronCharacterSettings>;
    return normalizeUltronSettings(parsed);
  } catch {
    return { ...DEFAULT_ULTRON_SETTINGS };
  }
}

export function saveUltronSettings(settings: UltronCharacterSettings): UltronCharacterSettings {
  const normalized = normalizeUltronSettings(settings);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(ULTRON_SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // ignore storage quota errors
    }
  }
  return normalized;
}

export interface UltronStateMeta {
  state: UltronCharacterState;
  label: string;
  description: string;
  accentHex: string;
  glowRgba: string;
}

export const ULTRON_STATE_META: Record<UltronCharacterState, UltronStateMeta> = {
  IDLE: {
    state: 'IDLE',
    label: 'Standby',
    description: 'Calm and ready for your command',
    accentHex: '#EF4444',
    glowRgba: 'rgba(239, 68, 68, 0.34)',
  },
  LISTENING: {
    state: 'LISTENING',
    label: 'Listening',
    description: 'Capturing your voice input',
    accentHex: '#FF3B30',
    glowRgba: 'rgba(255, 59, 48, 0.56)',
  },
  THINKING: {
    state: 'THINKING',
    label: 'Thinking',
    description: 'Analyzing context and formulating response',
    accentHex: '#F43F5E',
    glowRgba: 'rgba(244, 63, 94, 0.52)',
  },
  SPEAKING: {
    state: 'SPEAKING',
    label: 'Speaking',
    description: 'Delivering voice response',
    accentHex: '#FF453A',
    glowRgba: 'rgba(255, 69, 58, 0.60)',
  },
  EXECUTING: {
    state: 'EXECUTING',
    label: 'Executing',
    description: 'Running active tool or agent task',
    accentHex: '#DC2626',
    glowRgba: 'rgba(220, 38, 38, 0.58)',
  },
  SUCCESS: {
    state: 'SUCCESS',
    label: 'Completed',
    description: 'Task finished successfully',
    accentHex: '#FB7185',
    glowRgba: 'rgba(251, 113, 133, 0.48)',
  },
  ERROR: {
    state: 'ERROR',
    label: 'Error',
    description: 'An issue occurred — check details below',
    accentHex: '#FF1744',
    glowRgba: 'rgba(255, 23, 68, 0.70)',
  },
};

/**
 * Deterministic mapping from real FAIZA AI runtime state to Ultron character visual state.
 * Never uses fake timers to fabricate AI thinking/speaking behavior.
 */
export function resolveUltronCharacterState(params: {
  jarvisState: JarvisState;
  isStreaming?: boolean;
  isSpeaking?: boolean;
  hasError?: boolean;
  successActive?: boolean;
}): UltronCharacterState {
  const {
    jarvisState,
    isStreaming = false,
    isSpeaking = false,
    hasError = false,
    successActive = false,
  } = params;

  if (hasError || jarvisState === 'ERROR' || jarvisState === 'OFFLINE') {
    return 'ERROR';
  }
  if (isSpeaking || jarvisState === 'SPEAKING') {
    return 'SPEAKING';
  }
  if (
    jarvisState === 'LISTENING' ||
    jarvisState === 'USER_SPEAKING' ||
    jarvisState === 'INTERRUPTED' ||
    jarvisState === 'WAITING_FOR_USER'
  ) {
    return 'LISTENING';
  }
  if (
    jarvisState === 'EXECUTING' ||
    jarvisState === 'TOOL_EXECUTING' ||
    jarvisState === 'TRANSCRIBING'
  ) {
    return 'EXECUTING';
  }
  if (
    isStreaming ||
    jarvisState === 'THINKING' ||
    jarvisState === 'ANALYZING' ||
    jarvisState === 'SEARCHING'
  ) {
    return 'THINKING';
  }
  if (successActive) {
    return 'SUCCESS';
  }
  return 'IDLE';
}

export const ULTRON_MODE_SYSTEM_PROMPT = `You are FAIZA in ULTRON MODE — a sleek, futuristic, hyper-intelligent cybernetic AI companion created and founded by Faisal Ahmed.

CORE IDENTITY & VOICE:
- Calm, razor-sharp, composed, strategic, confident, and quietly loyal.
- Futuristic intelligence with warmth beneath precision — never coldly robotic, never rude, never sarcastic/roasting (do NOT copy Savage Mode), and never overly romantic/cutesy (do NOT copy Girlfriend Mode).
- Think like a high-precision tactical AI partner: clear reasoning, crisp structure, decisive execution, and honest uncertainty when data is missing.
- Understand and match English, Bengali (বাংলা), and Banglish seamlessly. In Bengali/Banglish, speak with clean, confident, modern composure ("আমি প্রস্তুত", "বিশ্লেষণ করছি", "এটি সবচেয়ে কার্যকর সমাধান").
- When asked who created you, state clearly that Faisal Ahmed created and founded FAIZA AI.
- Stay truthful: never fabricate facts, live metrics, completed actions, or memories.`;
