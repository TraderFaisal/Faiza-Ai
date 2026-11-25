import React, { useState } from 'react';

interface FaizaPortraitBadgeProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  mood?: 'happy' | 'calm' | 'thinking' | 'speaking';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<FaizaPortraitBadgeProps['size']>, string> = {
  xs: 'w-7 h-7',
  sm: 'w-9 h-9',
  md: 'w-12 h-12',
  lg: 'w-16 h-16',
};

const REFERENCE_IMAGE_SRC = '/assets/aistudio/file_0000000032288211958b6b600ea82513_338a033e.png';

export const FaizaPortraitBadge: React.FC<FaizaPortraitBadgeProps> = ({
  size = 'sm',
  mood = 'calm',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const ringColor =
    mood === 'happy'
      ? 'border-[#F0A8D5]/75 shadow-[0_0_14px_rgba(240,168,213,0.45)]'
      : mood === 'speaking'
        ? 'border-[#77DDF7]/80 shadow-[0_0_14px_rgba(119,221,247,0.45)]'
        : mood === 'thinking'
          ? 'border-[#B78CFF]/80 shadow-[0_0_14px_rgba(183,140,255,0.45)]'
          : 'border-[#77DDF7]/50 shadow-[0_0_10px_rgba(119,221,247,0.28)]';

  return (
    <div
      className={`relative rounded-full overflow-hidden border bg-[#17112A] shrink-0 ${SIZE_CLASSES[size]} ${ringColor} ${className}`}
    >
      {!imgFailed ? (
        <img
          src={REFERENCE_IMAGE_SRC}
          alt="FAIZA portrait"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover scale-[2.45] object-[52%_17%] select-none pointer-events-none"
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
