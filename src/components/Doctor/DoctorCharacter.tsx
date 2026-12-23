import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Mic,
  ScanLine,
  Sparkles,
  Stethoscope,
  Volume2,
} from 'lucide-react';
import {
  DOCTOR_CHARACTER_IMAGE_SRC,
  DOCTOR_STATE_META,
  type DoctorAnimationIntensity,
  type DoctorCharacterState,
} from '../../types/doctor.ts';

interface DoctorCharacterProps {
  state: DoctorCharacterState;
  audioLevel?: number; // 0..1
  sizePercent?: number; // 65..135
  positionX?: number; // -25..25 (%)
  positionY?: number; // -20..20 (%)
  animationIntensity?: DoctorAnimationIntensity;
  compact?: boolean;
  mini?: boolean;
  className?: string;
}

const SPEED_FACTOR: Record<DoctorAnimationIntensity, number> = {
  subtle: 0.72,
  balanced: 1,
  dynamic: 1.32,
};

function getMotionClass(state: DoctorCharacterState): string {
  switch (state) {
    case 'LISTENING':
      return 'animate-doctor-listen';
    case 'THINKING':
      return 'animate-doctor-think';
    case 'SPEAKING':
      return 'animate-doctor-speak';
    case 'ANALYZING':
      return 'animate-doctor-analyze';
    case 'SUCCESS':
      return 'animate-doctor-success';
    case 'ERROR':
      return 'animate-doctor-error';
    case 'IDLE':
    default:
      return 'animate-doctor-breathe';
  }
}

function getStateIcon(state: DoctorCharacterState) {
  switch (state) {
    case 'LISTENING':
      return Mic;
    case 'THINKING':
      return Sparkles;
    case 'SPEAKING':
      return Volume2;
    case 'ANALYZING':
      return ScanLine;
    case 'SUCCESS':
      return CheckCircle2;
    case 'ERROR':
      return AlertTriangle;
    case 'IDLE':
    default:
      return Activity;
  }
}

