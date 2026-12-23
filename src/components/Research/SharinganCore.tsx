import React from 'react';
import {
  getResearchThemePalette,
  type ResearchAnimationIntensity,
  type ResearchThemeId,
} from '../../types/research.ts';

interface SharinganCoreProps {
  theme: ResearchThemeId;
  active?: boolean;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  animationIntensity?: ResearchAnimationIntensity;
  reducedMotion?: boolean;
  showCrosshairFrame?: boolean;
  showRadialSpectrum?: boolean;
  audioLevel?: number;
  className?: string;
}

const SPECTRUM_SPOKES = 64;

export const SharinganCore: React.FC<SharinganCoreProps> = ({
  theme,
  active = false,
  size = 'md',
  animationIntensity = 'balanced',
  reducedMotion = false,
  showCrosshairFrame = false,
  showRadialSpectrum = false,
  audioLevel = 0,
  className = '',
}) => {
  const palette = getResearchThemePalette(theme);
  const dimClass =
    size === 'sm'
      ? 'w-24 h-24'
      : size === 'xl'
        ? 'w-64 h-64 sm:w-80 sm:h-80 lg:w-[340px] lg:h-[340px]'
        : size === 'lg'
          ? 'w-52 h-52 sm:w-64 sm:h-64'
          : 'w-32 h-32 sm:w-36 sm:h-36';

  const speedFactor =
    animationIntensity === 'high' ? 0.55 : animationIntensity === 'low' ? 1.85 : 1;
  const activeBoost = active ? 0.52 : 1;
  const spinDuration = `${Math.max(3.5, 18 * speedFactor * activeBoost)}s`;
  const revDuration = `${Math.max(5.5, 28 * speedFactor * activeBoost)}s`;
  const pulseDuration = `${Math.max(1.3, 3.6 * speedFactor)}s`;
  const shouldAnimate = !reducedMotion;
  const safeLevel = Math.min(1, Math.max(0, audioLevel));

  return (
    <div
      className={`relative select-none pointer-events-none flex items-center justify-center ${dimClass} ${className}`}
      style={
        {
          '--sharingan-speed': spinDuration,
          '--sharingan-rev-speed': revDuration,
          '--sharingan-pulse-speed': pulseDuration,
        } as React.CSSProperties
      }
      aria-hidden="true"
    >
      {/* Optional crisp square crosshair bracket frame (Screenshot 1) */}
      {showCrosshairFrame && (
        <div className="pointer-events-none absolute -inset-6 sm:-inset-10">
          {/* 4 thin white corner brackets */}
          <span className="absolute top-0 left-0 w-7 h-7 border-t-[1.5px] border-l-[1.5px] border-white/80" />
          <span className="absolute top-0 right-0 w-7 h-7 border-t-[1.5px] border-r-[1.5px] border-white/80" />
          <span className="absolute bottom-0 left-0 w-7 h-7 border-b-[1.5px] border-l-[1.5px] border-white/80" />
          <span className="absolute bottom-0 right-0 w-7 h-7 border-b-[1.5px] border-r-[1.5px] border-white/80" />
          {/* Axis connector lines + tiny beacon dots */}
          <span
            className="hidden sm:block absolute top-1/2 -left-16 w-16 h-px"
            style={{ background: `linear-gradient(90deg, transparent, ${palette.accent})` }}
          />
          <span
            className="hidden sm:block absolute top-1/2 -right-16 w-16 h-px"
            style={{ background: `linear-gradient(270deg, transparent, ${palette.accent})` }}
          />
          <span
            className="hidden sm:block absolute left-1/2 -bottom-10 w-px h-10"
            style={{ background: `linear-gradient(180deg, ${palette.accent}, transparent)` }}
          />
          <span
            className="hidden sm:block absolute top-1/2 left-0 w-1.5 h-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{ backgroundColor: palette.accent, boxShadow: `0 0 8px ${palette.accent}` }}
          />
          <span
            className="hidden sm:block absolute top-1/2 right-0 w-1.5 h-1.5 translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{ backgroundColor: palette.accent, boxShadow: `0 0 8px ${palette.accent}` }}
          />
          <span
            className="hidden sm:block absolute bottom-0 left-1/2 w-1.5 h-1.5 -translate-x-1/2 translate-y-1/2 rounded-full"
            style={{ backgroundColor: palette.accent, boxShadow: `0 0 8px ${palette.accent}` }}
          />
        </div>
      )}

      {/* Ambient deep radial glow */}
      <div
        className={`absolute inset-[-12%] rounded-full blur-2xl ${
          shouldAnimate ? 'animate-sharingan-pulse' : ''
        }`}
        style={{
          background: `radial-gradient(circle, ${palette.accentGlow} 0%, ${palette.accentSoft} 40%, transparent 72%)`,
          opacity: active ? 0.98 : 0.72,
        }}
      />

      {/* Optional radial equalizer spike ring (Screenshot 2 bottom core) */}
      {showRadialSpectrum && (
        <svg viewBox="0 0 260 260" className="absolute -inset-6 w-[calc(100%+3rem)] h-[calc(100%+3rem)]">
          {Array.from({ length: SPECTRUM_SPOKES }).map((_, idx) => {
            const angle = (idx / SPECTRUM_SPOKES) * 360;
            const wave = Math.abs(Math.sin(idx * 0.72)) * 12 + Math.abs(Math.cos(idx * 1.35)) * 7;
            const len = 8 + wave * (active ? 1.15 + safeLevel * 0.85 : 0.52);
            const r1 = 84;
            const r2 = r1 + len;
            return (
              <line
                key={idx}
                x1="130"
                y1={130 - r1}
                x2="130"
                y2={130 - r2}
                stroke={idx % 3 === 0 ? '#FFFFFF' : palette.accent}
                strokeOpacity={idx % 3 === 0 ? 0.78 : 0.65}
                strokeWidth={idx % 4 === 0 ? '1.8' : '1.1'}
                strokeLinecap="round"
                transform={`rotate(${angle} 130 130)`}
              />
            );
          })}
        </svg>
      )}

      {/* Outer sweeping orbit arcs & luminous dots (Screenshot 1) */}
      <svg
        viewBox="0 0 280 280"
        className={`absolute inset-[-10%] w-[120%] h-[120%] ${
          shouldAnimate ? 'animate-sharingan-spin-rev' : ''
        }`}
      >
        <circle
          cx="140"
          cy="140"
          r="130"
          fill="none"
          stroke={palette.coreRing}
          strokeOpacity="0.22"
          strokeWidth="1"
        />
        <circle
          cx="140"
          cy="140"
          r="118"
          fill="none"
          stroke={palette.coreRing}
          strokeOpacity="0.55"
          strokeWidth="1.6"
          strokeDasharray="68 42 14 28 92 48"
        />
        <circle
          cx="140"
          cy="140"
          r="105"
          fill="none"
          stroke={palette.accent}
          strokeOpacity="0.38"
          strokeWidth="0.9"
          strokeDasharray="3 5"
        />
        {[24, 148, 256].map((deg) => {
          const rad = ((deg - 90) * Math.PI) / 180;
          const x = 140 + Math.cos(rad) * 118;
          const y = 140 + Math.sin(rad) * 118;
          return (
            <g key={deg}>
              <circle cx={x} cy={y} r="5.5" fill={palette.accent} fillOpacity="0.28" />
              <circle cx={x} cy={y} r="2.5" fill="#FFFFFF" fillOpacity="0.92" />
            </g>
          );
        })}
      </svg>

      {/* Secondary counter-rotating bevel ring */}
      <svg
        viewBox="0 0 240 240"
        className={`absolute inset-0 w-full h-full ${
          shouldAnimate ? 'animate-sharingan-spin' : ''
        }`}
      >
        <circle
          cx="120"
          cy="120"
          r="94"
          fill="none"
          stroke={palette.accent}
          strokeOpacity="0.6"
          strokeWidth="2.4"
          strokeDasharray="44 18 22 18"
        />
        <circle
          cx="120"
          cy="120"
          r="86"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity="0.28"
          strokeWidth="0.8"
          strokeDasharray="2 7"
        />
        {[0, 90, 180, 270].map((angle) => (
          <line
            key={angle}
            x1="120"
            y1="14"
            x2="120"
            y2="26"
            stroke={palette.accent}
            strokeOpacity="0.85"
            strokeWidth="2.2"
            transform={`rotate(${angle} 120 120)`}
          />
        ))}
      </svg>

      {/* Main Mangekyō Sharingan-inspired glowing crimson core */}
      <svg
        viewBox="0 0 200 200"
        className={`relative w-[64%] h-[64%] ${
          shouldAnimate ? 'animate-sharingan-spin' : ''
        }`}
        style={{
          filter: `drop-shadow(0 0 14px ${palette.accent}) drop-shadow(0 0 34px ${palette.accentGlow})`,
        }}
      >
        <defs>
          <radialGradient id={`shIrisCore_${theme}`} cx="46%" cy="42%" r="54%">
            <stop offset="0%" stopColor="#FF7A7A" stopOpacity="1" />
            <stop offset="28%" stopColor={palette.accent} stopOpacity="1" />
            <stop offset="68%" stopColor={palette.coreIris} stopOpacity="0.96" />
            <stop offset="92%" stopColor="#1A0306" stopOpacity="1" />
            <stop offset="100%" stopColor="#050102" stopOpacity="1" />
          </radialGradient>
        </defs>

        {/* Outer metallic bevel */}
        <circle cx="100" cy="100" r="89" fill="#0A0203" stroke="#FFFFFF" strokeOpacity="0.32" strokeWidth="1.2" />
        <circle
          cx="100"
          cy="100"
          r="82"
          fill={`url(#shIrisCore_${theme})`}
          stroke={palette.accent}
          strokeWidth="2.4"
        />
        <circle cx="100" cy="100" r="64" fill="none" stroke="#120204" strokeOpacity="0.72" strokeWidth="1.8" />

        {/* Three curved Itachi-inspired Mangekyō blades */}
        {[0, 120, 240].map((deg) => (
          <g key={deg} transform={`rotate(${deg} 100 100)`}>
            <path
              d="M100,100 C92,64 114,34 148,26 C126,50 120,74 118,100 Z"
              fill="#070102"
              stroke={palette.accent}
              strokeOpacity="0.4"
              strokeWidth="0.9"
            />
            <path
              d="M100,32 C108,32 114,38 111,46 C107,40 103,39 97,39 C95,35 97,32 100,32 Z"
              fill="#070102"
            />
          </g>
        ))}

        {/* Glowing center pupil + glass specular highlight */}
        <circle cx="100" cy="100" r="19" fill={palette.accent} stroke="#070102" strokeWidth="4" />
        <circle cx="100" cy="100" r="8" fill="#060102" />
        <ellipse cx="86" cy="74" rx="18" ry="8" fill="#FFFFFF" fillOpacity="0.22" transform="rotate(-24 86 74)" />
        <circle cx="94" cy="94" r="2.4" fill="#FFFFFF" fillOpacity="0.82" />
      </svg>
    </div>
  );
};
