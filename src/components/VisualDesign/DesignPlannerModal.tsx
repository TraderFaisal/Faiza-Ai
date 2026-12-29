import React, { useEffect, useState } from 'react';
import { CheckCircle2, Layers, Loader2, Sparkles, Wand2, X } from 'lucide-react';
import {
  BUILT_IN_REFERENCES,
  buildDocumentFromDesignPlan,
  buildLocalDesignPlan,
  getStyleFamilyMeta,
} from '../../services/visualDesign/referenceLibrary.ts';
import {
  generateDesignAssetApi,
  runAiDesignPlannerApi,
} from '../../services/visualDesign/visualDesignClient.ts';
import type { PosterDocument } from '../../types/posterStudio.ts';
import type { DesignPlan, DesignReferenceItem } from '../../types/visualDesign.ts';

interface DesignPlannerModalProps {
  open: boolean;
  mode: 'poster' | 'news-card';
  selectedReferences: DesignReferenceItem[];
  defaultWidth?: number;
  defaultHeight?: number;
  defaultHeadline?: string;
  defaultSupporting?: string;
  onClose: () => void;
  onApplyDocument: (doc: PosterDocument) => void;
}

const CANVAS_PRESETS = [
  { id: '1:1', label: 'Square 1:1', w: 1080, h: 1080 },
  { id: '4:5', label: 'Portrait 4:5', w: 1080, h: 1350 },
  { id: '9:16', label: 'Story 9:16', w: 1080, h: 1920 },
  { id: '16:9', label: 'Wide 16:9', w: 1920, h: 1080 },
];

