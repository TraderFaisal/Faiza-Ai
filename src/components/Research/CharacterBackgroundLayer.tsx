import React, { useEffect, useState } from 'react';
import type { CharacterAppearanceConfig } from '../../types/research.ts';

interface CharacterBackgroundLayerProps {
  imageUrl: string | null;
  config: CharacterAppearanceConfig;
  className?: string;
}

export const CharacterBackgroundLayer: React.FC<CharacterBackgroundLayerProps> = ({
  imageUrl,
  config,
  className = '',
}) => {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  if (!imageUrl || !config.showCharacter) {
    return null;
  }

  const baseOpacity = Math.min(1, Math.max(0, config.opacity / 100));
  const effectiveOpacity =
    isMobile && config.autoDimOnMobile ? Math.max(0.14, baseOpacity * 0.62) : baseOpacity;
  const mobileScaleFactor = isMobile ? 0.82 : 1;
  const effectiveScale = (Math.min(180, Math.max(40, config.scale)) / 100) * mobileScaleFactor;
  const blurPx = Math.min(16, Math.max(0, config.blur));

  return (
    <div
      className={`pointer-events-none select-none overflow-hidden flex items-end justify-center ${className}`}
      aria-hidden="true"
    >
      <img
        src={imageUrl}
        alt=""
        draggable={false}
        className="w-full h-full object-contain transition-[opacity,transform,filter] duration-200 ease-out"
        style={{
          opacity: effectiveOpacity,
          transform: `translate3d(${config.posX}%, ${config.posY}%, 0) scale(${effectiveScale})`,
          filter: blurPx > 0 ? `blur(${blurPx}px)` : undefined,
          transformOrigin: 'center bottom',
          willChange: 'transform, opacity',
        }}
      />
    </div>
  );
};
