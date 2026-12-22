import React, { useState } from 'react';
import { GIRLFRIEND_AVATAR_IMAGE_SRC } from './FaizaGirlfriendAvatar.tsx';
import { ULTRON_CHARACTER_IMAGE_SRC } from '../../constants/ultronConfig.ts';

interface FaizaPortraitBadgeProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  mood?: 'happy' | 'calm' | 'thinking' | 'speaking';
  isIslamic?: boolean;
  isBusinessman?: boolean;
  isGirlfriend?: boolean;
  isUltron?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<FaizaPortraitBadgeProps['size']>, string> = {
  xs: 'w-7 h-7',
  sm: 'w-9 h-9',
  md: 'w-12 h-12',
  lg: 'w-16 h-16',
};

const REFERENCE_IMAGE_SRC = '/assets/aistudio/file_0000000032288211958b6b600ea82513_338a033e.webp';
const ISLAMIC_PORTRAIT_SRC = '/assets/aistudio/file_0000000077d8821186eaded27c610b3d_50524518.webp';
const BUSINESSMAN_PORTRAIT_SRC = '/assets/aistudio/file_000000007a088211b97bba8cb89c1f07_ac5c38da.webp';

export const FaizaPortraitBadge: React.FC<FaizaPortraitBadgeProps> = ({
  size = 'sm',
  mood = 'calm',
  isIslamic = false,
  isBusinessman = false,
  isGirlfriend = false,
  isUltron = false,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const ringColor = isUltron
    ? 'border-red-500/85 shadow-[0_0_14px_rgba(239,68,68,0.48)]'
    : isGirlfriend
      ? 'border-pink-400/85 shadow-[0_0_14px_rgba(244,114,182,0.45)]'
      : isBusinessman
        ? 'border-amber-400/80 shadow-[0_0_12px_rgba(251,191,36,0.4)]'
        : isIslamic
          ? 'border-emerald-400/75 shadow-[0_0_12px_rgba(16,185,129,0.4)]'
          : mood === 'happy'
            ? 'border-[#F0A8D5]/75 shadow-[0_0_14px_rgba(240,168,213,0.45)]'
            : mood === 'speaking'
              ? 'border-[#77DDF7]/80 shadow-[0_0_14px_rgba(119,221,247,0.45)]'
              : mood === 'thinking'
                ? 'border-[#B78CFF]/80 shadow-[0_0_14px_rgba(183,140,255,0.45)]'
                : 'border-[#77DDF7]/50 shadow-[0_0_10px_rgba(119,221,247,0.28)]';

  const portraitSrc = isUltron
    ? ULTRON_CHARACTER_IMAGE_SRC
    : isGirlfriend
      ? GIRLFRIEND_AVATAR_IMAGE_SRC
      : isBusinessman
        ? BUSINESSMAN_PORTRAIT_SRC
        : isIslamic
          ? ISLAMIC_PORTRAIT_SRC
          : REFERENCE_IMAGE_SRC;

  return (
    <div
      className={`relative rounded-full overflow-hidden border ${
        isUltron
          ? 'bg-[#090406]'
          : isGirlfriend
            ? 'bg-[#170A20]'
            : isBusinessman
              ? 'bg-[#0B1220]'
              : 'bg-[#17112A]'
      } shrink-0 ${SIZE_CLASSES[size]} ${ringColor} ${className}`}
    >
      {!imgFailed ? (
        <img
          src={portraitSrc}
          alt={
            isUltron
              ? 'FAIZA Ultron AI Character portrait'
              : isGirlfriend
                ? 'FAIZA Girlfriend portrait'
                : isBusinessman
                  ? 'FAIZA Business CEO portrait'
                  : isIslamic
                    ? 'FAIZA Islamic portrait'
                    : 'FAIZA portrait'
          }
          onError={() => setImgFailed(true)}
          className={
            isUltron
              ? 'w-full h-full object-contain bg-[#090406] select-none pointer-events-none'
              : isGirlfriend
                ? 'w-full h-full object-contain bg-[#170A20] select-none pointer-events-none'
                : isBusinessman
                  ? 'w-full h-full object-cover object-[50%_12%] scale-[1.35] select-none pointer-events-none'
                  : isIslamic
                    ? 'w-full h-full object-cover object-[50%_10%] scale-[1.15] select-none pointer-events-none'
                    : 'w-full h-full object-cover scale-[2.45] object-[52%_17%] select-none pointer-events-none'
          }
        />
      ) : (
        <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
          <defs>
            <linearGradient id="faizaBadgeHair" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E6DAFF" />
              <stop offset="100%" stopColor="#8F63E8" />
            </linearGradient>
          </defs>
          <rect width="64" height="64" fill="#17112A" />
          <path d="M12 58 C12 24, 18 10, 32 10 C46 10, 52 24, 52 58 Z" fill="url(#faizaBadgeHair)" />
          <ellipse cx="32" cy="34" rx="14" ry="15" fill="#FFF2ED" />
          <path d="M18 28 C21 15, 43 15, 46 28 C41 21, 36 22, 32 25 C28 22, 23 21, 18 28 Z" fill="url(#faizaBadgeHair)" />
          <ellipse cx="26" cy="34" rx="3" ry="3.8" fill="#6F2CD4" />
          <ellipse cx="38" cy="34" rx="3" ry="3.8" fill="#6F2CD4" />
          <circle cx="27" cy="32.5" r="1" fill="#FFFFFF" />
          <circle cx="39" cy="32.5" r="1" fill="#FFFFFF" />
          <path d="M29 41 Q32 44 35 41" stroke="#E06C88" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        </svg>
      )}
    </div>
  );
};
