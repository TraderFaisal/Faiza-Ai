import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Crown,
  Eye,
  Heart,
  Layers,
  Lock,
  Sparkles,
  X,
} from 'lucide-react';
import type { PosterFontDef } from '../../types/posterStudio.ts';
import type { NewsCardTemplateRecord } from '../../types/newsCardStudio.ts';
import { TemplatePreviewThumb } from './TemplatePreviewThumb.tsx';

interface TemplateQuickPreviewModalProps {
  template: NewsCardTemplateRecord | null;
  allTemplates: NewsCardTemplateRecord[];
  customFonts: PosterFontDef[];
  isLocked: boolean;
  onClose: () => void;
  onNavigate: (tpl: NewsCardTemplateRecord) => void;
  onUseTemplate: (tpl: NewsCardTemplateRecord, openCompare?: boolean) => void;
  onUnlockClick: (tpl: NewsCardTemplateRecord) => void;
  onToggleFavorite: (tpl: NewsCardTemplateRecord) => void;
  onDuplicate: (tpl: NewsCardTemplateRecord) => void;
}

export const TemplateQuickPreviewModal: React.FC<TemplateQuickPreviewModalProps> = ({
  template,
  allTemplates,
  customFonts,
  isLocked,
  onClose,
  onNavigate,
  onUseTemplate,
  onUnlockClick,
  onToggleFavorite,
  onDuplicate,
}) => {
  const [showRef, setShowRef] = useState(false);

  useEffect(() => {
    setShowRef(false);
  }, [template?.id]);

  useEffect(() => {
    if (!template) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      const idx = allTemplates.findIndex((t) => t.id === template.id);
      if (idx === -1) return;
      if (e.key === 'ArrowRight' && idx < allTemplates.length - 1) {
        onNavigate(allTemplates[idx + 1]);
      } else if (e.key === 'ArrowLeft' && idx > 0) {
        onNavigate(allTemplates[idx - 1]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [template, allTemplates, onClose, onNavigate]);

  if (!template) return null;

  const idx = allTemplates.findIndex((t) => t.id === template.id);
  const prevTpl = idx > 0 ? allTemplates[idx - 1] : null;
  const nextTpl = idx >= 0 && idx < allTemplates.length - 1 ? allTemplates[idx + 1] : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${template.name}`}
      className="fixed inset-0 z-[115] flex items-center justify-center bg-black/85 p-3 sm:p-6 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92dvh] flex flex-col rounded-2xl border border-white/15 bg-[#080d14] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded bg-[#22FF88]/15 border border-[#22FF88]/35 text-[10px] font-mono font-bold text-[#22FF88]">
                {template.refCode} · {template.variantCode}
              </span>
              <span className="px-2 py-0.5 rounded bg-white/10 text-[10px] font-semibold uppercase text-slate-200">
                {template.designDirection}
              </span>
              {isLocked && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-[10px] font-bold text-amber-200">
                  <Lock className="w-3 h-3" />
                  Plan Required
                </span>
              )}
            </div>
            <h3 className="mt-1 text-sm sm:text-base font-bold text-white truncate">
              {template.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="w-9 h-9 rounded-xl border border-white/10 bg-white/5 hover:bg-white/15 flex items-center justify-center text-slate-300 hover:text-white shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main Large Crisp Preview Area */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-8 flex items-center justify-center relative">
            {prevTpl && (
              <button
                type="button"
                onClick={() => onNavigate(prevTpl)}
                aria-label="Previous template"
                className="absolute left-1 sm:left-2 z-10 w-10 h-10 rounded-full bg-black/75 border border-white/20 text-white hover:bg-[#22FF88] hover:text-slate-950 flex items-center justify-center transition-colors shadow-lg"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            <div className="w-full max-w-[440px] rounded-xl overflow-hidden border border-white/15 shadow-[0_20px_60px_rgba(0,0,0,0.65)] bg-black">
              {showRef ? (
                <div
                  className="w-full overflow-hidden bg-black"
                  style={{ aspectRatio: `${template.width} / ${template.height}` }}
                >
                  <img
                    src={template.referenceImageUrl}
                    alt={`${template.refCode} original reference`}
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <TemplatePreviewThumb
                  document={template.document}
                  customFonts={customFonts}
                  eager
                  highQuality
                />
              )}
            </div>

            {nextTpl && (
              <button
                type="button"
                onClick={() => onNavigate(nextTpl)}
                aria-label="Next template"
                className="absolute right-1 sm:right-2 z-10 w-10 h-10 rounded-full bg-black/75 border border-white/20 text-white hover:bg-[#22FF88] hover:text-slate-950 flex items-center justify-center transition-colors shadow-lg"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Info & Action Rail */}
          <div className="md:col-span-4 flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-white/[0.04] p-1 border border-white/10">
              <button
                type="button"
                onClick={() => setShowRef(false)}
                className={`py-2 px-2.5 rounded-lg text-xs font-bold transition-colors ${
                  !showRef ? 'bg-[#22FF88] text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                Editable Card
              </button>
              <button
                type="button"
                onClick={() => setShowRef(true)}
                className={`py-2 px-2.5 rounded-lg text-xs font-bold transition-colors ${
                  showRef ? 'bg-[#22FF88] text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                Original Ref
              </button>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between text-slate-300">
                <span>Dimensions</span>
                <span className="font-mono font-semibold text-white">
                  {template.width} × {template.height}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>Layers</span>
                <span className="font-mono font-semibold text-white inline-flex items-center gap-1">
                  <Layers className="w-3.5 h-3.5 text-[#22FF88]" />
                  {template.document.layers.length}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>Fidelity Score</span>
                <span className="font-mono font-semibold text-emerald-300">
                  {template.fidelity.overallScore}%
                </span>
              </div>
              {template.uniqueness && (
                <div className="flex items-center justify-between text-slate-300">
                  <span>Uniqueness</span>
                  <span className="font-mono font-semibold text-cyan-300">
                    {template.uniqueness.averageUniqueness}% diff
                  </span>
                </div>
              )}
              {template.description && (
                <p className="pt-2 border-t border-white/10 text-[11px] leading-relaxed text-slate-400">
                  {template.description}
                </p>
              )}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onToggleFavorite(template)}
                className="flex-1 h-10 rounded-xl border border-white/15 bg-white/[0.04] hover:bg-white/10 text-xs font-semibold text-slate-100 inline-flex items-center justify-center gap-1.5"
              >
                <Heart
                  className={`w-4 h-4 ${
                    template.isFavorite ? 'fill-rose-400 text-rose-400' : 'text-slate-300'
                  }`}
                />
                {template.isFavorite ? 'Saved' : 'Favorite'}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (isLocked) onUnlockClick(template);
                  else onDuplicate(template);
                }}
                className="flex-1 h-10 rounded-xl border border-white/15 bg-white/[0.04] hover:bg-white/10 text-xs font-semibold text-slate-100 inline-flex items-center justify-center gap-1.5"
              >
                <Copy className="w-4 h-4 text-slate-300" />
                Duplicate
              </button>
            </div>

            {isLocked ? (
              <button
                type="button"
                onClick={() => onUnlockClick(template)}
                className="w-full h-11 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-extrabold text-sm inline-flex items-center justify-center gap-2 hover:brightness-110 transition-all shadow-lg"
              >
                <Crown className="w-4 h-4" />
                Unlock Template (৳29+)
              </button>
            ) : (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    onUseTemplate(template, false);
                    onClose();
                  }}
                  className="w-full h-11 rounded-xl bg-[#22FF88] text-slate-950 font-extrabold text-sm inline-flex items-center justify-center gap-2 hover:brightness-110 transition-all shadow-lg"
                >
                  <Sparkles className="w-4 h-4" />
                  Use This Template
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUseTemplate(template, true);
                    onClose();
                  }}
                  className="w-full h-9 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 inline-flex items-center justify-center gap-1.5"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Open with Reference Diff
                </button>
              </div>
            )}

            {idx >= 0 && (
              <p className="text-center text-[10px] font-mono text-slate-500">
                Template {idx + 1} of {allTemplates.length} · Use ← / → keys
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
