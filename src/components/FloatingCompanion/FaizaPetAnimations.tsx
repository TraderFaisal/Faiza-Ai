import React from 'react';
import { Mic } from 'lucide-react';
import {
  FAIZA_MASCOT_ASSET_PATH,
  type PetAnimationState,
} from './FaizaFloatingController.ts';

interface FaizaPetAnimationsProps {
  state: PetAnimationState;
  audioLevel: number;
  size: number;
  isDragging: boolean;
  isPressed: boolean;
  reducedMotion: boolean;
  micActive: boolean;
}

export const FaizaPetAnimations: React.FC<FaizaPetAnimationsProps> = ({
  state,
  audioLevel,
  size,
  isDragging,
  isPressed,
  reducedMotion,
  micActive,
}) => {
  const clampedLevel = Math.max(0, Math.min(1, audioLevel));
  const voiceBoost = state === 'SPEAKING' || state === 'LISTENING' ? clampedLevel : 0;

  const auraBackground =
    state === 'ERROR'
      ? 'radial-gradient(circle, rgba(244,63,94,0.48) 0%, rgba(152,112,255,0.28) 52%, transparent 74%)'
      : state === 'SUCCESS'
        ? 'radial-gradient(circle, rgba(52,211,153,0.46) 0%, rgba(152,112,255,0.34) 52%, transparent 74%)'
        : state === 'SPEAKING'
          ? 'radial-gradient(circle, rgba(168,85,247,0.58) 0%, rgba(103,223,255,0.34) 55%, transparent 76%)'
          : state === 'THINKING'
            ? 'radial-gradient(circle, rgba(168,85,247,0.56) 0%, rgba(139,92,246,0.32) 55%, transparent 76%)'
            : state === 'LISTENING'
              ? 'radial-gradient(circle, rgba(168,85,247,0.6) 0%, rgba(192,132,252,0.34) 55%, transparent 76%)'
              : state === 'SLEEPING'
                ? 'radial-gradient(circle, rgba(139,92,246,0.24) 0%, rgba(91,33,182,0.12) 55%, transparent 74%)'
                : 'radial-gradient(circle, rgba(152,112,255,0.45) 0%, rgba(103,223,255,0.2) 55%, transparent 74%)';

  const ringBorderColor =
    state === 'ERROR'
      ? 'rgba(251, 113, 133, 0.72)'
      : state === 'SUCCESS'
        ? 'rgba(52, 211, 153, 0.75)'
        : state === 'SPEAKING'
          ? 'rgba(192, 132, 252, 0.85)'
          : state === 'LISTENING'
            ? 'rgba(168, 85, 247, 0.85)'
            : state === 'THINKING'
              ? 'rgba(196, 165, 255, 0.82)'
              : 'rgba(152, 112, 255, 0.48)';

  const motionClass =
    reducedMotion || isDragging
      ? ''
      : state === 'LISTENING'
        ? 'animate-faiza-pet-listen'
        : state === 'SUCCESS'
          ? 'animate-faiza-pet-success'
          : state === 'ERROR'
            ? 'animate-faiza-pet-error'
            : state === 'SLEEPING'
              ? 'animate-faiza-pet-sleep'
              : 'animate-faiza-pet-float';

  const speakScale =
    state === 'SPEAKING'
      ? 1 + voiceBoost * 0.09
      : state === 'LISTENING'
        ? 1 + voiceBoost * 0.06
        : 1;

  const speakTilt =
    state === 'SPEAKING' && !reducedMotion
      ? Math.sin(voiceBoost * Math.PI) * 2.5
      : 0;

  return (
    <div
      className="relative flex items-center justify-center select-none pointer-events-none"
      style={{ width: size, height: size }}
    >
      {/* Ambient Neon Purple / Violet Glow */}
      <div
        aria-hidden="true"
        className="absolute -inset-3 rounded-full pointer-events-none transition-opacity duration-300"
        style={{
          background: auraBackground,
          opacity: state === 'SLEEPING' ? 0.55 : 0.85 + voiceBoost * 0.15,
          transform: `scale(${1 + voiceBoost * 0.16})`,
        }}
      />

      {/* Soft Depth Floor Shadow */}
      <div
        aria-hidden="true"
        className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-[72%] h-2.5 rounded-full blur-[5px] pointer-events-none"
        style={{
          background: 'rgba(15, 6, 36, 0.55)',
          transform: `scale(${state === 'SLEEPING' ? 0.88 : 1 - voiceBoost * 0.08})`,
        }}
      />

      {/* Listening & Speaking Sound-Wave Rings */}
      {(state === 'LISTENING' || state === 'SPEAKING') && !reducedMotion && (
        <>
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-[28%] border pointer-events-none animate-faiza-pet-wave"
            style={{ borderColor: ringBorderColor }}
          />
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-[28%] border pointer-events-none animate-faiza-pet-wave"
            style={{
              borderColor:
                state === 'SPEAKING' ? 'rgba(103,223,255,0.65)' : 'rgba(216,180,254,0.65)',
              animationDelay: '0.78s',
            }}
          />
        </>
      )}

      {/* Thinking Orbital Ring & Rotating Particles */}
      {state === 'THINKING' && !reducedMotion && (
        <div
          aria-hidden="true"
          className="absolute -inset-2 rounded-full pointer-events-none animate-faiza-pet-orbit"
        >
          <span className="absolute inset-0 rounded-full border border-[#B78CFF]/50 border-t-[#67DFFF] border-r-transparent" />
          <span className="absolute -top-0.5 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-[#C4A5FF] shadow-[0_0_8px_#C4A5FF]" />
          <span className="absolute top-1/2 -right-0.5 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-[#67DFFF] shadow-[0_0_8px_#67DFFF]" />
          <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-[#A855F7] shadow-[0_0_8px_#A855F7]" />
        </div>
      )}

      {/* Audio-Reactive Orbiting Spark Particles while Speaking */}
      {state === 'SPEAKING' && !reducedMotion && (
        <div
          aria-hidden="true"
          className="absolute -inset-2.5 pointer-events-none animate-faiza-pet-orbit"
          style={{ animationDuration: '4.2s' }}
        >
          <span
            className="absolute top-0 left-1/4 w-1.5 h-1.5 rounded-full bg-[#E879F9] shadow-[0_0_8px_#E879F9]"
            style={{ opacity: 0.5 + voiceBoost * 0.5, transform: `scale(${0.8 + voiceBoost * 0.7})` }}
          />
          <span
            className="absolute bottom-1 right-1/4 w-1.5 h-1.5 rounded-full bg-[#67DFFF] shadow-[0_0_8px_#67DFFF]"
            style={{ opacity: 0.5 + voiceBoost * 0.5, transform: `scale(${0.8 + voiceBoost * 0.7})` }}
          />
        </div>
      )}

      {/* Celebratory Spark Accents for Success */}
      {state === 'SUCCESS' && !reducedMotion && (
        <div aria-hidden="true" className="absolute -inset-2 pointer-events-none">
          <span className="absolute -top-1 right-1 w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_10px_#34D399]" />
          <span className="absolute top-2 -left-1 w-1.5 h-1.5 rounded-full bg-[#C4A5FF] shadow-[0_0_8px_#C4A5FF]" />
        </div>
      )}

      {/* Floating Robotic Pet Body (Transparent Backdrop, Glass Rim & Depth) */}
      <div
        className={`relative w-full h-full transition-transform duration-150 ${motionClass}`}
        style={{
          transform: isPressed
            ? 'scale(0.93)'
            : `scale(${speakScale}) rotate(${speakTilt}deg)`,
        }}
      >
        <div
          className={`relative w-full h-full flex items-center justify-center ${
            state === 'IDLE' && !reducedMotion ? 'animate-faiza-pet-breathe' : ''
          }`}
        >
          <img
            src={FAIZA_MASCOT_ASSET_PATH}
            alt="FAIZA AI Floating Companion"
            draggable={false}
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain pointer-events-none select-none transition-[filter] duration-200"
            style={{
              filter:
                state === 'SLEEPING'
                  ? 'brightness(0.76) saturate(0.85) drop-shadow(0 6px 14px rgba(88,28,135,0.45))'
                  : state === 'THINKING'
                    ? 'brightness(1.12) saturate(1.15) drop-shadow(0 6px 18px rgba(168,85,247,0.75))'
                    : state === 'LISTENING' || state === 'SPEAKING'
                      ? `brightness(${1.06 + voiceBoost * 0.14}) saturate(1.16) drop-shadow(0 8px 20px rgba(168,85,247,${0.65 + voiceBoost * 0.25}))`
                      : state === 'ERROR'
                        ? 'drop-shadow(0 6px 16px rgba(244,63,94,0.62))'
                        : state === 'SUCCESS'
                          ? 'brightness(1.08) drop-shadow(0 6px 18px rgba(52,211,153,0.62))'
                          : 'drop-shadow(0 8px 18px rgba(139,92,246,0.58))',
            }}
          />

          {/* Subtle Glassmorphic Rim Highlight */}
          <span
            aria-hidden="true"
            className="absolute inset-[7%] rounded-[26%] border pointer-events-none transition-colors duration-200"
            style={{
              borderColor: ringBorderColor,
              boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.22)',
            }}
          />

          {/* Natural Blinking Visor Overlay (IDLE) */}
          {state === 'IDLE' && !reducedMotion && (
            <span
              aria-hidden="true"
              className="absolute left-[43%] top-[36%] w-[26%] h-[11%] rounded-full bg-[#120826]/85 pointer-events-none origin-center animate-faiza-pet-blink"
            />
          )}

          {/* Listening / Thinking Visor Purple Glow */}
          {(state === 'LISTENING' || state === 'THINKING') && (
            <span
              aria-hidden="true"
              className="absolute left-[40%] top-[33%] w-[32%] h-[18%] rounded-full pointer-events-none blur-[4px]"
              style={{
                background:
                  state === 'LISTENING'
                    ? `rgba(192, 132, 252, ${0.26 + voiceBoost * 0.35})`
                    : 'rgba(167, 139, 250, 0.34)',
              }}
            />
          )}

          {/* Speaking Real-Time Voice Harmonic Bar inside Visor Lower Edge */}
          {state === 'SPEAKING' && (
            <div
              aria-hidden="true"
              className="absolute left-[47%] top-[44%] w-[18%] h-[10%] flex items-center justify-center gap-[2px] pointer-events-none"
            >
              {[0.55, 1, 0.72].map((mult, idx) => (
                <span
                  key={idx}
                  className="w-[2.5px] rounded-full bg-[#E9D5FF] shadow-[0_0_6px_#C084FC] transition-transform duration-75"
                  style={{
                    height: '100%',
                    transform: `scaleY(${Math.max(0.28, Math.min(1.25, 0.3 + voiceBoost * 0.95 * mult))})`,
                  }}
                />
              ))}
            </div>
          )}

          {/* Sleeping Closed Eyes Scrim */}
          {state === 'SLEEPING' && (
            <div
              aria-hidden="true"
              className="absolute left-[42%] top-[34%] w-[29%] h-[16%] rounded-full bg-[#0C061C]/82 flex items-center justify-around px-1 pointer-events-none"
            >
              <span className="w-[34%] h-[2px] rounded-full bg-[#A78BFA]/70 translate-y-[1px]" />
              <span className="w-[34%] h-[2px] rounded-full bg-[#A78BFA]/70 translate-y-[1px]" />
            </div>
          )}
        </div>
      </div>

      {/* Sleeping Floating Z Particles */}
      {state === 'SLEEPING' && !reducedMotion && (
        <div
          aria-hidden="true"
          className="absolute -top-2 right-0 pointer-events-none font-display font-bold text-[#C4A5FF] select-none"
        >
          <span className="absolute right-1 top-0 text-[10px] animate-faiza-pet-zzz-1">Z</span>
          <span className="absolute right-0 -top-1 text-[8px] animate-faiza-pet-zzz-2">z</span>
          <span className="absolute right-2 -top-2 text-[7px] animate-faiza-pet-zzz-3">z</span>
        </div>
      )}

      {/* Animated Microphone Indicator when Mic / Listening is Active */}
      {(micActive || state === 'LISTENING') && (
        <span
          aria-label="Microphone listening"
          className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#120A26]/95 border border-[#C084FC] shadow-[0_0_12px_rgba(168,85,247,0.8)] flex items-center justify-center text-[#E9D5FF]"
        >
          <Mic className="w-3 h-3" />
          {!reducedMotion && (
            <span
              className="absolute inset-0 rounded-full border border-[#C084FC]/70 animate-faiza-pet-wave"
              aria-hidden="true"
            />
          )}
        </span>
      )}
    </div>
  );
};
