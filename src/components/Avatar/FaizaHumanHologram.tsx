import React, { useState } from 'react';
import type { JarvisState, ScaleLevel } from '../../types/faiza.ts';

export const HUMAN_HOLOGRAM_IMAGE_SRC =
  '/assets/aistudio/file_00000000edd082118d19b0dfea2074bd_62e4e23f.png';

interface FaizaHumanHologramProps {
  state: JarvisState;
  audioLevel?: number;
  sizePx?: number;
  animationIntensity?: ScaleLevel;
  onClick?: () => void;
  label?: string;
  className?: string;
}

export const FaizaHumanHologram: React.FC<FaizaHumanHologramProps> = ({
  state,
  audioLevel = 0,
  sizePx = 236,
  animationIntensity = 'Balanced',
  onClick,
  label = 'FAIZA Human Hologram',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const isListening = state === 'LISTENING' || state === 'USER_SPEAKING' || state === 'INTERRUPTED';
  const isSpeaking = state === 'SPEAKING';
  const isThinking =
    state === 'THINKING' ||
    state === 'ANALYZING' ||
    state === 'SEARCHING' ||
    state === 'TRANSCRIBING' ||
    state === 'EXECUTING' ||
    state === 'TOOL_EXECUTING';
  const isDimmed = state === 'OFFLINE' || state === 'QUIET_MODE';

  const motionAmp = animationIntensity === 'Low' ? 0.45 : animationIntensity === 'High' ? 1.3 : 1;
  const reactiveBoost =
    isSpeaking || isListening ? Math.min(0.085, audioLevel * 0.095 * motionAmp) : 0;
  const scale = 1 + reactiveBoost;

  const glowFilter = isDimmed
    ? 'brightness(0.72) saturate(0.75)'
    : isSpeaking
      ? `brightness(${1.12 + audioLevel * 0.2}) drop-shadow(0 0 22px rgba(56, 189, 248, 0.65))`
      : isListening
        ? `brightness(${1.08 + audioLevel * 0.16}) drop-shadow(0 0 18px rgba(119, 221, 247, 0.58))`
        : isThinking
          ? 'brightness(1.08) drop-shadow(0 0 18px rgba(139, 92, 246, 0.55))'
          : 'brightness(1.02) drop-shadow(0 0 14px rgba(56, 189, 248, 0.4))';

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
      className={`relative flex items-center justify-center rounded-full overflow-hidden select-none ${
        onClick ? 'cursor-pointer focus:outline-none' : ''
      } ${className}`}
      style={{
        width: sizePx,
        height: sizePx,
      }}
    >
      {/* Ambient cyan-violet projector backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full transition-opacity duration-300"
        style={{
          background: isThinking
            ? 'radial-gradient(circle at 50% 56%, rgba(139, 92, 246, 0.24) 0%, rgba(56, 189, 248, 0.14) 48%, transparent 78%)'
            : 'radial-gradient(circle at 50% 58%, rgba(56, 189, 248, 0.22) 0%, rgba(96, 165, 250, 0.1) 50%, transparent 78%)',
          opacity: isDimmed ? 0.35 : 1,
        }}
      />

      {!imgFailed ? (
        <div
          className="relative w-full h-full flex items-center justify-center transition-transform duration-150 ease-out"
          style={{
            transform: `scale(${scale})`,
            maskImage:
              'radial-gradient(ellipse 72% 76% at 50% 50%, rgba(0,0,0,1) 62%, rgba(0,0,0,0.6) 80%, rgba(0,0,0,0) 99%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 72% 76% at 50% 50%, rgba(0,0,0,1) 62%, rgba(0,0,0,0.6) 80%, rgba(0,0,0,0) 99%)',
          }}
        >
          <img
            src={HUMAN_HOLOGRAM_IMAGE_SRC}
            alt={label}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-[108%] h-[108%] object-cover object-[50%_46%] mix-blend-screen pointer-events-none transition-[filter] duration-150"
            style={{ filter: glowFilter }}
          />
        </div>
      ) : (
        <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="holoFallbackGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#77DDF7" stopOpacity="0.95" />
              <stop offset="55%" stopColor="#60A5FA" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.18" />
            </linearGradient>
            <pattern id="holoFallbackScanlines" width="4" height="4" patternUnits="userSpaceOnUse">
              <line x1="0" y1="0" x2="4" y2="0" stroke="#77DDF7" strokeOpacity="0.18" strokeWidth="1" />
            </pattern>
          </defs>
          <circle cx="100" cy="100" r="88" fill="url(#holoFallbackScanlines)" />
          <path
            d="M 52 192 C 54 152, 72 138, 86 132 L 86 116 C 77 109, 73 95, 74 79 C 75 56, 86 44, 100 44 C 114 44, 125 56, 126 79 C 127 95, 123 109, 114 116 L 114 132 C 128 138, 146 152, 148 192 Z"
            fill="url(#holoFallbackGrad)"
            fillOpacity="0.3"
            stroke="#77DDF7"
            strokeWidth="1.4"
          />
          <ellipse cx="90" cy="81" rx="4.2" ry="2.4" fill="#E0F7FF" />
          <ellipse cx="110" cy="81" rx="4.2" ry="2.4" fill="#E0F7FF" />
        </svg>
      )}

      {/* Subtle holographic scanlines & processing sweep overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full"
        style={{
          backgroundImage:
            'repeating-linear-gradient(to bottom, rgba(119, 221, 247, 0.06) 0px, rgba(119, 221, 247, 0.06) 1px, transparent 1px, transparent 4px)',
          opacity: isThinking ? 0.75 : 0.42,
        }}
      />

      {/* Active thinking / listening scan pulse ring */}
      {(isThinking || isListening || isSpeaking) && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-2 rounded-full border transition-all duration-200"
          style={{
            borderColor: isThinking
              ? 'rgba(168, 85, 247, 0.55)'
              : isSpeaking
                ? 'rgba(119, 221, 247, 0.65)'
                : 'rgba(56, 189, 248, 0.55)',
            boxShadow: isSpeaking
              ? `0 0 ${16 + Math.round(audioLevel * 18)}px rgba(56, 189, 248, 0.45) inset`
              : undefined,
          }}
        />
      )}
    </div>
  );
};
