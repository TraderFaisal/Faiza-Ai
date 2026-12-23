import React from 'react';
import type { SkydiveAgentState } from '../../types/skydive.ts';

interface SkydiveOrbProps {
  state: SkydiveAgentState;
  connected: boolean;
  onClick?: () => void;
}

const STATE_PALETTE: Record<
  SkydiveAgentState,
  { core: string; ring: string; glow: string; label: string; pulse: string }
> = {
  IDLE: {
    core: '#38bdf8',
    ring: '#0284c7',
    glow: 'rgba(56, 189, 248, 0.45)',
    label: 'Ready',
    pulse: 'animate-pulse',
  },
  LISTENING: {
    core: '#22d3ee',
    ring: '#06b6d4',
    glow: 'rgba(34, 211, 238, 0.72)',
    label: 'Listening',
    pulse: 'animate-ping',
  },
  THINKING: {
    core: '#a78bfa',
    ring: '#7c3aed',
    glow: 'rgba(167, 139, 250, 0.65)',
    label: 'Thinking',
    pulse: 'animate-spin',
  },
  EXECUTING: {
    core: '#34d399',
    ring: '#10b981',
    glow: 'rgba(52, 211, 153, 0.65)',
    label: 'Executing',
    pulse: 'animate-spin',
  },
  PAUSED: {
    core: '#fbbf24',
    ring: '#d97706',
    glow: 'rgba(251, 191, 36, 0.55)',
    label: 'Paused',
    pulse: '',
  },
  WAITING_CONFIRMATION: {
    core: '#fb923c',
    ring: '#ea580c',
    glow: 'rgba(251, 146, 60, 0.75)',
    label: 'Approval Needed',
    pulse: 'animate-pulse',
  },
  COMPLETED: {
    core: '#2dd4bf',
    ring: '#0d9488',
    glow: 'rgba(45, 212, 191, 0.6)',
    label: 'Completed',
    pulse: '',
  },
  STOPPED: {
    core: '#f43f5e',
    ring: '#be123c',
    glow: 'rgba(244, 63, 94, 0.55)',
    label: 'Stopped',
    pulse: '',
  },
  ERROR: {
    core: '#fb7185',
    ring: '#e11d48',
    glow: 'rgba(251, 113, 133, 0.6)',
    label: 'Attention',
    pulse: '',
  },
};

export const SkydiveOrb: React.FC<SkydiveOrbProps> = ({ state, connected, onClick }) => {
  const palette = STATE_PALETTE[state] || STATE_PALETTE.IDLE;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`FAIZA SKYDIVE status: ${palette.label}. Tap to speak a command.`}
      className="group relative flex flex-col items-center justify-center focus:outline-none select-none"
    >
      <div
        className="relative w-36 h-36 sm:w-44 sm:h-44 flex items-center justify-center transition-transform duration-300 group-hover:scale-[1.03]"
        style={{
          filter: `drop-shadow(0 0 28px ${palette.glow})`,
        }}
      >
        {/* Outer rotating telemetry ring */}
        <svg viewBox="0 0 200 200" className="absolute inset-0 w-full h-full">
          <defs>
            <radialGradient id="skydive-core-grad" cx="50%" cy="45%" r="55%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
              <stop offset="35%" stopColor={palette.core} stopOpacity="0.85" />
              <stop offset="85%" stopColor={palette.ring} stopOpacity="0.35" />
              <stop offset="100%" stopColor="#020617" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle
            cx="100"
            cy="100"
            r="92"
            fill="none"
            stroke={palette.core}
            strokeOpacity="0.24"
            strokeWidth="1"
            strokeDasharray="6 8"
          />
          <circle
            cx="100"
            cy="100"
            r="78"
            fill="none"
            stroke={palette.core}
            strokeOpacity="0.55"
            strokeWidth="1.5"
            strokeDasharray="36 14 10 14"
            className="origin-center"
            style={{
              animation: state === 'IDLE' ? 'spin 28s linear infinite' : 'spin 6s linear infinite',
            }}
          />
          <circle
            cx="100"
            cy="100"
            r="62"
            fill="none"
            stroke={palette.ring}
            strokeOpacity="0.6"
            strokeWidth="2"
            strokeDasharray="18 10"
            className="origin-center"
            style={{
              animation:
                state === 'EXECUTING' || state === 'THINKING'
                  ? 'spin 4s linear infinite reverse'
                  : 'spin 18s linear infinite reverse',
            }}
          />
          <circle cx="100" cy="100" r="46" fill="url(#skydive-core-grad)" />
          <circle
            cx="100"
            cy="100"
            r="26"
            fill="none"
            stroke="#ffffff"
            strokeOpacity="0.7"
            strokeWidth="1"
          />
          {/* Subtle crosshair ticks */}
          <path
            d="M100 12 V24 M100 176 V188 M12 100 H24 M176 100 H188"
            stroke={palette.core}
            strokeOpacity="0.65"
            strokeWidth="1.5"
          />
        </svg>

        {state === 'LISTENING' && (
          <span
            className="absolute w-24 h-24 rounded-full border border-cyan-300/60 animate-ping pointer-events-none"
          />
        )}

        <div className="relative z-10 text-center pointer-events-none">
          <div className="text-[10px] font-mono uppercase tracking-[0.22em] text-slate-950/90 font-semibold">
            {palette.label}
          </div>
        </div>
      </div>

      <div className="mt-2 flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.14em] text-slate-300">
        <span
          className={`w-2 h-2 rounded-full ${
            connected ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]' : 'bg-slate-500'
          }`}
        />
        <span>{connected ? 'Companion Online' : 'Companion Offline · Safe Mode'}</span>
      </div>
    </button>
  );
};
