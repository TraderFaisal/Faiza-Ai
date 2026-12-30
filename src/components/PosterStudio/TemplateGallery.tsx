import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Bookmark, ChevronDown, ChevronUp, Heart, LayoutGrid, Rows2, Search, Trash2 } from 'lucide-react';
import type { PosterCategory, PosterFontDef, PosterTemplate } from '../../types/posterStudio.ts';
import {
  getSubCategoriesForCategory,
  POSTER_CATEGORIES,
  POSTER_TEMPLATES,
  POSTER_V2_CATEGORIES,
} from '../../services/posterStudio/templateCatalog.ts';
import {
  FREE_POSTER_STARTER_COUNT,
  resolveTemplatePricing,
  type TemplatePlanTier,
} from '../../services/creativeCatalog/templatePricing.ts';
import { GoldCrownSvg, GoldDiamondSvg, GoldTierBadge } from '../Billing/GoldTierBadge.tsx';
import { PosterRenderSurface } from './PosterRenderSurface.tsx';

const FAV_STORAGE_KEY = 'faiza_poster_favorites_v1';
const PAGE_STEP = 16;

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
  isTemplateOwned?: (template: PosterTemplate) => boolean;
  isTemplatePending?: (template: PosterTemplate) => boolean;
  onSelectTemplate: (template: PosterTemplate) => void;
  onLockedClick?: (template: PosterTemplate, globalIndex: number) => void;
  onDeleteCustomTemplate: (id: string) => void;
}

