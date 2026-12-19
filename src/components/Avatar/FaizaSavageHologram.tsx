import React, { useEffect, useRef, useState } from 'react';
import {
  SAVAGE_AVATAR_FALLBACK_SRC,
  SAVAGE_AVATAR_IMAGE_SRC,
  SAVAGE_CHARACTER_ASPECT_RATIO,
  resolveFaizaEmotion,
  resolveSavageExpression,
} from '../../constants/savageConfig.ts';
import type {
  EmotionSignal,
  FaizaEmotion,
  JarvisState,
  SavageExpression,
  ScaleLevel,
} from '../../types/faiza.ts';

interface SavageParticle {
  xRatio: number;
  yRatio: number;
  radius: number;
  speed: number;
  driftPhase: number;
  driftAmp: number;
  alpha: number;
  tone: 'purple' | 'magenta' | 'crimson';
}

function createFireEmberParticles(count: number): SavageParticle[] {
  const tones: Array<SavageParticle['tone']> = ['purple', 'magenta', 'crimson'];
  return Array.from({ length: count }, (_, idx) => ({
    xRatio: 0.14 + Math.random() * 0.72,
    yRatio: 0.12 + Math.random() * 0.82,
    radius: 1.1 + Math.random() * 2.1,
    speed: 0.0012 + Math.random() * 0.0024,
    driftPhase: Math.random() * Math.PI * 2,
    driftAmp: 0.008 + Math.random() * 0.016,
    alpha: 0.25 + Math.random() * 0.55,
    tone: tones[idx % tones.length],
  }));
}

function getExpressionAnimationClass(
  expression: SavageExpression,
  faizaEmotion: FaizaEmotion,
  allowMotion: boolean,
  compactPreview: boolean
): string {
  if (!allowMotion || compactPreview) return '';
  if (faizaEmotion === 'sad') return 'animate-faiza-savage-sad';
  if (faizaEmotion === 'rage') return 'animate-faiza-savage-rage';
  if (faizaEmotion === 'affectionate') return 'animate-faiza-savage-affectionate';
  if (faizaEmotion === 'happy') return 'animate-faiza-savage-happy';
  switch (expression) {
    case 'Laughing':
      return 'animate-faiza-savage-laugh';
    case 'Side Eye':
      return 'animate-faiza-savage-sideeye';
    case 'Facepalm':
      return 'animate-faiza-savage-facepalm';
    case 'Angry but Funny':
      return 'animate-faiza-savage-angry';
    case 'Shocked':
      return 'animate-faiza-savage-shocked';
    case 'Wide Eyes':
      return 'animate-faiza-savage-wideeyes';
    case 'Supportive Face':
      return 'animate-faiza-savage-supportive';
    case 'Thinking':
      return 'animate-faiza-savage-think';
    case 'Confident':
    case 'Confident Smirk':
    case 'Evil Smile':
      return 'animate-faiza-savage-smirk';
    case 'Idle':
    default:
      return 'animate-faiza-savage-float';
  }
}

export interface FaizaSavageHologramProps {
  state: JarvisState;
  emotion?: EmotionSignal | null;
  faizaEmotion?: FaizaEmotion | null;
  audioLevel?: number;
  latestReplyText?: string;
  expressionOverride?: SavageExpression | null;
  autoExpression?: boolean;
  animationEnabled?: boolean;
  animationIntensity?: ScaleLevel;
  sizePx?: number;
  heightCss?: string;
  compactPreview?: boolean;
  onClick?: () => void;
  label?: string;
  className?: string;
}