export const DesignPlannerModal: React.FC<DesignPlannerModalProps> = ({
  open,
  mode,
  selectedReferences,
  defaultWidth = 1080,
  defaultHeight = 1350,
  defaultHeadline = '',
  defaultSupporting = '',
  onClose,
  onApplyDocument,
}) => {
  const [objective, setObjective] = useState(
    mode === 'news-card'
      ? 'Clean high-contrast editorial news card layout'
      : 'High-impact modern Bengali graphic poster'
  );
  const [headline, setHeadline] = useState(defaultHeadline);
  const [supportingText, setSupportingText] = useState(defaultSupporting);
  const [brandLabel, setBrandLabel] = useState('FAIZA STUDIO');
  const [footerText, setFooterText] = useState('');
  const [canvasW, setCanvasW] = useState(defaultWidth);
  const [canvasH, setCanvasH] = useState(defaultHeight);
  const [generateBg, setGenerateBg] = useState(false);
  const [plan, setPlan] = useState<DesignPlan | null>(null);
  const [planSource, setPlanSource] = useState<string>('');
  const [planning, setPlanning] = useState(false);
  const [building, setBuilding] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [statusErr, setStatusErr] = useState(false);

  const refsToUse =
    selectedReferences.length > 0
      ? selectedReferences
      : [mode === 'news-card' ? BUILT_IN_REFERENCES[3] : BUILT_IN_REFERENCES[0]];

  useEffect(() => {
    if (!open) return;
    setHeadline(defaultHeadline);
    setSupportingText(defaultSupporting);
    setCanvasW(defaultWidth);
    setCanvasH(defaultHeight);
    setPlan(null);
    setStatusMsg(null);
    setStatusErr(false);
  }, [open, defaultHeadline, defaultSupporting, defaultWidth, defaultHeight]);

  if (!open) return null;

  const handleGeneratePlan = async () => {
    setPlanning(true);
    setStatusErr(false);
    setStatusMsg('Drafting 10-step design blueprint...');
    try {
      const res = await runAiDesignPlannerApi({
        objective: objective.trim() || 'Modern Bengali graphic poster',
        mode,
        headline: headline.trim(),
        supportingText: supportingText.trim(),
        canvasWidth: canvasW,
        canvasHeight: canvasH,
        selectedReferences: refsToUse.map((r) => ({
          id: r.id,
          title: r.title,
          familyId: r.familyId,
          profile: r.profile,
        })),
      });
      setPlan(res.plan);
      setPlanSource(res.provider === 'gemini' ? `AI (${res.model})` : 'Local Style Engine');
      setStatusMsg('10-step blueprint ready. Review and build editable layers.');
    } catch {
      const localPlan = buildLocalDesignPlan({
        objective: objective.trim() || 'Modern Bengali graphic poster',
        mode,
        headline: headline.trim(),
        supportingText: supportingText.trim(),
        canvasWidth: canvasW,
        canvasHeight: canvasH,
        references: refsToUse,
      });
      setPlan(localPlan);
      setPlanSource('Local Style Engine');
      setStatusMsg('Generated deterministic 10-step blueprint offline.');
    } finally {
      setPlanning(false);
    }
  };

  const handleBuildLayers = async () => {
    const activePlan =
      plan ||
      buildLocalDesignPlan({
        objective: objective.trim() || 'Modern Bengali graphic poster',
        mode,
        headline: headline.trim(),
        supportingText: supportingText.trim(),
        canvasWidth: canvasW,
        canvasHeight: canvasH,
        references: refsToUse,
      });

    setBuilding(true);
    setStatusErr(false);
    let backgroundImageUrl: string | null = null;

    if (generateBg) {
      setStatusMsg('Generating text-free atmospheric background visual...');
      try {
        const asset = await generateDesignAssetApi({
          prompt: activePlan.visualAssetPrompt,
          aspectRatio: activePlan.canvasRatio,
          qualityTier: 'standard',
        });
        backgroundImageUrl = asset.imageDataUrl;
      } catch (err) {
        setStatusErr(true);
        setStatusMsg(
          err instanceof Error
            ? `Background visual skipped (${err.message}). Building with clean gradient instead.`
            : 'Background visual unavailable; using clean gradient.'
        );
      }
    }

    const doc = buildDocumentFromDesignPlan({
      plan: activePlan,
      headline: headline.trim(),
      supportingText: supportingText.trim(),
      brandLabel: brandLabel.trim(),
      footerText: footerText.trim(),
      backgroundImageUrl,
      title: headline.trim().slice(0, 42) || `${mode === 'news-card' ? 'News Card' : 'Poster'} Design`,
    });

    onApplyDocument(doc);
    setBuilding(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[130] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-4xl max-h-[92vh] rounded-2xl border border-white/15 bg-[#080d14] text-slate-100 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-lg bg-[#22FF88]/15 border border-[#22FF88]/40 flex items-center justify-center text-[#22FF88] shrink-0">
              <Sparkles className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white truncate">
                AI Design Planner · 10-Step Blueprint
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                Exact Unicode Bengali layers — never relies on AI-baked headline text
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Design Planner"
            className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-300 hover:bg-white/10 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Left: Brief Form */}
          <div className="space-y-3.5">
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-slate-400">Active Reference Profiles</div>
              <div className="flex flex-wrap gap-2">
                {refsToUse.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center gap-2 pr-2.5 rounded-lg border border-white/10 bg-white/[0.03] overflow-hidden"
                  >
                    {r.imageUrl ? (
                      <img src={r.imageUrl} alt={r.title} className="w-9 h-9 object-cover" />
                    ) : (
                      <div className="w-9 h-9 bg-white/5 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-white truncate max-w-[140px]">
                        {r.title}
                      </div>
                      <div className="text-[10px] text-[#22FF88]">
                        {getStyleFamilyMeta(r.familyId).shortLabel}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-slate-300">Design Objective</span>
              <input
                type="text"
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                placeholder="e.g. Clean marketing campaign poster for new course launch"
                className="w-full h-11 px-3 rounded-lg bg-[#0d141d] border border-white/15 text-xs text-slate-100 focus:outline-none focus:border-[#22FF88]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-slate-300">
                Headline (Exact Bengali / Banglish / English)
              </span>
              <textarea
                rows={2}
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="আপনার মূল শিরোনাম লিখুন..."
                className="w-full p-3 rounded-lg bg-[#0d141d] border border-white/15 text-sm text-white focus:outline-none focus:border-[#22FF88] resize-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-slate-300">
                Supporting Text (Optional)
              </span>
              <input
                type="text"
                value={supportingText}
                onChange={(e) => setSupportingText(e.target.value)}
                placeholder="Short subheadline or details..."
                className="w-full h-11 px-3 rounded-lg bg-[#0d141d] border border-white/15 text-xs text-slate-100 focus:outline-none focus:border-[#22FF88]"
              />
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-slate-300">Brand Label</span>
                <input
                  type="text"
                  value={brandLabel}
                  onChange={(e) => setBrandLabel(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#0d141d] border border-white/15 text-xs text-slate-100 focus:outline-none focus:border-[#22FF88]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-slate-300">Footer / Source</span>
                <input
                  type="text"
                  value={footerText}
                  onChange={(e) => setFooterText(e.target.value)}
                  placeholder="Optional"
                  className="w-full h-10 px-3 rounded-lg bg-[#0d141d] border border-white/15 text-xs text-slate-100 focus:outline-none focus:border-[#22FF88]"
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-medium text-slate-300">Canvas Size</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {CANVAS_PRESETS.map((p) => {
                  const active = canvasW === p.w && canvasH === p.h;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setCanvasW(p.w);
                        setCanvasH(p.h);
                      }}
                      className={`h-11 rounded-lg border text-[11px] font-medium flex flex-col items-center justify-center ${
                        active
                          ? 'border-[#22FF88] bg-[#22FF88]/15 text-[#22FF88]'
                          : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.08]'
                      }`}
                    >
                      <span>{p.id}</span>
                      <span className="text-[9px] opacity-75 tabular-nums">
                        {p.w}×{p.h}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={generateBg}
                onChange={(e) => setGenerateBg(e.target.checked)}
                className="accent-[#22FF88] mt-0.5 w-4 h-4"
              />
              <span>
                Generate text-free AI background artwork (keeps headline as crisp editable Unicode layer)
              </span>
            </label>

            {statusMsg && (
              <p
                className={`text-xs rounded-lg px-3 py-2 border ${
                  statusErr
                    ? 'text-amber-200 bg-amber-500/10 border-amber-500/25'
                    : 'text-[#22FF88] bg-[#22FF88]/10 border-[#22FF88]/25'
                }`}
              >
                {statusMsg}
              </p>
            )}
          </div>

          {/* Right: 10-Step Blueprint Preview */}
          <div className="rounded-xl border border-white/10 bg-[#0c121a] p-3.5 flex flex-col min-h-[300px]">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
              <span className="text-xs font-semibold text-white">10-Step Design Plan</span>
              {planSource && (
                <span className="text-[11px] text-[#22FF88] font-medium">{planSource}</span>
              )}
            </div>

            {!plan ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 py-8 text-slate-400">
                <Wand2 className="w-8 h-8 text-[#22FF88]/70" />
                <p className="text-xs max-w-[260px] leading-relaxed">
                  Tap Generate Plan to preview composition, font pairing, color palette, and layer blueprint before creating your editable canvas.
                </p>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto pt-3 space-y-2.5">
                <div className="flex items-center gap-1.5 flex-wrap pb-2">
                  {[
                    plan.palette.bgPrimary,
                    plan.palette.bgSecondary,
                    plan.palette.accent,
                    plan.palette.accentSecondary,
                    plan.palette.textPrimary,
                  ].map((hex, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-1 px-1.5 py-0.5 rounded border border-white/10 bg-black/30"
                    >
                      <span
                        className="w-3 h-3 rounded-sm border border-white/20"
                        style={{ backgroundColor: hex }}
                      />
                      <span className="text-[10px] font-mono text-slate-300">{hex}</span>
                    </div>
                  ))}
                </div>

                {plan.steps.map((s) => (
                  <div key={s.step} className="flex gap-2.5 text-xs">
                    <span className="w-5 h-5 rounded-md bg-[#22FF88]/15 text-[#22FF88] font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      {s.step}
                    </span>
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-100">{s.label}: </span>
                      <span className="text-slate-300 leading-snug">{s.detail}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="p-3 border-t border-white/10 flex flex-col sm:flex-row gap-2 shrink-0">
          <button
            type="button"
            onClick={handleGeneratePlan}
            disabled={planning || building}
            className="h-11 px-4 rounded-lg border border-[#22FF88]/40 bg-[#22FF88]/10 hover:bg-[#22FF88]/20 text-[#22FF88] text-xs font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {planning ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            {plan ? 'Regenerate 10-Step Plan' : 'Generate 10-Step Plan'}
          </button>
          <button
            type="button"
            onClick={handleBuildLayers}
            disabled={building || planning}
            className="flex-1 h-11 px-4 rounded-lg bg-[#22FF88] hover:bg-[#1be679] text-[#05140c] text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {building ? <Loader2 className="w-4 h-4 animate-spin" /> : <Layers className="w-4 h-4" />}
            Build Editable Layers
          </button>
        </div>
      </div>
    </div>
  );
};
