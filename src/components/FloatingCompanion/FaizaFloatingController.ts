import type { JarvisState } from '../../types/faiza.ts';
import type { AgentTaskSession, FloatingOrbVisualState } from '../../services/automation/types.ts';
import { isCapacitorNative } from '../../utils/nativeRuntime.ts';
import { DeviceAutomationBridge } from '../../services/automation/DeviceAutomationBridge.ts';

export type PetAnimationState =
  | 'IDLE'
  | 'LISTENING'
  | 'THINKING'
  | 'SPEAKING'
  | 'SUCCESS'
  | 'ERROR'
  | 'SLEEPING';

export type FloatingAssistantState =
  | 'IDLE'
  | 'LISTENING'
  | 'PROCESSING'
  | 'SPEAKING'
  | 'ERROR';

export type PetSnapSide = 'left' | 'right';

export interface PetEdgePosition {
  side: PetSnapSide;
  yRatio: number;
}

export interface PetScreenCoords {
  x: number;
  y: number;
  side: PetSnapSide;
  yRatio: number;
}

export interface PlatformFloatingCapability {
  isNativeAndroid: boolean;
  canFloatOverOtherApps: boolean;
  modeLabel: string;
  explanation: string;
}

export const FAIZA_MASCOT_ASSET_PATH =
  '/assets/aistudio/file_000000009c2c8211a2a23cbc282c812b_ca5fd928.png';

export const ISLAMIC_MASCOT_ASSET_PATH =
  '/assets/aistudio/file_0000000077d8821186eaded27c610b3d_50524518.png';

export const BUSINESSMAN_MASCOT_ASSET_PATH =
  '/assets/aistudio/file_000000007a088211b97bba8cb89c1f07_ac5c38da.png';

export const PET_INACTIVITY_SLEEP_MS = 45_000;
const PET_STORAGE_KEY = 'faiza_floating_pet_pos_v1';
const PET_VISIBILITY_KEY = 'faiza_floating_pet_minimized_v1';

export function getPetSizeForViewport(viewportWidth: number): number {
  if (viewportWidth < 640) return 60;
  if (viewportWidth < 1024) return 66;
  return 72;
}

export function getSafeViewportBounds(viewportWidth: number, viewportHeight: number, petSize: number) {
  const isMobile = viewportWidth < 768;
  const edgePad = isMobile ? 12 : 20;
  const minY = isMobile ? 64 : 72;
  const bottomReserve = isMobile ? 88 : 24;
  const maxY = Math.max(minY, viewportHeight - petSize - bottomReserve);
  const minX = edgePad;
  const maxX = Math.max(minX, viewportWidth - petSize - edgePad);
  return { minX, maxX, minY, maxY, edgePad };
}

export function computePetCoords(
  position: PetEdgePosition,
  viewportWidth: number,
  viewportHeight: number,
  petSize: number
): PetScreenCoords {
  const { minX, maxX, minY, maxY } = getSafeViewportBounds(viewportWidth, viewportHeight, petSize);
  const clampedRatio = Math.max(0, Math.min(1, position.yRatio));
  const x = position.side === 'left' ? minX : maxX;
  const y = Math.round(minY + clampedRatio * (maxY - minY));
  return { x, y, side: position.side, yRatio: clampedRatio };
}

export function snapCoordsToEdge(
  rawX: number,
  rawY: number,
  viewportWidth: number,
  viewportHeight: number,
  petSize: number
): PetScreenCoords {
  const { minX, maxX, minY, maxY } = getSafeViewportBounds(viewportWidth, viewportHeight, petSize);
  const clampedY = Math.max(minY, Math.min(maxY, rawY));
  const clampedX = Math.max(minX, Math.min(maxX, rawX));
  const centerX = clampedX + petSize / 2;
  const side: PetSnapSide = centerX < viewportWidth / 2 ? 'left' : 'right';
  const span = Math.max(1, maxY - minY);
  const yRatio = Math.max(0, Math.min(1, (clampedY - minY) / span));
  return {
    x: side === 'left' ? minX : maxX,
    y: Math.round(clampedY),
    side,
    yRatio,
  };
}

export function loadSavedPetPosition(): PetEdgePosition {
  if (typeof window === 'undefined') {
    return { side: 'right', yRatio: 0.78 };
  }
  try {
    const raw = window.localStorage.getItem(PET_STORAGE_KEY);
    if (!raw) return { side: 'right', yRatio: 0.78 };
    const parsed = JSON.parse(raw) as Partial<PetEdgePosition>;
    const side: PetSnapSide = parsed.side === 'left' ? 'left' : 'right';
    const yRatio =
      typeof parsed.yRatio === 'number' && Number.isFinite(parsed.yRatio)
        ? Math.max(0, Math.min(1, parsed.yRatio))
        : 0.78;
    return { side, yRatio };
  } catch {
    return { side: 'right', yRatio: 0.78 };
  }
}

