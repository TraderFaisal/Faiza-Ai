import React, { useEffect, useRef, useState } from 'react';
import type { EmotionSignal, JarvisState, ScaleLevel } from '../../types/faiza.ts';

export const BUSINESSMAN_AVATAR_IMAGE_SRC =
  '/assets/aistudio/file_000000007a088211b97bba8cb89c1f07_ac5c38da.webp';

export type BusinessmanAvatarAnimState =
  | 'IDLE'
  | 'LISTENING'
  | 'THINKING'
  | 'SPEAKING'
  | 'ANALYZING'
  | 'CONFIDENT'
  | 'ERROR';

export function resolveBusinessmanAvatarState(
  state: JarvisState,
  emotion?: EmotionSignal | null
): BusinessmanAvatarAnimState {
  if (state === 'ERROR' || state === 'OFFLINE') return 'ERROR';
  if (state === 'SPEAKING') {
    if (emotion?.emotion === 'CONFIDENT' || emotion?.emotion === 'EXCITED') {
      return 'CONFIDENT';
    }
    return 'SPEAKING';
  }
  if (
    state === 'LISTENING' ||
    state === 'USER_SPEAKING' ||
    state === 'INTERRUPTED' ||
    state === 'WAITING_FOR_USER'
  ) {
    return 'LISTENING';
  }
  if (state === 'ANALYZING' || state === 'SEARCHING' || state === 'TOOL_EXECUTING') {
    return 'ANALYZING';
  }
  if (state === 'THINKING' || state === 'TRANSCRIBING' || state === 'EXECUTING') {
    return 'THINKING';
  }
  if (emotion?.emotion === 'CONFIDENT' || emotion?.emotion === 'HAPPY') {
    return 'CONFIDENT';
  }
  return 'IDLE';
}

export function getBusinessmanStateMeta(animState: BusinessmanAvatarAnimState): {
  label: string;
  subtitle: string;
  primaryHex: string;
  emeraldHex: string;
} {
  switch (animState) {
    case 'LISTENING':
      return {
        label: 'LISTENING',
        subtitle: 'Executive briefing active — share numbers or strategy',
        primaryHex: '#FBBF24',
        emeraldHex: '#34D399',
      };
    case 'ANALYZING':
    case 'THINKING':
      return {
        label: animState === 'ANALYZING' ? 'ANALYZING' : 'STRATEGIZING',
        subtitle: 'Evaluating unit economics, margin & market risk',
        primaryHex: '#FBBF24',
        emeraldHex: '#10B981',
      };
    case 'SPEAKING':
    case 'CONFIDENT':
      return {
        label: animState === 'CONFIDENT' ? 'CONFIDENT · BRIEFING' : 'SPEAKING',
        subtitle: 'Delivering executive strategy & financial breakdown',
        primaryHex: '#FBBF24',
        emeraldHex: '#34D399',
      };
    case 'ERROR':
      return {
        label: 'ATTENTION NEEDED',
        subtitle: 'Ready to re-run analysis when you try again',
        primaryHex: '#FB7185',
        emeraldHex: '#FBBF24',
      };
    case 'IDLE':
    default:
      return {
        label: 'BUSINESSMAN · READY',
        subtitle: 'FAIZA Business Brain — Strategy, Finance & Growth',
        primaryHex: '#FBBF24',
        emeraldHex: '#34D399',
      };
  }
}

interface ExecutiveParticle {
  xRatio: number;
  yRatio: number;
  speed: number;
  radius: number;
  alpha: number;
  driftPhase: number;
  driftAmp: number;
  tone: 'gold' | 'emerald' | 'navyBlue';
}

function createExecutiveParticles(count: number): ExecutiveParticle[] {
  return Array.from({ length: count }, (_, idx) => {
    const mod = idx % 5;
    return {
      xRatio: 0.14 + Math.random() * 0.72,
      yRatio: 0.1 + Math.random() * 0.82,
      speed: 0.0006 + Math.random() * 0.0012,
      radius: 0.8 + Math.random() * 1.4,
      alpha: 0.28 + Math.random() * 0.58,
      driftPhase: Math.random() * Math.PI * 2,
      driftAmp: 0.003 + Math.random() * 0.008,
      tone: mod === 0 || mod === 2 ? 'gold' : mod === 1 || mod === 4 ? 'emerald' : 'navyBlue',
    };
  });
}

