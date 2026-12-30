import React, { useEffect, useRef, useState } from 'react';
import type { PosterDocument, PosterFontDef } from '../../types/posterStudio.ts';
import { PosterRenderSurface } from '../PosterStudio/PosterRenderSurface.tsx';

interface TemplatePreviewThumbProps {
  document: PosterDocument;
  customFonts?: PosterFontDef[];
  className?: string;
  /** Bypass lazy observer check (e.g. inside Quick Preview Modal) */
  eager?: boolean;
  /** Use full visual effects instead of lightweight thumbnailMode */
  highQuality?: boolean;
  /** Optional minimum height in px (set 0 for compact horizontal strips) */
  minHeight?: number;
}

/**
 * Renders a faithful, scaled-down live preview of the actual editable
 * PosterDocument layers reliably across mobile, tablet, and desktop
 * without content-visibility clipping or stuck zero-width placeholders.
 */
const TemplatePreviewThumbBase: React.FC<TemplatePreviewThumbProps> = ({
  document: doc,
  customFonts = [],
  className = '',
  eager = false,
  highQuality = false,
  minHeight = 110,
}) => {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [boxWidth, setBoxWidth] = useState(220);
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;

    const measure = () => {
      const w = Math.floor(el.getBoundingClientRect().width);
      if (w > 40) setBoxWidth(w);
    };
    measure();
    const rafId = window.requestAnimationFrame(measure);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(measure);
      ro.observe(el);
    }

    let io: IntersectionObserver | null = null;
    if (!eager && typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry && entry.isIntersecting) {
            setIsVisible(true);
            measure();
          }
        },
        { rootMargin: '500px 0px', threshold: 0.01 }
      );
      io.observe(el);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      io?.disconnect();
    };
  }, [eager]);

  const safeW = Math.max(1, doc.width);
  const safeH = Math.max(1, doc.height);
  const scale = Math.max(0.05, boxWidth / safeW);

  const placeholderBg =
    doc.background.mode === 'gradient'
      ? doc.background.gradient
      : doc.background.color || '#0a111a';

  return (
    <div
      ref={boxRef}
      className={`relative w-full overflow-hidden bg-[#060a10] select-none pointer-events-none ${className}`}
      style={{
        aspectRatio: minHeight > 0 ? `${safeW} / ${safeH}` : undefined,
        minHeight: minHeight > 0 ? `${minHeight}px` : undefined,
      }}
    >
      {isVisible ? (
        <div
          style={{
            width: `${safeW}px`,
            height: `${safeH}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            willChange: 'auto',
          }}
        >
          <PosterRenderSurface
            width={safeW}
            height={safeH}
            background={doc.background}
            layers={doc.layers}
            customFonts={customFonts}
            thumbnailMode={!highQuality}
          />
        </div>
      ) : (
        <div
          className="absolute inset-0 flex items-end p-2"
          style={{ background: placeholderBg }}
        >
          <div className="w-2/3 h-2.5 rounded bg-white/15" />
        </div>
      )}
    </div>
  );
};

export const TemplatePreviewThumb = React.memo(TemplatePreviewThumbBase);
