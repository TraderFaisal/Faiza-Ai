import React, { useMemo, useState } from 'react';
import {
  DEFAULT_ULTRON_SETTINGS,
  ULTRON_CHARACTER_ASPECT_RATIO,
  ULTRON_CHARACTER_IMAGE_SRC,
  ULTRON_OVERLAY_ANCHORS,
  ULTRON_STATE_META,
  normalizeUltronSettings,
  resolveUltronCharacterState,
} from '../../constants/ultronConfig.ts';
import type {
  JarvisState,
  ScaleLevel,
  UltronCharacterSettings,
  UltronCharacterState,
} from '../../types/faiza.ts';

export interface UltronCharacterProps {
  /** Real FAIZA JarvisState driving visual state */
  state?: JarvisState;
  /** Optional explicit Ultron state override (used only for previewing or direct binding) */
  explicitState?: UltronCharacterState | null;
  /** Real-time microphone or voice output amplitude (0..1) */
  audioLevel?: number;
  /** Real streaming state from AI engine */
  isStreaming?: boolean;
  /** Real voice synthesis / playback state */
  isSpeaking?: boolean;
  /** True when a real error exists in the active AI turn */
  hasError?: boolean;
  /** True briefly after a real AI turn / tool task completed successfully */
  successActive?: boolean;
  /** Persisted character settings from FAIZA settings architecture */
  settings?: Partial<UltronCharacterSettings> | null;
  /** Global FAIZA animation intensity fallback */
  animationIntensity?: ScaleLevel;
  /** Target container height CSS (e.g. clamp(...)) */
  heightCss?: string;
  /** Compact layout for small previews / HUD sidebar cards */
  compactPreview?: boolean;
  /** Show status label below the character */
  showStatus?: boolean;
  /** Optional custom subtitle under state label */
  subtitle?: string;
  /** Optional click handler on the character stage (e.g. start/stop voice) */
  onClick?: () => void;
  /** Accessible label */
  label?: string;
  className?: string;
}

const STATE_ANIM_CLASS: Record<UltronCharacterState, string> = {
  IDLE: 'animate-ultron-breathe',
  LISTENING: 'animate-ultron-listen',
  THINKING: 'animate-ultron-think',
  SPEAKING: 'animate-ultron-speak',
  EXECUTING: 'animate-ultron-execute',
  SUCCESS: 'animate-ultron-success',
  ERROR: 'animate-ultron-error',
};

const THINKING_PARTICLES = [
  { left: '16%', top: '34%', dx: '-10px', cls: 'animate-ultron-particle-1', size: 4 },
  { left: '84%', top: '30%', dx: '12px', cls: 'animate-ultron-particle-2', size: 5 },
  { left: '24%', top: '62%', dx: '-14px', cls: 'animate-ultron-particle-3', size: 3 },
  { left: '78%', top: '58%', dx: '10px', cls: 'animate-ultron-particle-1', size: 4 },
  { left: '52%', top: '12%', dx: '6px', cls: 'animate-ultron-particle-2', size: 3 },
] as const;

/**
 * FAIZA ULTRON Character — Layered GPU-friendly companion visual.
 * Uses the exact uploaded transparent PNG without cropping, stretching, or altering artwork.
 */
