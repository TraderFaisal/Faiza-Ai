import React from 'react';
import type { NokiaGameId } from '../../features/nokiaGames/types.ts';

interface NokiaGameArtworkProps {
  gameId: NokiaGameId;
  className?: string;
}

export const NokiaGameArtwork: React.FC<NokiaGameArtworkProps> = ({
  gameId,
  className = 'w-9 h-9',
}) => {
  return (
    <div
      className={`rounded-lg bg-[#9BBC0F] border-2 border-[#0F380F] flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="w-[74%] h-[74%]" fill="none">
        {gameId === 'snake' && (
          <>
            <rect x="3" y="13" width="4" height="4" fill="#0F380F" />
            <rect x="7" y="13" width="4" height="4" fill="#0F380F" />
            <rect x="11" y="13" width="4" height="4" fill="#0F380F" />
            <rect x="11" y="9" width="4" height="4" fill="#0F380F" />
            <rect x="11" y="5" width="5" height="4" fill="#0F380F" />
            <rect x="14" y="6" width="1.5" height="1.5" fill="#9BBC0F" />
            <rect x="18" y="14" width="3" height="3" fill="#0F380F" />
          </>
        )}
        {gameId === 'space-impact' && (
          <>
            <rect x="3" y="10" width="8" height="4" fill="#0F380F" />
            <rect x="5" y="7" width="3" height="3" fill="#0F380F" />
            <rect x="5" y="14" width="3" height="3" fill="#0F380F" />
            <rect x="11" y="11" width="3" height="2" fill="#0F380F" />
            <rect x="16" y="11" width="3" height="2" fill="#0F380F" />
            <rect x="18" y="5" width="4" height="4" fill="#0F380F" />
            <rect x="19" y="15" width="4" height="4" fill="#0F380F" />
          </>
        )}
        {gameId === 'bounce' && (
          <>
            <circle cx="12" cy="9" r="5" fill="#C82828" stroke="#0F380F" strokeWidth="1.5" />
            <rect x="9.5" y="6.5" width="2" height="2" fill="#FF9090" />
            <rect x="3" y="17" width="18" height="3" fill="#0F380F" />
            <polygon points="17,17 19,13 21,17" fill="#0F380F" />
          </>
        )}
        {gameId === 'tetris' && (
          <>
            <rect x="8" y="4" width="4" height="4" fill="#0F380F" />
            <rect x="12" y="4" width="4" height="4" fill="#0F380F" />
            <rect x="12" y="8" width="4" height="4" fill="#0F380F" />
            <rect x="16" y="8" width="4" height="4" fill="#0F380F" />
            <rect x="4" y="15" width="4" height="4" fill="#306230" />
            <rect x="8" y="15" width="4" height="4" fill="#306230" />
            <rect x="12" y="15" width="4" height="4" fill="#306230" />
            <rect x="16" y="15" width="4" height="4" fill="#306230" />
          </>
        )}
        {gameId === 'car-racing' && (
          <>
            <rect x="11" y="2" width="2" height="4" fill="#306230" />
            <rect x="11" y="18" width="2" height="4" fill="#306230" />
            <rect x="7" y="6" width="10" height="13" rx="1" fill="#0F380F" />
            <rect x="5" y="7" width="2" height="4" fill="#0F380F" />
            <rect x="17" y="7" width="2" height="4" fill="#0F380F" />
            <rect x="5" y="14" width="2" height="4" fill="#0F380F" />
            <rect x="17" y="14" width="2" height="4" fill="#0F380F" />
            <rect x="9" y="8" width="6" height="3" fill="#9BBC0F" />
          </>
        )}
        {gameId === 'pixel-soccer' && (
          <>
            <circle cx="12" cy="12" r="7" stroke="#0F380F" strokeWidth="1.6" fill="#E5F29E" />
            <polygon points="12,8 15,10 14,14 10,14 9,10" fill="#0F380F" />
            <rect x="11" y="5" width="2" height="3" fill="#0F380F" />
            <rect x="6" y="12" width="3" height="2" fill="#0F380F" />
            <rect x="15" y="12" width="3" height="2" fill="#0F380F" />
          </>
        )}
        {gameId === 'ping-pong' && (
          <>
            <rect x="4" y="5" width="2.5" height="9" fill="#0F380F" />
            <rect x="17.5" y="10" width="2.5" height="9" fill="#0F380F" />
            <rect x="11.5" y="3" width="1" height="3" fill="#306230" />
            <rect x="11.5" y="9" width="1" height="3" fill="#306230" />
            <rect x="11.5" y="15" width="1" height="3" fill="#306230" />
            <rect x="10.5" y="10.5" width="3" height="3" fill="#0F380F" />
          </>
        )}
        {gameId === 'brick-breaker' && (
          <>
            <rect x="3" y="4" width="5" height="3" fill="#DC2626" />
            <rect x="9.5" y="4" width="5" height="3" fill="#D97706" />
            <rect x="16" y="4" width="5" height="3" fill="#15803D" />
            <rect x="3" y="8" width="5" height="3" fill="#1D4ED8" />
            <rect x="16" y="8" width="5" height="3" fill="#0F380F" />
            <circle cx="12" cy="14" r="2" fill="#0F380F" />
            <rect x="7" y="18" width="10" height="2.5" fill="#0F380F" />
          </>
        )}
        {gameId === 'memory-match' && (
          <>
            <rect x="3" y="4" width="8" height="10" fill="#0F380F" />
            <rect x="5" y="7" width="4" height="4" fill="#9BBC0F" />
            <rect x="13" y="10" width="8" height="10" fill="#E5F29E" stroke="#0F380F" strokeWidth="1.5" />
            <polygon points="17,12 19,16 15,16" fill="#0F380F" />
          </>
        )}
      </svg>
    </div>
  );
};
