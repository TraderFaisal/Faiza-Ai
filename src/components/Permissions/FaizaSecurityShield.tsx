import React from 'react';
import { ShieldAlert, ShieldCheck, ShieldOff } from 'lucide-react';

export type ShieldTone = 'verified' | 'attention' | 'locked';

interface FaizaSecurityShieldProps {
  tone: ShieldTone;
  size?: 'sm' | 'md' | 'lg';
  label?: string;
}

export const FaizaSecurityShield: React.FC<FaizaSecurityShieldProps> = ({
  tone,
  size = 'md',
  label = 'FAIZA security shield',
}) => {
  const dimension = size === 'sm' ? 'w-12 h-12' : size === 'lg' ? 'w-20 h-20' : 'w-16 h-16';
  const iconSize = size === 'sm' ? 'w-5 h-5' : size === 'lg' ? 'w-9 h-9' : 'w-7 h-7';

  const ringColor =
    tone === 'verified'
      ? 'border-emerald-400/45 shadow-[0_0_24px_rgba(16,185,129,0.28)]'
      : tone === 'attention'
        ? 'border-red-500/60 shadow-[0_0_26px_rgba(239,68,68,0.34)]'
        : 'border-red-600/50 shadow-[0_0_20px_rgba(220,38,38,0.28)]';

  const coreColor =
    tone === 'verified'
      ? 'bg-emerald-500/12 text-emerald-300 border-emerald-400/40'
      : 'bg-red-600/15 text-red-300 border-red-500/45';

  const Icon = tone === 'verified' ? ShieldCheck : tone === 'locked' ? ShieldOff : ShieldAlert;

  return (
    <div
      className={`relative ${dimension} shrink-0 flex items-center justify-center`}
      role="img"
      aria-label={label}
    >
      <div
        aria-hidden="true"
        className={`absolute inset-0 rounded-full border border-dashed ${ringColor} faiza-shield-orbit`}
      />
      <div
        aria-hidden="true"
        className={`absolute inset-1.5 rounded-full border ${
          tone === 'verified' ? 'border-emerald-500/25' : 'border-red-500/30'
        } faiza-shield-pulse`}
      />
      <div
        className={`relative w-[68%] h-[68%] rounded-full border flex items-center justify-center ${coreColor}`}
      >
        <Icon className={iconSize} />
      </div>
    </div>
  );
};
