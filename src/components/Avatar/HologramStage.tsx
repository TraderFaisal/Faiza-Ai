import React from 'react';
import { getThemeColorMeta } from '../../constants/themes.ts';
import type {
  AccentColorId,
  AvatarGesture,
  AvatarVisualMode,
  EmotionSignal,
  JarvisState,
  ScaleLevel,
} from '../../types/faiza.ts';
import { FaizaCore } from '../AIOrb/FaizaCore.tsx';
import { FaizaAnimeAvatar } from './FaizaAnimeAvatar.tsx';
import { FaizaGenieHologram } from './FaizaGenieHologram.tsx';

export type HologramSixState =
  | 'IDLE'
  | 'LISTENING'
  | 'THINKING'
  | 'SPEAKING'
  | 'PROCESSING'
  | 'ERROR';

export function mapJarvisToSixState(state: JarvisState): HologramSixState {
  switch (state) {
    case 'LISTENING':
    case 'USER_SPEAKING':
    case 'INTERRUPTED':
    case 'WAITING_FOR_USER':
      return 'LISTENING';
    case 'THINKING':
    case 'ANALYZING':
    case 'SEARCHING':
      return 'THINKING';
    case 'SPEAKING':
      return 'SPEAKING';
    case 'TRANSCRIBING':
    case 'EXECUTING':
    case 'TOOL_EXECUTING':
      return 'PROCESSING';
    case 'ERROR':
    case 'OFFLINE':
      return 'ERROR';
    case 'IDLE':
    case 'READY':
    case 'QUIET_MODE':
    default:
      return 'IDLE';
  }
}

export function getHologramStateMeta(sixState: HologramSixState): {
  label: string;
  primaryHex: string;
  secondaryHex: string;
} {
  switch (sixState) {
    case 'LISTENING':
      return { label: 'LISTENING', primaryHex: '#67DFFF', secondaryHex: '#56B7FF' };
    case 'THINKING':
      return { label: 'THINKING', primaryHex: '#9870FF', secondaryHex: '#C4A5FF' };
    case 'SPEAKING':
      return { label: 'SPEAKING', primaryHex: '#67DFFF', secondaryHex: '#C4A5FF' };
    case 'PROCESSING':
      return { label: 'PROCESSING', primaryHex: '#56B7FF', secondaryHex: '#9870FF' };
    case 'ERROR':
      return { label: 'ERROR', primaryHex: '#FB7185', secondaryHex: '#F43F5E' };
    case 'IDLE':
    default:
      return { label: 'IDLE · ONLINE', primaryHex: '#67DFFF', secondaryHex: '#9870FF' };
  }
}

interface HologramStageProps {
  mode: AvatarVisualMode;
  state: JarvisState;
  emotion?: EmotionSignal | null;
  audioLevel?: number;
  gesture?: AvatarGesture;
  accentColor?: AccentColorId;
  animationIntensity?: ScaleLevel;
  sizePx?: number;
  heightCss?: string;
  compactPreview?: boolean;
  onClick?: () => void;
  showModeSwitcher?: boolean;
  onChangeMode?: (mode: AvatarVisualMode) => void;
  showStateBadge?: boolean;
  subtitle?: string;
}

const AVATAR_MODES: Array<{ id: AvatarVisualMode; label: string }> = [
  { id: 'human_hologram', label: 'Genie' },
  { id: 'ai_mask', label: 'AI Mask' },
  { id: 'anime_hologram', label: 'Anime Rig' },
  { id: 'ai_orb', label: 'Orb' },
];

