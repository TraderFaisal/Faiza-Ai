import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, ImageOff, Maximize2, X } from 'lucide-react';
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

export const ResearchImageGallery: React.FC<ResearchImageGalleryProps> = ({
  images,
  topic,
  theme,
  loading = false,
  variant = 'overlapping',
}) => {
  const palette = getResearchThemePalette(theme);
  const [brokenIds, setBrokenIds] = useState<Set<string>>(() => new Set());
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const visibleImages = images.filter((img) => !brokenIds.has(img.id));

  const firstImageId = images[0]?.id || '';
  useEffect(() => {
    setBrokenIds(new Set());
    setLightboxIdx(null);
  }, [topic, firstImageId, images.length]);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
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

  if (loading && visibleImages.length === 0) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {[0, 1, 2, 3].map((slot) => (
          <div
            key={slot}
            className="h-32 sm:h-40 animate-pulse border"
            style={{ backgroundColor: palette.surfaceBg, borderColor: palette.border }}
          />
        ))}
      </div>
    );
  }

  if (visibleImages.length === 0) {
    return (
      <div
        className="itachi-chamfer-sm border border-dashed px-4 py-4 flex items-center gap-3 text-xs"
        style={{ borderColor: palette.border, color: palette.textMuted, backgroundColor: `rgba(${palette.panelBg}, 0.85)` }}
      >
        <ImageOff className="w-4 h-4 shrink-0" style={{ color: palette.accent }} />
        <span>No verified public-license images were found for “{topic}” right now.</span>
      </div>
    );
  }

  const activeLightbox =
    lightboxIdx !== null && visibleImages[lightboxIdx] ? visibleImages[lightboxIdx] : null;

  const displayItems = variant === 'overlapping' ? visibleImages.slice(0, 4) : visibleImages;

  return (
    <>
      {variant === 'overlapping' ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
          {displayItems.map((img, idx) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setLightboxIdx(idx)}
              className="group relative flex flex-col text-left bg-[#090305] overflow-hidden focus:outline-none focus:ring-1 transition-transform duration-200 hover:-translate-y-0.5"
              style={{
                boxShadow: `0 12px 28px rgba(0,0,0,0.75), 0 0 14px ${palette.accentGlow}`,
                border: `1px solid ${palette.border}`,
              }}
            >
              {/* Luminous crimson HUD corner brackets matching Screenshot 2 */}
              <span className="pointer-events-none z-10 absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2" style={{ borderColor: palette.accent }} />
              <span className="pointer-events-none z-10 absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2" style={{ borderColor: palette.accent }} />
              <span className="pointer-events-none z-10 absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2" style={{ borderColor: palette.accent }} />
              <span className="pointer-events-none z-10 absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2" style={{ borderColor: palette.accent }} />

              <div className="relative w-full h-28 sm:h-36 bg-black overflow-hidden">
                <img
                  src={img.thumbnailUrl}
                  alt={img.title}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={() => markBroken(img.id)}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 ring-1 ring-inset ring-white/10 pointer-events-none" />
                <div className="absolute top-1.5 right-1.5 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded bg-black/70 text-white">
                  <Maximize2 className="w-3 h-3" />
                </div>
              </div>

              <div className="px-2 py-2 bg-gradient-to-b from-[#120407] to-[#080204] flex-1 border-t border-white/10">
                <p className="text-[11px] font-medium text-white/92 leading-snug line-clamp-2">
                  {img.title}
                </p>
                <p className="mt-0.5 text-[9.5px] leading-tight text-white/55 line-clamp-2">
                  Photo: {img.attribution}
                  {img.license ? `, ${img.license}` : ''}, {img.provider}
                </p>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar snap-x snap-mandatory">
          {displayItems.map((img, idx) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setLightboxIdx(idx)}
              className="group relative shrink-0 w-44 sm:w-52 h-28 sm:h-32 overflow-hidden border text-left snap-start focus:outline-none focus:ring-2"
              style={{ borderColor: palette.border, backgroundColor: '#0A0608' }}
            >
              <img
                src={img.thumbnailUrl}
                alt={img.title}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => markBroken(img.id)}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-2">
                <p className="text-[11px] font-medium text-white truncate">{img.title}</p>
                <p className="text-[10px] text-white/75 truncate">
                  {img.provider}
                  {img.license ? ` · ${img.license}` : ''}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      {visibleImages.length > 4 && variant === 'overlapping' && (
        <button
          type="button"
          onClick={() => setLightboxIdx(4)}
          className="mt-1.5 text-[10px] font-mono uppercase tracking-[0.08em] opacity-80 hover:opacity-100 underline underline-offset-2"
          style={{ color: palette.accent }}
        >
          View all {visibleImages.length} photos
        </button>
      )}

      {activeLightbox && lightboxIdx !== null && (
        <div
          className="fixed inset-0 z-[90] bg-black/92 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setLightboxIdx(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Image viewer"
        >
          <div
            className="relative max-w-4xl w-full rounded-2xl overflow-hidden border shadow-2xl"
            style={{ borderColor: palette.border, backgroundColor: `rgb(${palette.panelBg})` }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxIdx(null)}
              aria-label="Close image viewer"
              className="absolute top-3 right-3 z-10 p-2 rounded-full bg-black/70 text-white hover:bg-black/90 border border-white/15"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="relative flex items-center justify-center bg-black min-h-[240px] max-h-[70dvh]">
              <img
                src={activeLightbox.url}
                alt={activeLightbox.title}
                referrerPolicy="no-referrer"
                className="max-h-[70dvh] w-auto max-w-full object-contain"
              />

              {visibleImages.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous image"
                    onClick={() =>
                      setLightboxIdx((lightboxIdx - 1 + visibleImages.length) % visibleImages.length)
                    }
                    className="absolute left-3 p-2 rounded-full bg-black/65 text-white hover:bg-black/90 border border-white/15"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next image"
                    onClick={() => setLightboxIdx((lightboxIdx + 1) % visibleImages.length)}
                    className="absolute right-3 p-2 rounded-full bg-black/65 text-white hover:bg-black/90 border border-white/15"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            <div
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t"
              style={{ borderColor: palette.border }}
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate" style={{ color: palette.textPrimary }}>
                  {activeLightbox.title}
                </p>
                <p className="mt-0.5 text-xs line-clamp-2" style={{ color: palette.textMuted }}>
                  {activeLightbox.caption}
                </p>
                <p className="mt-1 text-[11px]" style={{ color: palette.textMuted }}>
                  Source: {activeLightbox.provider} · By {activeLightbox.attribution}
                  {activeLightbox.license ? ` · ${activeLightbox.license}` : ''}
                </p>
              </div>
              <a
                href={/^https?:\/\//i.test(activeLightbox.sourcePageUrl) ? activeLightbox.sourcePageUrl : '#'}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border hover:bg-white/10 transition-colors whitespace-nowrap"
                style={{ borderColor: palette.border, color: palette.accent }}
              >
                <span>Open source</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