export const UltronCharacter: React.FC<UltronCharacterProps> = React.memo(
  ({
    state = 'IDLE',
    explicitState = null,
    audioLevel = 0,
    isStreaming = false,
    isSpeaking = false,
    hasError = false,
    successActive = false,
    settings,
    animationIntensity = 'Balanced',
    heightCss,
    compactPreview = false,
    showStatus = false,
    subtitle,
    onClick,
    label = 'FAIZA Ultron AI Companion',
    className = '',
  }) => {
    const [imgFailed, setImgFailed] = useState(false);

    const cfg = useMemo(
      () => normalizeUltronSettings(settings ?? DEFAULT_ULTRON_SETTINGS),
      [settings]
    );

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);

    const globalMotionAllowed = !prefersReducedMotion && animationIntensity !== 'Low';
    const animStrength = globalMotionAllowed ? cfg.animationIntensity / 100 : 0;
    const glowStrength = cfg.glowIntensity / 100;
    const safeAudio = Math.max(0, Math.min(1, Number.isFinite(audioLevel) ? audioLevel : 0));

    const activeState = useMemo(
      () =>
        explicitState ||
        resolveUltronCharacterState({
          jarvisState: state,
          isStreaming,
          isSpeaking,
          hasError,
          successActive,
        }),
      [explicitState, hasError, isSpeaking, isStreaming, state, successActive]
    );

    const meta = ULTRON_STATE_META[activeState];

    const speedMultiplier = Math.max(0.45, Math.min(1.6, 0.55 + animStrength * 0.95));

    const shouldAnimateBody = (() => {
      if (animStrength <= 0.02) return false;
      if (activeState === 'IDLE') return cfg.idleAnimation;
      if (activeState === 'SPEAKING') return cfg.speakingAnimation;
      return true;
    })();

    const audioScaleBoost =
      animStrength > 0.05 && (activeState === 'LISTENING' || (activeState === 'SPEAKING' && cfg.speakingAnimation))
        ? 1 + Math.min(0.04, safeAudio * 0.065 * animStrength)
        : 1;

    const scaleFactor = cfg.characterSize / 100;
    const eyeGlowOpacity = useMemo(() => {
      const base =
        activeState === 'LISTENING'
          ? 0.85
          : activeState === 'EXECUTING'
            ? 0.9
            : activeState === 'ERROR'
              ? 0.95
              : activeState === 'THINKING'
                ? 0.72
                : activeState === 'SPEAKING'
                  ? 0.65 + safeAudio * 0.35
                  : activeState === 'SUCCESS'
                    ? 0.5
                    : 0.34;
      return Math.min(1, base * Math.max(0.15, glowStrength));
    }, [activeState, glowStrength, safeAudio]);

    const orbRingOpacity = useMemo(() => {
      const base =
        activeState === 'THINKING' || activeState === 'EXECUTING'
          ? 0.88
          : activeState === 'LISTENING' || activeState === 'SPEAKING'
            ? 0.74
            : activeState === 'ERROR'
              ? 0.82
              : 0.42;
      return Math.min(1, base * Math.max(0.2, glowStrength));
    }, [activeState, glowStrength]);

    const isOrbSpinFast = activeState === 'THINKING' || activeState === 'EXECUTING';
    const isBusyParticles = activeState === 'THINKING' || activeState === 'EXECUTING';
    const showBlink =
      animStrength > 0.05 &&
      cfg.blinkAnimation &&
      activeState !== 'ERROR' &&
      !compactPreview;

    // Subtle amplitude-reactive mouth overlay (no false claim of phoneme lip-sync on static PNG)
    const showMouthOverlay =
      activeState === 'SPEAKING' &&
      cfg.speakingAnimation &&
      animStrength > 0.05 &&
      !compactPreview;
    const mouthScaleY = 0.25 + safeAudio * 1.15;

    const containerHeight = heightCss || (compactPreview ? '160px' : 'clamp(300px, 50dvh, 460px)');
    const filterShadow =
      glowStrength > 0.02
        ? `drop-shadow(0 0 ${Math.round((activeState === 'ERROR' ? 28 : activeState === 'LISTENING' || activeState === 'SPEAKING' ? 22 : 14) * glowStrength)}px ${meta.glowRgba})`
        : undefined;

    return (
      <div
        className={`relative flex flex-col items-center justify-center w-full max-w-full min-w-0 select-none ${className}`}
        style={
          {
            '--ultron-speed': String(speedMultiplier),
          } as React.CSSProperties
        }
      >
        {/* Layered Character Stage */}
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
          className={`relative flex items-center justify-center w-full overflow-hidden rounded-2xl ${
            onClick ? 'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500' : ''
          }`}
          style={{
            height: containerHeight,
            maxHeight: compactPreview ? containerHeight : '76dvh',
            background: cfg.showBackground
              ? `radial-gradient(ellipse 68% 64% at 50% 44%, ${meta.glowRgba.replace(/[\d.]+\)$/, `${(0.24 * glowStrength).toFixed(2)})`)} 0%, rgba(16, 4, 8, 0.92) 52%, rgba(6, 3, 5, 0.98) 100%)`
              : 'transparent',
          }}
        >
          {/* Layer 1: Subtle Atmospheric Floor & Ambient Pulse */}
          {cfg.showBackground && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5"
              style={{
                background:
                  'linear-gradient(to top, rgba(220, 38, 38, 0.14) 0%, rgba(0, 0, 0, 0) 100%)',
                opacity: Math.max(0.2, glowStrength),
              }}
            />
          )}

          {/* Layer 2: Neural Orb & Counter-Rotating Red Rings behind Character */}
          {cfg.showNeuralOrb && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
              style={{ opacity: orbRingOpacity }}
            >
              <svg
                viewBox="0 0 360 360"
                className="h-[88%] max-h-[420px] w-auto aspect-square overflow-visible"
              >
                <defs>
                  <radialGradient id="ultronOrbCoreGrad" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor={meta.accentHex} stopOpacity="0.34" />
                    <stop offset="52%" stopColor="#991B1B" stopOpacity="0.12" />
                    <stop offset="100%" stopColor="#000000" stopOpacity="0" />
                  </radialGradient>
                </defs>
                <circle
                  cx="180"
                  cy="180"
                  r="164"
                  fill="url(#ultronOrbCoreGrad)"
                  style={{
                    transform: `scale(${1 + safeAudio * 0.08 * animStrength})`,
                    transformOrigin: '180px 180px',
                    transition: 'transform 120ms ease-out',
                  }}
                />
                <circle
                  cx="180"
                  cy="180"
                  r="146"
                  fill="none"
                  stroke={meta.accentHex}
                  strokeOpacity="0.28"
                  strokeWidth="1"
                  strokeDasharray="4 10"
                />
                <g
                  className={
                    animStrength > 0.05
                      ? isOrbSpinFast
                        ? 'origin-center animate-ultron-ring-spin [animation-duration:6s]'
                        : 'origin-center animate-ultron-ring-spin'
                      : undefined
                  }
                >
                  <circle
                    cx="180"
                    cy="180"
                    r="128"
                    fill="none"
                    stroke={meta.accentHex}
                    strokeOpacity="0.62"
                    strokeWidth="2"
                    strokeDasharray="130 68 85 52"
                    strokeLinecap="round"
                  />
                  <circle cx="180" cy="52" r="3" fill="#FCA5A5" />
                </g>
                <g
                  className={
                    animStrength > 0.05
                      ? isOrbSpinFast
                        ? 'origin-center animate-ultron-ring-reverse [animation-duration:4.5s]'
                        : 'origin-center animate-ultron-ring-reverse'
                      : undefined
                  }
                >
                  <circle
                    cx="180"
                    cy="180"
                    r="102"
                    fill="none"
                    stroke="#DC2626"
                    strokeOpacity="0.52"
                    strokeWidth="1.6"
                    strokeDasharray="96 82 54 64"
                    strokeLinecap="round"
                  />
                  <circle cx="78" cy="180" r="2.5" fill={meta.accentHex} />
                </g>
              </svg>
            </div>
          )}

          {/* Layer 3: Thinking / Executing Neural Particles */}
          {isBusyParticles && animStrength > 0.05 && !compactPreview && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
              {THINKING_PARTICLES.map((p, idx) => (
                <span
                  key={idx}
                  className={`absolute rounded-full bg-red-400 ${p.cls}`}
                  style={
                    {
                      left: p.left,
                      top: p.top,
                      width: `${p.size}px`,
                      height: `${p.size}px`,
                      boxShadow: `0 0 10px ${meta.accentHex}`,
                      '--u-dx': p.dx,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
          )}

          {/* Layer 4: Positioned & Scaled Character Wrapper (Uncropped 1024:1536 PNG) */}
          <div
            className="relative z-10 h-full flex items-center justify-center transition-transform duration-150 ease-out"
            style={{
              transform: `translate3d(${cfg.positionX}%, ${cfg.positionY}%, 0) scale(${(scaleFactor * audioScaleBoost).toFixed(4)})`,
              transformOrigin: 'center bottom',
            }}
          >
            <div
              className={`relative h-[96%] max-h-full w-auto max-w-full ${
                shouldAnimateBody ? STATE_ANIM_CLASS[activeState] : ''
              }`}
              style={{
                aspectRatio: ULTRON_CHARACTER_ASPECT_RATIO,
                filter: filterShadow,
              }}
            >
              {imgFailed ? (
                <div className="w-full h-full flex flex-col items-center justify-center rounded-xl border border-red-500/35 bg-gradient-to-b from-red-950/60 to-black/90 px-4 text-center">
                  <span className="font-display text-sm font-semibold text-red-200">
                    ULTRON Character
                  </span>
                  <span className="mt-1 text-[11px] text-red-300/75">
                    Asset unavailable — reload to restore
                  </span>
                </div>
              ) : (
                <img
                  src={ULTRON_CHARACTER_IMAGE_SRC}
                  alt="FAIZA Ultron AI anime character"
                  referrerPolicy="no-referrer"
                  draggable={false}
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-contain select-none pointer-events-none"
                />
              )}

              {/* Layer 5: Headphone "U" LED Pulse Overlay (anchored at exact PNG LED center) */}
              {!imgFailed && glowStrength > 0.05 && (
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute rounded-full ${
                    animStrength > 0.05 && (activeState === 'LISTENING' || activeState === 'SPEAKING')
                      ? 'animate-ultron-eye-glow'
                      : ''
                  }`}
                  style={{
                    left: `${ULTRON_OVERLAY_ANCHORS.headphoneU.x}%`,
                    top: `${ULTRON_OVERLAY_ANCHORS.headphoneU.y}%`,
                    width: '8.5%',
                    height: '5.8%',
                    transform: 'translate(-50%, -50%)',
                    background: `radial-gradient(circle, rgba(255, 70, 70, ${(0.55 + safeAudio * 0.4) * glowStrength}) 0%, rgba(239, 68, 68, 0) 72%)`,
                    mixBlendMode: 'screen',
                  }}
                />
              )}

              {/* Layer 6: Pixel-Accurate Eye Glow Overlays */}
              {!imgFailed && glowStrength > 0.05 && (
                <>
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute rounded-full ${
                      animStrength > 0.05 &&
                      (activeState === 'LISTENING' ||
                        activeState === 'THINKING' ||
                        activeState === 'EXECUTING' ||
                        activeState === 'ERROR')
                        ? 'animate-ultron-eye-glow'
                        : ''
                    }`}
                    style={{
                      left: `${ULTRON_OVERLAY_ANCHORS.leftEye.x}%`,
                      top: `${ULTRON_OVERLAY_ANCHORS.leftEye.y}%`,
                      width: '5.6%',
                      height: '3.2%',
                      transform: `translate(-50%, -50%) rotate(${ULTRON_OVERLAY_ANCHORS.headTiltDeg}deg)`,
                      background: `radial-gradient(ellipse, rgba(255, 64, 64, ${eyeGlowOpacity}) 0%, rgba(239, 68, 68, 0) 74%)`,
                      mixBlendMode: 'screen',
                    }}
                  />
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute rounded-full ${
                      animStrength > 0.05 &&
                      (activeState === 'LISTENING' ||
                        activeState === 'THINKING' ||
                        activeState === 'EXECUTING' ||
                        activeState === 'ERROR')
                        ? 'animate-ultron-eye-glow'
                        : ''
                    }`}
                    style={{
                      left: `${ULTRON_OVERLAY_ANCHORS.rightEye.x}%`,
                      top: `${ULTRON_OVERLAY_ANCHORS.rightEye.y}%`,
                      width: '5.4%',
                      height: '3.1%',
                      transform: `translate(-50%, -50%) rotate(${ULTRON_OVERLAY_ANCHORS.headTiltDeg}deg)`,
                      background: `radial-gradient(ellipse, rgba(255, 64, 64, ${eyeGlowOpacity}) 0%, rgba(239, 68, 68, 0) 74%)`,
                      mixBlendMode: 'screen',
                    }}
                  />
                </>
              )}

              {/* Layer 7: Subtle Natural Blink Eyelid Overlays */}
              {!imgFailed && showBlink && (
                <>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute animate-ultron-blink rounded-full"
                    style={{
                      left: `${ULTRON_OVERLAY_ANCHORS.leftEye.x}%`,
                      top: `${ULTRON_OVERLAY_ANCHORS.leftEye.y}%`,
                      width: '5.8%',
                      height: '2.5%',
                      marginLeft: '-2.9%',
                      marginTop: '-1.25%',
                      rotate: `${ULTRON_OVERLAY_ANCHORS.headTiltDeg}deg`,
                      background:
                        'linear-gradient(to bottom, #1A0E12 0%, #D9B0A6 46%, #180A0E 100%)',
                      transformOrigin: 'center top',
                    }}
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute animate-ultron-blink rounded-full"
                    style={{
                      left: `${ULTRON_OVERLAY_ANCHORS.rightEye.x}%`,
                      top: `${ULTRON_OVERLAY_ANCHORS.rightEye.y}%`,
                      width: '5.4%',
                      height: '2.4%',
                      marginLeft: '-2.7%',
                      marginTop: '-1.2%',
                      rotate: `${ULTRON_OVERLAY_ANCHORS.headTiltDeg}deg`,
                      background:
                        'linear-gradient(to bottom, #1A0E12 0%, #D9B0A6 46%, #180A0E 100%)',
                      transformOrigin: 'center top',
                    }}
                  />
                </>
              )}

              {/* Layer 8: Subtle Voice-Amplitude Mouth Luminescence Overlay (honest non-phoneme pulse) */}
              {!imgFailed && showMouthOverlay && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute rounded-full transition-transform duration-75"
                  style={{
                    left: `${ULTRON_OVERLAY_ANCHORS.mouth.x}%`,
                    top: `${ULTRON_OVERLAY_ANCHORS.mouth.y}%`,
                    width: '4.4%',
                    height: '1.2%',
                    transform: `translate(-50%, -50%) rotate(${ULTRON_OVERLAY_ANCHORS.headTiltDeg}deg) scaleY(${mouthScaleY.toFixed(2)})`,
                    background:
                      'radial-gradient(ellipse, rgba(64, 10, 18, 0.72) 0%, rgba(255, 110, 110, 0.28) 65%, transparent 100%)',
                    opacity: Math.min(0.85, 0.22 + safeAudio * 0.75),
                  }}
                />
              )}
            </div>
          </div>

          {/* Layer 9: Futuristic Red HUD Scanline (EXECUTING state only) */}
          {activeState === 'EXECUTING' && animStrength > 0.05 && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
              <div
                className="w-full h-16 animate-ultron-scanline"
                style={{
                  background:
                    'linear-gradient(to bottom, transparent 0%, rgba(239, 68, 68, 0.14) 50%, rgba(255, 69, 58, 0.65) 95%, transparent 100%)',
                }}
              />
              {/* Clean corner reticle hairlines */}
              <div className="absolute top-3 left-3 w-5 h-5 border-t border-l border-red-500/75" />
              <div className="absolute top-3 right-3 w-5 h-5 border-t border-r border-red-500/75" />
              <div className="absolute bottom-3 left-3 w-5 h-5 border-b border-l border-red-500/75" />
              <div className="absolute bottom-3 right-3 w-5 h-5 border-b border-r border-red-500/75" />
            </div>
          )}

          {/* Layer 10: Clear Error Warning Ring (ERROR state only) */}
          {activeState === 'ERROR' && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-20 rounded-2xl border border-red-500/70"
              style={{
                boxShadow: 'inset 0 0 42px rgba(255, 23, 68, 0.28)',
              }}
            />
          )}
        </div>

        {/* Clean Unboxed Status Readout below Character */}
        {showStatus && !compactPreview && (
          <div className="mt-2.5 text-center space-y-0.5 max-w-full px-2">
            <p
              className="text-xs font-medium tracking-wide"
              style={{ color: meta.accentHex }}
            >
              Ultron Mode
              <span aria-hidden="true" className="mx-1.5 text-neutral-500">
                ·
              </span>
              {meta.label}
            </p>
            <p className="text-[11px] text-neutral-400 leading-relaxed">
              {subtitle || meta.description}
            </p>
          </div>
        )}
      </div>
    );
  }
);

UltronCharacter.displayName = 'UltronCharacter';
