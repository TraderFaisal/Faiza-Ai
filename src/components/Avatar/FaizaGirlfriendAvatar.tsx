import React, { useEffect, useRef, useState } from 'react';
import type {
  AvatarAnimationState15,
  EmotionSignal,
  GirlfriendEmotionState,
  GirlfriendOutfitStyle,
  GirlfriendUltraEmotionId,
  JarvisState,
  ScaleLevel,
} from '../../types/faiza.ts';
import { getGirlfriendUltraEmotion } from '../../services/girlfriend/emotionController.ts';
import { GIRLFRIEND_OUTFIT_STYLES } from '../../services/girlfriend/girlfriendEngine.ts';
import { SemanticVectorIcon } from '../Icons/PremiumIcons.tsx';

/**
 * Official Cute Girlfriend Mode Avatar PNG asset.
 * Exact uploaded transparent RGBA PNG (1024x1536, aspect ratio 2:3) preserved unfiltered & uncropped.
 */
export const GIRLFRIEND_AVATAR_IMAGE_SRC =
  '/assets/aistudio/file_0000000097508211b18120d657f21364_863246f1.png';

export const GIRLFRIEND_AVATAR_ASPECT_RATIO = '1024 / 1536';

export interface GirlfriendEmotionMeta {
  id: GirlfriendEmotionState;
  label: string;
  emoji: string;
  accentHex: string;
  glowRgba: string;
  tagline: string;
}

export const GIRLFRIEND_EMOTIONS: GirlfriendEmotionMeta[] = [
  {
    id: 'Idle',
    label: 'Idle',
    emoji: '🌹',
    accentHex: '#F472B6',
    glowRgba: 'rgba(244, 114, 182, 0.28)',
    tagline: 'Sweet & ready with a rose',
  },
  {
    id: 'Happy',
    label: 'Happy',
    emoji: '😊',
    accentHex: '#F9A8D4',
    glowRgba: 'rgba(249, 168, 212, 0.34)',
    tagline: 'Warm smile & soft bounce',
  },
  {
    id: 'Shy',
    label: 'Shy',
    emoji: '🙈',
    accentHex: '#FDA4AF',
    glowRgba: 'rgba(253, 164, 175, 0.38)',
    tagline: 'Gentle tilt & soft blush',
  },
  {
    id: 'Blushing',
    label: 'Blushing',
    emoji: '😳',
    accentHex: '#FB7185',
    glowRgba: 'rgba(251, 113, 133, 0.42)',
    tagline: 'Rosy pink cheek glow',
  },
  {
    id: 'Cute Angry',
    label: 'Cute Angry',
    emoji: '😤',
    accentHex: '#F43F5E',
    glowRgba: 'rgba(244, 63, 94, 0.36)',
    tagline: 'Playful tiny pouty shake',
  },
  {
    id: 'Pouting',
    label: 'Pouting',
    emoji: '🥺',
    accentHex: '#E879F9',
    glowRgba: 'rgba(232, 121, 249, 0.34)',
    tagline: 'Cute downward tilt',
  },
  {
    id: 'Sleepy',
    label: 'Sleepy',
    emoji: '😴',
    accentHex: '#C084FC',
    glowRgba: 'rgba(192, 132, 252, 0.26)',
    tagline: 'Slow cozy float',
  },
  {
    id: 'Laughing',
    label: 'Laughing',
    emoji: '🤭',
    accentHex: '#F472B6',
    glowRgba: 'rgba(244, 114, 182, 0.4)',
    tagline: 'Giggly gentle bounce',
  },
  {
    id: 'Sad',
    label: 'Sad',
    emoji: '😢',
    accentHex: '#A78BFA',
    glowRgba: 'rgba(167, 139, 250, 0.26)',
    tagline: 'Soft gentle comfort',
  },
  {
    id: 'Thinking',
    label: 'Thinking',
    emoji: '🤔',
    accentHex: '#C084FC',
    glowRgba: 'rgba(192, 132, 252, 0.34)',
    tagline: 'Gentle side tilt',
  },
  {
    id: 'Speaking',
    label: 'Speaking',
    emoji: '💬',
    accentHex: '#F472B6',
    glowRgba: 'rgba(244, 114, 182, 0.42)',
    tagline: 'Voice-synced speaking',
  },
  {
    id: 'Listening',
    label: 'Listening',
    emoji: '👂',
    accentHex: '#D946EF',
    glowRgba: 'rgba(217, 70, 239, 0.36)',
    tagline: 'Gentle attentive pulse',
  },
  {
    id: 'Excited',
    label: 'Excited',
    emoji: '✨',
    accentHex: '#F9A8D4',
    glowRgba: 'rgba(249, 168, 212, 0.46)',
    tagline: 'Sparkly light bounce',
  },
];

