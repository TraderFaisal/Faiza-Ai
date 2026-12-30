import React from 'react';
import { SemanticVectorIcon } from '../Icons/PremiumIcons.tsx';
import type {
  GirlfriendRoomThemeId,
  GirlfriendWardrobeTheme,
} from '../../types/faiza.ts';
import {
  GIRLFRIEND_ROOM_THEMES,
  GIRLFRIEND_WARDROBE_THEMES,
} from '../../services/girlfriend/girlfriendEngine.ts';

export interface FaizaVirtualRoomProps {
  roomTheme: GirlfriendRoomThemeId;
  timeOfDay: 'day' | 'evening' | 'night';
  wardrobeTheme: GirlfriendWardrobeTheme;
  accentHex?: string;
  reducedMotion?: boolean;
  onQuickSwitchRoom?: (next: GirlfriendRoomThemeId) => void;
  children: React.ReactNode;
}

const ROOM_PALETTES: Record<
  GirlfriendRoomThemeId,
  Record<'day' | 'evening' | 'night', { bg: string; glow: string; windowBg: string }>
> = {
  bedroom: {
    day: {
      bg: 'linear-gradient(180deg, #2D1B3B 0%, #1F122B 58%, #150C1F 100%)',
      glow: 'rgba(249, 168, 212, 0.24)',
      windowBg: 'linear-gradient(180deg, rgba(253, 230, 138, 0.34), rgba(244, 114, 182, 0.28))',
    },
    evening: {
      bg: 'linear-gradient(180deg, #2B132D 0%, #1A0B24 58%, #100717 100%)',
      glow: 'rgba(244, 114, 182, 0.32)',
      windowBg: 'linear-gradient(180deg, rgba(251, 146, 60, 0.35), rgba(168, 85, 247, 0.32))',
    },
    night: {
      bg: 'linear-gradient(180deg, #160C26 0%, #0F071B 60%, #090411 100%)',
      glow: 'rgba(192, 132, 252, 0.26)',
      windowBg: 'linear-gradient(180deg, rgba(30, 27, 75, 0.85), rgba(88, 28, 135, 0.45))',
    },
  },
  study: {
    day: {
      bg: 'linear-gradient(180deg, #221D35 0%, #181426 58%, #100E1B 100%)',
      glow: 'rgba(253, 224, 71, 0.18)',
      windowBg: 'linear-gradient(180deg, rgba(186, 230, 253, 0.28), rgba(253, 230, 138, 0.2))',
    },
    evening: {
      bg: 'linear-gradient(180deg, #23182E 0%, #161022 58%, #0E0916 100%)',
      glow: 'rgba(251, 191, 36, 0.24)',
      windowBg: 'linear-gradient(180deg, rgba(251, 146, 60, 0.28), rgba(99, 102, 241, 0.26))',
    },
    night: {
      bg: 'linear-gradient(180deg, #130F21 0%, #0C0A18 60%, #080611 100%)',
      glow: 'rgba(251, 191, 36, 0.2)',
      windowBg: 'linear-gradient(180deg, rgba(15, 23, 42, 0.88), rgba(67, 56, 202, 0.35))',
    },
  },
  gaming: {
    day: {
      bg: 'linear-gradient(180deg, #1D1233 0%, #120B24 58%, #0A0618 100%)',
      glow: 'rgba(232, 121, 249, 0.32)',
      windowBg: 'linear-gradient(180deg, rgba(103, 223, 255, 0.26), rgba(232, 121, 249, 0.32))',
    },
    evening: {
      bg: 'linear-gradient(180deg, #1A0E30 0%, #100820 58%, #090414 100%)',
      glow: 'rgba(103, 223, 255, 0.28)',
      windowBg: 'linear-gradient(180deg, rgba(168, 85, 247, 0.36), rgba(34, 211, 238, 0.26))',
    },
    night: {
      bg: 'linear-gradient(180deg, #110822 0%, #0A0516 60%, #06030E 100%)',
      glow: 'rgba(244, 114, 182, 0.28)',
      windowBg: 'linear-gradient(180deg, rgba(17, 24, 39, 0.9), rgba(192, 132, 252, 0.35))',
    },
  },
  relaxation: {
    day: {
      bg: 'linear-gradient(180deg, #1E1C34 0%, #141226 58%, #0D0B1B 100%)',
      glow: 'rgba(167, 139, 250, 0.26)',
      windowBg: 'linear-gradient(180deg, rgba(167, 243, 208, 0.22), rgba(196, 181, 253, 0.24))',
    },
    evening: {
      bg: 'linear-gradient(180deg, #211530 0%, #140D22 58%, #0C0715 100%)',
      glow: 'rgba(249, 168, 212, 0.24)',
      windowBg: 'linear-gradient(180deg, rgba(244, 114, 182, 0.26), rgba(129, 140, 248, 0.28))',
    },
    night: {
      bg: 'linear-gradient(180deg, #120D22 0%, #0B0818 60%, #070511 100%)',
      glow: 'rgba(129, 140, 248, 0.24)',
      windowBg: 'linear-gradient(180deg, rgba(15, 23, 42, 0.88), rgba(79, 70, 229, 0.32))',
    },
  },
};

