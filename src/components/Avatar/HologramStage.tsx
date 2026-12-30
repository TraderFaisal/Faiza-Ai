import React from 'react';
import { BookOpen, Briefcase, Cpu, Flame, Flower2, Maximize2, Mic, MoonStar, RotateCcw, SlidersHorizontal, TrendingUp } from 'lucide-react';
import { SemanticVectorIcon } from '../Icons/PremiumIcons.tsx';
import { getThemeColorMeta } from '../../constants/themes.ts';
import type {
  AccentColorId,
  AvatarAnimationState15,
  AvatarGesture,
  AvatarVisualMode,
  EmotionSignal,
  JarvisState,
  ScaleLevel,
} from '../../types/faiza.ts';
import { FaizaCore } from '../AIOrb/FaizaCore.tsx';
import { FaizaAnimeAvatar } from './FaizaAnimeAvatar.tsx';
import { FaizaGenieHologram } from './FaizaGenieHologram.tsx';
import {
  FaizaIslamicHologram,
  getIslamicStateMeta,
  resolveIslamicAvatarState,
} from './FaizaIslamicHologram.tsx';
import {
  FaizaBusinessmanHologram,
  getBusinessmanStateMeta,
  resolveBusinessmanAvatarState,
} from './FaizaBusinessmanHologram.tsx';
import { FaizaSavageHologram } from './FaizaSavageHologram.tsx';
import {
  FaizaGirlfriendAvatar,
  getGirlfriendEmotionMeta,
  resolveGirlfriendEmotion,
} from './FaizaGirlfriendAvatar.tsx';
import { resolveSavageExpression } from '../../constants/savageConfig.ts';
import {
  ULTRON_STATE_META,
  resolveUltronCharacterState,
} from '../../constants/ultronConfig.ts';
import { UltronCharacter } from './UltronCharacter.tsx';
import type {
  GirlfriendEmotionState,
  GirlfriendOutfitStyle,
  GirlfriendUltraEmotionId,
  UltronCharacterSettings,
} from '../../types/faiza.ts';
import { getGirlfriendUltraEmotion } from '../../services/girlfriend/emotionController.ts';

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
  isSpeaking?: boolean;
  latestReplyText?: string;
  girlfriendEmotionOverride?: GirlfriendEmotionState | null;
  girlfriendUltraEmotion?: GirlfriendUltraEmotionId | null;
  girlfriendUltraIntensity?: number;
  girlfriendBlushIntensity?: number;
  girlfriendOutfitStyle?: GirlfriendOutfitStyle;
  girlfriendAvatarScalePct?: number;
  girlfriendAnimationEnabled?: boolean;
  gesture?: AvatarGesture;
  overrideAvatarState?: AvatarAnimationState15 | null;
  batterySaver?: boolean;
  accentColor?: AccentColorId;
  animationIntensity?: ScaleLevel;
  sizePx?: number;
  heightCss?: string;
  compactPreview?: boolean;
  onClick?: () => void;
  showModeSwitcher?: boolean;
  onChangeMode?: (mode: AvatarVisualMode) => void;
  onOpenIslamicGuide?: () => void;
  onOpenBusinessDashboard?: () => void;
  onOpenSavageStudio?: () => void;
  onOpenUltronSettings?: () => void;
  onOpenUltronFullscreen?: () => void;
  onOpenUltronStudio?: () => void;
  onReturnPreviousMode?: () => void;
  isStreaming?: boolean;
  hasError?: boolean;
  successActive?: boolean;
  ultronSettings?: Partial<UltronCharacterSettings> | null;
  showStateBadge?: boolean;
  subtitle?: string;
}

const AVATAR_MODES: Array<{ id: AvatarVisualMode; label: string }> = [
  { id: 'human_hologram', label: 'Genie' },
  { id: 'girlfriend', label: 'Girlfriend' },
  { id: 'ultron', label: 'Ultron' },
  { id: 'ai_mask', label: 'AI Mask' },
  { id: 'anime_hologram', label: 'Anime Rig' },
  { id: 'ai_orb', label: 'Orb' },
  { id: 'islamic', label: 'Islamic' },
  { id: 'businessman', label: 'Businessman' },
  { id: 'savage', label: 'Savage' },
];

