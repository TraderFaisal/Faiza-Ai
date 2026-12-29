import React from 'react';
import { Clock } from 'lucide-react';

/**
 * Bespoke metallic gold crown SVG for PRO template tiers.
 * Uses unique gradient IDs via React.useId so multiple instances never collide.
 */
export const GoldCrownSvg: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => {
  const uid = React.useId().replace(/:/g, '');
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={`gc-body-${uid}`} x1="2" y1="4" x2="22" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF7C2" />
          <stop offset="28%" stopColor="#FFD24C" />
          <stop offset="68%" stopColor="#D89207" />
          <stop offset="100%" stopColor="#8E5403" />
        </linearGradient>
        <linearGradient id={`gc-rim-${uid}`} x1="0" y1="6" x2="24" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFBE0" />
          <stop offset="100%" stopColor="#9A5B04" />
        </linearGradient>
      </defs>
      <path
        d="M3.2 17.6L2.1 7.6c-.1-.8.8-1.3 1.4-.8L8 10.6l3.3-5.2c.3-.5 1.1-.5 1.4 0l3.3 5.2 4.5-3.8c.6-.5 1.5 0 1.4.8l-1.1 10c-.1.8-.8 1.4-1.6 1.4H4.8c-.8 0-1.5-.6-1.6-1.4Z"
        fill={`url(#gc-body-${uid})`}
        stroke={`url(#gc-rim-${uid})`}
        strokeWidth="1.15"
        strokeLinejoin="round"
      />
      <rect x="4.6" y="16.2" width="14.8" height="2" rx="1" fill="#5D3500" fillOpacity="0.45" />
      <circle cx="12" cy="13.2" r="1.45" fill="#FFFDF0" />
      <circle cx="7.4" cy="13.9" r="1.05" fill="#FDE68A" />
      <circle cx="16.6" cy="13.9" r="1.05" fill="#FDE68A" />
      <path d="M5.4 9.1L8.1 11.4" stroke="#FFFBEB" strokeOpacity="0.7" strokeWidth="0.9" strokeLinecap="round" />
    </svg>
  );
};

/**
 * Bespoke faceted gold diamond SVG for PAID template tiers.
 */
export const GoldDiamondSvg: React.FC<{ className?: string }> = ({ className = 'w-3.5 h-3.5' }) => {
  const uid = React.useId().replace(/:/g, '');
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={`gd-top-${uid}`} x1="3" y1="4" x2="21" y2="12" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFAD4" />
          <stop offset="50%" stopColor="#FFCA3A" />
          <stop offset="100%" stopColor="#C98206" />
        </linearGradient>
        <linearGradient id={`gd-bot-${uid}`} x1="4" y1="9" x2="20" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F4B400" />
          <stop offset="55%" stopColor="#B87303" />
          <stop offset="100%" stopColor="#724100" />
        </linearGradient>
      </defs>
      <polygon
        points="6.2,4.5 17.8,4.5 21.5,9.6 12,20.2 2.5,9.6"
        fill={`url(#gd-bot-${uid})`}
        stroke="#FFF4B8"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <polygon points="6.2,4.5 17.8,4.5 21.5,9.6 2.5,9.6" fill={`url(#gd-top-${uid})`} />
      <polygon points="9.2,4.5 14.8,4.5 16,9.6 8,9.6" fill="#FFFBEB" fillOpacity="0.45" />
      <path d="M8 9.6L12 20.2L16 9.6" stroke="#7A4500" strokeOpacity="0.35" strokeWidth="0.9" />
      <path d="M2.5 9.6H21.5" stroke="#FFFBEB" strokeOpacity="0.65" strokeWidth="0.85" />
    </svg>
  );
};

/**
 * Tiny gleaming 4-point star SVG for subtle accents on luxury badges.
 */
export const GoldSparkleSvg: React.FC<{ className?: string }> = ({ className = 'w-2.5 h-2.5' }) => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className}>
    <path
      d="M8 0.8L9.6 6.4L15.2 8L9.6 9.6L8 15.2L6.4 9.6L0.8 8L6.4 6.4L8 0.8Z"
      fill="#FFFBEB"
      fillOpacity="0.95"
    />
  </svg>
);

/**
 * Crisp emerald seal SVG for OWNED templates.
 */
