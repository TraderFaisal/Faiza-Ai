import React, { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { FaizaCore } from '../AIOrb/FaizaCore.tsx';

interface OpeningSplashScreenProps {
  authError?: string | null;
  onRetry?: () => void;
}

const BOOT_STAGES = [
  'Restoring secure session',
  'Connecting your workspace',
  'Preparing voice and creative studios',
] as const;

export const OpeningSplashScreen: React.FC<OpeningSplashScreenProps> = ({
  authError = null,
  onRetry,
}) => {
  const [stageIndex, setStageIndex] = useState(0);
  const [progress, setProgress] = useState(22);

  useEffect(() => {
    const stageTimer = window.setInterval(() => {
      setStageIndex((prev) => (prev < BOOT_STAGES.length - 1 ? prev + 1 : prev));
    }, 1150);

    const progressTimer = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 90) return 90;
        const step = prev < 52 ? 9 : prev < 76 ? 5 : 2;
        return Math.min(90, prev + step);
      });
    }, 280);

    return () => {
      window.clearInterval(stageTimer);
      window.clearInterval(progressTimer);
    };
  }, []);

  const handleRetry = () => {
    if (onRetry) {
      onRetry();
      return;
    }
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading FAIZA AI"
      className="faiza-boot-stage h-[var(--app-height,100%)] min-h-0 w-full relative overflow-hidden bg-[#05070E] text-[#EAF0FA] flex flex-col items-center justify-between px-6 py-[max(1.75rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] select-none"
    >
      {/* Layered architectural ambient depth lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 62% 48% at 50% 42%, rgba(120, 92, 232, 0.20) 0%, rgba(56, 189, 248, 0.08) 38%, rgba(5, 7, 14, 0) 74%), radial-gradient(ellipse 90% 60% at 50% 100%, rgba(25, 34, 62, 0.45) 0%, rgba(5, 7, 14, 0) 68%)',
        }}
      />

      {/* Subtle architectural hairline grid vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 faiza-boot-grid opacity-[0.22]"
      />

      {/* Quiet top balance spacer (keeps vertical optical center crisp across viewports) */}
      <div className="relative z-10 h-5 flex items-center justify-center">
        <span className="text-[11px] font-medium tracking-[0.28em] uppercase text-[#94A3B8]/65">
          FAIZA AI
        </span>
      </div>

      {/* Dominant Centerpiece */}
      <main className="relative z-10 w-full max-w-lg flex flex-col items-center text-center">
        {/* Concentric orbital aperture frame around FaizaCore */}
        <div className="relative flex items-center justify-center w-[228px] h-[228px] sm:w-[276px] sm:h-[276px] mb-7 sm:mb-8 faiza-boot-enter">
          {/* Outer precision reticle ring */}
          <svg
            aria-hidden="true"
            viewBox="0 0 320 320"
            className="absolute inset-0 w-full h-full faiza-boot-orbit-slow"
          >
            <circle
              cx="160"
              cy="160"
              r="152"
              fill="none"
              stroke="url(#faizaBootRingOuter)"
              strokeWidth="0.9"
              strokeDasharray="10 14 2 14"
              strokeOpacity="0.65"
            />
            {/* Cardinal alignment ticks */}
            <g stroke="#93C5FD" strokeOpacity="0.45" strokeWidth="1.2">
              <line x1="160" y1="2" x2="160" y2="14" />
              <line x1="160" y1="306" x2="160" y2="318" />
              <line x1="2" y1="160" x2="14" y2="160" />
              <line x1="306" y1="160" x2="318" y2="160" />
            </g>
            <defs>
              <linearGradient id="faizaBootRingOuter" x1="0" y1="0" x2="320" y2="320" gradientUnits="userSpaceOnUse">
                <stop stopColor="#77DDF7" stopOpacity="0.85" />
                <stop offset="0.5" stopColor="#B78CFF" stopOpacity="0.55" />
                <stop offset="1" stopColor="#F8FAFC" stopOpacity="0.18" />
              </linearGradient>
            </defs>
          </svg>

          {/* Counter-rotating inner aperture arc */}
          <svg
            aria-hidden="true"
            viewBox="0 0 320 320"
            className="absolute inset-4 sm:inset-5 w-[calc(100%-2rem)] h-[calc(100%-2rem)] sm:w-[calc(100%-2.5rem)] sm:h-[calc(100%-2.5rem)] faiza-boot-orbit-reverse"
          >
            <circle
              cx="160"
              cy="160"
              r="146"
              fill="none"
              stroke="url(#faizaBootRingInner)"
              strokeWidth="1.1"
              strokeDasharray="110 210 55 210"
              strokeLinecap="round"
            />
            <defs>
              <linearGradient id="faizaBootRingInner" x1="30" y1="20" x2="290" y2="300" gradientUnits="userSpaceOnUse">
                <stop stopColor="#F5BE16" stopOpacity="0.48" />
                <stop offset="0.5" stopColor="#77DDF7" stopOpacity="0.85" />
                <stop offset="1" stopColor="#B78CFF" stopOpacity="0.65" />
              </linearGradient>
            </defs>
          </svg>

          {/* Soft core radial halo */}
          <div
            aria-hidden="true"
            className="absolute inset-10 rounded-full faiza-boot-breathe"
            style={{
              background:
                'radial-gradient(circle, rgba(119, 221, 247, 0.20) 0%, rgba(183, 140, 255, 0.14) 48%, rgba(5, 7, 14, 0) 76%)',
            }}
          />

          {/* Live animated FAIZA neural orb */}
          <div className="relative z-10 scale-[0.9] sm:scale-[1.0]">
            <FaizaCore state="ANALYZING" size="md" accentColor="violet" variant="cinematic" />
          </div>
        </div>

        {/* Brand Wordmark & Calm Subtitle */}
        <div className="space-y-2.5 faiza-boot-enter-delay">
          <h1 className="font-display text-[clamp(2.25rem,5.8vw,3.5rem)] font-semibold leading-none tracking-[0.26em] pl-[0.26em] faiza-boot-wordmark">
            FAIZA
          </h1>
          <p className="text-[13px] sm:text-sm text-[#A5B4C9] font-normal tracking-[0.02em] leading-relaxed max-w-sm mx-auto">
            Personal AI Companion · Voice &amp; Creative Intelligence
          </p>
        </div>

        {/* Precision Hairline Progress Track */}
        <div className="w-full max-w-[248px] sm:max-w-[280px] mt-8 sm:mt-9 space-y-3 faiza-boot-enter-delay-2">
          <div className="relative h-[2px] w-full rounded-full bg-white/[0.08] overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 w-full origin-left rounded-full faiza-boot-progress-fill"
              style={{
                transform: `scaleX(${progress / 100})`,
                transition: 'transform 280ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            />
            <div aria-hidden="true" className="absolute inset-0 faiza-boot-progress-sheen" />
          </div>

          <div className="flex items-center justify-between gap-3 text-[11px] sm:text-xs text-[#94A3B8]">
            <span className="truncate">{BOOT_STAGES[stageIndex]}</span>
            <span className="font-mono tabular-nums text-[#CBD5E1]/90 shrink-0">
              {progress}%
            </span>
          </div>
        </div>

        {/* Error fallback with actionable Retry */}
        {authError && (
          <div className="mt-6 w-full max-w-sm rounded-xl border border-rose-500/35 bg-rose-500/[0.08] px-4 py-3 text-left space-y-2.5">
            <p className="text-xs text-rose-200 leading-relaxed break-words">{authError}</p>
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-[#EAF0FA] bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#77DDF7]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        )}
      </main>

      {/* Quiet Editorial Attribution Footer */}
      <footer className="relative z-10 text-center space-y-1">
        <p className="text-[11px] tracking-[0.04em] text-[#64748B]">
          Developed by Faisal Ahmed
        </p>
      </footer>
    </div>
  );
};