export function getGirlfriendEmotionMeta(state: GirlfriendEmotionState): GirlfriendEmotionMeta {
  return GIRLFRIEND_EMOTIONS.find((item) => item.id === state) || GIRLFRIEND_EMOTIONS[0];
}

export function resolveGirlfriendEmotion(params: {
  jarvisState: JarvisState;
  emotion?: EmotionSignal | null;
  isSpeaking?: boolean;
  overrideAvatarState?: AvatarAnimationState15 | null;
  emotionOverride?: GirlfriendEmotionState | null;
  latestText?: string;
}): GirlfriendEmotionState {
  const {
    jarvisState,
    emotion,
    isSpeaking = false,
    overrideAvatarState = null,
    emotionOverride = null,
    latestText = '',
  } = params;

  // 1. Explicit Girlfriend emotion preview override
  if (emotionOverride) return emotionOverride;

  // 2. Active voice playback (always synchronized with real speaking events)
  if (isSpeaking || jarvisState === 'SPEAKING') return 'Speaking';

  // 3. Explicit 15-state Avatar Controller preview override
  if (overrideAvatarState) {
    switch (overrideAvatarState) {
      case 'SPEAKING':
        return 'Speaking';
      case 'LISTENING':
      case 'WAKING':
        return 'Listening';
      case 'THINKING':
      case 'CURIOUS':
      case 'FOCUSED':
        return 'Thinking';
      case 'HAPPY':
      case 'COMFORTING':
        return 'Happy';
      case 'EXCITED':
      case 'SURPRISED':
        return 'Excited';
      case 'SAD':
        return 'Sad';
      case 'SLEEPING':
        return 'Sleepy';
      case 'BLINKING':
        return 'Shy';
      case 'PROFESSIONAL':
      case 'IDLE':
      default:
        return 'Idle';
    }
  }

  // 4. Live voice / assistant state
  if (
    jarvisState === 'LISTENING' ||
    jarvisState === 'USER_SPEAKING' ||
    jarvisState === 'INTERRUPTED' ||
    jarvisState === 'WAITING_FOR_USER'
  ) {
    return 'Listening';
  }
  if (
    jarvisState === 'THINKING' ||
    jarvisState === 'ANALYZING' ||
    jarvisState === 'SEARCHING' ||
    jarvisState === 'TRANSCRIBING' ||
    jarvisState === 'EXECUTING' ||
    jarvisState === 'TOOL_EXECUTING'
  ) {
    return 'Thinking';
  }

  // 5. Subtle text cue nuance for shy / blushing / pouting / laughing / cute angry / sleepy
  const sample = latestText.trim();
  if (sample) {
    if (/blush|লাল|লজ্জা|😳|😊💕|🙈/i.test(sample)) {
      return /🙈|shy/i.test(sample) ? 'Shy' : 'Blushing';
    }
    if (/\b(shy|embarrassed)\b/i.test(sample)) return 'Shy';
    if (/\b(pout|hmph|humph|abhimani)\b|অভিমান|🥺|😒/i.test(sample)) return 'Pouting';
    if (/\b(cute angry|annoyed|rag|gussa)\b|রাগ|😤|😠/i.test(sample)) return 'Cute Angry';
    if (/\b(sleepy|good night|shubhoratri|ghum)\b|ঘুম|শুভরাত্রি|😴/i.test(sample)) return 'Sleepy';
    if (/\b(haha+|hehe+|lol|giggle)\b|হাহা|হিহি|😂|🤭/i.test(sample)) return 'Laughing';
  }

  // 6. Existing EmotionController signal mapping
  if (emotion) {
    switch (emotion.emotion) {
      case 'AFFECTIONATE':
        return 'Blushing';
      case 'PLAYFUL':
        return 'Laughing';
      case 'HAPPY':
        return 'Happy';
      case 'EXCITED':
      case 'SURPRISED':
        return 'Excited';
      case 'SAD':
      case 'EMPATHETIC':
        return 'Sad';
      case 'ANGRY':
      case 'FRUSTRATED':
        return 'Cute Angry';
      case 'CURIOUS':
      case 'CONFIDENT':
        return 'Thinking';
      case 'WHISPERING':
        return 'Sleepy';
      case 'CALM':
      case 'NEUTRAL':
      default:
        return 'Idle';
    }
  }

  return 'Idle';
}

