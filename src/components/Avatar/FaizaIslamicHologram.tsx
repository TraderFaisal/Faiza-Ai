import React, { useEffect, useRef, useState } from 'react';
import type { EmotionSignal, JarvisState, ScaleLevel } from '../../types/faiza.ts';

export const ISLAMIC_AVATAR_IMAGE_SRC =
  '/assets/aistudio/file_0000000077d8821186eaded27c610b3d_50524518.webp';

export type IslamicAvatarAnimState =
  | 'IDLE'
  | 'LISTENING'
  | 'THINKING'
  | 'SPEAKING'
  | 'HAPPY'
  | 'EXPLAINING'
  | 'ERROR';

export function resolveIslamicAvatarState(
  state: JarvisState,
  emotion?: EmotionSignal | null
): IslamicAvatarAnimState {
  if (state === 'ERROR' || state === 'OFFLINE') return 'ERROR';
  if (state === 'SPEAKING') {
    if (emotion?.emotion === 'CURIOUS' || emotion?.emotion === 'CONFIDENT' || emotion?.emotion === 'CALM') {
      return 'EXPLAINING';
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
  if (
    state === 'THINKING' ||
    state === 'ANALYZING' ||
    state === 'SEARCHING' ||
    state === 'TRANSCRIBING' ||
    state === 'EXECUTING' ||
    state === 'TOOL_EXECUTING'
  ) {
    return 'THINKING';
  }
  if (emotion?.emotion === 'HAPPY' || emotion?.emotion === 'EXCITED' || emotion?.emotion === 'AFFECTIONATE') {
    return 'HAPPY';
  }
  return 'IDLE';
}

export function getIslamicStateMeta(animState: IslamicAvatarAnimState): {
  label: string;
  subtitle: string;
  primaryHex: string;
  goldHex: string;
} {
  switch (animState) {
    case 'LISTENING':
      return {
        label: 'LISTENING',
        subtitle: 'Attentive — speak in Bangla or English',
        primaryHex: '#67DFFF',
        goldHex: '#FBBF24',
      };
    case 'THINKING':
      return {
        label: 'THINKING',
        subtitle: 'Reflecting on Quran & Sahih Hadith',
        primaryHex: '#34D399',
        goldHex: '#FBBF24',
      };
    case 'SPEAKING':
      return {
        label: 'SPEAKING',
        subtitle: 'Sharing guidance aloud',
        primaryHex: '#34D399',
        goldHex: '#FDE68A',
      };
    case 'EXPLAINING':
      return {
        label: 'EXPLAINING',
        subtitle: 'Explaining authentic evidence clearly',
        primaryHex: '#67DFFF',
        goldHex: '#FBBF24',
      };
    case 'HAPPY':
      return {
        label: 'WARM & PEACEFUL',
        subtitle: 'Here to help with Islamic learning',
        primaryHex: '#34D399',
        goldHex: '#FBBF24',
      };
    case 'ERROR':
      return {
        label: 'ATTENTION NEEDED',
        subtitle: 'Calmly ready whenever you try again',
        primaryHex: '#FB7185',
        goldHex: '#FBBF24',
      };
    case 'IDLE':
    default:
      return {
        label: 'ISLAMIC MODE · READY',
        subtitle: 'FAIZA Islamic — Your AI Learning Companion',
        primaryHex: '#34D399',
        goldHex: '#FBBF24',
      };
  }
}

interface IslamicParticle {
  xRatio: number;
  yRatio: number;
  speed: number;
  radius: number;
  alpha: number;
  driftPhase: number;
  driftAmp: number;
  tone: 'gold' | 'cyan' | 'emerald';
}

function createIslamicParticles(count: number): IslamicParticle[] {
  return Array.from({ length: count }, (_, idx) => {
    const mod = idx % 5;
    return {
      xRatio: 0.14 + Math.random() * 0.72,
      yRatio: 0.1 + Math.random() * 0.82,
      speed: 0.0007 + Math.random() * 0.0014,
      radius: 0.8 + Math.random() * 1.4,
      alpha: 0.28 + Math.random() * 0.62,
      driftPhase: Math.random() * Math.PI * 2,
      driftAmp: 0.004 + Math.random() * 0.01,
      tone: mod === 0 || mod === 3 ? 'gold' : mod === 1 ? 'cyan' : 'emerald',
    };
  });
}

interface FaizaIslamicHologramProps {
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

export const FaizaIslamicHologram: React.FC<FaizaIslamicHologramProps> = ({
  state,
  emotion = null,
  audioLevel = 0,
  sizePx = 360,
  heightCss,
  compactPreview = false,
  animationIntensity = 'Balanced',
  onClick,
  label = 'FAIZA Islamic Edition Hologram',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const animState = resolveIslamicAvatarState(state, emotion);
  const isListening = animState === 'LISTENING';
  const isSpeaking = animState === 'SPEAKING' || animState === 'EXPLAINING';
  const isThinking = animState === 'THINKING';
  const isHappy = animState === 'HAPPY';
  const isError = animState === 'ERROR';
  const isDimmed = state === 'OFFLINE' || state === 'QUIET_MODE';

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

  const allowMotion = !prefersReducedMotion && animationIntensity !== 'Low';
  const motionAmp = !allowMotion ? 0 : animationIntensity === 'High' ? 1.2 : 1;
  const clampedAudio = Math.max(0, Math.min(1, audioLevel));

  const liveRef = useRef({
    audioLevel: clampedAudio,
    isListening,
    isSpeaking,
    isThinking,
    isHappy,
    isError,
    isDimmed,
    motionAmp,
  });
  liveRef.current = {
    audioLevel: clampedAudio,
    isListening,
    isSpeaking,
    isThinking,
    isHappy,
    isError,
    isDimmed,
    motionAmp,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || compactPreview) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const particles = createIslamicParticles(allowMotion ? 36 : 16);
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
        (s.isThinking ? 1.45 : s.isSpeaking ? 1.3 + s.audioLevel * 0.7 : s.isListening ? 1.15 : 0.75) *
        Math.max(0.4, s.motionAmp);
      const intensity = s.isDimmed
        ? 0.35
        : s.isSpeaking
          ? 0.95 + s.audioLevel * 0.35
          : s.isListening
            ? 0.85 + s.audioLevel * 0.28
            : s.isThinking
              ? 0.88
              : 0.65;

      // Floating gold, emerald & cyan sacred light motes
      for (const p of particles) {
        if (allowMotion) {
          p.yRatio -= p.speed * speedMult;
          p.driftPhase += 0.018 * speedMult;
          if (p.yRatio < 0.08) {
            p.yRatio = 0.88 + Math.random() * 0.05;
            p.xRatio = 0.18 + Math.random() * 0.64;
          }
        }

        const topFade = p.yRatio < 0.2 ? Math.max(0, (p.yRatio - 0.08) / 0.12) : 1;
        const botFade = p.yRatio > 0.86 ? Math.max(0, (0.95 - p.yRatio) / 0.09) : 1;
        const px = (p.xRatio + Math.sin(p.driftPhase) * p.driftAmp) * w;
        const py = p.yRatio * h;
        const alpha = Math.min(0.85, p.alpha * topFade * botFade * intensity);
        if (alpha <= 0.02) continue;

        ctx.beginPath();
        ctx.arc(px, py, p.radius * dpr, 0, Math.PI * 2);
        ctx.fillStyle = s.isError
          ? `rgba(251, 113, 133, ${alpha})`
          : p.tone === 'gold'
            ? `rgba(251, 191, 36, ${alpha})`
            : p.tone === 'cyan'
              ? `rgba(103, 223, 255, ${alpha})`
              : `rgba(52, 211, 153, ${alpha})`;
        ctx.fill();
      }

      // Voice-synchronized emerald & gold holographic equalizer arc at base
      if (s.isSpeaking || s.isListening) {
        const bars = 28;
        const span = w * 0.56;
        const startX = centerX - span / 2;
        const ampScale = s.isSpeaking ? 0.34 + s.audioLevel * 0.96 : 0.24 + s.audioLevel * 0.72;

        for (let i = 0; i < bars; i++) {
          const norm = i / (bars - 1);
          const curve = 1 - Math.abs(norm - 0.5) * 1.65;
          const wave = 0.45 + 0.55 * Math.sin(time * 0.17 + i * 0.65);
          const barH = Math.max(1.5 * dpr, curve * wave * ampScale * 13 * dpr);
          const bx = startX + norm * span;
          ctx.fillStyle = s.isSpeaking
            ? i % 3 === 0
              ? `rgba(251, 191, 36, ${0.46 + curve * 0.44})`
              : `rgba(52, 211, 153, ${0.46 + curve * 0.44})`
            : `rgba(103, 223, 255, ${0.42 + curve * 0.38})`;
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

  // Non-destructive luminous rim shadow preserving original character's face, hijab, and gold abaya
  const characterFilter = isDimmed
    ? 'brightness(0.74) saturate(0.86)'
    : isError
      ? 'drop-shadow(0 0 16px rgba(251, 113, 133, 0.45))'
      : isSpeaking
        ? `brightness(${1.02 + clampedAudio * 0.08}) drop-shadow(0 0 ${16 + Math.round(clampedAudio * 14)}px rgba(251, 191, 36, 0.45)) drop-shadow(0 0 22px rgba(52, 211, 153, 0.35))`
        : isListening
          ? `brightness(${1.02 + clampedAudio * 0.06}) drop-shadow(0 0 18px rgba(103, 223, 255, 0.45))`
          : isThinking
            ? 'brightness(1.02) drop-shadow(0 0 18px rgba(52, 211, 153, 0.42))'
            : isHappy
              ? 'brightness(1.03) drop-shadow(0 0 18px rgba(251, 191, 36, 0.46))'
              : 'drop-shadow(0 0 14px rgba(52, 211, 153, 0.3)) drop-shadow(0 0 24px rgba(103, 223, 255, 0.18))';

  // Subtle non-distorting GPU transform synchronized to voice / state
  const motionClass =
    !allowMotion || compactPreview
      ? ''
      : isListening
        ? 'animate-faiza-islamic-listen'
        : isThinking
          ? 'animate-faiza-islamic-think'
          : 'animate-faiza-islamic-float';

  const speakLift =
    allowMotion && isSpeaking ? -Math.min(5, 1.5 + clampedAudio * 4 * motionAmp) : 0;
  const speakScale =
    allowMotion && isSpeaking
      ? 1 + clampedAudio * 0.022
      : allowMotion && isListening
        ? 1.015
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
          ? 'cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80'
          : ''
      } ${className}`}
      style={{
        height: containerHeight,
        aspectRatio: '1024 / 1380',
        maxWidth: '100%',
      }}
    >
      {/* Layer 0: Deep Midnight Navy, Emerald, Cyan & Gold Holographic Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-[-12%] inset-y-[-4%] transition-opacity duration-500"
        style={{
          background: isError
            ? 'radial-gradient(ellipse 68% 76% at 50% 52%, rgba(251, 113, 133, 0.22) 0%, rgba(15, 23, 42, 0.16) 52%, transparent 78%)'
            : isListening
              ? 'radial-gradient(ellipse 70% 78% at 50% 52%, rgba(103, 223, 255, 0.22) 0%, rgba(16, 185, 129, 0.14) 45%, rgba(251, 191, 36, 0.08) 65%, transparent 80%)'
              : isSpeaking || isHappy
                ? 'radial-gradient(ellipse 70% 80% at 50% 52%, rgba(16, 185, 129, 0.24) 0%, rgba(251, 191, 36, 0.14) 44%, rgba(103, 223, 255, 0.09) 65%, transparent 80%)'
                : 'radial-gradient(ellipse 70% 78% at 50% 52%, rgba(16, 185, 129, 0.2) 0%, rgba(103, 223, 255, 0.12) 44%, rgba(251, 191, 36, 0.09) 64%, transparent 78%)',
          opacity: isDimmed ? 0.38 : 1,
        }}
      />

      {/* Layer 1: Subtle Islamic 8-Pointed Geometric Mandala (Rub el Hizb) & Gold Orbital Halo */}
      <svg
        viewBox="0 0 360 360"
        aria-hidden="true"
        className={`pointer-events-none absolute w-[88%] h-auto top-[6%] opacity-75 ${
          allowMotion && !compactPreview
            ? isThinking
              ? 'animate-[spin_18s_linear_infinite]'
              : 'animate-[spin_48s_linear_infinite]'
            : ''
        }`}
      >
        <defs>
          <linearGradient id="islamicGeoGold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FBBF24" stopOpacity="0.58" />
            <stop offset="50%" stopColor="#34D399" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#67DFFF" stopOpacity="0.52" />
          </linearGradient>
        </defs>
        <circle
          cx="180"
          cy="180"
          r="156"
          fill="none"
          stroke="url(#islamicGeoGold)"
          strokeWidth="1"
          strokeDasharray="3 8"
          opacity="0.55"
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
        {/* Rub el Hizb (two overlapping squares rotated 45deg) */}
        <rect
          x="84"
          y="84"
          width="192"
          height="192"
          rx="4"
          fill="none"
          stroke="url(#islamicGeoGold)"
          strokeWidth="1.15"
          opacity="0.38"
        />
        <rect
          x="84"
          y="84"
          width="192"
          height="192"
          rx="4"
          transform="rotate(45 180 180)"
          fill="none"
          stroke="url(#islamicGeoGold)"
          strokeWidth="1.15"
          opacity="0.38"
        />
      </svg>

      {/* Layer 2: Official Uploaded FAIZA Islamic Character (Transparent PNG, non-destructive motion) */}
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
            src={ISLAMIC_AVATAR_IMAGE_SRC}
            alt={label}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-contain pointer-events-none select-none transition-[filter] duration-200"
            style={{ filter: characterFilter }}
          />
        ) : (
          <svg
            viewBox="0 0 260 340"
            className="w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <circle cx="130" cy="110" r="46" fill="#0F172A" stroke="#FBBF24" strokeWidth="2" />
            <path
              d="M 66 280 C 68 180, 192 180, 194 280 Z"
              fill="#090D16"
              stroke="#10B981"
              strokeWidth="2"
            />
          </svg>
        )}

        {/* Thinking Luminous Halo Sweep */}
        {isThinking && allowMotion && !compactPreview && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-[18%] top-[8%] h-[22%] animate-faiza-holo-scan"
            style={{
              background:
                'linear-gradient(to bottom, transparent 0%, rgba(52, 211, 153, 0.22) 45%, rgba(251, 191, 36, 0.16) 75%, transparent 100%)',
              mixBlendMode: 'screen',
            }}
          />
        )}
      </div>

      {/* Layer 3: Canvas Particles & Base Voice Harmonic Bars */}
      {!compactPreview && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 w-full h-full"
        />
      )}

      {/* Layer 4: Holographic Base Emitter Platform (Cyan, Emerald & Gold) */}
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
                ? 'rgba(251, 191, 36, 0.72)'
                : isListening
                  ? 'rgba(103, 223, 255, 0.72)'
                  : 'rgba(52, 211, 153, 0.45)',
            boxShadow: isSpeaking
              ? '0 0 18px rgba(251, 191, 36, 0.35), inset 0 0 12px rgba(52, 211, 153, 0.28)'
              : '0 0 14px rgba(103, 223, 255, 0.22)',
          }}
        />
      )}
    </div>
  );
};
