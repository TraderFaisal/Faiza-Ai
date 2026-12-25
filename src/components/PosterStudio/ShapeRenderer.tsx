import React from 'react';
import type { ShapeLayer } from '../../types/posterStudio.ts';

interface ShapeRendererProps {
  layer: ShapeLayer;
}

export const ShapeRenderer: React.FC<ShapeRendererProps> = ({ layer }) => {
  const fill = layer.fillGradient || layer.fillColor || 'transparent';
  const isGrad = Boolean(layer.fillGradient);
  const stroke = layer.strokeColor || 'transparent';
  const sw = layer.strokeWidth || 0;
  const solidFill = isGrad ? layer.fillColor || '#dc2626' : layer.fillColor || 'transparent';

  switch (layer.shapeKind) {
    case 'rect':
    case 'rounded-rect':
    case 'badge-pill':
      return (
        <div
          className="w-full h-full flex items-center justify-center px-3 overflow-hidden"
          style={{
            background: fill,
            border: sw > 0 ? `${sw}px ${layer.dashed ? 'dashed' : 'solid'} ${stroke}` : undefined,
            borderRadius:
              layer.shapeKind === 'badge-pill'
                ? '9999px'
                : layer.shapeKind === 'rounded-rect'
                  ? `${layer.borderRadius || 24}px`
                  : `${layer.borderRadius || 0}px`,
          }}
        >
          {layer.labelText && (
            <span
              className="font-bold text-white text-center truncate"
              style={{ fontSize: `${Math.max(12, Math.round(layer.height * 0.42))}px` }}
            >
              {layer.labelText}
            </span>
          )}
        </div>
      );

    case 'circle':
    case 'ellipse':
      return (
        <div
          className="w-full h-full rounded-full flex items-center justify-center p-2 overflow-hidden"
          style={{
            background: fill,
            border: sw > 0 ? `${sw}px ${layer.dashed ? 'dashed' : 'solid'} ${stroke}` : undefined,
          }}
        >
          {layer.labelText && (
            <span
              className="font-bold text-white text-center truncate"
              style={{ fontSize: `${Math.max(12, Math.round(Math.min(layer.width, layer.height) * 0.22))}px` }}
            >
              {layer.labelText}
            </span>
          )}
        </div>
      );

    case 'halo-circle':
      return (
        <div
          className="w-full h-full rounded-full"
          style={{
            background:
              layer.fillGradient ||
              `radial-gradient(circle at 42% 35%, ${solidFill} 0%, ${solidFill} 78%, rgba(255,255,255,0) 100%)`,
          }}
        />
      );

    case 'gradient-orb':
      return (
        <div
          className="w-full h-full rounded-full"
          style={{
            background: `radial-gradient(circle, ${solidFill} 0%, transparent 72%)`,
            filter: 'blur(26px)',
          }}
        />
      );

    case 'textured-strip':
      return (
        <div
          className="w-full h-full relative overflow-hidden"
          style={{
            background:
              layer.fillGradient ||
              `linear-gradient(135deg, ${solidFill} 0%, #5c0606 50%, ${solidFill} 100%)`,
          }}
        >
          <div
            className="w-full h-full opacity-25"
            style={{
              backgroundImage:
                'radial-gradient(rgba(255,255,255,0.65) 1px, transparent 1px), radial-gradient(rgba(0,0,0,0.6) 1px, transparent 1px)',
              backgroundSize: '6px 6px, 9px 9px',
              backgroundPosition: '0 0, 3px 4px',
            }}
          />
        </div>
      );

    case 'line':
      return (
        <div
          className="w-full h-full"
          style={{
            background: fill,
            borderRadius: '9999px',
          }}
        />
      );

    case 'quote-ribbon':
      return (
        <svg viewBox="0 0 100 180" preserveAspectRatio="none" className="w-full h-full block">
          <path d="M0,0 H100 V130 A50,50 0 0,1 0,130 Z" fill={solidFill} />
          <text
            x="50"
            y="148"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="94"
            fontFamily="Georgia, serif"
            fontWeight="700"
          >
            “
          </text>
        </svg>
      );

    case 'quote-mark-classic':
    case 'quote-mark-bold':
      return (
        <svg viewBox="0 0 120 90" className="w-full h-full block">
          <path
            d="M30,12 C14,22 6,38 6,54 C6,72 18,84 34,84 C47,84 56,74 56,62 C56,50 47,42 36,42 C33,42 30,43 27,44 C29,34 36,24 47,18 Z M88,12 C72,22 64,38 64,54 C64,72 76,84 92,84 C105,84 114,74 114,62 C114,50 105,42 94,42 C91,42 88,43 85,44 C87,34 94,24 105,18 Z"
            fill={solidFill}
          />
        </svg>
      );

    case 'quote-mark-double':
      return (
        <svg viewBox="0 0 140 80" className="w-full h-full block">
          <text
            x="4"
            y="84"
            fill={solidFill}
            fontSize="120"
            fontFamily="'Playfair Display', Georgia, serif"
            fontWeight="800"
          >
            “
          </text>
          <line x1="76" y1="42" x2="136" y2="42" stroke={solidFill} strokeWidth="5" strokeLinecap="round" />
        </svg>
      );

    case 'triangle':
      return (
        <svg viewBox="0 0 100 90" preserveAspectRatio="none" className="w-full h-full block">
          <polygon points="50,4 96,86 4,86" fill={solidFill} stroke={stroke} strokeWidth={sw} />
        </svg>
      );

    case 'star':
      return (
        <svg viewBox="0 0 100 100" className="w-full h-full block">
          <polygon
            points="50,5 61,35 95,35 67,56 78,90 50,70 22,90 33,56 5,35 39,35"
            fill={solidFill}
            stroke={stroke}
            strokeWidth={sw}
          />
        </svg>
      );

    case 'arrow':
      return (
        <svg viewBox="0 0 160 60" preserveAspectRatio="none" className="w-full h-full block">
          <path d="M4,22 H112 V6 L156,30 L112,54 V38 H4 Z" fill={solidFill} />
        </svg>
      );

    case 'ribbon-banner':
      return (
        <svg viewBox="0 0 420 74" preserveAspectRatio="none" className="w-full h-full block">
          <path d="M0,0 H420 L398,37 L420,74 H0 L22,37 Z" fill={solidFill} />
        </svg>
      );

    case 'abstract-blob':
      return (
        <svg viewBox="0 0 200 180" className="w-full h-full block">
          <path
            d="M44,24 C84,-4 148,10 176,52 C204,94 188,150 136,168 C84,186 24,162 12,114 C0,66 4,52 44,24 Z"
            fill={solidFill}
          />
        </svg>
      );

    case 'islamic-arch':
      return (
        <svg viewBox="0 0 400 440" preserveAspectRatio="none" className="w-full h-full block">
          <path
            d="M20,420 V160 Q20,86 116,44 Q168,20 200,8 Q232,20 284,44 Q380,86 380,160 V420 Z"
            fill={solidFill === 'transparent' ? 'none' : solidFill}
            stroke={stroke || '#d4af37'}
            strokeWidth={Math.max(2, sw || 4)}
          />
          <path
            d="M34,408 V166 Q34,98 124,58 Q170,38 200,26 Q230,38 276,58 Q366,98 366,166 V408 Z"
            fill="none"
            stroke={stroke || '#d4af37'}
            strokeWidth={Math.max(1, (sw || 4) * 0.45)}
            opacity="0.7"
          />
        </svg>
      );

    case 'islamic-rosette':
      return (
        <svg viewBox="0 0 120 120" className="w-full h-full block">
          <g transform="translate(60,60)" fill="none" stroke={solidFill} strokeWidth="2.5">
            <rect x="-32" y="-32" width="64" height="64" />
            <rect x="-32" y="-32" width="64" height="64" transform="rotate(45)" />
            <rect x="-22" y="-22" width="44" height="44" transform="rotate(22.5)" />
            <rect x="-22" y="-22" width="44" height="44" transform="rotate(67.5)" />
            <circle cx="0" cy="0" r="10" fill={solidFill} />
          </g>
        </svg>
      );

    case 'islamic-star-8':
      return (
        <svg viewBox="0 0 100 100" className="w-full h-full block">
          <g transform="translate(50,50)" fill={solidFill === 'transparent' ? 'none' : solidFill} stroke={stroke || '#d4af37'} strokeWidth={Math.max(2, sw || 4)}>
            <rect x="-28" y="-28" width="56" height="56" />
            <rect x="-28" y="-28" width="56" height="56" transform="rotate(45)" />
          </g>
        </svg>
      );

    case 'islamic-crescent':
      return (
        <svg viewBox="0 0 100 100" className="w-full h-full block">
          <path
            d="M64,14 A36,36 0 1,0 82,74 A28,28 0 1,1 64,14 Z"
            fill={solidFill}
          />
          <polygon points="73,26 76,34 84,34 78,39 80,47 73,42 66,47 68,39 62,34 70,34" fill={solidFill} />
        </svg>
      );

    case 'islamic-lantern':
      return (
        <svg viewBox="0 0 100 200" className="w-full h-full block">
          <line x1="50" y1="0" x2="50" y2="54" stroke={solidFill} strokeWidth="3.5" />
          <circle cx="50" cy="58" r="8" fill={solidFill} />
          <path d="M26,76 Q50,54 74,76 L80,92 H20 Z" fill={solidFill} />
          <rect x="24" y="92" width="52" height="68" rx="8" fill="none" stroke={solidFill} strokeWidth="4" />
          <path d="M36,92 V160 M50,92 V160 M64,92 V160" stroke={solidFill} strokeWidth="2" opacity="0.65" />
          <circle cx="50" cy="126" r="10" fill={solidFill} opacity="0.7" />
          <path d="M20,160 H80 L64,178 H36 Z" fill={solidFill} />
          <polygon points="50,192 43,178 57,178" fill={solidFill} />
        </svg>
      );

    case 'divider-ornate':
      return (
        <svg viewBox="0 0 400 32" preserveAspectRatio="xMidYMid meet" className="w-full h-full block">
          <line x1="8" y1="16" x2="152" y2="16" stroke={solidFill} strokeWidth="2.5" strokeLinecap="round" />
          <line x1="248" y1="16" x2="392" y2="16" stroke={solidFill} strokeWidth="2.5" strokeLinecap="round" />
          <polygon points="200,3 216,16 200,29 184,16" fill={solidFill} />
          <circle cx="168" cy="16" r="4" fill={solidFill} />
          <circle cx="232" cy="16" r="4" fill={solidFill} />
        </svg>
      );

    case 'divider-dots':
      return (
        <svg viewBox="0 0 280 20" className="w-full h-full block">
          {[16, 48, 80, 112, 144, 176, 208, 240, 264].map((cx) => (
            <circle key={cx} cx={cx} cy="10" r={cx === 144 ? 6 : 3.5} fill={solidFill} />
          ))}
        </svg>
      );

    case 'divider-diamond':
      return (
        <svg viewBox="0 0 320 26" className="w-full h-full block">
          <line x1="0" y1="13" x2="136" y2="13" stroke={solidFill} strokeWidth="2.5" />
          <polygon points="160,2 174,13 160,24 146,13" fill={solidFill} />
          <line x1="184" y1="13" x2="320" y2="13" stroke={solidFill} strokeWidth="2.5" />
        </svg>
      );

    case 'border-frame':
      return (
        <div className="w-full h-full relative" style={{ border: `${Math.max(2, sw || 4)}px solid ${stroke || '#d4af37'}` }}>
          <div
            className="absolute inset-[10px]"
            style={{ border: `${Math.max(1, (sw || 4) * 0.45)}px solid ${stroke || '#d4af37'}`, opacity: 0.6 }}
          />
        </div>
      );

    case 'corner-frame':
      return (
        <svg viewBox="0 0 400 400" preserveAspectRatio="none" className="w-full h-full block">
          <g fill="none" stroke={stroke || '#dc2626'} strokeWidth={Math.max(2, sw || 5)} strokeLinecap="square">
            <polyline points="4,56 4,4 56,4" />
            <polyline points="344,4 396,4 396,56" />
            <polyline points="4,344 4,396 56,396" />
            <polyline points="344,396 396,396 396,344" />
          </g>
        </svg>
      );

    case 'social-facebook':
      return (
        <svg viewBox="0 0 48 48" className="w-full h-full block">
          <circle cx="24" cy="24" r="22" fill={solidFill || '#1877f2'} />
          <path d="M27,37 V25 H31 L31.6,20 H27 V17.2 C27,15.8 27.5,14.8 29.6,14.8 H31.8 V10.5 C31.2,10.4 29.8,10.2 28.2,10.2 C24.6,10.2 22.1,12.4 22.1,16.5 V20 H18 V25 H22.1 V37 Z" fill="#fff" />
        </svg>
      );

    case 'social-instagram':
      return (
        <svg viewBox="0 0 48 48" className="w-full h-full block">
          <rect x="3" y="3" width="42" height="42" rx="12" fill={solidFill || '#e1306c'} />
          <rect x="12" y="12" width="24" height="24" rx="7" fill="none" stroke="#fff" strokeWidth="3" />
          <circle cx="24" cy="24" r="5.5" fill="none" stroke="#fff" strokeWidth="3" />
          <circle cx="31.5" cy="16.5" r="1.8" fill="#fff" />
        </svg>
      );

    case 'social-youtube':
      return (
        <svg viewBox="0 0 56 40" className="w-full h-full block">
          <rect x="2" y="2" width="52" height="36" rx="9" fill={solidFill || '#ff0000'} />
          <polygon points="23,12 37,20 23,28" fill="#fff" />
        </svg>
      );

    case 'social-whatsapp':
      return (
        <svg viewBox="0 0 48 48" className="w-full h-full block">
          <circle cx="24" cy="24" r="22" fill={solidFill || '#25d366'} />
          <path
            d="M24,11 C16.8,11 11,16.7 11,23.8 C11,26.3 11.7,28.6 13,30.6 L11.4,37 L18,35.3 C19.8,36.2 21.8,36.7 24,36.7 C31.2,36.7 37,31 37,23.8 C37,16.7 31.2,11 24,11 Z"
            fill="none"
            stroke="#fff"
            strokeWidth="3"
          />
          <path d="M19,19 C20,24 24,28 29,29" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );

    case 'social-tiktok':
      return (
        <svg viewBox="0 0 48 48" className="w-full h-full block">
          <circle cx="24" cy="24" r="22" fill={solidFill || '#111827'} />
          <path d="M27,13 V29 A6,6 0 1,1 21,23 V26.5 A2.5,2.5 0 1,0 23.5,29 V13 H27 C27.8,16.5 30.2,18.5 33.5,19 V22.5 C30.8,22.2 28.5,21 27,19.4 Z" fill="#fff" />
        </svg>
      );

    default:
      return <div className="w-full h-full" style={{ background: fill }} />;
  }
};