const TemplateMiniPreview: React.FC<{
  template: PosterTemplate;
  customFonts: PosterFontDef[];
  large?: boolean;
}> = React.memo(({ template, customFonts, large = false }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [boxWidth, setBoxWidth] = useState<number>(large ? 260 : 148);
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    const el = hostRef.current;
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
    if (typeof IntersectionObserver !== 'undefined') {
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
  }, []);

  const safeW = Math.max(1, template.width);
  const safeH = Math.max(1, template.height);
  const targetW = Math.max(96, boxWidth - 4);
  const maxH = large ? 380 : 210;
  const rawScale = targetW / safeW;
  const targetH = Math.min(maxH, Math.round(safeH * rawScale));
  const adjustedScale = Math.min(rawScale, targetH / safeH);
  const renderedW = Math.max(1, Math.round(safeW * adjustedScale));
  const renderedH = Math.max(1, Math.round(safeH * adjustedScale));

  const placeholderBg =
    template.background.mode === 'gradient'
      ? template.background.gradient
      : template.background.color || '#0f172a';

  return (
    <div
      ref={hostRef}
      className="w-full flex items-center justify-center bg-black/45 rounded-md overflow-hidden"
      style={{
        minHeight: `${Math.max(large ? 160 : 112, targetH)}px`,
        height: `${Math.max(large ? 160 : 112, targetH)}px`,
      }}
    >
      {isVisible ? (
        <div
          style={{
            width: `${renderedW}px`,
            height: `${renderedH}px`,
            position: 'relative',
            overflow: 'hidden',
            boxShadow: '0 4px 12px rgba(0,0,0,0.45)',
          }}
        >
          <div
            style={{
              width: `${safeW}px`,
              height: `${safeH}px`,
              transform: `scale(${adjustedScale})`,
              transformOrigin: 'top left',
              pointerEvents: 'none',
            }}
          >
            <PosterRenderSurface
              width={safeW}
              height={safeH}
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
          className="w-full h-full rounded opacity-80 flex items-end p-2"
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
  freeTemplateCount = FREE_POSTER_STARTER_COUNT,
  isTemplateUnlocked,
  isTemplateOwned,
  isTemplatePending,
  onSelectTemplate,
  onLockedClick,
  onDeleteCustomTemplate,
}) => {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [category, setCategory] = useState<PosterCategory | 'All' | 'My Templates'>('All');
  const [subCategory, setSubCategory] = useState<string>('All');
  const [scopeTab, setScopeTab] = useState<'ALL' | 'V2' | 'FREE' | 'PRO' | 'OWNED' | 'FAV'>('ALL');
  const [v2CatFilter, setV2CatFilter] = useState<string>('ALL');
  const [tierFilter, setTierFilter] = useState<'ALL' | TemplatePlanTier>('ALL');
  const [sortBy, setSortBy] = useState<'DEFAULT' | 'PRICE_LOW' | 'NEWEST' | 'NAME'>('DEFAULT');
  const [viewMode, setViewMode] = useState<'GRID' | 'LARGE'>('GRID');
  const [visibleCount, setVisibleCount] = useState(PAGE_STEP);
  const [favorites, setFavorites] = useState<string[]>(() => loadFavorites());
  const [filtersOpen, setFiltersOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  const builtInIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    POSTER_TEMPLATES.forEach((t, idx) => map.set(t.id, idx));
    return map;
  }, []);

  const pricingMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof resolveTemplatePricing>>();
    POSTER_TEMPLATES.forEach((t, idx) => {
      map.set(
        t.id,
        resolveTemplatePricing({
          studio: 'poster',
          templateId: t.id,
          globalIndex: idx,
          tags: t.tags,
        })
      );
    });
    return map;
  }, []);

  const getPricing = (tpl: PosterTemplate) => {
    if (tpl.isCustom) {
      return resolveTemplatePricing({ studio: 'poster', templateId: tpl.id, globalIndex: 0, isCustom: true });
    }
    return (
      pricingMap.get(tpl.id) ||
      resolveTemplatePricing({
        studio: 'poster',
        templateId: tpl.id,
        globalIndex: builtInIndexMap.get(tpl.id) ?? 999,
        tags: tpl.tags,
      })
    );
  };

  const checkUnlocked = (tpl: PosterTemplate): boolean => {
    if (tpl.isCustom) return true;
    if (isTemplateOwned?.(tpl)) return true;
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
    const list = source.filter((tpl) => {
      const isV2 = tpl.tags?.includes('poster-v2');
      const pricing = getPricing(tpl);
      if (scopeTab === 'V2' && !isV2) return false;
      if (scopeTab === 'OWNED' && !isTemplateOwned?.(tpl)) return false;
      if (v2CatFilter !== 'ALL' && !tpl.tags?.includes(v2CatFilter)) return false;
      if (tierFilter !== 'ALL' && pricing.tier !== tierFilter) return false;
      if (subCategory !== 'All' && tpl.subCategory !== subCategory) return false;
      if (scopeTab === 'FAV' && !favSet.has(tpl.id)) return false;
      if (scopeTab === 'FREE' && !pricing.isFree) return false;
      if (scopeTab === 'PRO' && pricing.isFree) return false;
      if (!q) return true;
      return (
        tpl.name.toLowerCase().includes(q) ||
        tpl.category.toLowerCase().includes(q) ||
        tpl.subCategory.toLowerCase().includes(q) ||
        tpl.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    });
    if (sortBy === 'NAME') return [...list].sort((a, b) => a.name.localeCompare(b.name));
    if (sortBy === 'PRICE_LOW') {
      return [...list].sort((a, b) => getPricing(a).singlePriceBdt - getPricing(b).singlePriceBdt);
    }
    if (sortBy === 'NEWEST') {
      return [...list].sort(
        (a, b) => Number(b.tags?.includes('poster-v2')) - Number(a.tags?.includes('poster-v2')) || a.id.localeCompare(b.id)
      );
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, customTemplates, deferredQuery, subCategory, scopeTab, v2CatFilter, tierFilter, sortBy, favorites, builtInIndexMap, isTemplateUnlocked, isTemplateOwned, freeTemplateCount, pricingMap]);

  const paidCount = useMemo(
    () => POSTER_TEMPLATES.filter((t) => !getPricing(t).isFree).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pricingMap]
  );

  const shown = filtered.slice(0, visibleCount);

  return (
    <div className="flex flex-col flex-1 h-full min-h-0">
      <div className="p-2.5 sm:p-3 border-b border-white/10 space-y-2 shrink-0 bg-[#0D111C]">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200 truncate">
              Template Library
            </h3>
            <span className="text-[10px] text-slate-400 tabular-nums">
              {shown.length}/{filtered.length} · <span className="text-emerald-300">{FREE_POSTER_STARTER_COUNT} Free</span> · <span className="text-amber-300">{paidCount} Pro</span>
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode((m) => (m === 'GRID' ? 'LARGE' : 'GRID'))}
              aria-label="Toggle template view size"
              className="h-7 px-2 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-[10px] font-semibold text-slate-200 flex items-center gap-1"
            >
              {viewMode === 'GRID' ? <Rows2 className="w-3 h-3" /> : <LayoutGrid className="w-3 h-3" />}
              <span className="hidden sm:inline">{viewMode === 'GRID' ? 'Large' : 'Grid'}</span>
            </button>
            <button
              type="button"
              onClick={() => setFiltersOpen((v) => !v)}
              aria-expanded={filtersOpen}
              className="h-7 px-2 rounded-lg border border-amber-400/35 bg-amber-500/10 hover:bg-amber-500/20 text-[10px] font-bold text-amber-200 flex items-center gap-0.5 whitespace-nowrap"
            >
              {filtersOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              <span>{filtersOpen ? 'Less' : 'More'}</span>
            </button>
          </div>
        </div>

        {/* Scope Chips */}
        <div className="grid grid-cols-6 gap-1 rounded-lg bg-white/[0.03] p-1 border border-white/10">
          {(
            [
              { id: 'ALL', label: 'All' },
              { id: 'V2', label: 'V2' },
              { id: 'FREE', label: 'Free' },
              { id: 'PRO', label: 'Pro' },
              { id: 'OWNED', label: 'Owned' },
              { id: 'FAV', label: 'Fav' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setScopeTab(tab.id);
                setVisibleCount(PAGE_STEP);
              }}
              className={`h-7 rounded-md text-[10px] font-semibold transition-colors whitespace-nowrap ${
                scopeTab === tab.id
                  ? tab.id === 'PRO'
                    ? 'bg-gradient-to-r from-amber-300 to-yellow-500 text-slate-950 font-bold'
                    : tab.id === 'V2'
                      ? 'bg-cyan-500 text-slate-950 font-bold'
                      : tab.id === 'FREE' || tab.id === 'OWNED'
                        ? 'bg-emerald-500 text-slate-950 font-bold'
                        : 'bg-rose-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {filtersOpen && (
          <div className="space-y-2 pt-0.5">
            {/* Tier & Sort */}
            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={tierFilter}
                onChange={(e) => {
                  setTierFilter(e.target.value as 'ALL' | TemplatePlanTier);
                  setVisibleCount(PAGE_STEP);
                }}
                aria-label="Filter poster tier"
                className="h-8 px-2 rounded-lg bg-[#141926] border border-white/10 text-[10px] text-slate-200"
              >
                <option value="ALL">All Plans &amp; Prices</option>
                <option value="FREE">Free Starter (৳0)</option>
                <option value="PASS_1D">1-Day Pass (৳9)</option>
                <option value="PASS_7D">7-Day Plan (৳15)</option>
                <option value="PASS_15D">15-Day Pro (৳19)</option>
                <option value="PLAN_30D">30-Day Pro (৳29)</option>
              </select>
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value as 'DEFAULT' | 'PRICE_LOW' | 'NEWEST' | 'NAME');
                  setVisibleCount(PAGE_STEP);
                }}
                aria-label="Sort poster templates"
                className="h-8 px-2 rounded-lg bg-[#141926] border border-white/10 text-[10px] text-slate-200"
              >
                <option value="DEFAULT">Sort: Default</option>
                <option value="PRICE_LOW">Sort: Price Low → High</option>
                <option value="NEWEST">Sort: V2 Newest</option>
                <option value="NAME">Sort: Name A–Z</option>
              </select>
            </div>

            {scopeTab === 'V2' && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                <button
                  type="button"
                  onClick={() => {
                    setV2CatFilter('ALL');
                    setVisibleCount(PAGE_STEP);
                  }}
                  className={`h-7 px-2.5 rounded-md border text-[10px] font-semibold whitespace-nowrap shrink-0 ${
                    v2CatFilter === 'ALL'
                      ? 'border-cyan-400 bg-cyan-400/15 text-cyan-200'
                      : 'border-white/10 bg-white/[0.03] text-slate-300'
                  }`}
                >
                  All 100
                </button>
                {POSTER_V2_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setV2CatFilter(cat.id);
                      setVisibleCount(PAGE_STEP);
                    }}
                    className={`h-7 px-2.5 rounded-md border text-[10px] font-semibold whitespace-nowrap shrink-0 ${
                      v2CatFilter === cat.id
                        ? 'border-cyan-400 bg-cyan-400/15 text-cyan-200'
                        : 'border-white/10 bg-white/[0.03] text-slate-300 hover:text-white'
                    }`}
                  >
                    {cat.shortLabel}
                  </button>
                ))}
              </div>
            )}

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
            <div
              className={
                viewMode === 'LARGE'
                  ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3'
                  : 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2.5'
              }
            >
              {shown.map((tpl) => {
                const isActive = tpl.id === activeTemplateId;
                const unlocked = checkUnlocked(tpl);
                const owned = Boolean(isTemplateOwned?.(tpl));
                const pending = Boolean(isTemplatePending?.(tpl));
                const pricing = getPricing(tpl);
                const isFav = favorites.includes(tpl.id);
                const bIdx = builtInIndexMap.get(tpl.id) ?? 999;

                return (
                  <div
                    key={tpl.id}
                    className={`group relative rounded-xl border overflow-hidden ${
                      isActive
                        ? 'border-rose-400 ring-2 ring-rose-500/45 bg-slate-900/95 shadow-[0_0_20px_rgba(244,63,94,0.28)]'
                        : !unlocked
                          ? 'faiza-gold-card'
                          : 'faiza-gold-surface-card'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (!unlocked && onLockedClick) {
                          onLockedClick(tpl, bIdx);
                          return;
                        }
                        onSelectTemplate(tpl);
                      }}
                      className="w-full text-left p-1.5 space-y-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                    >
                      <div className="relative rounded-lg overflow-hidden ring-1 ring-white/10">
                        <TemplateMiniPreview
                          template={tpl}
                          customFonts={customFonts}
                          large={viewMode === 'LARGE'}
                        />
                        <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/75 via-black/25 to-transparent pointer-events-none" />
                        <div className="absolute top-1.5 left-1.5 right-1.5 flex items-center flex-wrap gap-1 pointer-events-none z-10">
                          {owned ? (
                            <GoldTierBadge variant="owned" size="xs" />
                          ) : pending ? (
                            <GoldTierBadge variant="pending" size="xs" />
                          ) : pricing.isFree ? (
                            <GoldTierBadge variant="free" size="xs" />
                          ) : tpl.tags.includes('signature-v3') ? (
                            <>
                              <GoldTierBadge
                                variant="paid"
                                label="PAID"
                                showPrice={false}
                                size="xs"
                              />
                              <GoldTierBadge
                                variant="pro"
                                label="PRO"
                                priceBdt={!unlocked ? pricing.singlePriceBdt : undefined}
                                showPrice={!unlocked}
                                size="xs"
                              />
                            </>
                          ) : !unlocked ? (
                            <GoldTierBadge
                              variant={pricing.isPro ? 'pro' : 'paid'}
                              label={pricing.shortBadge}
                              priceBdt={pricing.singlePriceBdt}
                              size="xs"
                            />
                          ) : (
                            <GoldTierBadge
                              variant={pricing.isPro ? 'pro' : 'paid'}
                              label={pricing.shortBadge}
                              showPrice={false}
                              size="xs"
                            />
                          )}
                        </div>
                      </div>
                      <div className="px-0.5 space-y-1.5">
                        <div className="flex items-start justify-between gap-1.5">
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-semibold text-slate-50 truncate leading-tight">
                              {tpl.name}
                            </div>
                            <div className="text-[9.5px] text-slate-400 truncate mt-0.5">
                              {tpl.subCategory}
                            </div>
                          </div>
                        </div>
                        {!unlocked && !owned && !pending && (
                          <div className="faiza-gold-cta h-7 w-full rounded-lg flex items-center justify-center gap-1 text-[10px] font-black tracking-wide">
                            {pricing.isPro ? (
                              <GoldCrownSvg className="w-3 h-3 shrink-0" />
                            ) : (
                              <GoldDiamondSvg className="w-3 h-3 shrink-0" />
                            )}
                            <span>Unlock · ৳{pricing.singlePriceBdt}</span>
                          </div>
                        )}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleFavorite(tpl.id)}
                      aria-label={isFav ? 'Remove favorite' : 'Favorite template'}
                      className="absolute top-2.5 right-2.5 z-10 p-1 rounded-full bg-black/65 backdrop-blur-xs border border-white/15 text-slate-200 hover:text-rose-400 hover:border-rose-400/50 transition-colors"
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