function getGirlfriendAnimationClass(
  state: GirlfriendEmotionState,
  allowMotion: boolean,
  compactPreview: boolean
): string {
  if (!allowMotion || compactPreview) return '';
  switch (state) {
    case 'Happy':
      return 'animate-faiza-gf-happy';
    case 'Shy':
      return 'animate-faiza-gf-shy';
    case 'Blushing':
      return 'animate-faiza-gf-blushing';
    case 'Cute Angry':
      return 'animate-faiza-gf-angry';
    case 'Pouting':
      return 'animate-faiza-gf-pouting';
    case 'Sleepy':
      return 'animate-faiza-gf-sleepy';
    case 'Laughing':
      return 'animate-faiza-gf-laughing';
    case 'Sad':
      return 'animate-faiza-gf-sad';
    case 'Thinking':
      return 'animate-faiza-gf-thinking';
    case 'Speaking':
      return 'animate-faiza-gf-speaking';
    case 'Listening':
      return 'animate-faiza-gf-listening';
    case 'Excited':
      return 'animate-faiza-gf-excited';
    case 'Idle':
    default:
      return 'animate-faiza-gf-idle';
  }
}

interface RoseSparkleParticle {
  xRatio: number;
  yRatio: number;
  size: number;
  speedY: number;
  swayPhase: number;
  swayAmp: number;
  alpha: number;
  kind: 'petal' | 'sparkle';
  tone: 'pink' | 'lavender' | 'rose';
}

function createRoseSparkles(count: number): RoseSparkleParticle[] {
  const tones: Array<RoseSparkleParticle['tone']> = ['pink', 'lavender', 'rose'];
  return Array.from({ length: count }, (_, idx) => ({
    xRatio: 0.08 + Math.random() * 0.84,
    yRatio: 0.08 + Math.random() * 0.84,
    size: idx % 4 === 0 ? 2.6 + Math.random() * 2.2 : 1.0 + Math.random() * 1.5,
    speedY: 0.0007 + Math.random() * 0.0014,
    swayPhase: Math.random() * Math.PI * 2,
    swayAmp: 0.004 + Math.random() * 0.011,
    alpha: 0.25 + Math.random() * 0.45,
    kind: idx % 4 === 0 ? 'petal' : 'sparkle',
    tone: tones[idx % tones.length],
  }));
}

function getUltraAnimationClass(
  ultraEmotion: GirlfriendUltraEmotionId | null | undefined,
  fallbackState: GirlfriendEmotionState,
  allowMotion: boolean,
  compactPreview: boolean
): string {
  if (!allowMotion || compactPreview) return '';
  if (ultraEmotion) {
    const def = getGirlfriendUltraEmotion(ultraEmotion);
    switch (def.animation) {
      case 'crying_tremble':
        return 'animate-faiza-gf-crying';
      case 'scolding_wag':
        return 'animate-faiza-gf-scolding';
      case 'jealous_sway':
        return 'animate-faiza-gf-jealous';
      case 'dreamy_drift':
        return 'animate-faiza-gf-dreamy';
      case 'celebrating_bounce':
        return 'animate-faiza-gf-celebrating';
      case 'cute_angry_shake':
        return 'animate-faiza-gf-angry';
      case 'pouting_tilt':
        return 'animate-faiza-gf-pouting';
      case 'shy_tilt':
        return 'animate-faiza-gf-shy';
      case 'blushing_sway':
        return 'animate-faiza-gf-blushing';
      case 'giggle_bounce':
      case 'laughing_bounce':
        return 'animate-faiza-gf-laughing';
      case 'sleepy_float':
        return 'animate-faiza-gf-sleepy';
      case 'sad_drift':
        return 'animate-faiza-gf-sad';
      case 'thinking_tilt':
      case 'playful_tilt':
      case 'gentle_tilt':
        return 'animate-faiza-gf-thinking';
      case 'speaking_sync':
        return 'animate-faiza-gf-speaking';
      case 'listening_pulse':
        return 'animate-faiza-gf-listening';
      case 'excited_bounce':
        return 'animate-faiza-gf-excited';
      case 'soft_bounce':
      case 'light_bounce':
        return 'animate-faiza-gf-happy';
      case 'warm_sway':
      case 'gentle_float':
      default:
        return 'animate-faiza-gf-idle';
    }
  }
  return getGirlfriendAnimationClass(fallbackState, allowMotion, compactPreview);
}

