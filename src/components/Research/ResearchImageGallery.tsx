import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  ImageOff,
  Maximize2,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  getResearchThemePalette,
  type ResearchImageItem,
  type ResearchThemeId,
} from '../../types/research.ts';

interface ResearchImageGalleryProps {
  images: ResearchImageItem[];
  topic: string;
  theme: ResearchThemeId;
  loading?: boolean;
  variant?: 'strip' | 'overlapping';
}

function safeUrl(raw: string): string | null {
  return /^https?:\/\//i.test(raw) ? raw : null;
}

export const ResearchImageGallery: React.FC<ResearchImageGalleryProps> = ({
  images,
  topic,
  theme,
  loading = false,
  variant = 'overlapping',
}) => {
  const palette = getResearchThemePalette(theme);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [brokenIds, setBrokenIds] = useState<Set<string>>(() => new Set());
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const visibleImages = images.filter((img) => !brokenIds.has(img.id));

  const firstImageId = images[0]?.id || '';
  useEffect(() => {
    setBrokenIds(new Set());
    setLightboxIdx(null);
    setZoom(1);
  }, [topic, firstImageId, images.length]);

  useEffect(() => {
    setZoom(1);
  }, [lightboxIdx]);

  const updateScrollButtons = () => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    updateScrollButtons();
    const onResize = () => updateScrollButtons();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [visibleImages.length, variant]);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      if (e.key === '+' || e.key === '=') {
        setZoom((z) => Math.min(2.5, Math.round((z + 0.5) * 100) / 100));
      }
      if (e.key === '-') {
        setZoom((z) => Math.max(1, Math.round((z - 0.5) * 100) / 100));
      }
      if (e.key === 'ArrowRight') {
        setLightboxIdx((prev) =>
          prev === null || visibleImages.length === 0 ? null : (prev + 1) % visibleImages.length
        );
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIdx((prev) =>
          prev === null || visibleImages.length === 0
            ? null
            : (prev - 1 + visibleImages.length) % visibleImages.length
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIdx, visibleImages.length]);

  const markBroken = (id: string) => {
    setBrokenIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const scrollGallery = (dir: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(240, Math.round(el.clientWidth * 0.72)), behavior: 'smooth' });
  };

  if (loading && visibleImages.length === 0) {
    return (
      <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar" aria-busy="true" aria-label="Loading topic images">
        {[0, 1, 2, 3].map((slot) => (
          <div
            key={slot}
            className="shrink-0 w-[72%] sm:w-[44%] md:w-[31%] lg:w-[24%] border overflow-hidden animate-pulse"
            style={{ backgroundColor: `rgba(${palette.panelBg}, 0.88)`, borderColor: palette.border }}
          >
            <div className="h-32 sm:h-36 bg-white/5" />
            <div className="p-2.5 space-y-2">
              <div className="h-3 w-4/5 bg-white/10" />
              <div className="h-2.5 w-3/5 bg-white/5" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (visibleImages.length === 0) {
    return (
      <div
        className="itachi-chamfer-sm border px-4 py-4 flex items-center gap-3 text-xs"
        style={{
          borderColor: palette.border,
          color: palette.textMuted,
          backgroundColor: `rgba(${palette.panelBg}, 0.88)`,
        }}
      >
        <ImageOff className="w-4 h-4 shrink-0" style={{ color: palette.accent }} />
        <span>No verified public-license images were returned for “{topic}”.</span>
      </div>
    );
  }

  const activeLightbox =
    lightboxIdx !== null && visibleImages[lightboxIdx] ? visibleImages[lightboxIdx] : null;
  const activeSourceHref = activeLightbox ? safeUrl(activeLightbox.sourcePageUrl) : null;

  return (
    <>
      <div className="relative group/gallery">
        {canScrollLeft && (
          <button
            type="button"
            onClick={() => scrollGallery(-1)}
            aria-label="Scroll gallery left"
            className="hidden sm:flex absolute left-1 top-[38%] -translate-y-1/2 z-20 w-8 h-8 rounded-full items-center justify-center bg-black/82 border text-white hover:bg-black transition-opacity"
            style={{ borderColor: palette.accent }}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}

        <div
          ref={scrollerRef}
          onScroll={updateScrollButtons}
          className="flex gap-2.5 sm:gap-3 overflow-x-auto pb-1.5 snap-x snap-mandatory scroll-smooth no-scrollbar"
          role="region"
          aria-label={`Images for ${topic}`}
        >
          {visibleImages.map((img, idx) => {
            const sourceHref = safeUrl(img.sourcePageUrl);
            const cardBasis =
              variant === 'overlapping'
                ? 'w-[74%] sm:w-[46%] md:w-[31.5%] lg:w-[23.8%] xl:w-[19%]'
                : 'w-[68%] sm:w-[42%] md:w-[30%] lg:w-[23%]';

            return (
              <article
                key={img.id}
                className={`group shrink-0 snap-start flex flex-col bg-[#080204] overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 ${cardBasis}`}
                style={{
                  boxShadow:
                    variant === 'overlapping'
                      ? `0 12px 26px rgba(0,0,0,0.75), 0 0 12px ${palette.accentGlow}`
                      : `0 6px 16px rgba(0,0,0,0.6)`,
                  border: `1px solid ${palette.border}`,
                }}
              >
                <button
                  type="button"
                  onClick={() => setLightboxIdx(idx)}
                  aria-label={`Preview image: ${img.title}`}
                  className="relative w-full h-32 sm:h-36 bg-black overflow-hidden focus:outline-none focus-visible:ring-2 text-left"
                >
                  {/* Angular HUD corners */}
                  <span
                    className="pointer-events-none z-10 absolute top-0 left-0 w-2.5 h-2.5 border-t-2 border-l-2"
                    style={{ borderColor: palette.accent }}
                  />
                  <span
                    className="pointer-events-none z-10 absolute top-0 right-0 w-2.5 h-2.5 border-t-2 border-r-2"
                    style={{ borderColor: palette.accent }}
                  />
                  {img.thumbnailUrl ? (
                    <img
                      src={img.thumbnailUrl}
                      alt={img.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={() => markBroken(img.id)}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : null}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />
                  <span className="absolute top-1.5 right-1.5 p-1 bg-black/75 border border-white/15 text-white opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                    <Maximize2 className="w-3 h-3" />
                  </span>
                </button>

                {/* Dedicated information panel directly underneath each image */}
                <div className="px-2.5 py-2 flex-1 flex flex-col justify-between gap-1.5 bg-[#0C0306] border-t border-white/10">
                  <div>
                    <h4 className="text-[11.5px] font-semibold text-white/95 leading-snug line-clamp-2">
                      {img.title}
                    </h4>
                    {img.caption && img.caption !== img.title && (
                      <p className="mt-0.5 text-[10px] leading-relaxed text-white/62 line-clamp-2">
                        {img.caption}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-white/8 text-[9.5px] text-white/55">
                    <span className="truncate">
                      {img.provider}
                      {img.attribution ? ` · ${img.attribution}` : ''}
                    </span>
                    {sourceHref && (
                      <a
                        href={sourceHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shrink-0 inline-flex items-center gap-0.5 hover:underline whitespace-nowrap"
                        style={{ color: palette.accent }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span>Source</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {canScrollRight && (
          <button
            type="button"
            onClick={() => scrollGallery(1)}
            aria-label="Scroll gallery right"
            className="hidden sm:flex absolute right-1 top-[38%] -translate-y-1/2 z-20 w-8 h-8 rounded-full items-center justify-center bg-black/82 border text-white hover:bg-black transition-opacity"
            style={{ borderColor: palette.accent }}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Full-Screen Zoomable Image Viewer */}
      {activeLightbox && lightboxIdx !== null && (
        <div
          className="fixed inset-0 z-[100] bg-black/94 backdrop-blur-md flex items-center justify-center p-3 sm:p-5"
          onClick={() => setLightboxIdx(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Detailed image viewer"
        >
          <div
            className="relative max-w-5xl w-full max-h-[92dvh] flex flex-col overflow-hidden border shadow-2xl"
            style={{ borderColor: palette.border, backgroundColor: `rgb(${palette.panelBg})` }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Viewer top bar */}
            <div
              className="shrink-0 px-4 py-2.5 border-b flex items-center justify-between gap-2"
              style={{ borderColor: palette.border }}
            >
              <span className="text-xs font-mono text-white/75 tabular-nums">
                {lightboxIdx + 1} / {visibleImages.length}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(1, Math.round((z - 0.5) * 100) / 100))}
                  disabled={zoom <= 1}
                  aria-label="Zoom out"
                  className="p-1.5 border border-white/15 bg-black/50 text-white hover:bg-white/10 disabled:opacity-35"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] font-mono text-white/80 min-w-[38px] text-center tabular-nums">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2.5, Math.round((z + 0.5) * 100) / 100))}
                  disabled={zoom >= 2.5}
                  aria-label="Zoom in"
                  className="p-1.5 border border-white/15 bg-black/50 text-white hover:bg-white/10 disabled:opacity-35"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                {zoom > 1 && (
                  <button
                    type="button"
                    onClick={() => setZoom(1)}
                    aria-label="Reset zoom"
                    className="p-1.5 border border-white/15 bg-black/50 text-white hover:bg-white/10"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setLightboxIdx(null)}
                  aria-label="Close image viewer"
                  className="ml-1 p-1.5 border border-white/20 bg-black/60 text-white hover:bg-rose-500/30"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable zoom canvas */}
            <div className="relative flex-1 min-h-[240px] max-h-[68dvh] bg-black overflow-auto flex items-center justify-center p-2">
              {activeLightbox.url ? (
                <img
                  src={activeLightbox.url}
                  alt={activeLightbox.title}
                  referrerPolicy="no-referrer"
                  onClick={() => setZoom((z) => (z >= 2 ? 1 : z + 0.75))}
                  className="transition-transform duration-200 origin-center object-contain max-h-[65dvh] max-w-full cursor-zoom-in"
                  style={{
                    transform: `scale(${zoom})`,
                    cursor: zoom >= 2 ? 'zoom-out' : 'zoom-in',
                  }}
                />
              ) : null}

              {visibleImages.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous image"
                    onClick={() =>
                      setLightboxIdx((lightboxIdx - 1 + visibleImages.length) % visibleImages.length)
                    }
                    className="fixed sm:absolute left-4 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/75 text-white hover:bg-black border border-white/20"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next image"
                    onClick={() => setLightboxIdx((lightboxIdx + 1) % visibleImages.length)}
                    className="fixed sm:absolute right-4 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/75 text-white hover:bg-black border border-white/20"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            {/* Attribution footer */}
            <div
              className="shrink-0 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t"
              style={{ borderColor: palette.border }}
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white">{activeLightbox.title}</p>
                {activeLightbox.caption && (
                  <p className="mt-0.5 text-xs text-white/75 line-clamp-2">{activeLightbox.caption}</p>
                )}
                <p className="mt-1 text-[11px] text-white/58">
                  {activeLightbox.provider} · By {activeLightbox.attribution}
                  {activeLightbox.license ? ` · ${activeLightbox.license}` : ''}
                </p>
              </div>
              {activeSourceHref && (
                <a
                  href={activeSourceHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border hover:bg-white/10 transition-colors whitespace-nowrap"
                  style={{ borderColor: palette.border, color: palette.accent }}
                >
                  <span>Open source page</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