interface FaizaBusinessmanHologramProps {
  state: JarvisState;
  emotion?: EmotionSignal | null;
  audioLevel?: number;
  sizePx?: number;
  heightCss?: string;
  compactPreview?: boolean;
  animationIntensity?: ScaleLevel;
  onClick?: () => void;
  label?: string;
  className?: string;
}

export const FaizaBusinessmanHologram: React.FC<FaizaBusinessmanHologramProps> = ({
  state,
  emotion = null,
  audioLevel = 0,
  sizePx = 360,
  heightCss,
  compactPreview = false,
  animationIntensity = 'Balanced',
  onClick,
  label = 'FAIZA Business Brain CEO Hologram',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [naturalBlink, setNaturalBlink] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const animState = resolveBusinessmanAvatarState(state, emotion);
  const isListening = animState === 'LISTENING';
  const isSpeaking = animState === 'SPEAKING' || (state === 'SPEAKING' && animState === 'CONFIDENT');
  const isThinking = animState === 'THINKING' || animState === 'ANALYZING';
  const isConfident = animState === 'CONFIDENT';
  const isError = animState === 'ERROR';
  const isDimmed = state === 'OFFLINE' || state === 'QUIET_MODE';

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

  const allowMotion = !prefersReducedMotion && animationIntensity !== 'Low';
  const motionAmp = !allowMotion ? 0 : animationIntensity === 'High' ? 1.2 : 1;
  const clampedAudio = Math.max(0, Math.min(1, audioLevel));

  // Subtle natural eye-blink cadence when motion is enabled
  useEffect(() => {
    if (!allowMotion || compactPreview) return;
    let blinkTimeout: number | null = null;
    const scheduleBlink = () => {
      const delayMs = 3400 + Math.round(Math.random() * 2600);
      blinkTimeout = window.setTimeout(() => {
        setNaturalBlink(true);
        window.setTimeout(() => {
          setNaturalBlink(false);
          scheduleBlink();
        }, 125);
      }, delayMs);
    };
    scheduleBlink();
    return () => {
      if (blinkTimeout) window.clearTimeout(blinkTimeout);
    };
  }, [allowMotion, compactPreview]);

  const liveRef = useRef({
    audioLevel: clampedAudio,
    isListening,
    isSpeaking,
    isThinking,
    isConfident,
    isError,
    isDimmed,
    motionAmp,
  });
  liveRef.current = {
    audioLevel: clampedAudio,
    isListening,
    isSpeaking,
    isThinking,
    isConfident,
    isError,
    isDimmed,
    motionAmp,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || compactPreview) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const particles = createExecutiveParticles(allowMotion ? 34 : 14);
    let rafId = 0;
    let time = 0;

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

      const centerX = w * 0.5;
      const emitterY = h * 0.92;
      const speedMult =
        (s.isThinking ? 1.4 : s.isSpeaking ? 1.28 + s.audioLevel * 0.65 : s.isListening ? 1.12 : 0.72) *
        Math.max(0.4, s.motionAmp);
      const intensity = s.isDimmed
        ? 0.35
        : s.isSpeaking
          ? 0.96 + s.audioLevel * 0.34
          : s.isListening
            ? 0.88 + s.audioLevel * 0.26
            : s.isThinking
              ? 0.9
              : 0.68;

      // Floating gold, emerald & navy executive nodes
      for (const p of particles) {
        if (allowMotion) {
          p.yRatio -= p.speed * speedMult;
          p.driftPhase += 0.017 * speedMult;
          if (p.yRatio < 0.08) {
            p.yRatio = 0.88 + Math.random() * 0.05;
            p.xRatio = 0.16 + Math.random() * 0.68;
          }
        }

        const topFade = p.yRatio < 0.2 ? Math.max(0, (p.yRatio - 0.08) / 0.12) : 1;
        const botFade = p.yRatio > 0.86 ? Math.max(0, (0.95 - p.yRatio) / 0.09) : 1;
        const px = (p.xRatio + Math.sin(p.driftPhase) * p.driftAmp) * w;
        const py = p.yRatio * h;
        const alpha = Math.min(0.86, p.alpha * topFade * botFade * intensity);
        if (alpha <= 0.02) continue;

        ctx.beginPath();
        ctx.arc(px, py, p.radius * dpr, 0, Math.PI * 2);
        ctx.fillStyle = s.isError
          ? `rgba(251, 113, 133, ${alpha})`
          : p.tone === 'gold'
            ? `rgba(251, 191, 36, ${alpha})`
            : p.tone === 'emerald'
              ? `rgba(52, 211, 153, ${alpha})`
              : `rgba(96, 165, 250, ${alpha})`;
        ctx.fill();
      }

      // Voice-synchronized gold & emerald executive equalizer bars at base
      if (s.isSpeaking || s.isListening) {
        const bars = 28;
        const span = w * 0.58;
        const startX = centerX - span / 2;
        const ampScale = s.isSpeaking ? 0.36 + s.audioLevel * 0.95 : 0.24 + s.audioLevel * 0.72;

        for (let i = 0; i < bars; i++) {
          const norm = i / (bars - 1);
          const curve = 1 - Math.abs(norm - 0.5) * 1.6;
          const wave = 0.45 + 0.55 * Math.sin(time * 0.18 + i * 0.62);
          const barH = Math.max(1.5 * dpr, curve * wave * ampScale * 13 * dpr);
          const bx = startX + norm * span;
          ctx.fillStyle = s.isSpeaking
            ? i % 2 === 0
              ? `rgba(251, 191, 36, ${0.5 + curve * 0.44})`
              : `rgba(52, 211, 153, ${0.46 + curve * 0.42})`
            : `rgba(52, 211, 153, ${0.44 + curve * 0.38})`;
          ctx.fillRect(bx - dpr, emitterY - barH, 2 * dpr, barH);
        }
      }

      if (allowMotion) {
        time += 1;
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    renderFrame();
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [allowMotion, compactPreview]);

  // Non-destructive executive rim glow preserving original face, glasses, hair, and black CEO suit
  const characterFilter = isDimmed
    ? 'brightness(0.74) saturate(0.86)'
    : isError
      ? 'drop-shadow(0 0 16px rgba(251, 113, 133, 0.48))'
      : isSpeaking
        ? `brightness(${1.02 + clampedAudio * 0.08}) drop-shadow(0 0 ${16 + Math.round(clampedAudio * 14)}px rgba(251, 191, 36, 0.46)) drop-shadow(0 0 22px rgba(16, 185, 129, 0.32))`
        : isListening
          ? `brightness(${1.02 + clampedAudio * 0.06}) drop-shadow(0 0 18px rgba(52, 211, 153, 0.44))`
          : isThinking
            ? 'brightness(1.02) drop-shadow(0 0 18px rgba(251, 191, 36, 0.42))'
            : isConfident
              ? 'brightness(1.03) drop-shadow(0 0 18px rgba(251, 191, 36, 0.46))'
              : 'drop-shadow(0 0 14px rgba(251, 191, 36, 0.28)) drop-shadow(0 0 24px rgba(16, 185, 129, 0.2))';

  const motionClass =
    !allowMotion || compactPreview
      ? ''
      : isListening
        ? 'animate-faiza-business-listen'
        : isThinking
          ? 'animate-faiza-business-think'
          : 'animate-faiza-business-float';

  const speakLift =
    allowMotion && isSpeaking ? -Math.min(5, 1.5 + clampedAudio * 4 * motionAmp) : 0;
  const speakScale =
    allowMotion && isSpeaking
      ? 1 + clampedAudio * 0.022
      : allowMotion && isListening
        ? 1.015
        : naturalBlink
          ? 0.997
          : 1;

  const containerHeight = heightCss || `${sizePx}px`;

  return (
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
      className={`relative flex flex-col items-center justify-center select-none ${
        onClick
          ? 'cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/80'
          : ''
      } ${className}`}
      style={{
        height: containerHeight,
        aspectRatio: '1024 / 1380',
        maxWidth: '100%',
      }}
    >
      {/* Layer 0: Deep Black, Dark Navy, Gold & Emerald Executive Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-[-12%] inset-y-[-4%] transition-opacity duration-500"
        style={{
          background: isError
            ? 'radial-gradient(ellipse 68% 76% at 50% 52%, rgba(251, 113, 133, 0.22) 0%, rgba(11, 18, 32, 0.2) 52%, transparent 78%)'
            : isListening
              ? 'radial-gradient(ellipse 70% 78% at 50% 52%, rgba(16, 185, 129, 0.22) 0%, rgba(11, 18, 32, 0.26) 45%, rgba(251, 191, 36, 0.1) 66%, transparent 80%)'
              : isSpeaking || isConfident
                ? 'radial-gradient(ellipse 70% 80% at 50% 52%, rgba(251, 191, 36, 0.22) 0%, rgba(16, 185, 129, 0.16) 44%, rgba(11, 18, 32, 0.26) 66%, transparent 80%)'
                : 'radial-gradient(ellipse 70% 78% at 50% 52%, rgba(11, 18, 32, 0.34) 0%, rgba(251, 191, 36, 0.14) 44%, rgba(16, 185, 129, 0.12) 64%, transparent 78%)',
          opacity: isDimmed ? 0.38 : 1,
        }}
      />

      {/* Layer 1: Executive Financial Radar Grid & Gold/Emerald Orbital Rings */}
      <svg
        viewBox="0 0 360 360"
        aria-hidden="true"
        className={`pointer-events-none absolute w-[88%] h-auto top-[6%] opacity-80 ${
          allowMotion && !compactPreview
            ? isThinking
              ? 'animate-[spin_16s_linear_infinite]'
              : 'animate-[spin_52s_linear_infinite]'
            : ''
        }`}
      >
        <defs>
          <linearGradient id="execGoldEmerald" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FBBF24" stopOpacity="0.62" />
            <stop offset="50%" stopColor="#10B981" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.44" />
          </linearGradient>
        </defs>
        <circle
          cx="180"
          cy="180"
          r="156"
          fill="none"
          stroke="url(#execGoldEmerald)"
          strokeWidth="1.1"
          strokeDasharray="4 8"
          opacity="0.6"
        />
        <circle
          cx="180"
          cy="180"
          r="134"
          fill="none"
          stroke="#10B981"
          strokeOpacity="0.28"
          strokeWidth="1.2"
        />
        <polygon
          points="180,34 306,107 306,253 180,326 54,253 54,107"
          fill="none"
          stroke="url(#execGoldEmerald)"
          strokeWidth="1.1"
          opacity="0.35"
        />
      </svg>

      {/* Layer 2: Official Uploaded Businessman Character (Transparent PNG, identity preserved) */}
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
            src={BUSINESSMAN_AVATAR_IMAGE_SRC}
            alt={label}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-contain pointer-events-none select-none transition-[filter] duration-200"
            style={{
              filter: naturalBlink
                ? `${characterFilter} contrast(1.02)`
                : characterFilter,
            }}
          />
        ) : (
          <svg
            viewBox="0 0 260 340"
            className="w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <circle cx="130" cy="110" r="46" fill="#0B1220" stroke="#FBBF24" strokeWidth="2" />
            <path
              d="M 62 290 C 66 184, 194 184, 198 290 Z"
              fill="#06070A"
              stroke="#10B981"
              strokeWidth="2"
            />
          </svg>
        )}

        {/* Thinking Executive Gold Scan Sweep */}
        {isThinking && allowMotion && !compactPreview && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-[18%] top-[8%] h-[22%] animate-faiza-holo-scan"
            style={{
              background:
                'linear-gradient(to bottom, transparent 0%, rgba(251, 191, 36, 0.22) 45%, rgba(16, 185, 129, 0.16) 75%, transparent 100%)',
              mixBlendMode: 'screen',
            }}
          />
        )}
      </div>

      {/* Layer 3: Canvas Particles & Base Voice Equalizer Bars */}
      {!compactPreview && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 w-full h-full"
        />
      )}

      {/* Layer 4: Executive Base Emitter Platform (Dark Navy, Gold & Emerald) */}
      {!compactPreview && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-[2%] left-1/2 -translate-x-1/2 z-10 w-[70%] h-[8%] rounded-[50%] border transition-opacity duration-300 ${
            isListening && allowMotion ? 'animate-faiza-emitter-ripple' : ''
          }`}
          style={{
            borderColor: isError
              ? 'rgba(251, 113, 133, 0.65)'
              : isSpeaking
                ? 'rgba(251, 191, 36, 0.78)'
                : isListening
                  ? 'rgba(52, 211, 153, 0.76)'
                  : 'rgba(251, 191, 36, 0.45)',
            boxShadow: isSpeaking
              ? '0 0 18px rgba(251, 191, 36, 0.38), inset 0 0 12px rgba(16, 185, 129, 0.28)'
              : '0 0 14px rgba(16, 185, 129, 0.22)',
          }}
        />
      )}
    </div>
  );
};