export function savePetPosition(pos: PetEdgePosition): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PET_STORAGE_KEY, JSON.stringify(pos));
  } catch {
    // ignore storage quota errors
  }
}

export function loadPetMinimizedPref(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(PET_VISIBILITY_KEY) === '1';
  } catch {
    return false;
  }
}

export function savePetMinimizedPref(minimized: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PET_VISIBILITY_KEY, minimized ? '1' : '0');
  } catch {
    // ignore
  }
}

export interface ResolvePetStateInput {
  jarvisState: JarvisState;
  isSpeaking: boolean;
  isStreaming: boolean;
  isTranscribing?: boolean;
  continuousVoiceActive: boolean;
  singleDictationActive: boolean;
  chatError: string | null;
  agentSession: AgentTaskSession | null;
  nativeOrbState: FloatingOrbVisualState;
  successUntil: number;
  errorUntil: number;
  isSleeping: boolean;
  now?: number;
}

export function resolvePetAnimationState(input: ResolvePetStateInput): PetAnimationState {
  const now = input.now ?? Date.now();

  if (input.isSpeaking || input.jarvisState === 'SPEAKING' || input.nativeOrbState === 'SPEAKING') {
    return 'SPEAKING';
  }

  if (
    input.singleDictationActive ||
    input.jarvisState === 'LISTENING' ||
    input.jarvisState === 'USER_SPEAKING' ||
    input.nativeOrbState === 'LISTENING'
  ) {
    return 'LISTENING';
  }

  if (
    input.isTranscribing ||
    input.isStreaming ||
    input.jarvisState === 'TRANSCRIBING' ||
    input.jarvisState === 'ANALYZING' ||
    input.jarvisState === 'THINKING' ||
    input.jarvisState === 'SEARCHING' ||
    input.jarvisState === 'EXECUTING' ||
    input.jarvisState === 'TOOL_EXECUTING' ||
    input.nativeOrbState === 'THINKING' ||
    input.nativeOrbState === 'EXECUTING' ||
    input.agentSession?.state === 'EXECUTING' ||
    input.agentSession?.state === 'PLANNING'
  ) {
    return 'THINKING';
  }

  if (
    input.jarvisState === 'ERROR' ||
    input.nativeOrbState === 'ERROR' ||
    input.agentSession?.state === 'FAILED' ||
    Boolean(input.chatError) ||
    now < input.errorUntil
  ) {
    return 'ERROR';
  }

  if (
    input.nativeOrbState === 'SUCCESS' ||
    input.agentSession?.state === 'COMPLETED' ||
    now < input.successUntil
  ) {
    return 'SUCCESS';
  }

  if (input.continuousVoiceActive) {
    return 'LISTENING';
  }

  if (input.isSleeping) {
    return 'SLEEPING';
  }

  return 'IDLE';
}

export function resolveAssistantLifecycleState(state: PetAnimationState): FloatingAssistantState {
  switch (state) {
    case 'LISTENING':
      return 'LISTENING';
    case 'THINKING':
      return 'PROCESSING';
    case 'SPEAKING':
      return 'SPEAKING';
    case 'ERROR':
      return 'ERROR';
    case 'IDLE':
    case 'SUCCESS':
    case 'SLEEPING':
    default:
      return 'IDLE';
  }
}

export function toNativeOrbState(state: PetAnimationState): FloatingOrbVisualState {
  switch (state) {
    case 'LISTENING':
      return 'LISTENING';
    case 'THINKING':
      return 'THINKING';
    case 'SPEAKING':
      return 'SPEAKING';
    case 'SUCCESS':
      return 'SUCCESS';
    case 'ERROR':
      return 'ERROR';
    case 'SLEEPING':
    case 'IDLE':
    default:
      return 'IDLE';
  }
}

