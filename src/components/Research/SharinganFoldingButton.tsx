import React from 'react';
import {
  getResearchThemePalette,
  type ResearchThemeId,
} from '../../types/research.ts';

interface SharinganFoldingButtonProps {
  expanded: boolean;
  onToggle: () => void;
  theme?: ResearchThemeId;
  reducedMotion?: boolean;
  size?: 'sm' | 'md';
  label?: string;
  className?: string;
}

export const SharinganFoldingButton: React.FC<SharinganFoldingButtonProps> = ({
  expanded,
  onToggle,
  theme = 'itachi_sharingan',
  reducedMotion = false,
  size = 'md',
  label = 'Itachi Uchiha Sharingan',
  className = '',
}) => {
  const palette = getResearchThemePalette(theme);
  const dim = size === 'sm' ? 'w-11 h-11' : 'w-12 h-12 sm:w-14 sm:h-14';
  const rayCount = 12;

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={expanded}
      aria-label={expanded ? `${label} — Collapse Research HUD` : `${label} — Expand Research HUD`}
      title={label}
      className={`group relative ${dim} rounded-full flex items-center justify-center shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-black transition-transform duration-200 hover:scale-105 active:scale-95 ${className}`}
      style={
        {
          '--hud-glow': palette.accentGlow,
          boxShadow: expanded
            ? `0 0 22px ${palette.accentGlow}, 0 0 8px ${palette.accent}`
            : `0 0 12px ${palette.accentGlow}`,
        } as React.CSSProperties
      }
    >
      {/* Rotating radial energy lines */}
      <svg
        viewBox="0 0 80 80"
        aria-hidden="true"
        className={`pointer-events-none absolute -inset-1.5 w-[calc(100%+0.75rem)] h-[calc(100%+0.75rem)] ${
          !reducedMotion ? 'animate-sharingan-spin-rev' : ''
        }`}
        style={{ '--sharingan-rev-speed': expanded ? '16s' : '28s' } as React.CSSProperties}
      >
        {Array.from({ length: rayCount }).map((_, idx) => {
          const deg = (idx / rayCount) * 360;
          const r1 = 31;
          const r2 = idx % 2 === 0 ? 39 : 35.5;
          return (
            <line
              key={idx}
              x1="40"
              y1={40 - r1}
              x2="40"
              y2={40 - r2}
              stroke={palette.accent}
              strokeOpacity={expanded ? 0.82 : 0.45}
              strokeWidth={idx % 3 === 0 ? '1.8' : '1.1'}
              strokeLinecap="round"
              transform={`rotate(${deg} 40 40)`}
            />
          );
        })}
        <circle
          cx="40"
          cy="40"
          r="33"
          fill="none"
          stroke={palette.accent}
          strokeOpacity="0.48"
          strokeWidth="1"
          strokeDasharray="10 6 4 6"
        />
      </svg>

      {/* Outer crimson glowing ring */}
      <span
        className="absolute inset-0 rounded-full border-2 transition-colors duration-200"
        style={{
          borderColor: expanded ? palette.accent : palette.border,
          background: `radial-gradient(circle at 42% 38%, #1d0509 0%, #070102 72%)`,
        }}
      />

      {/* Mangekyo Sharingan core SVG */}
      <svg
        viewBox="0 0 100 100"
        aria-hidden="true"
        className={`relative w-[78%] h-[78%] transition-transform duration-300 ${
          !reducedMotion ? 'animate-sharingan-spin' : ''
        }`}
        style={
          {
            '--sharingan-speed': expanded ? '10s' : '22s',
            filter: `drop-shadow(0 0 6px ${palette.accent})`,
            transform: expanded ? 'rotate(0deg) scale(1)' : 'rotate(-60deg) scale(0.92)',
          } as React.CSSProperties
        }
      >
        <defs>
          <radialGradient id={`foldIris_${theme}`} cx="46%" cy="42%" r="54%">
            <stop offset="0%" stopColor="#FF7A7A" />
            <stop offset="32%" stopColor={palette.accent} />
            <stop offset="76%" stopColor={palette.coreIris} />
            <stop offset="100%" stopColor="#120204" />
          </radialGradient>
        </defs>
        <circle cx="50" cy="50" r="44" fill={`url(#foldIris_${theme})`} stroke="#090203" strokeWidth="3" />
        <circle cx="50" cy="50" r="34" fill="none" stroke="#100203" strokeOpacity="0.65" strokeWidth="1.2" />
        {[0, 120, 240].map((deg) => (
          <path
            key={deg}
            d="M50,50 C46,32 57,17 74,13 C63,25 60,37 59,50 Z"
            fill="#070102"
            transform={`rotate(${deg} 50 50)`}
          />
        ))}
        <circle cx="50" cy="50" r="9.5" fill={palette.accent} stroke="#060102" strokeWidth="2.5" />
        <circle cx="50" cy="50" r="4" fill="#060102" />
        <circle cx="46.5" cy="46" r="1.4" fill="#FFFFFF" fillOpacity="0.82" />
      </svg>

      {/* Accessible hover tooltip */}
      <span
        role="tooltip"
        className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 px-2.5 py-1 text-[11px] font-medium whitespace-nowrap text-white bg-black/92 border opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150 z-50"
        style={{ borderColor: palette.border }}
      >
        {label}
      </span>
    </button>
  );
};