export interface FaizaGirlfriendAvatarProps {
  state: JarvisState;
  emotion?: EmotionSignal | null;
  audioLevel?: number;
  isSpeaking?: boolean;
  overrideAvatarState?: AvatarAnimationState15 | null;
  emotionOverride?: GirlfriendEmotionState | null;
  ultraEmotion?: GirlfriendUltraEmotionId | null;
  ultraIntensity?: number;
  blushIntensity?: number;
  outfitStyle?: GirlfriendOutfitStyle;
  avatarScalePct?: number;
  animationEnabled?: boolean;
  latestReplyText?: string;
  animationIntensity?: ScaleLevel;
  sizePx?: number;
  heightCss?: string;
  compactPreview?: boolean;
  showStatusHud?: boolean;
  onClick?: () => void;
  label?: string;
  className?: string;
}

export const FaizaGirlfriendAvatar: React.FC<FaizaGirlfriendAvatarProps> = ({
  state,
  emotion = null,
  audioLevel = 0,
  isSpeaking = false,
  overrideAvatarState = null,
  emotionOverride = null,
  ultraEmotion = null,
  ultraIntensity,
  blushIntensity = 75,
  outfitStyle = 'classic_rose',
  avatarScalePct = 100,
  animationEnabled = true,
  latestReplyText = '',
  animationIntensity = 'Balanced',
  sizePx = 300,
  heightCss,
  compactPreview = false,
  showStatusHud = false,
  onClick,
  label = 'FAIZA Cute Girlfriend Avatar with Rose',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

  const allowMotion = animationEnabled && !prefersReducedMotion && animationIntensity !== 'Low';
  const motionAmp = !allowMotion ? 0 : animationIntensity === 'High' ? 1.18 : 1;
  const clampedAudio = Math.max(0, Math.min(1, audioLevel));

  const activeSpeaking = isSpeaking || state === 'SPEAKING';
  const isListening =
    state === 'LISTENING' ||
    state === 'USER_SPEAKING' ||
    state === 'INTERRUPTED' ||
    state === 'WAITING_FOR_USER';
  const isThinking =
    state === 'THINKING' ||
    state === 'ANALYZING' ||
    state === 'SEARCHING' ||
    state === 'TRANSCRIBING' ||
    state === 'EXECUTING' ||
    state === 'TOOL_EXECUTING';
  const isDimmed = state === 'OFFLINE' || state === 'QUIET_MODE';

  const activeUltraDef = ultraEmotion ? getGirlfriendUltraEmotion(ultraEmotion) : null;
  const activeEmotion = resolveGirlfriendEmotion({
    jarvisState: state,
    emotion,
    isSpeaking: activeSpeaking,
    overrideAvatarState,
    emotionOverride,
    latestText: latestReplyText,
  });
  const displayUltraDef = activeSpeaking
    ? getGirlfriendUltraEmotion('SPEAKING')
    : activeUltraDef;
  const emotionMeta = getGirlfriendEmotionMeta(activeEmotion);
  const outfitMeta =
    GIRLFRIEND_OUTFIT_STYLES.find((o) => o.id === outfitStyle) || GIRLFRIEND_OUTFIT_STYLES[0];

  const overlayKind = displayUltraDef
    ? displayUltraDef.overlay
    : activeEmotion === 'Shy' || activeEmotion === 'Blushing'
      ? 'blush'
      : activeEmotion === 'Sad'
        ? 'cry'
        : activeEmotion === 'Sleepy'
          ? 'sleepy'
          : activeEmotion === 'Cute Angry' || activeEmotion === 'Pouting'
            ? 'angry_pout'
            : activeEmotion === 'Laughing'
              ? 'giggle'
              : activeEmotion === 'Excited'
                ? 'celebrate'
                : 'none';

  const effectiveBlushOpacity =
    Math.max(0, Math.min(100, blushIntensity)) / 100 *
    (overlayKind === 'blush'
      ? 1
      : overlayKind === 'angry_pout' || overlayKind === 'jealous' || overlayKind === 'hearts'
        ? 0.55
        : 0);
  const showBlushOverlay = effectiveBlushOpacity > 0.04;
  const showCryOverlay = overlayKind === 'cry';
  const showSleepyOverlay = overlayKind === 'sleepy';
  const showFloatingMoodBadge =
    !compactPreview &&
    (overlayKind === 'angry_pout' ||
      overlayKind === 'jealous' ||
      overlayKind === 'giggle' ||
      overlayKind === 'celebrate' ||
      overlayKind === 'hearts' ||
      overlayKind === 'dreamy');
  const animationClass = getUltraAnimationClass(
    activeSpeaking ? 'SPEAKING' : ultraEmotion,
    activeEmotion,
    allowMotion,
    compactPreview
  );
  const displayLabel = displayUltraDef ? displayUltraDef.label : emotionMeta.label;
  const displayEmoji = displayUltraDef ? displayUltraDef.emoji : emotionMeta.emoji;
  const displayAccentHex = displayUltraDef ? displayUltraDef.accentHex : emotionMeta.accentHex;
  const displayGlowRgba = displayUltraDef ? displayUltraDef.glowRgba : emotionMeta.glowRgba;
  const displayIntensity =
    typeof ultraIntensity === 'number'
      ? Math.max(0, Math.min(100, Math.round(ultraIntensity)))
      : displayUltraDef?.defaultIntensity;
  const scaleFactor = Math.max(0.85, Math.min(1.18, avatarScalePct / 100));

  const liveRef = useRef({
    audioLevel: clampedAudio,
    activeSpeaking,
    isListening,
    isThinking,
    isDimmed,
    motionAmp,
    emotion: activeEmotion,
  });
  liveRef.current = {
    audioLevel: clampedAudio,
    activeSpeaking,
    isListening,
    isThinking,
    isDimmed,
    motionAmp,
    emotion: activeEmotion,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || compactPreview) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const particles = createRoseSparkles(allowMotion ? 28 : 10);
    let rafId = 0;

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      return { w: targetW, h: targetH, dpr };
    };

    const renderFrame = () => {
      const dims = syncSize();
      if (!dims) {
        if (allowMotion) rafId = window.requestAnimationFrame(renderFrame);
        return;
      }

      const { w, h, dpr } = dims;
      const s = liveRef.current;
      ctx.clearRect(0, 0, w, h);

      const speedMult =
        (s.activeSpeaking
          ? 1.3 + s.audioLevel * 0.65
          : s.emotion === 'Excited' || s.emotion === 'Laughing'
            ? 1.35
            : s.emotion === 'Sleepy'
              ? 0.55
              : s.isListening
                ? 1.1
                : 0.85) * Math.max(0.4, s.motionAmp);

      const intensity = s.isDimmed
        ? 0.35
        : s.activeSpeaking
          ? 0.96 + s.audioLevel * 0.3
          : s.emotion === 'Blushing' || s.emotion === 'Excited'
            ? 1.05
            : 0.78;

      for (const p of particles) {
        if (allowMotion) {
          p.yRatio -= p.speedY * speedMult;
          p.swayPhase += 0.018 * speedMult;
          if (p.yRatio < 0.05) {
            p.yRatio = 0.92 + Math.random() * 0.05;
            p.xRatio = 0.08 + Math.random() * 0.84;
          }
        }

        const topFade = p.yRatio < 0.16 ? Math.max(0, (p.yRatio - 0.05) / 0.11) : 1;
        const botFade = p.yRatio > 0.86 ? Math.max(0, (0.96 - p.yRatio) / 0.1) : 1;
        const px = (p.xRatio + Math.sin(p.swayPhase) * p.swayAmp) * w;
        const py = p.yRatio * h;
        const alpha = Math.min(0.75, p.alpha * topFade * botFade * intensity);
        if (alpha <= 0.02) continue;

        ctx.save();
        ctx.translate(px, py);
        if (p.kind === 'petal') {
          ctx.rotate(Math.sin(p.swayPhase * 1.4) * 0.55);
          ctx.fillStyle =
            p.tone === 'rose'
              ? `rgba(251, 113, 133, ${alpha})`
              : p.tone === 'lavender'
                ? `rgba(192, 132, 252, ${alpha})`
                : `rgba(249, 168, 212, ${alpha})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * dpr, p.size * 0.62 * dpr, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle =
            p.tone === 'lavender'
              ? `rgba(216, 180, 254, ${alpha})`
              : `rgba(253, 164, 175, ${alpha})`;
          ctx.beginPath();
          ctx.arc(0, 0, p.size * dpr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (allowMotion) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    renderFrame();
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [allowMotion, compactPreview]);

  // Subtle voice-synchronized movement driven by actual playback audio level
  const speakLift =
    allowMotion && activeSpeaking && !compactPreview
      ? -Math.min(5, 1.2 + clampedAudio * 4.2 * motionAmp)
      : 0;
  const speakScale =
    allowMotion && activeSpeaking && !compactPreview
      ? 1 + Math.min(0.028, clampedAudio * 0.028 * motionAmp)
      : 1;

  const auraGradient =
    activeEmotion === 'Blushing' || activeEmotion === 'Shy' || overlayKind === 'blush'
      ? 'radial-gradient(ellipse 70% 78% at 50% 48%, rgba(251, 113, 133, 0.36) 0%, rgba(244, 114, 182, 0.24) 44%, rgba(168, 85, 247, 0.16) 68%, transparent 82%)'
      : activeEmotion === 'Cute Angry' || overlayKind === 'angry_pout'
        ? 'radial-gradient(ellipse 68% 76% at 50% 50%, rgba(244, 63, 94, 0.32) 0%, rgba(232, 121, 249, 0.2) 48%, rgba(126, 34, 206, 0.14) 70%, transparent 82%)'
        : activeEmotion === 'Sleepy' || activeEmotion === 'Sad' || overlayKind === 'cry'
          ? 'radial-gradient(ellipse 68% 78% at 50% 50%, rgba(192, 132, 252, 0.28) 0%, rgba(167, 139, 250, 0.16) 48%, rgba(244, 114, 182, 0.1) 68%, transparent 82%)'
          : activeSpeaking || isListening
            ? 'radial-gradient(ellipse 72% 80% at 50% 50%, rgba(244, 114, 182, 0.36) 0%, rgba(192, 132, 252, 0.24) 46%, rgba(251, 113, 133, 0.16) 68%, transparent 82%)'
            : outfitMeta.auraGradient;

  const voiceStatusLabel = activeSpeaking
    ? 'Speaking'
    : isListening
      ? 'Listening'
      : isThinking
        ? 'Thinking'
        : state === 'QUIET_MODE'
          ? 'Muted'
          : state === 'OFFLINE'
            ? 'Offline'
            : 'Voice Ready';

  const containerHeight = heightCss || `${Math.round(sizePx)}px`;

  return (
    <div className={`relative flex flex-col items-center gap-2 select-none max-w-full ${className}`}>
      <div
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        aria-label={label}
        onClick={onClick}
        onKeyDown={(e) => {
          if (onClick && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            onClick();
          }
        }}
        className={`relative flex items-center justify-center ${
          onClick
            ? 'cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/80 rounded-2xl'
            : ''
        }`}
        style={{
          height: containerHeight,
          aspectRatio: GIRLFRIEND_AVATAR_ASPECT_RATIO,
          maxWidth: '100%',
        }}
      >
        {/* Layer 0: Soft Pink & Purple Ambient Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-[-14%] inset-y-[-6%] transition-all duration-500"
          style={{
            background: auraGradient,
            opacity: isDimmed ? 0.42 : 1,
          }}
        />

        {/* Layer 1: Subtle Soft Halo Ring */}
        {!compactPreview && (
          <svg
            viewBox="0 0 360 360"
            aria-hidden="true"
            className={`pointer-events-none absolute w-[88%] h-auto top-[4%] opacity-60 ${
              allowMotion
                ? activeSpeaking || activeEmotion === 'Listening'
                  ? 'animate-[spin_18s_linear_infinite]'
                  : 'animate-[spin_54s_linear_infinite]'
                : ''
            }`}
          >
            <defs>
              <linearGradient id="faizaGfHaloRing" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#F9A8D4" stopOpacity="0.65" />
                <stop offset="50%" stopColor="#C084FC" stopOpacity="0.52" />
                <stop offset="100%" stopColor="#FB7185" stopOpacity="0.55" />
              </linearGradient>
            </defs>
            <circle
              cx="180"
              cy="180"
              r="158"
              fill="none"
              stroke="url(#faizaGfHaloRing)"
              strokeWidth="1.2"
              strokeDasharray="6 10"
            />
          </svg>
        )}

        {/* Layer 2: Exact Uploaded Transparent PNG Character (Full uncropped rose, hair, face & hands) */}
        <div
          className={`relative z-10 w-full h-full flex items-center justify-center transition-transform duration-150 ease-out ${animationClass}`}
          style={{
            transform:
              speakLift || speakScale !== 1 || scaleFactor !== 1
                ? `translate3d(0, ${speakLift}px, 0) scale(${(speakScale * scaleFactor).toFixed(3)})`
                : undefined,
            transformOrigin: '50% 62%',
          }}
        >
          {!imgFailed ? (
            <img
              src={GIRLFRIEND_AVATAR_IMAGE_SRC}
              alt={label}
              onError={() => setImgFailed(true)}
              className="w-full h-full object-contain pointer-events-none select-none transition-[filter] duration-300"
              style={{
                filter: isDimmed
                  ? 'brightness(0.84) drop-shadow(0 0 12px rgba(192, 132, 252, 0.25))'
                  : activeEmotion === 'Blushing' || activeEmotion === 'Shy'
                    ? 'drop-shadow(0 0 18px rgba(251, 113, 133, 0.42)) drop-shadow(0 0 28px rgba(192, 132, 252, 0.24))'
                    : activeSpeaking
                      ? `drop-shadow(0 0 ${16 + Math.round(clampedAudio * 12)}px rgba(244, 114, 182, 0.48)) drop-shadow(0 0 26px rgba(192, 132, 252, 0.28))`
                      : 'drop-shadow(0 0 16px rgba(244, 114, 182, 0.32)) drop-shadow(0 0 28px rgba(192, 132, 252, 0.2))',
              }}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center rounded-2xl border border-pink-400/35 bg-[#120818]/90 text-xs font-mono text-pink-200 px-3 text-center">
              FAIZA Girlfriend Avatar unavailable
            </div>
          )}

          {/* Subtle Pink Cheek Blush Glow Overlay (intensity-controlled, never hides eyes or rose) */}
          {showBlushOverlay && !compactPreview && (
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 ${
                allowMotion ? 'animate-faiza-gf-blush-glow' : ''
              }`}
              style={{ opacity: effectiveBlushOpacity }}
            >
              <span
                className="absolute rounded-full"
                style={{
                  left: '40%',
                  top: '22.5%',
                  width: '12%',
                  height: '4.5%',
                  background:
                    'radial-gradient(ellipse at center, rgba(251, 113, 133, 0.56) 0%, rgba(244, 114, 182, 0.22) 55%, transparent 80%)',
                  filter: 'blur(6px)',
                }}
              />
              <span
                className="absolute rounded-full"
                style={{
                  left: '53%',
                  top: '23%',
                  width: '10.5%',
                  height: '4%',
                  background:
                    'radial-gradient(ellipse at center, rgba(251, 113, 133, 0.5) 0%, rgba(244, 114, 182, 0.2) 55%, transparent 80%)',
                  filter: 'blur(6px)',
                }}
              />
            </div>
          )}

          {/* Subtle Cute Crying Tear Sparkles (fictional crying/sad states only) */}
          {showCryOverlay && !compactPreview && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0">
              <span
                className={`absolute rounded-full bg-sky-200/90 shadow-[0_0_8px_rgba(147,197,253,0.9)] ${
                  allowMotion ? 'animate-faiza-gf-tear-drop' : ''
                }`}
                style={{ left: '53.5%', top: '20.5%', width: '4px', height: '7px' }}
              />
              <span
                className={`absolute rounded-full bg-sky-200/80 shadow-[0_0_8px_rgba(147,197,253,0.85)] ${
                  allowMotion ? 'animate-faiza-gf-tear-drop' : ''
                }`}
                style={{
                  left: '43.5%',
                  top: '22%',
                  width: '3.5px',
                  height: '6px',
                  animationDelay: '0.65s',
                }}
              />
            </div>
          )}

          {/* Subtle Sleepy Floating zZz Accent */}
          {showSleepyOverlay && !compactPreview && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0">
              <span
                className={`absolute text-purple-200 font-semibold text-xs ${
                  allowMotion ? 'animate-faiza-gf-zzz-float' : ''
                }`}
                style={{ right: '14%', top: '10%' }}
              >
                z
              </span>
              <span
                className={`absolute text-pink-200/90 font-semibold text-sm ${
                  allowMotion ? 'animate-faiza-gf-zzz-float' : ''
                }`}
                style={{ right: '8%', top: '6%', animationDelay: '0.9s' }}
              >
                Z
              </span>
            </div>
          )}

          {/* Playful Non-Obscuring Corner Expression Accent (scolding/jealous/giggle/celebrate/hearts) */}
          {showFloatingMoodBadge && (
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute right-[6%] top-[6%] w-7 h-7 rounded-full bg-[#120818]/80 border border-pink-400/45 flex items-center justify-center shadow-[0_0_12px_rgba(244,114,182,0.55)] ${
                allowMotion ? 'animate-faiza-gf-idle' : ''
              }`}
            >
              <SemanticVectorIcon token={displayEmoji} className="w-3.5 h-3.5" />
            </span>
          )}

          {/* Real Voice-Synced Lip/Speech Glow Indicator near lower frame (never covers rose/face) */}
          {activeSpeaking && !compactPreview && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-[8%] flex items-end gap-0.5 px-2 py-0.5 rounded-full bg-[#120818]/75 border border-pink-400/50"
            >
              {[0.55, 1, 0.78, 0.92, 0.5].map((m, idx) => (
                <span
                  key={idx}
                  className="w-0.5 rounded-full bg-pink-300 transition-all duration-75"
                  style={{
                    height: `${Math.max(4, Math.round((4 + clampedAudio * 10) * m))}px`,
                  }}
                />
              ))}
            </span>
          )}
        </div>

        {/* Layer 3: Subtle Floating Rose Petals & Sparkles */}
        {!compactPreview && (
          <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-20 w-full h-full"
          />
        )}

        {/* Layer 4: Soft Pink/Purple Voice Stage Glow Base */}
        {!compactPreview && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute bottom-[0.5%] left-1/2 -translate-x-1/2 z-10 w-[72%] h-[6%] rounded-[50%] border transition-all duration-300 ${
              isListening && allowMotion ? 'animate-faiza-emitter-ripple' : ''
            }`}
            style={{
              borderColor: activeSpeaking
                ? 'rgba(244, 114, 182, 0.85)'
                : isListening
                  ? 'rgba(217, 70, 239, 0.78)'
                  : showBlushOverlay
                    ? 'rgba(251, 113, 133, 0.75)'
                    : 'rgba(192, 132, 252, 0.48)',
              boxShadow: activeSpeaking
                ? '0 0 22px rgba(244, 114, 182, 0.48), inset 0 0 12px rgba(192, 132, 252, 0.34)'
                : '0 0 16px rgba(244, 114, 182, 0.24)',
            }}
          />
        )}
      </div>

      {/* Cute Emotion & Voice Status Indicators (compact row, never overlaps avatar or chat) */}
      {showStatusHud && !compactPreview && (
        <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px]">
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border bg-[#120A1D]/90 font-medium text-pink-100"
            style={{
              borderColor: `${displayAccentHex}70`,
              boxShadow: `0 0 12px ${displayGlowRgba}`,
            }}
          >
            <SemanticVectorIcon token={displayEmoji} className="w-3.5 h-3.5" />
            <span>{displayLabel}</span>
            {typeof displayIntensity === 'number' && (
              <span className="font-mono text-[9px] text-pink-200/80">{displayIntensity}%</span>
            )}
          </span>

          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-mono text-[10px] tracking-[0.08em] uppercase ${
              activeSpeaking
                ? 'border-pink-400/70 bg-pink-500/15 text-pink-200'
                : isListening
                  ? 'border-fuchsia-400/70 bg-fuchsia-500/15 text-fuchsia-200'
                  : 'border-purple-400/35 bg-[#120A1D]/80 text-purple-200/85'
            }`}
          >
            <span className="flex items-center gap-0.5 h-2.5" aria-hidden="true">
              {[0.5, 1, 0.72].map((mul, idx) => (
                <span
                  key={idx}
                  className="w-0.5 rounded-full transition-all duration-100"
                  style={{
                    backgroundColor: activeSpeaking
                      ? '#F472B6'
                      : isListening
                        ? '#E879F9'
                        : '#C084FC',
                    height: activeSpeaking
                      ? `${Math.max(30, Math.min(100, (0.35 + clampedAudio * 0.9) * mul * 100))}%`
                      : isListening
                        ? `${Math.max(35, Math.min(90, mul * 78))}%`
                        : '38%',
                  }}
                />
              ))}
            </span>
            <span>{voiceStatusLabel}</span>
          </span>
        </div>
      )}
    </div>
  );
};
