import React, { useMemo, useState } from 'react';
import { Bookmark, Search, Trash2 } from 'lucide-react';
import type { PosterCategory, PosterFontDef, PosterTemplate } from '../../types/posterStudio.ts';
import {
  getSubCategoriesForCategory,
  POSTER_CATEGORIES,
  POSTER_TEMPLATES,
} from '../../services/posterStudio/templateCatalog.ts';
import { PosterRenderSurface } from './PosterRenderSurface.tsx';

interface TemplateGalleryProps {
  customTemplates: PosterTemplate[];
  customFonts: PosterFontDef[];
  activeTemplateId?: string;
  onSelectTemplate: (template: PosterTemplate) => void;
  onDeleteCustomTemplate: (id: string) => void;
}

const TemplateMiniPreview: React.FC<{
  template: PosterTemplate;
  customFonts: PosterFontDef[];
}> = React.memo(({ template, customFonts }) => {
  const targetW = 148;
  const scale = targetW / template.width;
  const targetH = Math.min(240, Math.round(template.height * scale));
  const adjustedScale = Math.min(scale, targetH / template.height);
  const renderedW = Math.round(template.width * adjustedScale);
  const renderedH = Math.round(template.height * adjustedScale);

  return (
    <div
      className="w-full flex items-center justify-center bg-black/40 rounded-md overflow-hidden"
      style={{ height: `${Math.max(120, Math.min(185, targetH))}px` }}
    >
      <div
        style={{
          width: `${renderedW}px`,
          height: `${renderedH}px`,
          position: 'relative',
          overflow: 'hidden',
          boxShadow: '0 4px 14px rgba(0,0,0,0.45)',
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
          />
        </div>
      </div>
    </div>
  );
});

TemplateMiniPreview.displayName = 'TemplateMiniPreview';

export const TemplateGallery: React.FC<TemplateGalleryProps> = ({
  customTemplates,
  customFonts,
  activeTemplateId,
  onSelectTemplate,
  onDeleteCustomTemplate,
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<PosterCategory | 'All' | 'My Templates'>('All');
  const [subCategory, setSubCategory] = useState<string>('All');
  const [visibleCount, setVisibleCount] = useState(24);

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

    const q = query.trim().toLowerCase();
    return source.filter((tpl) => {
      if (subCategory !== 'All' && tpl.subCategory !== subCategory) return false;
      if (!q) return true;
      return (
        tpl.name.toLowerCase().includes(q) ||
        tpl.category.toLowerCase().includes(q) ||
        tpl.subCategory.toLowerCase().includes(q) ||
        tpl.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    });
  }, [category, customTemplates, query, subCategory]);

  const shown = filtered.slice(0, visibleCount);

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="p-3 border-b border-white/10 space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            Template Library
          </h3>
          <span className="text-[11px] text-slate-400 tabular-nums">
            {filtered.length} editable
          </span>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setVisibleCount(24);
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
            setVisibleCount(24);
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
              setVisibleCount(24);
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
                : 'No templates match your search.'}
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2.5">
              {shown.map((tpl) => {
                const isActive = tpl.id === activeTemplateId;
                return (
                  <div
                    key={tpl.id}
                    className={`group relative rounded-lg border transition-all overflow-hidden bg-white/[0.03] ${
                      isActive
                        ? 'border-rose-500 ring-1 ring-rose-500/40'
                        : 'border-white/10 hover:border-white/25'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectTemplate(tpl)}
                      className="w-full text-left p-1.5 space-y-1.5"
                    >
                      <TemplateMiniPreview template={tpl} customFonts={customFonts} />
                      <div className="px-0.5">
                        <div className="text-[11px] font-medium text-slate-100 truncate">
                          {tpl.name}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {tpl.subCategory} · {tpl.width}×{tpl.height}
                        </div>
                      </div>
                    </button>
                    {tpl.isCustom && (
                      <button
                        type="button"
                        onClick={() => onDeleteCustomTemplate(tpl.id)}
                        aria-label={`Delete custom template ${tpl.name}`}
                        className="absolute top-2 right-2 p-1 rounded bg-black/75 text-rose-400 hover:text-rose-200 opacity-0 group-hover:opacity-100 transition-opacity"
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
                onClick={() => setVisibleCount((c) => c + 24)}
                className="w-full mt-3 h-9 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 transition-colors"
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
