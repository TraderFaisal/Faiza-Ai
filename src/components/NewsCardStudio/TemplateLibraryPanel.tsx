import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  Heart,
  Pencil,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { PosterFontDef } from '../../types/posterStudio.ts';
import type {
  DesignDirectionKey,
  NewsCardTemplateRecord,
  RefCode,
  TemplateVariantCode,
} from '../../types/newsCardStudio.ts';
import type { RegenerateSummary } from '../../services/newsCardStudio/templateStore.ts';
import type { NewsCardCategory } from '../../types/visualDesign.ts';
import { NEWS_CARD_CATEGORIES } from '../../services/visualDesign/referenceLibrary.ts';
import { getAllRefCodes, getReferenceProfileByCode } from '../../services/newsCardStudio/referenceProfiles.ts';
import { TemplatePreviewThumb } from './TemplatePreviewThumb.tsx';

interface TemplateLibraryPanelProps {
  templates: NewsCardTemplateRecord[];
  activeTemplateId: string | null;
  customFonts: PosterFontDef[];
  onSelectTemplate: (tpl: NewsCardTemplateRecord, openCompare?: boolean) => void;
  onToggleFavorite: (tpl: NewsCardTemplateRecord) => void;
  onDuplicate: (tpl: NewsCardTemplateRecord) => void;
  onRename: (tpl: NewsCardTemplateRecord, newName: string) => void;
  onDelete: (tpl: NewsCardTemplateRecord) => void;
  onResetBuiltIn: (tpl: NewsCardTemplateRecord) => void;
  onRegenerateUnique: () => RegenerateSummary;
}

const VARIANT_OPTIONS: Array<TemplateVariantCode | 'ALL'> = ['ALL', 'T01', 'T02', 'T03', 'T04', 'T05'];
const DIRECTION_OPTIONS: Array<{ value: DesignDirectionKey | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'All Directions' },
  { value: 'editorial', label: 'Editorial' },
  { value: 'cinematic', label: 'Cinematic' },
  { value: 'typographic', label: 'Typographic' },
  { value: 'graphic', label: 'Graphic' },
  { value: 'premium', label: 'Premium' },
];

const DIRECTION_SHORT: Record<DesignDirectionKey, string> = {
  editorial: 'Edit',
  cinematic: 'Cine',
  typographic: 'Type',
  graphic: 'Graph',
  premium: 'Prem',
};