export function getPetStatusMeta(
  state: PetAnimationState,
  isIslamicMode = false,
  isBusinessMode = false
): {
  label: string;
  hint: string;
} {
  if (isBusinessMode) {
    switch (state) {
      case 'LISTENING':
        return { label: 'Listening', hint: 'Ask about margins, ROI, or strategy' };
      case 'THINKING':
        return { label: 'Analyzing', hint: 'Evaluating unit economics & CEO strategy' };
      case 'SPEAKING':
        return { label: 'Briefing', hint: 'FAIZA Business voice briefing active' };
      case 'SUCCESS':
        return { label: 'Ready', hint: 'Executive analysis complete' };
      case 'ERROR':
        return { label: 'Notice', hint: 'Check notice or retry briefing' };
      case 'SLEEPING':
        return { label: 'Standby', hint: 'Tap for business strategy or finance math' };
      case 'IDLE':
      default:
        return { label: 'Business Brain', hint: 'CEO Strategy, Finance & Growth Mode' };
    }
  }

  if (isIslamicMode) {
    switch (state) {
      case 'LISTENING':
        return { label: 'Listening', hint: 'Attentive — ask in Bangla or English' };
      case 'THINKING':
        return { label: 'Reflecting', hint: 'Preparing Quran & Sahih Hadith answer' };
      case 'SPEAKING':
        return { label: 'Speaking', hint: 'FAIZA Islamic voice reply active' };
      case 'SUCCESS':
        return { label: 'Ready', hint: 'Guidance completed' };
      case 'ERROR':
        return { label: 'Notice', hint: 'Check notice or try again gently' };
      case 'SLEEPING':
        return { label: 'Peaceful', hint: 'Tap to ask an Islamic question' };
      case 'IDLE':
      default:
        return { label: 'Islamic Mode', hint: 'Ask about Quran, Hadith, Dua or Salah' };
    }
  }

  switch (state) {
    case 'LISTENING':
      return { label: 'Listening', hint: 'Microphone active — speak naturally' };
    case 'THINKING':
      return { label: 'Processing', hint: 'Understanding & generating response' };
    case 'SPEAKING':
      return { label: 'Speaking', hint: 'FAIZA voice reply active' };
    case 'SUCCESS':
      return { label: 'Ready', hint: 'Response completed' };
    case 'ERROR':
      return { label: 'Error', hint: 'Check notice or try again' };
    case 'SLEEPING':
      return { label: 'Idle', hint: 'Tap to talk with FAIZA' };
    case 'IDLE':
    default:
      return { label: 'Idle', hint: 'Tap mic or type anything' };
  }
}

export function getFaizaCompanionGreeting(
  language?: string,
  isIslamicMode = false,
  isBusinessMode = false
): string {
  const hour = new Date().getHours();
  if (isBusinessMode) {
    if (language === 'Bangla') {
      return 'FAIZA Business Brain — লাভ, মার্জিন, মার্কেটিং বা স্ট্র্যাটেজি নিয়ে কী পরিকল্পনা করবো?';
    }
    if (language === 'Banglish') {
      return 'FAIZA Business Brain — profit, ROI, marketing ba startup strategy niye bolo ki plan korbo?';
    }
    return 'FAIZA Business Brain — Share your numbers, idea, or goal for CEO-grade strategy.';
  }
  if (isIslamicMode) {
    if (language === 'Bangla') {
      return 'আমি ফাইজা (Islamic Mode) — কুরআন, হাদিস বা নামাজ নিয়ে কী জানতে চাও?';
    }
    if (language === 'Banglish') {
      return 'Ami Faiza (Islamic Mode) — Quran, Hadith ba Dua niye ki jante chao?';
    }
    return 'FAIZA Islamic Edition — Ask respectfully about Quran, Hadith, or daily Islam.';
  }
  if (language === 'Bangla') {
    if (hour < 12) return 'সুপ্রভাত! আমি ফাইজা — কী সাহায্য করতে পারি?';
    if (hour < 18) return 'হ্যালো! আমি শুনছি — কিছু বলবে?';
    return 'শুভ সন্ধ্যা! বলো, আমি সাথেই আছি।';
  }
  if (language === 'Banglish') {
    if (hour < 12) return 'Good morning! Ami Faiza — bolo ki korbo?';
    if (hour < 18) return 'Hey! Ami shunchi — bolo ki help lagbe?';
    return 'Shuvo sondha! Bolo, ami ready achi.';
  }
  if (hour < 12) return 'Good morning — FAIZA is ready whenever you are.';
  if (hour < 18) return 'Hi there — tap the mic or type anything for FAIZA.';
  return 'Good evening — I am right here if you need anything.';
}

export function getPlatformFloatingCapability(): PlatformFloatingCapability {
  const nativeAndroid = DeviceAutomationBridge.isNativeAndroid() || isCapacitorNative();
  if (nativeAndroid) {
    return {
      isNativeAndroid: true,
      canFloatOverOtherApps: true,
      modeLabel: 'Android Overlay Ready',
      explanation:
        'Inside the FAIZA Android app, granting "Display over other apps" lets the floating mascot hover above WhatsApp, Chrome, and other apps via a foreground service.',
    };
  }
  return {
    isNativeAndroid: false,
    canFloatOverOtherApps: false,
    modeLabel: 'In-App Companion',
    explanation:
      'In a browser or PWA, the companion floats seamlessly across all FAIZA pages. System-wide floating over other apps requires the FAIZA Android APK.',
  };
}
