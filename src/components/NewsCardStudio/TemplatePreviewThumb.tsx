import React, { useEffect, useRef, useState } from 'react';
import type { PosterDocument, PosterFontDef } from '../../types/posterStudio.ts';
import { PosterRenderSurface } from '../PosterStudio/PosterRenderSurface.tsx';

interface TemplatePreviewThumbProps {
  document: PosterDocument;
  customFonts?: PosterFontDef[];
  className?: string;
}

/**
 * Renders a faithful, scaled-down live preview of the actual editable
 * PosterDocument layers (never substituting the flattened reference JPEG).
 */
export const TemplatePreviewThumb: React.FC<TemplatePreviewThumbProps> = ({
  document: doc,
  customFonts = [],
  className = '',
}) => {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [boxWidth, setBoxWidth] = useState(140);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => {
      if (el.clientWidth > 0) setBoxWidth(el.clientWidth);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const safeW = Math.max(1, doc.width);
  const safeH = Math.max(1, doc.height);
  const scale = boxWidth / safeW;

  return (
    <div
      ref={boxRef}
      className={`relative w-full overflow-hidden bg-[#060a10] select-none pointer-events-none ${className}`}
      style={{ aspectRatio: `${safeW} / ${safeH}` }}
    >
      <div
        style={{
          width: `${safeW}px`,
          height: `${safeH}px`,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
        }}
      >
        <PosterRenderSurface
          width={safeW}
          height={safeH}
          background={doc.background}
          layers={doc.layers}
          customFonts={customFonts}
        />
      </div>
    </div>
  );
};