export const TemplateLibraryPanel: React.FC<TemplateLibraryPanelProps> = ({
  templates,
  activeTemplateId,
  customFonts,
  onSelectTemplate,
  onToggleFavorite,
  onDuplicate,
  onRename,
  onDelete,
  onResetBuiltIn,
  onRegenerateUnique,
}) => {
  const [query, setQuery] = useState('');
  const [refFilter, setRefFilter] = useState<RefCode | 'ALL'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<NewsCardCategory | 'ALL'>('ALL');
  const [variantFilter, setVariantFilter] = useState<TemplateVariantCode | 'ALL'>('ALL');
  const [directionFilter, setDirectionFilter] = useState<DesignDirectionKey | 'ALL'>('ALL');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [showRefMap, setShowRefMap] = useState<Record<string, boolean>>({});
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [regenMsg, setRegenMsg] = useState<string | null>(null);

  const refCodes = useMemo(() => getAllRefCodes(), []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return templates.filter((tpl) => {
      if (refFilter !== 'ALL' && tpl.refCode !== refFilter) return false;
      if (categoryFilter !== 'ALL' && tpl.category !== categoryFilter) return false;
      if (variantFilter !== 'ALL' && tpl.variantCode !== variantFilter) return false;
      if (directionFilter !== 'ALL' && tpl.designDirection !== directionFilter) return false;
      if (favoritesOnly && !tpl.isFavorite) return false;
      if (!q) return true;
      const haystack = [
        tpl.id,
        tpl.name,
        tpl.refCode,
        tpl.variantCode,
        tpl.designDirection,
        tpl.archetypeId,
        tpl.category,
        tpl.description,
        ...(tpl.tags || []),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [templates, query, refFilter, categoryFilter, variantFilter, directionFilter, favoritesOnly]);

  const grouped = useMemo(() => {
    const map = new Map<RefCode, NewsCardTemplateRecord[]>();
    for (const tpl of filtered) {
      const list = map.get(tpl.refCode) || [];
      list.push(tpl);
      map.set(tpl.refCode, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [filtered]);

  const startRename = (tpl: NewsCardTemplateRecord) => {
    setRenamingId(tpl.id);
    setRenameDraft(tpl.name);
  };

  const commitRename = (tpl: NewsCardTemplateRecord) => {
    const trimmed = renameDraft.trim();
    if (trimmed && trimmed !== tpl.name) {
      onRename(tpl, trimmed);
    }
    setRenamingId(null);
  };

  const builtInCount = useMemo(() => templates.filter((t) => t.isBuiltIn).length, [templates]);
  const favoriteCount = useMemo(() => templates.filter((t) => t.isFavorite).length, [templates]);

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#080d14] text-slate-100">
      {/* Header Stats & Search */}
      <div className="p-3 border-b border-white/10 space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-bold text-white flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#22FF88] shrink-0" />
              <span className="truncate">Unique Designs V3</span>
            </div>
            <p className="text-[10px] text-slate-400">
              {filtered.length} shown · {builtInCount} unique ({templates.length} total)
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                const summary = onRegenerateUnique();
                setRegenMsg(
                  `V3: ${summary.uniquePassing}/${summary.builtInCount} unique (${summary.averageUniqueness}% avg diff) · kept ${summary.preservedFavorites} fav, ${summary.preservedUserEdits} edits.`
                );
                window.setTimeout(() => setRegenMsg(null), 5500);
              }}
              title="Regenerate 100 unique V3 designs while preserving favorites and user edits"
              className="h-8 px-2 rounded-lg border border-[#22FF88]/40 bg-[#22FF88]/10 hover:bg-[#22FF88]/20 text-[#22FF88] text-[10px] font-bold flex items-center gap-1 whitespace-nowrap"
            >
              <RefreshCw className="w-3 h-3" />
              Regen
            </button>
            <button
              type="button"
              onClick={() => setFavoritesOnly((v) => !v)}
              className={`h-8 px-2 rounded-lg border text-[11px] font-semibold flex items-center gap-1 shrink-0 transition-colors ${
                favoritesOnly
                  ? 'border-rose-400/60 bg-rose-500/15 text-rose-200'
                  : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.08]'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${favoritesOnly ? 'fill-rose-400 text-rose-400' : ''}`} />
              {favoriteCount}
            </button>
          </div>
        </div>

        {regenMsg && (
          <div className="rounded-lg border border-[#22FF88]/30 bg-[#22FF88]/10 px-2.5 py-1.5 text-[10px] text-[#22FF88] leading-snug">
            {regenMsg}
          </div>
        )}

        {/* Search Input */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search ID, REF04, cinematic, graphic..."
            className="w-full h-9 pl-8 pr-8 rounded-lg bg-[#0d141d] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#22FF88]"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Category + Direction + Variant Selects */}
        <div className="grid grid-cols-3 gap-1.5">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as NewsCardCategory | 'ALL')}
            aria-label="Filter by category"
            className="h-8 px-1.5 rounded-lg bg-[#0d141d] border border-white/15 text-[10px] text-slate-200 focus:outline-none focus:border-[#22FF88]"
          >
            <option value="ALL">Category</option>
            {NEWS_CARD_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>

          <select
            value={directionFilter}
            onChange={(e) => setDirectionFilter(e.target.value as DesignDirectionKey | 'ALL')}
            aria-label="Filter by design direction"
            className="h-8 px-1.5 rounded-lg bg-[#0d141d] border border-white/15 text-[10px] text-slate-200 focus:outline-none focus:border-[#22FF88]"
          >
            {DIRECTION_OPTIONS.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>

          <select
            value={variantFilter}
            onChange={(e) => setVariantFilter(e.target.value as TemplateVariantCode | 'ALL')}
            aria-label="Filter by variant"
            className="h-8 px-1.5 rounded-lg bg-[#0d141d] border border-white/15 text-[10px] text-slate-200 focus:outline-none focus:border-[#22FF88]"
          >
            {VARIANT_OPTIONS.map((v) => (
              <option key={v} value={v}>
                {v === 'ALL' ? 'T01-T05' : v}
              </option>
            ))}
          </select>
        </div>

        {/* Swipeable Scrollable Reference Filter Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          <button
            type="button"
            onClick={() => setRefFilter('ALL')}
            className={`h-7 px-2.5 rounded-md border text-[10px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
              refFilter === 'ALL'
                ? 'border-[#22FF88] bg-[#22FF88]/15 text-[#22FF88]'
                : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
            }`}
          >
            All (20)
          </button>
          {refCodes.map((code) => {
            const active = refFilter === code;
            return (
              <button
                key={code}
                type="button"
                onClick={() => setRefFilter(code)}
                className={`h-7 px-2 rounded-md border text-[10px] font-mono font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'border-[#22FF88] bg-[#22FF88]/15 text-[#22FF88]'
                    : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
                }`}
              >
                {code}
              </button>
            );
          })}
        </div>
      </div>

      {/* Grouped Scrollable Library */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-4">
        {grouped.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <p className="text-xs text-slate-400">No templates match your filters.</p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setRefFilter('ALL');
                setCategoryFilter('ALL');
                setVariantFilter('ALL');
                setDirectionFilter('ALL');
                setFavoritesOnly(false);
              }}
              className="h-8 px-3 rounded-lg border border-white/15 bg-white/5 text-xs text-slate-200 hover:bg-white/10"
            >
              Reset filters
            </button>
          </div>
        ) : (
          grouped.map(([code, items]) => {
            const profile = getReferenceProfileByCode(code);
            return (
              <section key={code} className="space-y-2">
                <div className="flex items-center gap-2 sticky top-0 bg-[#080d14]/95 backdrop-blur-sm py-1 z-10 border-b border-white/5">
                  <img
                    src={profile.imageUrl}
                    alt={code}
                    className="w-7 h-7 rounded object-cover border border-white/15 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-mono font-bold text-[#22FF88]">{code}</span>
                      <span className="text-[11px] font-semibold text-white truncate">
                        {profile.title}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {profile.ratioLabel} · {profile.canvasWidth}×{profile.canvasHeight} · {items.length} tpl
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {items.map((tpl) => {
                    const isActive = activeTemplateId === tpl.id;
                    const showingRef = Boolean(showRefMap[tpl.id]);
                    const score = tpl.fidelity.overallScore;
                    const scoreTone =
                      score >= 85
                        ? 'text-emerald-300 border-emerald-500/40 bg-emerald-500/15'
                        : score >= 76
                          ? 'text-amber-200 border-amber-500/40 bg-amber-500/15'
                          : 'text-rose-200 border-rose-500/40 bg-rose-500/15';

                    return (
                      <article
                        key={tpl.id}
                        className={`rounded-xl border overflow-hidden flex flex-col bg-[#0c131d] transition-colors ${
                          isActive
                            ? 'border-[#22FF88] ring-1 ring-[#22FF88]/40'
                            : 'border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => onSelectTemplate(tpl, false)}
                            className="block w-full text-left focus:outline-none"
                            aria-label={`Edit template ${tpl.id}`}
                          >
                            {showingRef ? (
                              <div
                                className="w-full overflow-hidden bg-black"
                                style={{ aspectRatio: `${tpl.width} / ${tpl.height}` }}
                              >
                                <img
                                  src={tpl.referenceImageUrl}
                                  alt={`${tpl.refCode} original reference`}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                            ) : (
                              <TemplatePreviewThumb document={tpl.document} customFonts={customFonts} />
                            )}
                          </button>

                          {/* Top badges: Variant Direction + Uniqueness % */}
                          <div className="absolute top-1.5 left-1.5 right-1.5 flex items-center justify-between gap-1 pointer-events-none">
                            <span className="px-1.5 py-0.5 rounded bg-black/85 border border-white/15 text-[9px] font-mono font-bold text-white">
                              {tpl.variantCode} · {DIRECTION_SHORT[tpl.designDirection] || 'Edit'}
                            </span>
                            <span
                              title={
                                tpl.uniqueness
                                  ? `Structural uniqueness vs 4 siblings (${tpl.uniqueness.minChangedDimensions}/6+ dims changed)`
                                  : `Fidelity score ${score}%`
                              }
                              className={`px-1.5 py-0.5 rounded border text-[9px] font-mono font-bold ${
                                tpl.uniqueness
                                  ? tpl.uniqueness.passed
                                    ? 'text-emerald-300 border-emerald-500/40 bg-emerald-500/20'
                                    : 'text-rose-200 border-rose-500/40 bg-rose-500/20'
                                  : scoreTone
                              }`}
                            >
                              {tpl.uniqueness ? `U${tpl.uniqueness.averageUniqueness}%` : `${score}%`}
                            </span>
                          </div>

                          {/* Preview toggle: Editable Template vs Reference JPEG */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowRefMap((prev) => ({ ...prev, [tpl.id]: !prev[tpl.id] }));
                            }}
                            title={showingRef ? 'Show editable template' : 'Peek original reference'}
                            className="absolute bottom-1.5 right-1.5 h-6 px-1.5 rounded bg-black/80 border border-white/20 text-[9px] font-semibold text-slate-100 hover:bg-[#22FF88] hover:text-[#05140c] transition-colors"
                          >
                            {showingRef ? 'TPL' : 'REF'}
                          </button>
                          {!tpl.isBuiltIn ? (
                            <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-sky-500/85 text-[9px] font-semibold text-white">
                              COPY
                            </span>
                          ) : tpl.isUserModified ? (
                            <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-amber-500/90 text-[9px] font-semibold text-black">
                              EDITED
                            </span>
                          ) : null}
                        </div>

                        <div className="p-2 flex flex-col gap-1.5 flex-1">
                          {renamingId === tpl.id ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={renameDraft}
                                onChange={(e) => setRenameDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') commitRename(tpl);
                                  if (e.key === 'Escape') setRenamingId(null);
                                }}
                                autoFocus
                                className="flex-1 min-w-0 h-7 px-1.5 rounded bg-[#080d14] border border-[#22FF88] text-[10px] text-white focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => commitRename(tpl)}
                                aria-label="Save name"
                                className="w-7 h-7 rounded bg-[#22FF88] text-[#05140c] flex items-center justify-center shrink-0"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="min-w-0">
                              <div className="text-[10px] font-semibold text-white leading-tight line-clamp-1">
                                {tpl.name}
                              </div>
                              <div className="text-[9px] font-mono text-slate-400 truncate mt-0.5">
                                {tpl.id}
                              </div>
                            </div>
                          )}

                          {/* Primary Actions */}
                          <div className="grid grid-cols-2 gap-1 mt-auto">
                            <button
                              type="button"
                              onClick={() => onSelectTemplate(tpl, false)}
                              className="h-7 rounded-md bg-[#22FF88]/15 border border-[#22FF88]/35 text-[10px] font-semibold text-[#22FF88] hover:bg-[#22FF88]/25"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => onSelectTemplate(tpl, true)}
                              className="h-7 rounded-md bg-white/5 border border-white/10 text-[10px] font-medium text-slate-200 hover:bg-white/10 flex items-center justify-center gap-1"
                            >
                              <Eye className="w-3 h-3" />
                              Diff
                            </button>
                          </div>

                          {/* Secondary Icon Actions */}
                          <div className="flex items-center justify-between pt-1 border-t border-white/5">
                            <button
                              type="button"
                              onClick={() => onToggleFavorite(tpl)}
                              aria-label={tpl.isFavorite ? 'Remove favorite' : 'Favorite template'}
                              className="w-7 h-7 rounded hover:bg-white/10 flex items-center justify-center text-slate-300"
                            >
                              <Heart
                                className={`w-3.5 h-3.5 ${
                                  tpl.isFavorite ? 'fill-rose-400 text-rose-400' : ''
                                }`}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() => startRename(tpl)}
                              aria-label="Rename template"
                              className="w-7 h-7 rounded hover:bg-white/10 flex items-center justify-center text-slate-300"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDuplicate(tpl)}
                              aria-label="Duplicate template"
                              className="w-7 h-7 rounded hover:bg-white/10 flex items-center justify-center text-slate-300"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            {tpl.isBuiltIn ? (
                              <button
                                type="button"
                                onClick={() => onResetBuiltIn(tpl)}
                                title="Reset to original reconstruction"
                                aria-label="Reset template"
                                className="w-7 h-7 rounded hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-amber-300"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onDelete(tpl)}
                                aria-label="Delete copy"
                                className="w-7 h-7 rounded hover:bg-rose-500/20 flex items-center justify-center text-rose-300"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            );
          })
        )}
      </div>
    </div>
  );
};
