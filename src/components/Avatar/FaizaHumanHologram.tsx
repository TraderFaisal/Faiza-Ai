import React, { useEffect, useRef, useState } from 'react';
import hologramWaistupSrc from '../../assets/images/faiza_hologram_waistup_1796043822323.jpg';
import type { JarvisState, ScaleLevel } from '../../types/faiza.ts';

export const HUMAN_HOLOGRAM_IMAGE_SRC = hologramWaistupSrc;

interface FaizaHumanHologramProps {
  state: JarvisState;
  audioLevel?: number;
  sizePx?: number;
  heightCss?: string;
  compactPreview?: boolean;
  animationIntensity?: ScaleLevel;
  onClick?: () => void;
  label?: string;
  className?: string;
}

interface HoloParticle {
  xRatio: number;
  yRatio: number;
  speed: number;
  radius: number;
  alpha: number;
  driftPhase: number;
  driftAmp: number;
  hue: 'cyan' | 'ice' | 'violet';
}

function createParticles(count: number): HoloParticle[] {
  return Array.from({ length: count }, (_, idx) => {
    const mod = idx % 7;
    return {
      xRatio: 0.24 + Math.random() * 0.52,
      yRatio: 0.42 + Math.random() * 0.52,
      speed: 0.0012 + Math.random() * 0.0022,
      radius: 0.75 + Math.random() * 1.45,
      alpha: 0.25 + Math.random() * 0.65,
      driftPhase: Math.random() * Math.PI * 2,
      driftAmp: 0.003 + Math.random() * 0.008,
      hue: mod === 0 ? 'violet' : mod % 2 === 0 ? 'ice' : 'cyan',
    };
  });
}