export const FaizaSavageHologram: React.FC<FaizaSavageHologramProps> = ({
  state,
  emotion = null,
  faizaEmotion = null,
  audioLevel = 0,
  latestReplyText = '',
  expressionOverride = null,
  autoExpression = true,
  animationEnabled = true,
  animationIntensity = 'Balanced',
  sizePx = 300,
  heightCss,
  compactPreview = false,
  onClick,
  label = 'FAIZA AI Savage Mode Character',
  className = '',
}) => {
  const [imgSrc, setImgSrc] = useState(SAVAGE_AVATAR_IMAGE_SRC);
  const [imgFailed, setImgFailed] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

  const allowMotion = !prefersReducedMotion && animationEnabled && animationIntensity !== 'Low';
  const motionAmp = !allowMotion ? 0 : animationIntensity === 'High' ? 1.25 : 1;
  const clampedAudio = Math.max(0, Math.min(1, audioLevel));

  const activeExpression: SavageExpression =
    expressionOverride ||
    (autoExpression
      ? resolveSavageExpression({
          jarvisState: state,
          emotion,
          latestText: latestReplyText,
        })
      : 'Idle');

  const activeFaizaEmotion: FaizaEmotion =
    faizaEmotion ||
    resolveFaizaEmotion({
      latestText: latestReplyText,
      jarvisState: state,
      emotionSignal: emotion,
      autoDetect: autoExpression,
    });

  const isListening = state === 'LISTENING' || state === 'USER_SPEAKING';
  const isSpeaking = state === 'SPEAKING';
  const isThinking =
    state === 'THINKING' ||
    state === 'ANALYZING' ||
    state === 'SEARCHING' ||
    state === 'TOOL_EXECUTING' ||
    state === 'EXECUTING';
  const isError = state === 'ERROR';
  const isDimmed = state === 'OFFLINE' || state === 'QUIET_MODE';

  const liveRef = useRef({
    audioLevel: clampedAudio,
    isListening,
    isSpeaking,
    isThinking,
    isError,
    isDimmed,
    motionAmp,
    expression: activeExpression,
    faizaEmotion: activeFaizaEmotion,
  });
  liveRef.current = {
    audioLevel: clampedAudio,
    isListening,
    isSpeaking,
    isThinking,
    isError,
    isDimmed,
    motionAmp,
    expression: activeExpression,
    faizaEmotion: activeFaizaEmotion,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || compactPreview) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const particles = createFireEmberParticles(allowMotion ? 36 : 12);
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
        (s.isThinking
          ? 1.5
          : s.isSpeaking
            ? 1.35 + s.audioLevel * 0.75
            : s.isListening
              ? 1.15
              : 0.85) * Math.max(0.4, s.motionAmp);

      const intensity = s.isDimmed
        ? 0.35
        : s.isSpeaking
          ? 0.98 + s.audioLevel * 0.32
          : s.isListening
            ? 0.9 + s.audioLevel * 0.25
            : 0.78;

      for (const p of particles) {
        if (allowMotion) {
          p.yRatio -= p.speed * speedMult;
          p.driftPhase += 0.022 * speedMult;
          if (p.yRatio < 0.06) {
            p.yRatio = 0.9 + Math.random() * 0.06;
            p.xRatio = 0.14 + Math.random() * 0.72;
          }
        }

        const topFade = p.yRatio < 0.18 ? Math.max(0, (p.yRatio - 0.06) / 0.12) : 1;
        const botFade = p.yRatio > 0.86 ? Math.max(0, (0.96 - p.yRatio) / 0.1) : 1;
        const px = (p.xRatio + Math.sin(p.driftPhase) * p.driftAmp) * w;
        const py = p.yRatio * h;
        const alpha = Math.min(0.88, p.alpha * topFade * botFade * intensity);
        if (alpha <= 0.02) continue;

        ctx.beginPath();
        ctx.arc(px, py, p.radius * dpr, 0, Math.PI * 2);
        ctx.fillStyle =
          s.isError || s.faizaEmotion === 'rage'
            ? p.tone === 'magenta'
              ? `rgba(251, 113, 133, ${alpha})`
              : `rgba(239, 68, 68, ${alpha})`
            : s.faizaEmotion === 'sad'
              ? p.tone === 'crimson'
                ? `rgba(96, 165, 250, ${alpha})`
                : `rgba(103, 223, 255, ${alpha})`
              : s.faizaEmotion === 'happy'
                ? p.tone === 'crimson'
                  ? `rgba(250, 204, 21, ${alpha})`
                  : `rgba(52, 211, 153, ${alpha})`
                : s.faizaEmotion === 'affectionate'
                  ? p.tone === 'purple'
                    ? `rgba(244, 114, 182, ${alpha})`
                    : `rgba(251, 146, 189, ${alpha})`
                  : p.tone === 'crimson'
                    ? `rgba(244, 63, 94, ${alpha})`
                    : p.tone === 'magenta'
                      ? `rgba(232, 121, 249, ${alpha})`
                      : `rgba(168, 85, 247, ${alpha})`;
        ctx.fill();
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

  const containerHeight = heightCss || `${Math.round(sizePx)}px`;
  const motionClass = getExpressionAnimationClass(
    activeExpression,
    activeFaizaEmotion,
    allowMotion,
    compactPreview
  );
  const speakLift = allowMotion && isSpeaking ? -Math.round(clampedAudio * 4) : 0;
  const speakScale = allowMotion && isSpeaking ? 1 + clampedAudio * 0.032 : 1;

  const auraGradient =
    isError || activeFaizaEmotion === 'rage'
      ? 'radial-gradient(ellipse 72% 80% at 50% 52%, rgba(239, 68, 68, 0.38) 0%, rgba(225, 29, 72, 0.24) 45%, rgba(127, 29, 29, 0.18) 70%, transparent 84%)'
      : activeFaizaEmotion === 'sad'
        ? 'radial-gradient(ellipse 70% 78% at 50% 52%, rgba(56, 189, 248, 0.28) 0%, rgba(99, 102, 241, 0.22) 48%, transparent 82%)'
        : activeFaizaEmotion === 'happy'
          ? 'radial-gradient(ellipse 72% 80% at 50% 52%, rgba(250, 204, 21, 0.26) 0%, rgba(52, 211, 153, 0.22) 46%, rgba(168, 85, 247, 0.16) 70%, transparent 82%)'
          : activeFaizaEmotion === 'affectionate'
            ? 'radial-gradient(ellipse 72% 80% at 50% 52%, rgba(244, 114, 182, 0.34) 0%, rgba(232, 121, 249, 0.22) 48%, rgba(251, 113, 133, 0.14) 70%, transparent 82%)'
            : activeExpression === 'Supportive Face'
              ? 'radial-gradient(ellipse 70% 78% at 50% 52%, rgba(103, 223, 255, 0.24) 0%, rgba(168, 85, 247, 0.22) 48%, transparent 80%)'
              : isSpeaking || isListening
                ? 'radial-gradient(ellipse 72% 80% at 50% 52%, rgba(192, 38, 211, 0.34) 0%, rgba(244, 63, 94, 0.22) 44%, rgba(126, 34, 206, 0.24) 68%, transparent 82%)'
                : 'radial-gradient(ellipse 70% 78% at 50% 52%, rgba(168, 85, 247, 0.32) 0%, rgba(232, 121, 249, 0.18) 44%, rgba(244, 63, 94, 0.14) 66%, transparent 80%)';

  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-label={label}
      onKeyDown={(e) => {
        if (onClick && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClick();
        }
      }}
      className={`relative flex flex-col items-center justify-center select-none ${
        onClick
          ? 'cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400/80'
          : ''
      } ${className}`}
      style={{
        height: containerHeight,
        aspectRatio: SAVAGE_CHARACTER_ASPECT_RATIO,
        maxWidth: '100%',
      }}
    >
      {/* Layer 0: Purple & Crimson Cyberpunk Flame Aura behind character */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-[-14%] inset-y-[-6%] transition-opacity duration-500"
        style={{
          background: auraGradient,
          opacity: isDimmed ? 0.38 : 1,
        }}
      />

      {/* Layer 1: Subtle Neon Purple & Magenta Cyber Ring */}
      {!compactPreview && (
        <svg
          viewBox="0 0 360 360"
          aria-hidden="true"
          className={`pointer-events-none absolute w-[88%] h-auto top-[5%] opacity-75 ${
            allowMotion
              ? isThinking
                ? 'animate-[spin_14s_linear_infinite]'
                : 'animate-[spin_46s_linear_infinite]'
              : ''
          }`}
        >
          <defs>
            <linearGradient id="savageFlameRing" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#E879F9" stopOpacity="0.72" />
              <stop offset="50%" stopColor="#F43F5E" stopOpacity="0.62" />
              <stop offset="100%" stopColor="#9333EA" stopOpacity="0.58" />
            </linearGradient>
          </defs>
          <circle
            cx="180"
            cy="180"
            r="158"
            fill="none"
            stroke="url(#savageFlameRing)"
            strokeWidth="1.2"
            strokeDasharray="6 8"
            opacity="0.65"
          />
          <circle
            cx="180"
            cy="180"
            r="136"
            fill="none"
            stroke="#F43F5E"
            strokeOpacity="0.28"
            strokeWidth="1"
          />
        </svg>
      )}

      {/* Layer 2: Official Uploaded Savage Character PNG (Unfiltered, Transparent, object-contain) */}
      <div
        className={`relative z-10 w-full h-full flex items-end justify-center transition-transform duration-150 ease-out ${motionClass}`}
        style={{
          transform:
            speakLift || speakScale !== 1
              ? `translateY(${speakLift}px) scale(${speakScale})`
              : undefined,
        }}
      >
        {!imgFailed ? (
          <img
            src={imgSrc}
            alt={label}
            onError={() => {
              if (imgSrc !== SAVAGE_AVATAR_FALLBACK_SRC) {
                setImgSrc(SAVAGE_AVATAR_FALLBACK_SRC);
              } else {
                setImgFailed(true);
              }
            }}
            className="w-full h-full object-contain pointer-events-none select-none"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center rounded-2xl border border-fuchsia-500/35 bg-[#0D0618]/90 text-xs font-mono text-fuchsia-300">
            FAIZA SAVAGE ASSET
          </div>
        )}
      </div>

      {/* Layer 2b: Subtle ambient tear droplet shimmer during sad state (never crops character) */}
      {!compactPreview && activeFaizaEmotion === 'sad' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[28%] left-[44%] z-20 flex gap-6"
        >
          <span
            className={`block w-1.5 h-2.5 rounded-full bg-gradient-to-b from-sky-200 to-cyan-400/80 shadow-[0_0_8px_rgba(56,189,248,0.85)] ${
              allowMotion ? 'animate-faiza-savage-tear' : 'opacity-70'
            }`}
          />
          <span
            className={`block w-1.5 h-2.5 rounded-full bg-gradient-to-b from-sky-200 to-cyan-400/75 shadow-[0_0_8px_rgba(56,189,248,0.75)] ${
              allowMotion ? 'animate-faiza-savage-tear' : 'opacity-60'
            }`}
            style={allowMotion ? { animationDelay: '1.1s' } : undefined}
          />
        </div>
      )}

      {/* Layer 3: Subtle Ambient Flame Particles */}
      {!compactPreview && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 w-full h-full"
        />
      )}

      {/* Layer 4: Neon Purple-Red Cyberpunk Stage Base */}
      {!compactPreview && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-[1.5%] left-1/2 -translate-x-1/2 z-10 w-[72%] h-[7%] rounded-[50%] border transition-opacity duration-300 ${
            isListening && allowMotion ? 'animate-faiza-emitter-ripple' : ''
          }`}
          style={{
            borderColor: isError
              ? 'rgba(244, 63, 94, 0.78)'
              : isSpeaking
                ? 'rgba(232, 121, 249, 0.85)'
                : isListening
                  ? 'rgba(244, 63, 94, 0.75)'
                  : 'rgba(168, 85, 247, 0.55)',
            boxShadow: isSpeaking
              ? '0 0 22px rgba(232, 121, 249, 0.45), inset 0 0 12px rgba(244, 63, 94, 0.32)'
              : '0 0 16px rgba(168, 85, 247, 0.28)',
          }}
        />
      )}
    </div>
  );
};