export const DoctorCharacter: React.FC<DoctorCharacterProps> = ({
  state,
  audioLevel = 0,
  sizePercent = 100,
  positionX = 0,
  positionY = 0,
  animationIntensity = 'balanced',
  compact = false,
  mini = false,
  className = '',
}) => {
  const [imageError, setImageError] = useState(false);

  const clampedLevel = Math.min(1, Math.max(0, audioLevel));
  const clampedSize = Math.min(135, Math.max(65, sizePercent));
  const scaleFactor = clampedSize / 100;
  const speed = SPEED_FACTOR[animationIntensity];
  const stateMeta = DOCTOR_STATE_META[state];
  const StateIcon = getStateIcon(state);

  const isError = state === 'ERROR';
  const isSuccess = state === 'SUCCESS';
  const isAnalyzing = state === 'ANALYZING';
  const isThinking = state === 'THINKING';
  const isSpeaking = state === 'SPEAKING';
  const isListening = state === 'LISTENING';

  const wrapperStyle = useMemo<React.CSSProperties>(
    () =>
      ({
        '--doctor-speed': String(speed),
        transform: `translate3d(${positionX}%, ${positionY}%, 0) scale(${scaleFactor})`,
      }) as React.CSSProperties,
    [positionX, positionY, scaleFactor, speed]
  );

  const auraStyle = useMemo<React.CSSProperties>(() => {
    const reactiveScale = isSpeaking || isListening ? 1 + clampedLevel * 0.14 : 1;
    const baseColor = isError
      ? 'rgba(244, 63, 94, 0.28)'
      : isSuccess
        ? 'rgba(16, 185, 129, 0.26)'
        : isAnalyzing
          ? 'rgba(20, 184, 166, 0.30)'
          : 'rgba(6, 182, 212, 0.24)';
    return {
      background: `radial-gradient(circle at 50% 42%, ${baseColor} 0%, rgba(14, 116, 144, 0.08) 44%, transparent 72%)`,
      transform: `scale(${reactiveScale})`,
      transition: 'transform 140ms ease-out, background 260ms ease',
    };
  }, [clampedLevel, isAnalyzing, isError, isListening, isSpeaking, isSuccess]);

  const imageFilter = isError
    ? 'drop-shadow(0 0 22px rgba(244,63,94,0.34))'
    : isSuccess
      ? 'drop-shadow(0 0 22px rgba(16,185,129,0.32))'
      : isSpeaking || isListening
        ? `drop-shadow(0 0 ${Math.round(16 + clampedLevel * 20)}px rgba(56,189,248,${(0.24 + clampedLevel * 0.26).toFixed(2)}))`
        : isAnalyzing
          ? 'drop-shadow(0 0 22px rgba(45,212,191,0.32))'
          : 'drop-shadow(0 8px 22px rgba(6,182,212,0.18))';

  const heightClass = mini
    ? 'h-[124px] sm:h-[150px]'
    : compact
      ? 'h-[176px] sm:h-[220px]'
      : 'h-[210px] sm:h-[250px] lg:h-[290px]';

  return (
    <div
      className={`relative flex flex-col items-center justify-end overflow-hidden select-none ${heightClass} ${className}`}
      aria-label={`Doctor FAIZA character (${stateMeta.label})`}
    >
      {/* Ambient radial medical aura behind the transparent PNG */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 animate-doctor-aura"
        style={auraStyle}
      />

      {/* Precision diagnostic rings */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border transition-opacity duration-300 ${
          mini ? 'h-28 w-28' : compact ? 'h-40 w-40' : 'h-48 w-48 sm:h-56 sm:w-56'
        } ${
          isError
            ? 'border-rose-400/35 opacity-80'
            : isThinking || isAnalyzing || isListening
              ? 'border-cyan-500/35 dark:border-cyan-400/30 opacity-90'
              : 'border-cyan-500/20 dark:border-cyan-400/15 opacity-50'
        }`}
      >
        <div
          className={`absolute inset-0 rounded-full border border-dashed ${
            isError ? 'border-rose-400/25' : 'border-teal-500/25 dark:border-teal-300/25'
          } ${isThinking || isAnalyzing ? 'animate-doctor-ring-spin' : ''}`}
        />
        <div
          className={`absolute inset-4 rounded-full border border-dotted ${
            isError ? 'border-rose-400/20' : 'border-sky-500/20 dark:border-sky-300/20'
          } ${isThinking || isAnalyzing || isListening ? 'animate-doctor-ring-reverse' : ''}`}
        />
      </div>

      {/* Subtle floating neural particles when thinking or analyzing */}
      {(isThinking || isAnalyzing) && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <span className="animate-doctor-particle-1 absolute left-[24%] top-[42%] h-1.5 w-1.5 rounded-full bg-cyan-500/80 dark:bg-cyan-300/80" />
          <span className="animate-doctor-particle-2 absolute right-[26%] top-[36%] h-2 w-2 rounded-full bg-teal-500/75 dark:bg-teal-300/75" />
          <span className="animate-doctor-particle-3 absolute left-[62%] top-[52%] h-1.5 w-1.5 rounded-full bg-sky-500/80 dark:bg-sky-300/80" />
        </div>
      )}

      {/* Character container (preserves original transparent PNG verbatim, zero cropping or alteration) */}
      <div
        style={wrapperStyle}
        className="relative z-10 flex h-full w-full items-end justify-center transition-transform duration-200 ease-out"
      >
        <div className={`relative flex h-full w-full items-end justify-center ${getMotionClass(state)}`}>
          {!imageError ? (
            <img
              src={DOCTOR_CHARACTER_IMAGE_SRC}
              alt="Doctor FAIZA medical information assistant"
              draggable={false}
              onError={() => setImageError(true)}
              className="h-full w-auto max-w-full object-contain object-bottom bg-transparent pointer-events-none"
              style={{ filter: imageFilter }}
            />
          ) : (
            <div className="mb-8 flex flex-col items-center gap-2 rounded-2xl border border-slate-200 bg-white/90 dark:border-cyan-400/25 dark:bg-[#0B162B]/90 px-5 py-5 text-center">
              <Stethoscope className="h-8 w-8 text-cyan-600 dark:text-cyan-300" />
              <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                Doctor visual asset unavailable
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">/assets/faiza-doctor.png</p>
            </div>
          )}

          {/* Scanline sweep overlay shown strictly during active report/image/prescription analysis */}
          {isAnalyzing && !imageError && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-[18%] inset-y-2 overflow-hidden rounded-xl">
              <div className="animate-doctor-scanline h-8 w-full bg-gradient-to-b from-transparent via-cyan-400/35 to-transparent" />
            </div>
          )}
        </div>
      </div>

      {/* Subtle audio-reactive bottom wave strip during listening or speaking */}
      {(isListening || isSpeaking) && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-10 left-1/2 z-20 flex -translate-x-1/2 items-end gap-1"
        >
          {[0.45, 0.8, 1, 0.72, 0.5, 0.9, 0.6].map((weight, i) => {
            const height = Math.max(4, Math.round((isSpeaking ? 9 : 7) + clampedLevel * 18 * weight));
            return (
              <span
                key={i}
                className="w-1 rounded-full bg-cyan-600/80 dark:bg-cyan-300/80 transition-[height] duration-100 ease-out"
                style={{ height: `${height}px` }}
              />
            );
          })}
        </div>
      )}

      {/* Grounded bottom state bar (clean hairline surface, zero harsh pills) */}
      <div className="relative z-20 mt-auto flex w-full items-center justify-center pb-1.5">
        <div
          className={`flex items-center gap-2 rounded-lg border px-3 py-1 text-[11px] font-medium backdrop-blur-md ${
            isError
              ? 'border-rose-300 bg-rose-50/95 text-rose-800 dark:border-rose-400/35 dark:bg-rose-950/75 dark:text-rose-200'
              : isSuccess
                ? 'border-emerald-300 bg-emerald-50/95 text-emerald-800 dark:border-emerald-400/35 dark:bg-emerald-950/70 dark:text-emerald-200'
                : 'border-slate-200/90 bg-white/90 text-slate-800 dark:border-cyan-400/25 dark:bg-[#060D1A]/85 dark:text-cyan-100'
          }`}
        >
          <StateIcon className={`h-3.5 w-3.5 shrink-0 ${isError ? 'text-rose-600 dark:text-rose-300' : isSuccess ? 'text-emerald-600 dark:text-emerald-300' : 'text-cyan-700 dark:text-cyan-300'}`} />
          <span className="whitespace-nowrap">{stateMeta.label}</span>
          <span className="text-slate-400 dark:text-slate-500">·</span>
          <span className="truncate text-slate-600 dark:text-slate-300 max-w-[190px] sm:max-w-[260px]">
            {stateMeta.shortNote}
          </span>
        </div>
      </div>
    </div>
  );
};