export const HologramStage: React.FC<HologramStageProps> = ({
  mode,
  state,
  emotion = null,
  audioLevel = 0,
  isSpeaking = false,
  latestReplyText = '',
  girlfriendEmotionOverride = null,
  girlfriendUltraEmotion = null,
  girlfriendUltraIntensity,
  girlfriendBlushIntensity = 75,
  girlfriendOutfitStyle = 'classic_rose',
  girlfriendAvatarScalePct = 100,
  girlfriendAnimationEnabled = true,
  gesture = null,
  overrideAvatarState = null,
  batterySaver = false,
  accentColor = 'violet',
  animationIntensity = 'Balanced',
  sizePx = 300,
  heightCss,
  compactPreview = false,
  onClick,
  showModeSwitcher = false,
  onChangeMode,
  onOpenIslamicGuide,
  onOpenBusinessDashboard,
  onOpenSavageStudio,
  onOpenUltronSettings,
  onOpenUltronFullscreen,
  onOpenUltronStudio,
  onReturnPreviousMode,
  isStreaming = false,
  hasError = false,
  successActive = false,
  ultronSettings = null,
  showStateBadge = false,
  subtitle,
}) => {
  const themeMeta = getThemeColorMeta(accentColor);
  const sixState = mapJarvisToSixState(state);
  const stateMeta = getHologramStateMeta(sixState);
  const islamicAnimState = resolveIslamicAvatarState(state, emotion);
  const islamicMeta = getIslamicStateMeta(islamicAnimState);
  const businessmanAnimState = resolveBusinessmanAvatarState(state, emotion);
  const businessmanMeta = getBusinessmanStateMeta(businessmanAnimState);
  const savageExpr = resolveSavageExpression({ jarvisState: state, emotion });
  const ultronState = resolveUltronCharacterState({
    jarvisState: state,
    isStreaming,
    isSpeaking,
    hasError,
    successActive,
  });
  const ultronMeta = ULTRON_STATE_META[ultronState];
  const girlfriendEmotion = resolveGirlfriendEmotion({
    jarvisState: state,
    emotion,
    isSpeaking,
    overrideAvatarState,
    emotionOverride: girlfriendEmotionOverride,
    latestText: latestReplyText,
  });
  const girlfriendMeta = getGirlfriendEmotionMeta(girlfriendEmotion);
  const girlfriendUltraMeta = girlfriendUltraEmotion
    ? getGirlfriendUltraEmotion(girlfriendUltraEmotion)
    : null;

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
          className="relative flex items-center justify-center rounded-full overflow-hidden border bg-[#070810]/80"
          style={{
            width: innerSize,
            height: innerSize,
            borderColor: `${themeMeta.primaryHex}66`,
            boxShadow: `0 0 28px ${themeMeta.glowRgba}`,
          }}
        >
          <div className="scale-[0.82] -mb-3">
            <FaizaAnimeAvatar
              state={state}
              emotion={emotion}
              audioLevel={audioLevel}
              gesture={gesture}
              overrideAvatarState={overrideAvatarState}
              batterySaver={batterySaver}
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
    <div className="flex flex-col items-center gap-2.5 select-none w-full min-w-0 max-w-full overflow-x-clip">
      {mode === 'businessman' ? (
        <div className="relative flex items-center justify-center w-full">
          <FaizaBusinessmanHologram
            state={state}
            emotion={emotion}
            audioLevel={audioLevel}
            sizePx={compactPreview ? sizePx : Math.round(sizePx * 1.18)}
            heightCss={heightCss}
            compactPreview={compactPreview}
            animationIntensity={animationIntensity}
            onClick={onClick}
            label={onClick ? 'Activate FAIZA Business Voice Interaction' : 'FAIZA Businessman Hologram'}
          />
        </div>
      ) : mode === 'islamic' ? (
        <div className="relative flex items-center justify-center w-full">
          <FaizaIslamicHologram
            state={state}
            emotion={emotion}
            audioLevel={audioLevel}
            sizePx={compactPreview ? sizePx : Math.round(sizePx * 1.18)}
            heightCss={heightCss}
            compactPreview={compactPreview}
            animationIntensity={animationIntensity}
            onClick={onClick}
            label={onClick ? 'Activate FAIZA Islamic Voice Interaction' : 'FAIZA Islamic Hologram'}
          />
        </div>
      ) : mode === 'savage' ? (
        <div className="relative flex items-center justify-center w-full">
          <FaizaSavageHologram
            state={state}
            emotion={emotion}
            audioLevel={audioLevel}
            sizePx={compactPreview ? sizePx : Math.round(sizePx * 1.18)}
            heightCss={heightCss}
            compactPreview={compactPreview}
            animationIntensity={animationIntensity}
            onClick={onClick}
            label={onClick ? 'Activate FAIZA Savage Voice Roast' : 'FAIZA Savage Hologram'}
          />
        </div>
      ) : mode === 'ultron' ? (
        <div className="relative flex items-center justify-center w-full">
          <UltronCharacter
            state={state}
            audioLevel={audioLevel}
            isStreaming={isStreaming}
            isSpeaking={isSpeaking}
            hasError={hasError}
            successActive={successActive}
            settings={ultronSettings}
            animationIntensity={animationIntensity}
            heightCss={heightCss}
            compactPreview={compactPreview}
            showStatus={false}
            onClick={onClick}
            label={onClick ? 'Activate FAIZA Ultron Voice Interaction' : 'FAIZA Ultron AI Character'}
          />
        </div>
      ) : mode === 'girlfriend' ? (
        <div className="relative flex items-center justify-center w-full">
          <FaizaGirlfriendAvatar
            state={state}
            emotion={emotion}
            audioLevel={audioLevel}
            isSpeaking={isSpeaking}
            overrideAvatarState={overrideAvatarState}
            emotionOverride={girlfriendEmotionOverride}
            ultraEmotion={girlfriendUltraEmotion}
            ultraIntensity={girlfriendUltraIntensity}
            blushIntensity={girlfriendBlushIntensity}
            outfitStyle={girlfriendOutfitStyle}
            avatarScalePct={girlfriendAvatarScalePct}
            animationEnabled={girlfriendAnimationEnabled}
            latestReplyText={latestReplyText}
            sizePx={compactPreview ? sizePx : Math.round(sizePx * 1.18)}
            heightCss={heightCss}
            compactPreview={compactPreview}
            showStatusHud={!compactPreview}
            animationIntensity={animationIntensity}
            onClick={onClick}
            label={onClick ? 'Talk to FAIZA Cute Girlfriend Avatar' : 'FAIZA Cute Girlfriend Avatar with Rose'}
          />
        </div>
      ) : mode === 'human_hologram' ? (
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
            width: `min(${sizePx}px, 82vw)`,
            height: `min(${sizePx}px, 82vw)`,
            maxWidth: '100%',
            aspectRatio: '1 / 1',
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
      {(showStateBadge || subtitle || mode === 'islamic' || mode === 'businessman' || mode === 'savage' || mode === 'girlfriend' || mode === 'ultron') && !compactPreview && (
        <div className="text-center space-y-1">
          {(showStateBadge || mode === 'islamic' || mode === 'businessman' || mode === 'savage' || mode === 'girlfriend' || mode === 'ultron') && (
            <p
              className="font-mono text-[11px] tracking-[0.22em] uppercase"
              style={{
                color:
                  mode === 'ultron'
                    ? ultronMeta.accentHex
                    : mode === 'girlfriend'
                      ? (girlfriendUltraMeta?.accentHex || girlfriendMeta.accentHex)
                      : mode === 'savage'
                        ? '#E879F9'
                        : mode === 'businessman'
                          ? businessmanMeta.primaryHex
                          : mode === 'islamic'
                            ? islamicMeta.primaryHex
                            : stateMeta.primaryHex,
              }}
            >
              {mode === 'ultron' ? (
                `ULTRON MODE · ${ultronMeta.label}`
              ) : mode === 'girlfriend' ? (
                <span className="inline-flex items-center gap-1.5">
                  <SemanticVectorIcon token={girlfriendUltraMeta?.emoji || girlfriendMeta.emoji} className="w-3.5 h-3.5" />
                  <span>
                    {girlfriendUltraMeta?.label || girlfriendMeta.label} · {isSpeaking || state === 'SPEAKING' ? 'SPEAKING' : stateMeta.label}
                  </span>
                </span>
              ) : mode === 'savage' ? (
                <span className="inline-flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-rose-400" />
                  <span>SAVAGE MODE ON · {savageExpr}</span>
                </span>
              ) : mode === 'businessman' ? (
                businessmanMeta.label
              ) : mode === 'islamic' ? (
                islamicMeta.label
              ) : (
                stateMeta.label
              )}
            </p>
          )}
          <p
            dir="auto"
            className="text-xs sm:text-[13px] text-[#B8C0D6] max-w-full px-3 faiza-multilingual-text leading-[1.75]"
          >
            {subtitle ||
              (mode === 'ultron'
                ? ultronMeta.description
                : mode === 'girlfriend'
                  ? (girlfriendUltraMeta?.expression || girlfriendMeta.tagline)
                  : mode === 'savage'
                    ? 'No Mercy. Only Smart Roasts.'
                    : mode === 'businessman'
                      ? businessmanMeta.subtitle
                      : mode === 'islamic'
                        ? islamicMeta.subtitle
                        : '')}
          </p>
        </div>
      )}

      {/* Islamic Mode Quick Shortcuts (Voice, Islamic Knowledge, Return to Previous Mode) */}
      {mode === 'islamic' && !compactPreview && (onClick || onOpenIslamicGuide || onReturnPreviousMode) && (
        <div className="w-full max-w-full px-1 flex items-center justify-center flex-wrap gap-1.5">
          {onClick && (
            <button
              type="button"
              onClick={onClick}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-emerald-400/50 bg-emerald-950/60 text-xs font-medium text-emerald-100 hover:bg-emerald-900/60 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Mic className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span>Voice Ask</span>
            </button>
          )}
          {onOpenIslamicGuide && (
            <button
              type="button"
              onClick={onOpenIslamicGuide}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-amber-400/45 bg-[#0A1320]/90 text-xs font-medium text-amber-100 hover:border-amber-300/70 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>Islamic Knowledge</span>
            </button>
          )}
          {onReturnPreviousMode && (
            <button
              type="button"
              onClick={onReturnPreviousMode}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-white/15 bg-[#0A0D16]/85 text-xs font-medium text-[#A2A8BC] hover:text-[#F4F6FF] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>Previous Mode</span>
            </button>
          )}
        </div>
      )}

      {/* Businessman Mode Quick Shortcuts (Voice, Business Hub, Return to Previous Mode) */}
      {mode === 'businessman' && !compactPreview && (onClick || onOpenBusinessDashboard || onReturnPreviousMode) && (
        <div className="w-full max-w-full px-1 flex items-center justify-center flex-wrap gap-1.5">
          {onClick && (
            <button
              type="button"
              onClick={onClick}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-amber-400/50 bg-[#0B1220] text-xs font-medium text-amber-100 hover:bg-amber-500/15 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Mic className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>Voice Briefing</span>
            </button>
          )}
          {onOpenBusinessDashboard && (
            <button
              type="button"
              onClick={onOpenBusinessDashboard}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-emerald-400/45 bg-[#071612] text-xs font-medium text-emerald-100 hover:border-emerald-300/70 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <TrendingUp className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span>Business Hub</span>
            </button>
          )}
          {onReturnPreviousMode && (
            <button
              type="button"
              onClick={onReturnPreviousMode}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-white/15 bg-[#0A0D16]/85 text-xs font-medium text-[#A2A8BC] hover:text-[#F4F6FF] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>Previous Mode</span>
            </button>
          )}
        </div>
      )}

      {/* Savage Mode Quick Shortcuts (Voice Roast, Savage Studio, Previous Mode) */}
      {mode === 'savage' && !compactPreview && (onClick || onOpenSavageStudio || onReturnPreviousMode) && (
        <div className="w-full max-w-full px-1 flex items-center justify-center flex-wrap gap-1.5">
          {onClick && (
            <button
              type="button"
              onClick={onClick}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-fuchsia-400/55 bg-[#12071E] text-xs font-medium text-fuchsia-100 hover:bg-fuchsia-500/20 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Mic className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span>Voice Roast ({savageExpr})</span>
            </button>
          )}
          {onOpenSavageStudio && (
            <button
              type="button"
              onClick={onOpenSavageStudio}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-rose-400/50 bg-[#1B0819] text-xs font-medium text-rose-100 hover:border-rose-300/75 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Flame className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span>Savage Studio</span>
            </button>
          )}
          {onReturnPreviousMode && (
            <button
              type="button"
              onClick={onReturnPreviousMode}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-white/15 bg-[#0A0D16]/85 text-xs font-medium text-[#A2A8BC] hover:text-[#F4F6FF] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>Previous Mode</span>
            </button>
          )}
        </div>
      )}

      {/* Ultron Mode Quick Shortcuts (Voice, Studio, Settings, Fullscreen, Previous Mode) */}
      {mode === 'ultron' && !compactPreview && (onClick || onOpenUltronStudio || onOpenUltronSettings || onOpenUltronFullscreen || onReturnPreviousMode) && (
        <div className="w-full max-w-full px-1 flex items-center justify-center flex-wrap gap-1.5">
          {onClick && (
            <button
              type="button"
              onClick={onClick}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-red-500/55 bg-[#16070A] text-xs font-medium text-red-100 hover:bg-red-500/20 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Mic className="w-3.5 h-3.5 text-red-400 shrink-0" />
              <span>Voice Ask</span>
            </button>
          )}
          {onOpenUltronStudio && (
            <button
              type="button"
              onClick={onOpenUltronStudio}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-orange-500/55 bg-[#1A0906] text-xs font-medium text-orange-100 hover:border-orange-400/80 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Cpu className="w-3.5 h-3.5 text-orange-400 shrink-0" />
              <span>Ultron Studio</span>
            </button>
          )}
          {onOpenUltronFullscreen && (
            <button
              type="button"
              onClick={onOpenUltronFullscreen}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-red-500/50 bg-[#0F0508] text-xs font-medium text-red-100 hover:border-red-400/80 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Maximize2 className="w-3.5 h-3.5 text-red-400 shrink-0" />
              <span>Fullscreen</span>
            </button>
          )}
          {onOpenUltronSettings && (
            <button
              type="button"
              onClick={onOpenUltronSettings}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-white/15 bg-[#0D0A0C] text-xs font-medium text-neutral-200 hover:border-red-500/50 hover:text-red-100 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-red-300 shrink-0" />
              <span>Character</span>
            </button>
          )}
          {onReturnPreviousMode && (
            <button
              type="button"
              onClick={onReturnPreviousMode}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-white/15 bg-[#0A0D16]/85 text-xs font-medium text-[#A2A8BC] hover:text-[#F4F6FF] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>Previous Mode</span>
            </button>
          )}
        </div>
      )}

      {/* Touch-Friendly Mode Switcher */}
      {showModeSwitcher && onChangeMode && !compactPreview && (
        <div className="w-full max-w-full px-1 flex items-center justify-center flex-wrap gap-1.5">
          {AVATAR_MODES.map((m) => {
            const active = mode === m.id;
            const isIslamicBtn = m.id === 'islamic';
            const isBusinessmanBtn = m.id === 'businessman';
            const isSavageBtn = m.id === 'savage';
            const isGirlfriendBtn = m.id === 'girlfriend';
            const isUltronBtn = m.id === 'ultron';
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangeMode(m.id)}
                className={`min-h-[40px] sm:min-h-[32px] px-3 sm:px-2.5 py-1 rounded-lg border text-xs sm:text-[11px] font-mono inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? isUltronBtn
                      ? 'border-red-500/90 bg-[#1A060A] text-red-100 shadow-[0_0_16px_rgba(239,68,68,0.42)]'
                      : isGirlfriendBtn
                        ? 'border-pink-400/85 bg-[#1D0B20] text-pink-100 shadow-[0_0_16px_rgba(244,114,182,0.38)]'
                        : isSavageBtn
                          ? 'border-fuchsia-400/85 bg-[#190826] text-fuchsia-100 shadow-[0_0_16px_rgba(232,121,249,0.34)]'
                          : isBusinessmanBtn
                            ? 'border-amber-400/80 bg-[#0B1220] text-amber-100 shadow-[0_0_16px_rgba(251,191,36,0.28)]'
                            : isIslamicBtn
                              ? 'border-emerald-400/75 bg-emerald-950/65 text-emerald-100 shadow-[0_0_14px_rgba(16,185,129,0.28)]'
                              : 'border-[#67DFFF]/65 bg-[#101421] text-[#F4F6FF]'
                    : isUltronBtn
                      ? 'border-red-500/40 bg-[#120508]/90 text-red-200/90 hover:text-red-100 hover:border-red-500/80'
                      : isGirlfriendBtn
                        ? 'border-pink-400/35 bg-[#140818]/90 text-pink-200/90 hover:text-pink-100 hover:border-pink-400/70'
                        : isSavageBtn
                          ? 'border-fuchsia-500/35 bg-[#0F0618]/90 text-fuchsia-200/85 hover:text-fuchsia-100 hover:border-fuchsia-400/70'
                          : isBusinessmanBtn
                            ? 'border-amber-400/30 bg-[#090E18]/90 text-amber-200/85 hover:text-amber-100 hover:border-amber-400/60'
                            : isIslamicBtn
                              ? 'border-emerald-500/30 bg-[#071112]/80 text-emerald-200/85 hover:text-emerald-100 hover:border-emerald-400/60'
                              : 'border-white/10 bg-[#0A0D16]/75 text-[#A2A8BC] hover:text-[#F4F6FF]'
                }`}
              >
                {isGirlfriendBtn && <Flower2 className="w-3.5 h-3.5 text-pink-300 shrink-0" />}
                {isUltronBtn && <Cpu className="w-3.5 h-3.5 text-red-400 shrink-0" />}
                {isIslamicBtn && <MoonStar className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                {isBusinessmanBtn && <Briefcase className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                {isSavageBtn && <Flame className="w-3.5 h-3.5 text-rose-400 shrink-0" />}
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