export const EmeraldSealSvg: React.FC<{ className?: string }> = ({ className = 'w-3 h-3' }) => (
  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
    <circle cx="10" cy="10" r="8.5" fill="#052E16" fillOpacity="0.28" stroke="#052E16" strokeWidth="1.2" />
    <path
      d="M6.2 10.3L8.8 12.9L14 7.4"
      stroke="#052E16"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export type GoldBadgeVariant = 'pro' | 'paid' | 'owned' | 'free' | 'pending';

interface GoldTierBadgeProps {
  variant: GoldBadgeVariant;
  label?: string;
  priceBdt?: number;
  size?: 'xs' | 'sm' | 'md';
  showPrice?: boolean;
  className?: string;
}

/**
 * High-craft glowing Gold PRO / PAID badge with bespoke SVG emblem and animated light sweep.
 */
export const GoldTierBadge: React.FC<GoldTierBadgeProps> = ({
  variant,
  label,
  priceBdt,
  size = 'xs',
  showPrice = true,
  className = '',
}) => {
  const sizeClass =
    size === 'md'
      ? 'h-7 px-3 text-[11px] gap-1.5 rounded-full'
      : size === 'sm'
        ? 'h-[22px] px-2.5 text-[10px] gap-1 rounded-full'
        : 'h-[19px] px-1.5 text-[8.5px] gap-0.5 rounded-full';

  const iconSize = size === 'md' ? 'w-3.5 h-3.5' : size === 'sm' ? 'w-3 h-3' : 'w-2.5 h-2.5';

  if (variant === 'pro' || variant === 'paid') {
    const isPro = variant === 'pro';
    const textLabel = label || (isPro ? 'PRO' : 'PAID');
    return (
      <span
        className={`faiza-gold-badge ${isPro ? 'faiza-gold-pro' : 'faiza-gold-paid'} inline-flex items-center font-black uppercase tracking-[0.06em] whitespace-nowrap select-none ${sizeClass} ${className}`}
      >
        {isPro ? (
          <GoldCrownSvg className={`${iconSize} shrink-0 drop-shadow-[0_1px_1px_rgba(92,50,0,0.45)]`} />
        ) : (
          <GoldDiamondSvg className={`${iconSize} shrink-0 drop-shadow-[0_1px_1px_rgba(92,50,0,0.45)]`} />
        )}
        <span className="leading-none">{textLabel}</span>
        {showPrice && typeof priceBdt === 'number' && priceBdt > 0 && (
          <>
            <span aria-hidden="true" className="opacity-55 leading-none">
              ·
            </span>
            <span className="font-mono leading-none tracking-normal">৳{priceBdt}</span>
          </>
        )}
        {isPro && size !== 'xs' && (
          <GoldSparkleSvg className="w-2.5 h-2.5 shrink-0 opacity-90 -mr-0.5" />
        )}
      </span>
    );
  }

  if (variant === 'owned') {
    return (
      <span
        className={`inline-flex items-center font-black uppercase tracking-[0.06em] whitespace-nowrap bg-gradient-to-r from-emerald-300 via-emerald-400 to-teal-300 text-emerald-950 border border-emerald-200/70 shadow-[0_0_12px_rgba(16,185,129,0.45)] ${sizeClass} ${className}`}
      >
        <EmeraldSealSvg className={`${iconSize} shrink-0`} />
        <span className="leading-none">{label || 'OWNED'}</span>
      </span>
    );
  }

  if (variant === 'pending') {
    return (
      <span
        className={`inline-flex items-center font-black uppercase tracking-[0.05em] whitespace-nowrap bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-300 text-amber-950 border border-amber-100/70 shadow-[0_0_10px_rgba(251,191,36,0.4)] ${sizeClass} ${className}`}
      >
        <Clock className={`${iconSize} shrink-0`} />
        <span className="leading-none">{label || 'PENDING'}</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center font-extrabold uppercase tracking-[0.07em] whitespace-nowrap bg-gradient-to-r from-emerald-500/95 to-teal-400/95 text-slate-950 border border-emerald-200/40 shadow-[0_2px_8px_rgba(16,185,129,0.28)] ${sizeClass} ${className}`}
    >
      <span className="leading-none">{label || 'FREE'}</span>
    </span>
  );
};
