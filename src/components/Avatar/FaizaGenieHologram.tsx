import React, { useEffect, useRef, useState } from 'react';
import type { JarvisState, ScaleLevel } from '../../types/faiza.ts';

export const GENIE_HOLOGRAM_IMAGE_SRC =
  '/assets/aistudio/Neon_Genie_Hologram_Assistant_052a6ff4.webp';

interface FaizaGenieHologramProps {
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

interface GenieParticle {
  xRatio: number;
  yRatio: number;
  speed: number;
  radius: number;
  alpha: number;
  swirlPhase: number;
  swirlAmp: number;
  tone: 'cyan' | 'ice' | 'violet';
}

function createGenieParticles(count: number): GenieParticle[] {
  return Array.from({ length: count }, (_, idx) => {
    const mod = idx % 8;
    return {
      xRatio: 0.22 + Math.random() * 0.56,
      yRatio: 0.16 + Math.random() * 0.76,
      speed: 0.001 + Math.random() * 0.0022,
      radius: 0.75 + Math.random() * 1.5,
      alpha: 0.28 + Math.random() * 0.64,
      swirlPhase: Math.random() * Math.PI * 2,
      swirlAmp: 0.006 + Math.random() * 0.014,
      tone: mod === 0 ? 'violet' : mod % 2 === 0 ? 'ice' : 'cyan',
    };
  });
}

export const FaizaGenieHologram: React.FC<FaizaGenieHologramProps> = ({
  state,
  audioLevel = 0,
  sizePx = 360,
  heightCss,
  compactPreview = false,
  animationIntensity = 'Balanced',
  onClick,
  label = 'FAIZA Anime Arabian Genie Hologram',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const liveRef = useRef({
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
  const motionAmp = !allowMotion ? 0 : animationIntensity === 'High' ? 1.28 : 1;

  liveRef.current = {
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

    const particles = createGenieParticles(allowMotion ? 44 : 18);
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
      const emitterY = h * 0.885;
      const speedMult =
        (s.isThinking ? 1.65 : s.isSpeaking ? 1.45 + s.audioLevel * 0.85 : s.isListening ? 1.25 : 0.85) *
        Math.max(0.4, s.motionAmp);
      const intensity = s.isDimmed
        ? 0.34
        : s.isSpeaking
          ? 0.92 + s.audioLevel * 0.42
          : s.isListening
            ? 0.84 + s.audioLevel * 0.3
            : s.isThinking
              ? 0.86
              : 0.62;

      // 1. Layered Volumetric Smoke Ribbons spiraling up from emitter base around lower vortex
      const ribbonCount = 3;
      for (let r = 0; r < ribbonCount; r++) {
        ctx.save();
        ctx.beginPath();
        const phaseOffset = r * 2.1;
        const segments = 24;
        for (let step = 0; step <= segments; step++) {
          const frac = step / segments; // 0 at emitter base -> 1 near waist/ribs
          const y = emitterY - frac * (h * 0.36);
          const spread = (0.04 + frac * 0.22) * w;
          const swirl = Math.sin(time * 0.032 * speedMult + frac * 4.5 + phaseOffset) * spread;
          const x = centerX + swirl;
          if (step === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        const grad = ctx.createLinearGradient(centerX, emitterY, centerX, emitterY - h * 0.36);
        if (s.isError) {
          grad.addColorStop(0, `rgba(251, 113, 133, ${0.26 * intensity})`);
          grad.addColorStop(1, 'rgba(139, 92, 246, 0)');
        } else if (r === 2 || s.isThinking) {
          grad.addColorStop(0, `rgba(139, 92, 246, ${0.24 * intensity})`);
          grad.addColorStop(0.5, `rgba(0, 217, 255, ${0.16 * intensity})`);
          grad.addColorStop(1, 'rgba(0, 217, 255, 0)');
        } else {
          grad.addColorStop(0, `rgba(0, 217, 255, ${0.28 * intensity})`);
          grad.addColorStop(0.55, `rgba(115, 207, 255, ${0.16 * intensity})`);
          grad.addColorStop(1, 'rgba(115, 207, 255, 0)');
        }
        ctx.strokeStyle = grad;
        ctx.lineWidth = (10 - r * 2.5) * dpr;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();
      }

      // 2. Magical Floating Cyan / Ice-Blue / Violet Particles
      for (const p of particles) {
        if (allowMotion) {
          p.yRatio -= p.speed * speedMult;
          p.swirlPhase += 0.022 * speedMult;
          if (p.yRatio < 0.1) {
            p.yRatio = 0.86 + Math.random() * 0.06;
            p.xRatio = 0.28 + Math.random() * 0.44;
          }
        }

        // Keep particles delicate around upper aura & stronger around smoke vortex
        const topFade = p.yRatio < 0.22 ? Math.max(0, (p.yRatio - 0.1) / 0.12) : 1;
        const botFade = p.yRatio > 0.84 ? Math.max(0, (0.94 - p.yRatio) / 0.1) : 1;
        const px = (p.xRatio + Math.sin(p.swirlPhase) * p.swirlAmp) * w;
        const py = p.yRatio * h;
        const alpha = Math.min(0.88, p.alpha * topFade * botFade * intensity);
        if (alpha <= 0.02) continue;

        const fill = s.isError
          ? `rgba(251, 113, 133, ${alpha})`
          : p.tone === 'violet'
            ? `rgba(139, 92, 246, ${alpha})`
            : p.tone === 'ice'
              ? `rgba(115, 207, 255, ${alpha})`
              : `rgba(0, 217, 255, ${alpha})`;

        ctx.beginPath();
        ctx.arc(px, py, p.radius * dpr, 0, Math.PI * 2);
        ctx.fillStyle = fill;
        ctx.fill();
      }

      // 3. Real Audio-Level Energy Bars Projected at Emitter Base (SPEAKING / LISTENING)
      if (s.isSpeaking || s.isListening) {
        const bars = 26;
        const span = w * 0.54;
        const startX = centerX - span / 2;
        const ampScale = s.isSpeaking ? 0.35 + s.audioLevel * 0.95 : 0.25 + s.audioLevel * 0.72;

        for (let i = 0; i < bars; i++) {
          const norm = i / (bars - 1);
          const curve = 1 - Math.abs(norm - 0.5) * 1.65;
          const pulse = 0.48 + 0.52 * Math.sin(time * 0.18 + i * 0.7);
          const barH = Math.max(1.5 * dpr, curve * pulse * ampScale * 13 * dpr);
          const bx = startX + norm * span;
          ctx.fillStyle = s.isSpeaking
            ? `rgba(0, 217, 255, ${0.44 + curve * 0.44})`
            : `rgba(139, 92, 246, ${0.4 + curve * 0.38})`;
          ctx.fillRect(bx - dpr, emitterY + 2 * dpr - barH, 2 * dpr, barH);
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

  // Preserve natural anime skin tones, royal blue & gold embroidery while illuminating cyan rim
  const genieFilter = isDimmed
    ? 'brightness(0.62) contrast(0.95) saturate(0.78)'
    : isError
      ? 'brightness(0.94) contrast(1.04) drop-shadow(0 0 18px rgba(244, 63, 94, 0.52))'
      : isSpeaking
        ? `brightness(${1.05 + audioLevel * 0.12}) contrast(1.04) drop-shadow(0 0 ${16 + Math.round(audioLevel * 16)}px rgba(0, 217, 255, 0.52))`
        : isListening
          ? `brightness(${1.04 + audioLevel * 0.08}) contrast(1.03) drop-shadow(0 0 18px rgba(0, 217, 255, 0.48))`
          : isThinking
            ? 'brightness(1.04) contrast(1.05) drop-shadow(0 0 18px rgba(139, 92, 246, 0.5))'
            : 'brightness(1.02) contrast(1.03) drop-shadow(0 0 14px rgba(0, 217, 255, 0.36))';

  const reactiveLift =
    allowMotion && (isSpeaking || isListening)
      ? -Math.min(6, 2 + audioLevel * 5 * motionAmp)
      : 0;
  const reactiveScale =
    allowMotion && isListening ? 1.02 : allowMotion && isSpeaking ? 1 + audioLevel * 0.025 : 1;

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
          ? 'cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00D9FF]/80'
          : ''
      } ${className}`}
      style={{
        height: containerHeight,
        aspectRatio: '1213 / 1297',
        maxWidth: '100%',
      }}
    >
      {/* Layer 0: Spatial Volumetric Backdrop (Cyan #00D9FF, Ice Blue #73CFFF, Violet #8B5CF6) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-[-10%] inset-y-[-4%] transition-opacity duration-500"
        style={{
          background: isError
            ? 'radial-gradient(ellipse 68% 76% at 50% 54%, rgba(244, 63, 94, 0.22) 0%, rgba(139, 92, 246, 0.1) 46%, transparent 76%)'
            : isThinking
              ? 'radial-gradient(ellipse 70% 80% at 50% 52%, rgba(139, 92, 246, 0.26) 0%, rgba(0, 217, 255, 0.14) 48%, transparent 78%)'
              : 'radial-gradient(ellipse 70% 80% at 50% 54%, rgba(0, 217, 255, 0.22) 0%, rgba(115, 207, 255, 0.11) 44%, rgba(139, 92, 246, 0.08) 62%, transparent 78%)',
          opacity: isDimmed ? 0.35 : 1,
        }}
      />

      {/* Layer 1: Subtle Ambient Vertical Energy Column & Floor Pulse */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-[18%] top-[8%] bottom-[8%] transition-opacity duration-300"
        style={{
          background: isThinking
            ? 'linear-gradient(to top, rgba(0, 217, 255, 0.16) 0%, rgba(139, 92, 246, 0.12) 45%, rgba(0, 217, 255, 0.08) 100%)'
            : 'linear-gradient(to top, rgba(0, 217, 255, 0.18) 0%, rgba(115, 207, 255, 0.06) 52%, rgba(0, 217, 255, 0.08) 100%)',
          opacity: isDimmed ? 0.25 : 0.85,
          maskImage:
            'linear-gradient(to right, transparent 0%, rgba(0,0,0,1) 24%, rgba(0,0,0,1) 76%, transparent 100%)',
          WebkitMaskImage:
            'linear-gradient(to right, transparent 0%, rgba(0,0,0,1) 24%, rgba(0,0,0,1) 76%, transparent 100%)',
        }}
      />

      {/* Layer 2: Anime Arabian Genie Hologram Composition (No circle crop, soft void feathering) */}
      <div
        className={`relative z-10 w-full h-full flex items-center justify-center transition-transform duration-200 ease-out ${
          allowMotion && !compactPreview ? 'animate-faiza-genie-float' : ''
        }`}
        style={{
          transform:
            reactiveLift || reactiveScale !== 1
              ? `translateY(${reactiveLift}px) scale(${reactiveScale})`
              : undefined,
        }}
      >
        <div
          className="relative w-full h-full flex items-center justify-center"
          style={{
            maskImage:
              'linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,1) 4%, rgba(0,0,0,1) 94%, rgba(0,0,0,0) 100%)',
            WebkitMaskImage:
              'linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,1) 4%, rgba(0,0,0,1) 94%, rgba(0,0,0,0) 100%)',
          }}
        >
          <div
            className="relative w-full h-full flex items-center justify-center"
            style={{
              maskImage:
                'linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,1) 5%, rgba(0,0,0,1) 95%, rgba(0,0,0,0) 100%)',
              WebkitMaskImage:
                'linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,1) 5%, rgba(0,0,0,1) 95%, rgba(0,0,0,0) 100%)',
            }}
          >
            {!imgFailed ? (
              <img
                src={GENIE_HOLOGRAM_IMAGE_SRC}
                alt={label}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-contain mix-blend-screen pointer-events-none transition-[filter] duration-200"
                style={{ filter: genieFilter }}
              />
            ) : (
              /* Fallback Stylized Anime Genie Silhouette + Smoke Vortex (Non-circular) */
              <svg
                viewBox="0 0 280 300"
                className="w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="genieFallbackSmoke" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#00D9FF" stopOpacity="0.88" />
                    <stop offset="55%" stopColor="#73CFFF" stopOpacity="0.52" />
                    <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.22" />
                  </linearGradient>
                  <linearGradient id="genieFallbackRobe" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.85" />
                    <stop offset="100%" stopColor="#0F172A" stopOpacity="0.92" />
                  </linearGradient>
                </defs>
                {/* Floor emitter platform */}
                <ellipse
                  cx="140"
                  cy="272"
                  rx="82"
                  ry="14"
                  fill="none"
                  stroke="#00D9FF"
                  strokeOpacity="0.7"
                  strokeWidth="2"
                />
                {/* Swirling smoke tail */}
                <path
                  d="M 140 270 C 110 245, 168 228, 122 198 C 98 182, 108 164, 140 162 C 172 164, 182 184, 158 202 C 134 220, 162 246, 140 270 Z"
                  fill="url(#genieFallbackSmoke)"
                  stroke="#73CFFF"
                  strokeOpacity="0.65"
                  strokeWidth="1.2"
                />
                {/* Royal blue vest */}
                <path
                  d="M 108 118 Q 140 132 172 118 L 166 168 L 114 168 Z"
                  fill="url(#genieFallbackRobe)"
                  stroke="#FBBF24"
                  strokeOpacity="0.75"
                  strokeWidth="1.4"
                />
                {/* Head & White Turban */}
                <circle cx="140" cy="84" r="22" fill="#FDE6D8" fillOpacity="0.92" />
                <path
                  d="M 110 76 C 112 46, 168 46, 170 76 Q 140 66 110 76 Z"
                  fill="#F8FAFC"
                  stroke="#00D9FF"
                  strokeWidth="1.2"
                />
                <polygon points="140,48 146,58 140,68 134,58" fill="#00D9FF" />
              </svg>
            )}

            {/* Turban Blue Gemstone Radiant Accent during THINKING / SPEAKING */}
            {(isThinking || isSpeaking) && !compactPreview && (
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute left-1/2 top-[13.5%] -translate-x-1/2 w-7 h-7 rounded-full ${
                  allowMotion ? 'animate-faiza-gem-pulse' : ''
                }`}
                style={{
                  background: isThinking
                    ? 'radial-gradient(circle, rgba(0, 217, 255, 0.88) 0%, rgba(139, 92, 246, 0.45) 48%, transparent 72%)'
                    : 'radial-gradient(circle, rgba(115, 207, 255, 0.78) 0%, rgba(0, 217, 255, 0.32) 48%, transparent 72%)',
                  mixBlendMode: 'screen',
                }}
              />
            )}

            {/* Smooth Vertical Projection Sweep during THINKING / PROCESSING */}
            {isThinking && allowMotion && !compactPreview && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-[16%] top-0 h-[24%] animate-faiza-holo-scan"
                style={{
                  background:
                    'linear-gradient(to bottom, transparent 0%, rgba(0, 217, 255, 0.2) 45%, rgba(139, 92, 246, 0.16) 70%, transparent 100%)',
                  mixBlendMode: 'screen',
                }}
              />
            )}
          </div>
        </div>
      </div>

      {/* Layer 3: Canvas Swirling Magical Smoke Ribbons, Particles & Base Audio Wave */}
      {!compactPreview && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 w-full h-full"
        />
      )}

      {/* Layer 4: Subtle Outer Emitter Base Ring Pulse on LISTENING */}
      {isListening && allowMotion && !compactPreview && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[4%] left-1/2 -translate-x-1/2 z-10 w-[72%] h-[12%] rounded-[50%] border border-[#00D9FF]/65 animate-faiza-emitter-ripple"
        />
      )}
    </div>
  );
};
