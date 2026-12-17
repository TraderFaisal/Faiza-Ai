import React from 'react';

interface NokiaPhoneIconProps {
  className?: string;
  style?: React.CSSProperties;
}

export const NokiaPhoneIcon: React.FC<NokiaPhoneIconProps> = ({ className = 'w-4 h-4', style }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={style}
    aria-hidden="true"
  >
    <path d="M8.2 2.5h7.6c1.6 0 2.7 1.2 2.7 2.8v13.4c0 1.6-1.1 2.8-2.7 2.8H8.2c-1.6 0-2.7-1.2-2.7-2.8V5.3c0-1.6 1.1-2.8 2.7-2.8Z" />
    <rect x="8" y="5.5" width="8" height="5.5" rx="0.9" fill="#9BBC0F" fillOpacity="0.28" />
    <line x1="10" y1="3.9" x2="14" y2="3.9" />
    <path d="M9 13h6" />
    <circle cx="9.2" cy="15.8" r="0.6" fill="currentColor" />
    <circle cx="12" cy="15.8" r="0.6" fill="currentColor" />
    <circle cx="14.8" cy="15.8" r="0.6" fill="currentColor" />
    <circle cx="9.2" cy="18.3" r="0.6" fill="currentColor" />
    <circle cx="12" cy="18.3" r="0.6" fill="currentColor" />
    <circle cx="14.8" cy="18.3" r="0.6" fill="currentColor" />
  </svg>
);
