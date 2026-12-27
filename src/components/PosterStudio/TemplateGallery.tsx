import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, Heart, LayoutGrid, Lock, Rows2, Search, Trash2 } from 'lucide-react';
import type { PosterCategory, PosterFontDef, PosterTemplate } from '../../types/posterStudio.ts';
import {
  getSubCategoriesForCategory,
  POSTER_CATEGORIES,
  POSTER_TEMPLATES,
} from '../../services/posterStudio/templateCatalog.ts';
import { PosterRenderSurface } from './PosterRenderSurface.tsx';

const FAV_STORAGE_KEY = 'faiza_poster_favorites_v1';
const PAGE_STEP = 12;

function loadFavorites(): string[] {
  try {
    const raw = localStorage.getItem(FAV_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

interface TemplateGalleryProps {
  customTemplates: PosterTemplate[];
  customFonts: PosterFontDef[];
  activeTemplateId?: string;
  freeTemplateCount?: number;
  isTemplateUnlocked?: (index: number, template: PosterTemplate) => boolean;
  onSelectTemplate: (template: PosterTemplate) => void;
  onLockedClick?: (template: PosterTemplate) => void;
  onDeleteCustomTemplate: (id: string) => void;
}

const TemplateMiniPreview: React.FC<{
  template: PosterTemplate;
  customFonts: PosterFontDef[];
  large?: boolean;
}> = React.memo(({ template, customFonts, large = false }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setIsVisible(entry.isIntersecting);
      },
      { rootMargin: '220px 0px', threshold: 0.01 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const targetW = large ? 250 : 144;
  const maxH = large ? 320 : 185;
  const scale = targetW / template.width;
  const targetH = Math.min(maxH, Math.round(template.height * scale));
  const adjustedScale = Math.min(scale, targetH / template.height);
  const renderedW = Math.round(template.width * adjustedScale);
  const renderedH = Math.round(template.height * adjustedScale);

  const placeholderBg =
    template.background.mode === 'gradient'
      ? template.background.gradient
      : template.background.color || '#0f172a';

  return (
    <div
      ref={hostRef}
      className="w-full flex items-center justify-center bg-black/40 rounded-md overflow-hidden"
      style={{
        height: `${Math.max(large ? 170 : 118, targetH)}px`,
        contentVisibility: 'auto',
        contain: 'layout style paint',
      }}
    >
      {isVisible ? (
        <div
          style={{
            width: `${renderedW}px`,
            height: `${renderedH}px`,
            position: 'relative',
            overflow: 'hidden',
            boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
          }}
        >
          <div
            style={{
              width: `${template.width}px`,
              height: `${template.height}px`,
              transform: `scale(${adjustedScale})`,
              transformOrigin: 'top left',
              pointerEvents: 'none',
            }}
          >
            <PosterRenderSurface
              width={template.width}
              height={template.height}
              background={template.background}
              layers={template.layers}
              customFonts={customFonts}
              exportMode
              thumbnailMode
            />
          </div>
        </div>
      ) : (
        <div
          className="w-full h-full rounded opacity-70 flex items-end p-2"
          style={{ background: placeholderBg }}
        >
          <div className="w-1/2 h-2 rounded bg-white/15" />
        </div>
      )}
    </div>
  );
});

TemplateMiniPreview.displayName = 'TemplateMiniPreview';

const TemplateGalleryBase: React.FC<TemplateGalleryProps> = ({
  customTemplates,
  customFonts,
  activeTemplateId,
  freeTemplateCount = 8,
  isTemplateUnlocked,
  onSelectTemplate,
  onLockedClick,
  onDeleteCustomTemplate,
}) => {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [category, setCategory] = useState<PosterCategory | 'All' | 'My Templates'>('All');
  const [subCategory, setSubCategory] = useState<string>('All');
  const [scopeTab, setScopeTab] = useState<'ALL' | 'FREE' | 'FAV'>('ALL');
  const [viewMode, setViewMode] = useState<'GRID' | 'LARGE'>('GRID');
  const [visibleCount, setVisibleCount] = useState(PAGE_STEP);
  const [favorites, setFavorites] = useState<string[]>(() => loadFavorites());

  const builtInIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    POSTER_TEMPLATES.forEach((t, idx) => map.set(t.id, idx));
    return map;
  }, []);

  const checkUnlocked = (tpl: PosterTemplate): boolean => {
    if (tpl.isCustom) return true;
    const idx = builtInIndexMap.get(tpl.id) ?? 0;
    if (isTemplateUnlocked) return isTemplateUnlocked(idx, tpl);
    return idx < freeTemplateCount;
  };

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev];
      try {
        localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore quota
      }
      return next;
    });
  };

  const subCategories = useMemo(() => {
    const base = category === 'My Templates' ? customTemplates : POSTER_TEMPLATES;
    return ['All', ...getSubCategoriesForCategory(category, base)];
  }, [category, customTemplates]);

  const filtered = useMemo(() => {
    const source =
      category === 'My Templates'
        ? customTemplates
        : category === 'All'
          ? [...customTemplates, ...POSTER_TEMPLATES]
          : POSTER_TEMPLATES.filter((t) => t.category === category);

    const favSet = new Set(favorites);
    const q = deferredQuery.trim().toLowerCase();
    return source.filter((tpl) => {
      if (subCategory !== 'All' && tpl.subCategory !== subCategory) return false;
      if (scopeTab === 'FAV' && !favSet.has(tpl.id)) return false;
      if (scopeTab === 'FREE' && !checkUnlocked(tpl)) return false;
      if (!q) return true;
      return (
        tpl.name.toLowerCase().includes(q) ||
        tpl.category.toLowerCase().includes(q) ||
        tpl.subCategory.toLowerCase().includes(q) ||
        tpl.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, customTemplates, deferredQuery, subCategory, scopeTab, favorites, builtInIndexMap, isTemplateUnlocked, freeTemplateCount]);

  const shown = filtered.slice(0, visibleCount);

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="p-3 border-b border-white/10 space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
              Template Library
            </h3>
            <span className="text-[10px] text-slate-400 tabular-nums">
              {shown.length}/{filtered.length} shown
            </span>
          </div>
          <button
            type="button"
            onClick={() => setViewMode((m) => (m === 'GRID' ? 'LARGE' : 'GRID'))}
            aria-label="Toggle template view size"
            className="h-8 px-2 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-[10px] font-semibold text-slate-200 flex items-center gap-1"
          >
            {viewMode === 'GRID' ? <Rows2 className="w-3.5 h-3.5" /> : <LayoutGrid className="w-3.5 h-3.5" />}
            {viewMode === 'GRID' ? 'Large' : 'Grid'}
          </button>
        </div>

        {/* Scope Chips */}
        <div className="grid grid-cols-3 gap-1 rounded-lg bg-white/[0.03] p-1 border border-white/10">
          {(
            [
              { id: 'ALL', label: 'All' },
              { id: 'FREE', label: 'Unlocked' },
              { id: 'FAV', label: `Fav (${favorites.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setScopeTab(tab.id);
                setVisibleCount(PAGE_STEP);
              }}
              className={`h-7 rounded-md text-[10px] font-semibold transition-colors ${
                scopeTab === tab.id
                  ? 'bg-rose-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setVisibleCount(PAGE_STEP);
            }}
            placeholder="Search Islamic, Hadith, Quote..."
            className="w-full h-9 pl-8 pr-3 rounded-lg bg-white/5 border border-white/10 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-rose-500/70"
          />
        </div>

        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value as PosterCategory | 'All' | 'My Templates');
            setSubCategory('All');
            setVisibleCount(PAGE_STEP);
          }}
          aria-label="Template category"
          className="w-full h-9 px-2.5 rounded-lg bg-[#141926] border border-white/10 text-xs text-slate-100 focus:outline-none focus:border-rose-500/70"
        >
          {POSTER_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat === 'All'
                ? `All Categories (${POSTER_TEMPLATES.length + customTemplates.length})`
                : cat === 'My Templates'
                  ? `My Templates (${customTemplates.length})`
                  : cat}
            </option>
          ))}
        </select>

        {subCategories.length > 2 && (
          <select
            value={subCategory}
            onChange={(e) => {
              setSubCategory(e.target.value);
              setVisibleCount(PAGE_STEP);
            }}
            aria-label="Template sub-category"
            className="w-full h-8 px-2.5 rounded-lg bg-[#141926] border border-white/10 text-[11px] text-slate-300 focus:outline-none focus:border-rose-500/70"
          >
            {subCategories.map((sc) => (
              <option key={sc} value={sc}>
                {sc === 'All' ? 'All Sub-categories' : sc}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        {shown.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <Bookmark className="w-7 h-7 text-slate-500 mx-auto" />
            <p className="text-xs text-slate-400">
              {category === 'My Templates'
                ? 'No custom templates saved yet. Save your current canvas from the top toolbar.'
                : scopeTab === 'FAV'
                  ? 'No favorite templates yet. Tap the heart icon on any template.'
                  : 'No templates match your search.'}
            </p>
          </div>
        ) : (
          <>
            <div className={viewMode === 'LARGE' ? 'grid grid-cols-1 gap-3' : 'grid grid-cols-2 gap-2.5'}>
              {shown.map((tpl) => {
                const isActive = tpl.id === activeTemplateId;
                const unlocked = checkUnlocked(tpl);
                const isFav = favorites.includes(tpl.id);
                const bIdx = builtInIndexMap.get(tpl.id) ?? 999;

                return (
                  <div
                    key={tpl.id}
                    style={{ contentVisibility: 'auto' }}
                    className={`group relative rounded-lg border transition-all overflow-hidden bg-white/[0.03] ${
                      isActive
                        ? 'border-rose-500 ring-1 ring-rose-500/40'
                        : unlocked
                          ? 'border-white/10 hover:border-white/25'
                          : 'border-amber-500/25 hover:border-amber-400/50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (!unlocked && onLockedClick) {
                          onLockedClick(tpl);
                          return;
                        }
                        onSelectTemplate(tpl);
                      }}
                      className="w-full text-left p-1.5 space-y-1.5"
                    >
                      <div className="relative">
                        <TemplateMiniPreview
                          template={tpl}
                          customFonts={customFonts}
                          large={viewMode === 'LARGE'}
                        />
                        <div className="absolute top-1.5 left-1.5 flex items-center gap-1 pointer-events-none">
                          {!unlocked ? (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/95 text-[9px] font-extrabold text-slate-950">
                              <Lock className="w-2.5 h-2.5" />
                              PRO
                            </span>
                          ) : !tpl.isCustom && bIdx < freeTemplateCount ? (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/90 text-[9px] font-bold text-slate-950">
                              FREE
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <div className="px-0.5">
                        <div className="text-[11px] font-medium text-slate-100 truncate pr-6">
                          {tpl.name}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {tpl.subCategory} · {tpl.width}×{tpl.height}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleFavorite(tpl.id)}
                      aria-label={isFav ? 'Remove favorite' : 'Favorite template'}
                      className="absolute top-2 right-2 p-1 rounded bg-black/70 text-slate-200 hover:text-rose-400 transition-colors"
                    >
                      <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-rose-400 text-rose-400' : ''}`} />
                    </button>

                    {tpl.isCustom && (
                      <button
                        type="button"
                        onClick={() => onDeleteCustomTemplate(tpl.id)}
                        aria-label={`Delete custom template ${tpl.name}`}
                        className="absolute bottom-2 right-2 p-1 rounded bg-black/75 text-rose-400 hover:text-rose-200"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {filtered.length > shown.length && (
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + PAGE_STEP)}
                className="w-full mt-3 h-10 rounded-lg border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-semibold text-rose-200 transition-colors"
              >
                Load more ({filtered.length - shown.length} remaining)
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export const TemplateGallery = React.memo(TemplateGalleryBase);