export const FaizaHumanHologram: React.FC<FaizaHumanHologramProps> = ({
  state,
  audioLevel = 0,
  sizePx = 360,
  heightCss,
  compactPreview = false,
  animationIntensity = 'Balanced',
  onClick,
  label = 'FAIZA Volumetric Human Hologram',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const liveStateRef = useRef({
    audioLevel: 0,
    isListening: false,
    isSpeaking: false,
    isThinking: false,
    isError: false,
    isDimmed: false,
    motionAmp: 1,
  });

  const isListening =
    state === 'LISTENING' ||
    state === 'USER_SPEAKING' ||
    state === 'INTERRUPTED' ||
    state === 'WAITING_FOR_USER';
  const isSpeaking = state === 'SPEAKING';
  const isThinking =
    state === 'THINKING' ||
    state === 'ANALYZING' ||
    state === 'SEARCHING' ||
    state === 'TRANSCRIBING' ||
    state === 'EXECUTING' ||
    state === 'TOOL_EXECUTING';
  const isError = state === 'ERROR';
  const isDimmed = state === 'OFFLINE' || state === 'QUIET_MODE';

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

  const allowMotion = !prefersReducedMotion && animationIntensity !== 'Low';
  const motionAmp = !allowMotion ? 0 : animationIntensity === 'High' ? 1.3 : 1;

  liveStateRef.current = {
    audioLevel: Math.max(0, Math.min(1, audioLevel)),
    isListening,
    isSpeaking,
    isThinking,
    isError,
    isDimmed,
    motionAmp,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || compactPreview) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const particles = createParticles(allowMotion ? 42 : 16);
    let rafId = 0;
    let time = 0;

    const syncCanvasSize = () => {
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

    const drawFrame = () => {
      const dims = syncCanvasSize();
      if (!dims) {
        if (allowMotion) rafId = window.requestAnimationFrame(drawFrame);
        return;
      }

      const { w, h, dpr } = dims;
      const s = liveStateRef.current;
      ctx.clearRect(0, 0, w, h);

      const baseY = h * 0.915;
      const centerX = w * 0.5;
      const intensity = s.isDimmed
        ? 0.32
        : s.isSpeaking
          ? 0.9 + s.audioLevel * 0.45
          : s.isListening
            ? 0.8 + s.audioLevel * 0.35
            : s.isThinking
              ? 0.78
              : 0.58;

      // Subtle volumetric light rays ascending from horizontal projection platform
      const rayGrad = ctx.createLinearGradient(centerX, baseY, centerX, h * 0.32);
      if (s.isError) {
        rayGrad.addColorStop(0, `rgba(251, 113, 133, ${0.24 * intensity})`);
        rayGrad.addColorStop(0.55, `rgba(152, 112, 255, ${0.08 * intensity})`);
      } else if (s.isThinking) {
        rayGrad.addColorStop(0, `rgba(152, 112, 255, ${0.26 * intensity})`);
        rayGrad.addColorStop(0.45, `rgba(103, 223, 255, ${0.14 * intensity})`);
      } else {
        rayGrad.addColorStop(0, `rgba(103, 223, 255, ${0.25 * intensity})`);
        rayGrad.addColorStop(0.45, `rgba(86, 183, 255, ${0.12 * intensity})`);
      }
      rayGrad.addColorStop(1, 'rgba(7, 8, 16, 0)');

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(centerX - w * 0.24, baseY);
      ctx.lineTo(centerX - w * 0.38, h * 0.28);
      ctx.lineTo(centerX + w * 0.38, h * 0.28);
      ctx.lineTo(centerX + w * 0.24, baseY);
      ctx.closePath();
      ctx.fillStyle = rayGrad;
      ctx.fill();
      ctx.restore();

      // Ascending holographic particles from emitter platform & lower waist dissolve zone
      const speedMult =
        (s.isThinking ? 1.55 : s.isSpeaking ? 1.4 + s.audioLevel * 0.9 : s.isListening ? 1.2 : 0.85) *
        Math.max(0.4, s.motionAmp);

      for (const p of particles) {
        if (allowMotion) {
          p.yRatio -= p.speed * speedMult;
          p.driftPhase += 0.025 * speedMult;
          if (p.yRatio < 0.32) {
            p.yRatio = 0.88 + Math.random() * 0.06;
            p.xRatio = 0.25 + Math.random() * 0.5;
          }
        }

        // Fade particles out smoothly before reaching face (yRatio < 0.45) and near bottom floor
        const verticalFade =
          p.yRatio < 0.46
            ? Math.max(0, (p.yRatio - 0.32) / 0.14)
            : p.yRatio > 0.86
              ? Math.max(0, (0.94 - p.yRatio) / 0.08)
              : 1;

        const px = (p.xRatio + Math.sin(p.driftPhase) * p.driftAmp) * w;
        const py = p.yRatio * h;
        const alpha = Math.min(0.9, p.alpha * verticalFade * intensity);
        if (alpha <= 0.02) continue;

        const color = s.isError
          ? `rgba(251, 113, 133, ${alpha})`
          : p.hue === 'violet'
            ? `rgba(196, 165, 255, ${alpha})`
            : p.hue === 'ice'
              ? `rgba(186, 230, 253, ${alpha})`
              : `rgba(103, 223, 255, ${alpha})`;

        ctx.beginPath();
        ctx.arc(px, py, p.radius * dpr, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
      }

      // Subtle audio-reactive wave projected along horizontal emitter platform (SPEAKING / LISTENING)
      if (s.isSpeaking || s.isListening) {
        const barCount = 24;
        const spanW = w * 0.56;
        const startX = centerX - spanW / 2;
        const ampScale = s.isSpeaking ? 0.35 + s.audioLevel * 0.95 : 0.22 + s.audioLevel * 0.7;

        for (let i = 0; i < barCount; i++) {
          const norm = i / (barCount - 1);
          const arch = 1 - Math.abs(norm - 0.5) * 1.65;
          const wave = 0.45 + 0.55 * Math.sin(time * 0.16 + i * 0.65);
          const barH = Math.max(1.5 * dpr, arch * wave * ampScale * 14 * dpr);
          const bx = startX + norm * spanW;
          ctx.fillStyle = s.isSpeaking
            ? `rgba(103, 223, 255, ${0.42 + arch * 0.42})`
            : `rgba(152, 112, 255, ${0.38 + arch * 0.36})`;
          ctx.fillRect(bx - dpr, baseY - barH, 2 * dpr, barH);
        }
      }

      if (allowMotion) {
        time += 1;
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [allowMotion, compactPreview]);

  // Balanced cinematic lighting that keeps facial features clear and crisp
  const figureFilter = isDimmed
    ? 'brightness(0.68) contrast(0.95) saturate(0.8)'
    : isError
      ? 'brightness(0.92) contrast(1.06) sepia(0.18) hue-rotate(-38deg) drop-shadow(0 0 18px rgba(244, 63, 94, 0.45))'
      : isSpeaking
        ? `brightness(${1.06 + audioLevel * 0.14}) contrast(1.06) drop-shadow(0 0 ${16 + Math.round(audioLevel * 14)}px rgba(103, 223, 255, 0.52))`
        : isListening
          ? `brightness(${1.04 + audioLevel * 0.1}) contrast(1.05) drop-shadow(0 0 16px rgba(86, 183, 255, 0.48))`
          : isThinking
            ? 'brightness(1.04) contrast(1.06) drop-shadow(0 0 16px rgba(152, 112, 255, 0.48))'
            : 'brightness(1.02) contrast(1.04) drop-shadow(0 0 12px rgba(103, 223, 255, 0.35))';

  const gentleLift =
    allowMotion && (isSpeaking || isListening)
      ? -Math.min(5, audioLevel * 5 * motionAmp)
      : 0;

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
      className={`relative flex flex-col items-center justify-end select-none ${
        onClick ? 'cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#67DFFF]/70' : ''
      } ${className}`}
      style={{
        height: containerHeight,
        aspectRatio: '3 / 4',
        maxWidth: '100%',
      }}
    >
      {/* 1. Ambient Volumetric Projection Field (No circular border, blends into dark room) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-[-14%] top-[4%] bottom-[6%] transition-opacity duration-500"
        style={{
          background: isError
            ? 'radial-gradient(ellipse 68% 76% at 50% 56%, rgba(244, 63, 94, 0.18) 0%, rgba(152, 112, 255, 0.08) 45%, transparent 76%)'
            : isThinking
              ? 'radial-gradient(ellipse 68% 78% at 50% 54%, rgba(152, 112, 255, 0.24) 0%, rgba(103, 223, 255, 0.12) 48%, transparent 76%)'
              : 'radial-gradient(ellipse 68% 78% at 50% 54%, rgba(103, 223, 255, 0.2) 0%, rgba(86, 183, 255, 0.1) 46%, rgba(152, 112, 255, 0.05) 62%, transparent 78%)',
          opacity: isDimmed ? 0.35 : 1,
        }}
      />

      {/* 2. Projected Waist-Up Human Figure (Smooth lower-body dissolve, zero circle clip) */}
      <div
        className={`relative z-10 w-full h-[94%] flex items-end justify-center transition-transform duration-200 ease-out ${
          allowMotion ? 'animate-faiza-breathe' : ''
        }`}
        style={{
          transform: gentleLift ? `translateY(${gentleLift}px)` : undefined,
          maskImage:
            'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 66%, rgba(0,0,0,0.82) 79%, rgba(0,0,0,0.34) 90%, rgba(0,0,0,0) 99%)',
          WebkitMaskImage:
            'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 66%, rgba(0,0,0,0.82) 79%, rgba(0,0,0,0.34) 90%, rgba(0,0,0,0) 99%)',
        }}
      >
        <div
          className="relative w-full h-full flex items-end justify-center"
          style={{
            maskImage:
              'linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,1) 11%, rgba(0,0,0,1) 89%, rgba(0,0,0,0) 100%)',
            WebkitMaskImage:
              'linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,1) 11%, rgba(0,0,0,1) 89%, rgba(0,0,0,0) 100%)',
          }}
        >
          {!imgFailed ? (
            <img
              src={HUMAN_HOLOGRAM_IMAGE_SRC}
              alt={label}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-contain object-bottom mix-blend-screen pointer-events-none transition-[filter] duration-200"
              style={{ filter: figureFilter }}
            />
          ) : (
            <svg
              viewBox="0 0 240 320"
              className="w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="faizaWaistFallback" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#67DFFF" stopOpacity="0.92" />
                  <stop offset="55%" stopColor="#56B7FF" stopOpacity="0.6" />
                  <stop offset="100%" stopColor="#9870FF" stopOpacity="0.05" />
                </linearGradient>
              </defs>
              <path
                d="M 58 296 C 62 215, 76 168, 96 154 L 98 134 C 86 124, 80 105, 82 82 C 84 52, 98 36, 120 36 C 142 36, 156 52, 158 82 C 160 105, 154 124, 142 134 L 144 154 C 164 168, 178 215, 182 296 Z"
                fill="url(#faizaWaistFallback)"
                fillOpacity="0.34"
                stroke="#67DFFF"
                strokeOpacity="0.72"
                strokeWidth="1.5"
              />
              <ellipse cx="107" cy="84" rx="4.5" ry="2.4" fill="#F4F6FF" opacity="0.9" />
              <ellipse cx="133" cy="84" rx="4.5" ry="2.4" fill="#F4F6FF" opacity="0.9" />
            </svg>
          )}

          {/* Subtle volumetric interference scan sweep during THINKING / PROCESSING */}
          {isThinking && allowMotion && !compactPreview && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-[14%] top-0 h-[26%] animate-faiza-holo-scan"
              style={{
                background:
                  'linear-gradient(to bottom, transparent 0%, rgba(103, 223, 255, 0.22) 48%, rgba(196, 165, 255, 0.14) 68%, transparent 100%)',
                mixBlendMode: 'screen',
              }}
            />
          )}
        </div>
      </div>

      {/* 3. Volumetric Canvas Layer: Ascending Micro-Particles, Light Shafts & Base Audio Wave */}
      {!compactPreview && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 w-full h-full"
        />
      )}

      {/* 4. Minimal Futuristic Horizontal Perspective Projection Platform (Bottom Emitter Base) */}
      <div
        aria-hidden="true"
        className="pointer-events-none relative z-10 w-[86%] -mt-[11%] flex items-center justify-center"
      >
        {isListening && allowMotion && !compactPreview && (
          <div
            className="absolute w-[74%] h-[58%] rounded-[50%] border border-[#67DFFF]/55 animate-faiza-emitter-ripple"
          />
        )}
        <svg viewBox="0 0 360 68" className="w-full h-auto overflow-visible">
          <defs>
            <radialGradient id="holoBaseGlow" cx="50%" cy="50%" r="50%">
              <stop
                offset="0%"
                stopColor={isError ? '#FB7185' : isThinking ? '#C4A5FF' : '#67DFFF'}
                stopOpacity={isDimmed ? '0.2' : isSpeaking ? '0.68' : '0.46'}
              />
              <stop
                offset="52%"
                stopColor={isThinking ? '#9870FF' : '#56B7FF'}
                stopOpacity={isDimmed ? '0.08' : '0.2'}
              />
              <stop offset="100%" stopColor="#070810" stopOpacity="0" />
            </radialGradient>
          </defs>
          <ellipse cx="180" cy="36" rx="164" ry="24" fill="url(#holoBaseGlow)" />
          <ellipse
            cx="180"
            cy="36"
            rx="148"
            ry="19"
            fill="none"
            stroke={isError ? '#FB7185' : '#67DFFF'}
            strokeOpacity={isDimmed ? 0.16 : 0.34}
            strokeWidth="1"
            strokeDasharray="6 6"
          />
          <ellipse
            cx="180"
            cy="36"
            rx="112"
            ry="13.5"
            fill="none"
            stroke={isThinking ? '#C4A5FF' : '#9870FF'}
            strokeOpacity={isDimmed ? 0.18 : 0.48}
            strokeWidth="1.2"
          />
          <ellipse
            cx="180"
            cy="36"
            rx="70"
            ry="8"
            fill="none"
            stroke="#67DFFF"
            strokeOpacity={isSpeaking || isListening ? 0.85 : 0.56}
            strokeWidth="1.5"
          />
        </svg>
      </div>
    </div>
  );
};