export const FaizaVirtualRoom: React.FC<FaizaVirtualRoomProps> = ({
  roomTheme,
  timeOfDay,
  wardrobeTheme,
  accentHex,
  reducedMotion = false,
  onQuickSwitchRoom,
  children,
}) => {
  const palette = ROOM_PALETTES[roomTheme][timeOfDay];
  const wardrobe =
    GIRLFRIEND_WARDROBE_THEMES.find((w) => w.id === wardrobeTheme) ||
    GIRLFRIEND_WARDROBE_THEMES[0];
  const roomMeta =
    GIRLFRIEND_ROOM_THEMES.find((r) => r.id === roomTheme) || GIRLFRIEND_ROOM_THEMES[0];
  const tintColor = accentHex || wardrobe.accentHex;

  const handleCycleRoom = () => {
    if (!onQuickSwitchRoom) return;
    const idx = GIRLFRIEND_ROOM_THEMES.findIndex((r) => r.id === roomTheme);
    const next = GIRLFRIEND_ROOM_THEMES[(idx + 1) % GIRLFRIEND_ROOM_THEMES.length];
    onQuickSwitchRoom(next.id);
  };

  return (
    <div
      className="relative w-full rounded-2xl overflow-hidden border border-pink-400/25 pt-3 pb-1 px-2 transition-all duration-500"
      style={{
        background: palette.bg,
        boxShadow: `inset 0 0 40px ${palette.glow}`,
      }}
    >
      {/* Lightweight CSS/SVG Room Backdrop (GPU-friendly for Android) */}
      <div aria-hidden="true" className="absolute inset-0 pointer-events-none overflow-hidden">
        {/* Wardrobe Theme Aura behind PNG */}
        <div
          className="absolute inset-0 transition-opacity duration-500"
          style={{
            background: wardrobe.auraGradient,
            opacity: 0.9,
          }}
        />
        {/* User accent rim glow */}
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[72%] h-[78%] rounded-full blur-2xl opacity-35"
          style={{ background: tintColor }}
        />

        {/* Room Window Frame */}
        <div
          className="absolute right-3 top-3 w-20 h-24 rounded-xl border border-white/15 overflow-hidden"
          style={{ background: palette.windowBg }}
        >
          <div className="absolute inset-y-0 left-1/2 w-px bg-white/15" />
          <div className="absolute inset-x-0 top-1/2 h-px bg-white/15" />
          {timeOfDay === 'night' && (
            <>
              <span className="absolute top-2.5 right-3 w-3 h-3 rounded-full bg-amber-100/90 shadow-[0_0_8px_rgba(254,243,199,0.85)]" />
              <span className="absolute top-4 left-3 w-1 h-1 rounded-full bg-white/80" />
              <span className="absolute bottom-4 left-5 w-1 h-1 rounded-full bg-pink-200/80" />
            </>
          )}
          {timeOfDay === 'day' && (
            <span className="absolute top-2 left-2.5 w-4 h-4 rounded-full bg-amber-200/80 blur-[1px]" />
          )}
        </div>

        {/* Room-specific Lightweight SVG Decor */}
        {roomTheme === 'bedroom' && (
          <svg
            viewBox="0 0 320 60"
            className="absolute inset-x-0 top-0 w-full h-12 opacity-75"
            fill="none"
          >
            <path d="M0 14 Q80 34 160 12 T320 18" stroke="rgba(249,168,212,0.42)" strokeWidth="1.2" />
            {[32, 74, 118, 162, 206, 250, 290].map((cx, i) => (
              <circle
                key={cx}
                cx={cx}
                cy={i % 2 === 0 ? 22 : 16}
                r={i % 3 === 0 ? 3.2 : 2.3}
                fill={i % 2 === 0 ? '#FDE68A' : '#F9A8D4'}
                className={reducedMotion ? '' : 'animate-pulse'}
              />
            ))}
          </svg>
        )}

        {roomTheme === 'study' && (
          <div className="absolute left-3 top-4 w-16 space-y-1.5 opacity-60">
            <div className="h-1.5 w-14 rounded-full bg-amber-300/60 shadow-[0_0_12px_rgba(251,191,36,0.5)]" />
            <div className="flex gap-1 items-end pt-3">
              <span className="w-2.5 h-8 rounded-sm bg-pink-300/40" />
              <span className="w-2.5 h-10 rounded-sm bg-purple-300/40" />
              <span className="w-2.5 h-7 rounded-sm bg-cyan-300/35" />
              <span className="w-2.5 h-9 rounded-sm bg-amber-200/35" />
            </div>
            <div className="h-1 w-14 rounded bg-white/15" />
          </div>
        )}

        {roomTheme === 'gaming' && (
          <>
            <div
              className="absolute inset-x-0 bottom-0 h-16 opacity-35"
              style={{
                background:
                  'linear-gradient(0deg, rgba(103,223,255,0.22) 0%, transparent 100%), repeating-linear-gradient(90deg, rgba(232,121,249,0.22) 0 1px, transparent 1px 28px)',
              }}
            />
            <div className="absolute left-3 top-4 flex flex-col gap-1.5 opacity-75">
              <span className="w-12 h-1 rounded-full bg-fuchsia-400 shadow-[0_0_10px_#E879F9]" />
              <span className="w-8 h-1 rounded-full bg-cyan-400 shadow-[0_0_10px_#22D3EE]" />
              <span className="w-10 h-1 rounded-full bg-pink-400 shadow-[0_0_10px_#F472B6]" />
            </div>
          </>
        )}

        {roomTheme === 'relaxation' && (
          <div className="absolute left-4 top-6 flex items-center gap-2 opacity-70">
            <span
              className={`w-10 h-10 rounded-full blur-md bg-purple-300/30 ${
                reducedMotion ? '' : 'animate-pulse'
              }`}
            />
            <span className="w-6 h-6 rounded-full blur-sm bg-pink-200/30" />
          </div>
        )}

        {/* Ambient Floating Sparkles */}
        {!reducedMotion && (
          <>
            <span
              className="absolute left-[14%] top-[38%] w-1.5 h-1.5 rounded-full animate-pulse opacity-75"
              style={{ background: tintColor }}
            />
            <span className="absolute right-[18%] top-[54%] w-1.5 h-1.5 rounded-full bg-pink-200/80 animate-pulse opacity-70" />
            <span className="absolute left-[22%] bottom-[22%] w-1 h-1 rounded-full bg-purple-200/80 animate-pulse opacity-65" />
          </>
        )}
      </div>

      {/* Interactive Room Pill Bar (non-overlapping top-left) */}
      <div className="relative z-10 flex items-center justify-between gap-2 px-1 pb-1">
        <button
          type="button"
          onClick={handleCycleRoom}
          title="Tap to switch virtual room"
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/45 border border-white/15 text-[10px] text-pink-100/95 hover:border-pink-400/50 transition-colors"
        >
          <SemanticVectorIcon token={roomMeta.emoji} className="w-3 h-3" />
          <span>{roomMeta.label}</span>
          <span className="text-purple-200/70">· {timeOfDay}</span>
        </button>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/45 border border-white/10 text-[10px] text-pink-200/90">
          <SemanticVectorIcon token={wardrobe.emoji} className="w-3 h-3" />
          <span>{wardrobe.label}</span>
        </span>
      </div>

      {/* Exact transparent PNG Avatar Stage sits cleanly on top without cropping */}
      <div className="relative z-10 flex justify-center w-full">{children}</div>
    </div>
  );
};
