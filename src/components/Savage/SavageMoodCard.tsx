import React, { useState } from 'react';
import { Flame, Power, Sparkles, ArrowUpRight } from 'lucide-react';
import {
  SAVAGE_AVATAR_FALLBACK_SRC,
  SAVAGE_AVATAR_IMAGE_SRC,
  getSavageIntensityMeta,
} from '../../constants/savageConfig.ts';
import type { SavageRoastIntensity } from '../../types/faiza.ts';

interface SavageMoodCardProps {
  active: boolean;
  enabled: boolean;
  intensity?: SavageRoastIntensity;
  onActivateAndOpen: () => void;
  onToggleState: () => void;
  compact?: boolean;
}

export const SavageMoodCard: React.FC<SavageMoodCardProps> = ({
  active,
  enabled,
  intensity = 4,
  onActivateAndOpen,
  onToggleState,
  compact = false,
}) => {
  const [imgSrc, setImgSrc] = useState(SAVAGE_AVATAR_IMAGE_SRC);
  const intensityMeta = getSavageIntensityMeta(intensity);

  return (
    <div
      className={`group relative overflow-hidden rounded-2xl border backdrop-blur-xl transition-all duration-300 ${
        active
          ? 'border-fuchsia-400/80 bg-gradient-to-br from-[#0A0514] via-[#170726] to-[#1D0719] shadow-[0_0_28px_rgba(217,70,239,0.34),inset_0_0_20px_rgba(244,63,94,0.14)]'
          : 'border-fuchsia-500/30 bg-gradient-to-br from-[#07050E] via-[#12071E] to-[#140614] hover:border-fuchsia-400/65 shadow-[0_8px_24px_rgba(0,0,0,0.55)]'
      }`}
    >
      {/* Animated glowing neon cyberpunk top border beam */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-purple-500 via-fuchsia-400 to-rose-500 opacity-85"
      />

      {/* Subtle ambient fire ember specks */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <span className="absolute -right-6 -top-6 w-28 h-28 rounded-full bg-fuchsia-600/20 blur-2xl" />
        <span className="absolute -left-6 -bottom-6 w-24 h-24 rounded-full bg-rose-600/20 blur-2xl" />
        <span className="absolute right-12 bottom-3 w-1.5 h-1.5 rounded-full bg-rose-400/80 animate-pulse" />
        <span className="absolute right-24 top-4 w-1 h-1 rounded-full bg-fuchsia-300/80 animate-pulse" />
      </div>

      <div className={`relative z-10 flex items-center gap-3 ${compact ? 'p-3' : 'p-3.5 sm:p-4'}`}>
        {/* Character Thumbnail (transparent PNG preserved with object-contain) */}
        <button
          type="button"
          onClick={onActivateAndOpen}
          aria-label="Open Savage Mode"
          className={`relative shrink-0 rounded-xl border overflow-hidden bg-[#08040F]/90 flex items-end justify-center transition-transform duration-200 group-hover:scale-[1.03] active:scale-[0.98] ${
            active
              ? 'border-fuchsia-400/75 shadow-[0_0_16px_rgba(232,121,249,0.4)]'
              : 'border-fuchsia-500/35'
          } ${compact ? 'w-14 h-16' : 'w-16 h-20 sm:w-[72px] sm:h-[88px]'}`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_65%,rgba(192,38,211,0.34),rgba(244,63,94,0.14)_55%,transparent_80%)]"
          />
          <img
            src={imgSrc}
            alt="FAIZA Savage Mode character"
            onError={() => {
              if (imgSrc !== SAVAGE_AVATAR_FALLBACK_SRC) {
                setImgSrc(SAVAGE_AVATAR_FALLBACK_SRC);
              }
            }}
            className="relative z-10 w-full h-full object-contain select-none pointer-events-none"
          />
        </button>

        {/* Card Content */}
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-sm leading-none" aria-hidden="true">
                🔥
              </span>
              <h3 className="font-display text-sm sm:text-[15px] font-bold tracking-wide text-white truncate">
                SAVAGE MODE 😈
              </h3>
            </div>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border shrink-0 ${
                active
                  ? 'border-rose-400/70 bg-rose-500/20 text-rose-200'
                  : enabled
                    ? 'border-fuchsia-400/40 bg-fuchsia-500/10 text-fuchsia-200'
                    : 'border-white/15 bg-white/5 text-slate-400'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  active ? 'bg-rose-400 animate-pulse' : enabled ? 'bg-fuchsia-400' : 'bg-slate-500'
                }`}
              />
              {active ? 'Savage Mode ON' : enabled ? 'READY' : 'OFF'}
            </span>
          </div>

          <p className="text-xs text-fuchsia-100/85 leading-snug">
            No Mercy. Only Smart Roasts.
          </p>

          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/45 border border-fuchsia-500/25 text-[10px] font-mono text-fuchsia-200">
              <Sparkles className="w-2.5 h-2.5 text-rose-400" />
              Lv.{intensityMeta.level} {intensityMeta.label}
            </span>
          </div>

          {/* Interactive Actions */}
          <div className="flex flex-wrap items-center gap-2 pt-1.5">
            <button
              type="button"
              onClick={onActivateAndOpen}
              className={`min-h-[44px] flex-1 px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] ${
                active
                  ? 'bg-gradient-to-r from-fuchsia-600 via-purple-600 to-rose-600 text-white shadow-[0_0_18px_rgba(217,70,239,0.45)] hover:brightness-110'
                  : 'bg-gradient-to-r from-purple-700/85 via-fuchsia-700/85 to-rose-700/85 text-white border border-fuchsia-400/45 hover:border-fuchsia-300'
              }`}
            >
              <Flame className="w-3.5 h-3.5 text-amber-200 shrink-0" />
              <span>{active ? 'Open Savage Studio' : 'Activate'}</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0 opacity-90" />
            </button>

            <button
              type="button"
              onClick={onToggleState}
              aria-label={active ? 'Turn Savage Mode OFF' : 'Turn Savage Mode ON'}
              className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-mono font-semibold inline-flex items-center gap-1.5 transition-all active:scale-[0.98] ${
                active
                  ? 'border-rose-400/60 bg-rose-950/60 text-rose-200 hover:bg-rose-900/60'
                  : 'border-fuchsia-400/40 bg-[#0B0615] text-fuchsia-200 hover:border-fuchsia-400/75'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              <span>{active ? 'ON' : 'OFF'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
