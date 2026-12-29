import React, { useEffect, useRef, useState } from 'react';
import type { PosterDocument, PosterFontDef } from '../../types/posterStudio.ts';
import { PosterRenderSurface } from '../PosterStudio/PosterRenderSurface.tsx';

interface TemplatePreviewThumbProps {
  document: PosterDocument;
  customFonts?: PosterFontDef[];
  className?: string;
  /** Bypass IntersectionObserver lazy mount (e.g. inside Quick Preview Modal) */
  eager?: boolean;
  /** Use full visual effects instead of lightweight thumbnailMode */
  highQuality?: boolean;
}

/**
 * Renders a faithful, scaled-down live preview of the actual editable
 * PosterDocument layers using viewport-aware lazy mounting so mobile
 * devices never mount 100+ heavy GPU layers simultaneously.
 */
const TemplatePreviewThumbBase: React.FC<TemplatePreviewThumbProps> = ({
  document: doc,
  customFonts = [],
  className = '',
  eager = false,
  highQuality = false,
}) => {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [boxWidth, setBoxWidth] = useState(0);
  const [isVisible, setIsVisible] = useState(eager);

  useEffect(() => {
    if (eager) {
      setIsVisible(true);
      return;
    }
    const el = boxRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setIsVisible(entry.isIntersecting);
        if (entry.isIntersecting && el.clientWidth > 0) {
          setBoxWidth(el.clientWidth);
        }
      },
      { rootMargin: '120px 0px', threshold: 0.01 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [eager]);

  useEffect(() => {
    if (!isVisible) return;
    const el = boxRef.current;
    if (!el) return;
    const measure = () => {
      if (el.clientWidth > 0) setBoxWidth(el.clientWidth);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    let timer: number | undefined;
    const ro = new ResizeObserver(() => {
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(measure, 120);
    });
    ro.observe(el);
    return () => {
      if (timer) window.clearTimeout(timer);
      ro.disconnect();
    };
  }, [isVisible]);

  const safeW = Math.max(1, doc.width);
  const safeH = Math.max(1, doc.height);
  const scale = (boxWidth || 180) / safeW;

  const placeholderBg =
    doc.background.mode === 'gradient'
      ? doc.background.gradient
      : doc.background.color || '#0a111a';

  return (
    <div
      ref={boxRef}
      className={`relative w-full overflow-hidden bg-[#060a10] select-none pointer-events-none ${className}`}
      style={{
        aspectRatio: `${safeW} / ${safeH}`,
        contentVisibility: 'auto',
        contain: 'layout style paint',
      }}
    >
      {isVisible && boxWidth > 0 ? (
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