export const HologramStage: React.FC<HologramStageProps> = ({
  mode,
  state,
  emotion = null,
  audioLevel = 0,
  gesture = null,
  accentColor = 'violet',
  animationIntensity = 'Balanced',
  sizePx = 300,
  heightCss,
  compactPreview = false,
  onClick,
  showModeSwitcher = false,
  onChangeMode,
  showStateBadge = false,
  subtitle,
}) => {
  const themeMeta = getThemeColorMeta(accentColor);
  const sixState = mapJarvisToSixState(state);
  const stateMeta = getHologramStateMeta(sixState);

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const allowMotion = !prefersReducedMotion && animationIntensity !== 'Low';

  const ringStrokePrimary =
    sixState === 'IDLE'
      ? accentColor === 'violet'
        ? '#9870FF'
        : themeMeta.primaryHex
      : stateMeta.primaryHex;
  const ringStrokeSecondary =
    sixState === 'IDLE'
      ? accentColor === 'violet'
        ? '#67DFFF'
        : themeMeta.secondaryHex
      : stateMeta.secondaryHex;

  const isActiveVoice = sixState === 'LISTENING' || sixState === 'SPEAKING';
  const isBusy = sixState === 'THINKING' || sixState === 'PROCESSING';
  const pulseScale = allowMotion ? 1 + Math.min(0.12, audioLevel * 0.22) : 1;

  const innerSize = Math.round(sizePx * 0.62);

  const renderVisual = () => {
    if (mode === 'anime_hologram') {
      return (
        <div
          className="relative flex items-center justify-center rounded-full overflow-hidden border border-[#9870FF]/40 bg-[#070810]/80 shadow-[0_0_28px_rgba(152,112,255,0.28)]"
          style={{ width: innerSize, height: innerSize }}
        >
          <div className="scale-[0.82] -mb-3">
            <FaizaAnimeAvatar
              state={state}
              emotion={emotion}
              audioLevel={audioLevel}
              gesture={gesture}
              animationIntensity={animationIntensity}
              size={compactPreview ? 'sm' : sizePx < 240 ? 'sm' : 'md'}
            />
          </div>
        </div>
      );
    }

    if (mode === 'ai_orb') {
      return (
        <FaizaCore
          state={state}
          emotion={emotion}
          audioLevel={audioLevel}
          accentColor={accentColor}
          animationIntensity={animationIntensity}
          variant="sentinel"
          size={compactPreview ? 'sm' : sizePx >= 300 ? 'lg' : 'md'}
        />
      );
    }

    // AI Mask — FAIZA 2.0 sleek cybernetic helmet & visor
    const maskW = Math.round(sizePx * 0.44);
    const maskH = Math.round(sizePx * 0.52);
    return (
      <svg
        viewBox="0 0 220 260"
        style={{ width: maskW, height: maskH }}
        className="overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="holo2MaskAura" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor={ringStrokePrimary} stopOpacity="0.28" />
            <stop offset="100%" stopColor="#070810" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="holo2MaskShell" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#101421" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#070810" stopOpacity="0.98" />
          </linearGradient>
          <linearGradient id="holo2VisorWing" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#67DFFF" />
            <stop offset="50%" stopColor={ringStrokeSecondary} />
            <stop offset="100%" stopColor="#9870FF" />
          </linearGradient>
          <filter id="holo2VisorGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <circle cx="110" cy="130" r="110" fill="url(#holo2MaskAura)" />
        <ellipse
          cx="110"
          cy="130"
          rx="76"
          ry="104"
          fill="url(#holo2MaskShell)"
          stroke={ringStrokePrimary}
          strokeOpacity="0.82"
          strokeWidth="2.2"
        />
        <path
          d="M 62 84 Q 110 56 158 84"
          fill="none"
          stroke={ringStrokePrimary}
          strokeOpacity="0.38"
          strokeWidth="1.2"
        />
        <path
          d="M 78 198 Q 110 214 142 198"
          fill="none"
          stroke={ringStrokeSecondary}
          strokeOpacity="0.3"
          strokeWidth="1"
        />
        <path
          d="M 52 119 Q 84 107 110 129 Q 136 107 168 119 Q 152 152 110 156 Q 68 152 52 119 Z"
          fill={sixState === 'ERROR' ? '#FB7185' : 'url(#holo2VisorWing)'}
          fillOpacity={sixState === 'SPEAKING' ? 0.98 : sixState === 'LISTENING' ? 0.94 : 0.86}
          stroke="#F4F6FF"
          strokeOpacity="0.65"
          strokeWidth="1.4"
          filter="url(#holo2VisorGlow)"
          style={{
            transform: sixState === 'SPEAKING' && allowMotion ? `scaleY(${1 + audioLevel * 0.14})` : undefined,
            transformOrigin: '110px 134px',
          }}
        />
      </svg>
    );
  };

  return (
    <div className="flex flex-col items-center gap-2.5 select-none w-full">
      {mode === 'human_hologram' ? (
        <div className="relative flex items-center justify-center w-full">
          <FaizaGenieHologram
            state={state}
            audioLevel={audioLevel}
            sizePx={compactPreview ? sizePx : Math.round(sizePx * 1.18)}
            heightCss={heightCss}
            compactPreview={compactPreview}
            animationIntensity={animationIntensity}
            onClick={onClick}
            label={onClick ? 'Activate FAIZA Voice Interaction' : 'FAIZA Genie Hologram Projection'}
          />
        </div>
      ) : (
        <div
          onClick={onClick}
          role={onClick ? 'button' : undefined}
          tabIndex={onClick ? 0 : undefined}
          onKeyDown={(e) => {
            if (onClick && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              onClick();
            }
          }}
          aria-label={onClick ? 'Activate FAIZA Voice Interaction' : 'FAIZA Hologram Stage'}
          className={`relative flex items-center justify-center shrink-0 ${
            onClick ? 'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#67DFFF] rounded-full' : ''
          }`}
          style={{
            width: sizePx,
            height: sizePx,
            transform: `scale(${pulseScale})`,
            transition: 'transform 160ms ease-out',
          }}
        >
          {/* Orbital Multi-Ring Reticle for Mask / Anime / Orb */}
          <svg viewBox="0 0 420 420" className="absolute inset-0 w-full h-full overflow-visible pointer-events-none">
            <defs>
              <radialGradient id="holo2StageAura" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor={ringStrokePrimary} stopOpacity="0.28" />
                <stop offset="55%" stopColor={ringStrokeSecondary} stopOpacity="0.09" />
                <stop offset="100%" stopColor="#070810" stopOpacity="0" />
              </radialGradient>
            </defs>

            <circle cx="210" cy="210" r="204" fill="url(#holo2StageAura)" />
            <circle cx="210" cy="210" r="196" fill="none" stroke={ringStrokePrimary} strokeOpacity="0.16" strokeWidth="1" />
            <circle cx="210" cy="210" r="176" fill="none" stroke={ringStrokePrimary} strokeOpacity="0.24" strokeWidth="1" strokeDasharray="2 10" />
            <circle cx="210" cy="210" r="126" fill="none" stroke={ringStrokeSecondary} strokeOpacity="0.18" strokeWidth="1" />

            {Array.from({ length: 24 }, (_, idx) => {
              const deg = idx * 15;
              const isCardinal = deg % 90 === 0;
              const r1 = isCardinal ? 182 : 190;
              const r2 = isCardinal ? 210 : 198;
              const rad = (deg * Math.PI) / 180;
              return (
                <line
                  key={deg}
                  x1={210 + Math.cos(rad) * r1}
                  y1={210 + Math.sin(rad) * r1}
                  x2={210 + Math.cos(rad) * r2}
                  y2={210 + Math.sin(rad) * r2}
                  stroke={ringStrokePrimary}
                  strokeOpacity={isCardinal ? 0.65 : 0.25}
                  strokeWidth={isCardinal ? 1.5 : 1}
                />
              );
            })}

            <g
              className={
                !allowMotion
                  ? undefined
                  : isBusy
                    ? 'origin-center animate-[spin_8s_linear_infinite]'
                    : 'origin-center animate-[spin_26s_linear_infinite]'
              }
            >
              <circle
                cx="210"
                cy="210"
                r="166"
                fill="none"
                stroke={ringStrokePrimary}
                strokeOpacity={isBusy || isActiveVoice ? 0.88 : 0.56}
                strokeWidth="2.4"
                strokeDasharray="195 75 110 85"
                strokeLinecap="round"
              />
              <circle cx="210" cy="44" r="3" fill={ringStrokeSecondary} opacity="0.95" />
            </g>

            <g
              className={
                !allowMotion
                  ? undefined
                  : isBusy
                    ? 'origin-center animate-[spin_6s_linear_infinite_reverse]'
                    : 'origin-center animate-[spin_18s_linear_infinite_reverse]'
              }
            >
              <circle
                cx="210"
                cy="210"
                r="142"
                fill="none"
                stroke={ringStrokeSecondary}
                strokeOpacity={isActiveVoice ? 0.9 : 0.62}
                strokeWidth="2.8"
                strokeDasharray="140 120 85 95"
                strokeLinecap="round"
              />
              <circle cx="68" cy="210" r="2.8" fill="#67DFFF" opacity="0.9" />
            </g>
          </svg>

          <div className="relative z-10 flex items-center justify-center">{renderVisual()}</div>
        </div>
      )}

      {/* State & Subtitle Readout */}
      {(showStateBadge || subtitle) && (
        <div className="text-center space-y-1">
          {showStateBadge && (
            <p
              className="font-mono text-[11px] tracking-[0.24em] uppercase"
              style={{ color: stateMeta.primaryHex }}
            >
              {stateMeta.label}
            </p>
          )}
          {subtitle && <p className="text-xs text-[#A2A8BC]">{subtitle}</p>}
        </div>
      )}

      {/* Optional Touch-Friendly 4-Mode Switcher */}
      {showModeSwitcher && onChangeMode && !compactPreview && (
        <div className="flex items-center justify-center flex-wrap gap-1.5">
          {AVATAR_MODES.map((m) => {
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangeMode(m.id)}
                className={`min-h-[40px] sm:min-h-[32px] px-3 sm:px-2.5 py-1 rounded-lg border text-xs sm:text-[11px] font-mono transition-colors ${
                  active
                    ? 'border-[#67DFFF]/65 bg-[#101421] text-[#F4F6FF]'
                    : 'border-white/10 bg-[#0A0D16]/75 text-[#A2A8BC] hover:text-[#F4F6FF]'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
