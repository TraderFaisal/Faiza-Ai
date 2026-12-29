import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Columns2,
  Layers,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  SquareSplitHorizontal,
} from 'lucide-react';
import type {
  CompareViewMode,
  FidelityMode,
  FidelityValidationReport,
  NewsCardQueueState,
  RefCode,
  ReferenceDesignProfile,
  TemplateUniquenessReport,
  TemplateVariantCode,
} from '../../types/newsCardStudio.ts';
import { generateDesignAssetApi } from '../../services/visualDesign/visualDesignClient.ts';

interface FidelityComparePanelProps {
  profile: ReferenceDesignProfile | null;
  report: FidelityValidationReport | null;
  activeUniqueness?: TemplateUniquenessReport | null;
  fidelityMode: FidelityMode;
  onFidelityModeChange: (mode: FidelityMode) => void;
  compareMode: CompareViewMode;
  onCompareModeChange: (mode: CompareViewMode) => void;
  overlayOpacity: number;
  onOverlayOpacityChange: (val: number) => void;
  splitPercent: number;
  onSplitPercentChange: (val: number) => void;
  queueState: NewsCardQueueState;
  onRevalidateAll: () => void;
  onRetryReference: (refCode: RefCode) => void;
  onApplyCleanBackground: (dataUrl: string) => void;
  onJumpToRef: (refCode: RefCode) => void;
  onJumpToTemplateId?: (id: string) => void;
}

const COMPARE_OPTIONS: Array<{ id: CompareViewMode; label: string; Icon: React.FC<{ className?: string }> }> = [
  { id: 'edit', label: 'Edit', Icon: Layers },
  { id: 'overlay', label: 'Overlay', Icon: SquareSplitHorizontal },
  { id: 'split', label: 'Split', Icon: Columns2 },
  { id: 'side-by-side', label: 'Side', Icon: Columns2 },
];

const VARIANTS: TemplateVariantCode[] = ['T01', 'T02', 'T03', 'T04', 'T05'];

function pickAspectRatio(ratio: number): '1:1' | '4:5' | '9:16' | '16:9' {
  if (ratio <= 0.65) return '9:16';
  if (ratio <= 0.92) return '4:5';
  if (ratio >= 1.3) return '16:9';
  return '1:1';
}

export const FidelityComparePanel: React.FC<FidelityComparePanelProps> = ({
  profile,
  report,
  activeUniqueness,
  fidelityMode,
  onFidelityModeChange,
  compareMode,
  onCompareModeChange,
  overlayOpacity,
  onOverlayOpacityChange,
  splitPercent,
  onSplitPercentChange,
  queueState,
  onRevalidateAll,
  onRetryReference,
  onApplyCleanBackground,
  onJumpToRef,
  onJumpToTemplateId,
}) => {
  const [generatingBg, setGeneratingBg] = useState(false);
  const [bgError, setBgError] = useState<string | null>(null);

  const totalCompleted = queueState.items.reduce((acc, item) => acc + item.completedCount, 0);
  const totalFailed = queueState.items.reduce((acc, item) => acc + item.failedCount, 0);
  const completedRefs = queueState.items.filter((i) => i.failedCount === 0).length;

  const handleGenerateCleanBg = async () => {
    if (!profile) return;
    setGeneratingBg(true);
    setBgError(null);
    try {
      const prompt = `${profile.aiCleanBgPrompt} Strictly NO text, NO letters, NO words, NO logos, NO watermarks, clean editorial graphic background plate only.`;
      const res = await generateDesignAssetApi({
        prompt,
        aspectRatio: pickAspectRatio(profile.aspectRatio),
        qualityTier: 'standard',
      });
      onApplyCleanBackground(res.imageDataUrl);
    } catch (err) {
      setBgError(err instanceof Error ? err.message : 'Clean background generation failed.');
    } finally {
      setGeneratingBg(false);
    }
  };

  const metricRows = report
    ? [
        ['Layout Similarity', report.breakdown.layoutSimilarity],
        ['Color Similarity', report.breakdown.colorSimilarity],
        ['Typography Placement', report.breakdown.typographyPlacement],
        ['Subject Placement', report.breakdown.subjectPlacement],
        ['Background Structure', report.breakdown.backgroundStructure],
        ['Visual Hierarchy', report.breakdown.visualHierarchy],
      ]
    : [];

  return (
    <div className="h-full min-h-0 overflow-y-auto p-3.5 space-y-4 bg-[#080d14] text-slate-100">
      {/* Strict / Adaptive Mode Switch */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-white flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#22FF88]" />
            Fidelity Mode
          </span>
          {profile && (
            <span className="text-[10px] font-mono text-[#22FF88]">{profile.refCode}</span>
          )}
        </div>
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#0d141d] border border-white/10">
          {(['STRICT', 'ADAPTIVE'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onFidelityModeChange(m)}
              className={`h-8 rounded-md text-[11px] font-bold transition-colors ${
                fidelityMode === m
                  ? 'bg-[#22FF88] text-[#05140c]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {m === 'STRICT' ? 'Strict Match (76+)' : 'Adaptive (60+)'}
            </button>
          ))}
        </div>
      </div>

      {/* Compare Mode Selector */}
      <div className="space-y-2">
        <span className="text-[11px] font-medium text-slate-300">Reference Comparison View</span>
        <div className="grid grid-cols-4 gap-1">
          {COMPARE_OPTIONS.map(({ id, label, Icon }) => {
            const active = compareMode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onCompareModeChange(id)}
                className={`h-9 rounded-lg border text-[10px] font-semibold flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active
                    ? 'border-[#22FF88] bg-[#22FF88]/15 text-[#22FF88]'
                    : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.07]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            );
          })}
        </div>

        {compareMode === 'overlay' && (
          <label className="block space-y-1">
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>Reference Overlay Opacity</span>
              <span className="font-mono text-white">{Math.round(overlayOpacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.1}
              max={0.95}
              step={0.05}
              value={overlayOpacity}
              onChange={(e) => onOverlayOpacityChange(Number(e.target.value))}
              className="w-full accent-[#22FF88]"
            />
          </label>
        )}

        {compareMode === 'split' && (
          <label className="block space-y-1">
            <div className="flex justify-between text-[10px] text-slate-400">
              <span>Split Wipe Position (Ref | Template)</span>
              <span className="font-mono text-white">{splitPercent}%</span>
            </div>
            <input
              type="range"
              min={5}
              max={95}
              step={1}
              value={splitPercent}
              onChange={(e) => onSplitPercentChange(Number(e.target.value))}
              className="w-full accent-[#22FF88]"
            />
          </label>
        )}

        {profile && (
          <div className="rounded-xl border border-white/10 bg-[#0d141d] p-2.5 flex items-center gap-2.5">
            {profile.imageUrl && (
              <img
                src={profile.imageUrl}
                alt={profile.refCode}
                className="w-12 h-14 rounded-lg object-cover border border-white/15 shrink-0"
              />
            )}
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="text-[11px] font-bold text-white truncate">{profile.title}</div>
              <div className="text-[10px] text-slate-400">
                Original {profile.originalWidth}×{profile.originalHeight} → {profile.canvasWidth}×{profile.canvasHeight} ({profile.ratioLabel})
              </div>
              <div className="text-[10px] text-slate-500 truncate">{profile.subtitle}</div>
            </div>
          </div>
        )}
      </div>

      {/* Real-time Quantitative Fidelity Breakdown */}
      {report && (
        <div className="rounded-xl border border-white/10 bg-[#0c131d] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold text-white">Live Fidelity Score</div>
              <div className="text-[10px] text-slate-400">
                {report.passed ? 'Passes validation threshold' : 'Needs fidelity refinement'}
              </div>
            </div>
            <div
              className={`px-2.5 py-1 rounded-lg border text-sm font-mono font-bold ${
                report.passed
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
              }`}
            >
              {report.overallScore}%
            </div>
          </div>

          <div className="space-y-1.5">
            {metricRows.map(([label, val]) => {
              const num = Number(val);
              return (
                <div key={String(label)} className="space-y-0.5">
                  <div className="flex justify-between text-[10px]">
                    <span className="text-slate-300">{label}</span>
                    <span className="font-mono text-white">{num}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        num >= 85 ? 'bg-emerald-400' : num >= 70 ? 'bg-amber-400' : 'bg-rose-400'
                      }`}
                      style={{ width: `${Math.max(0, Math.min(100, num))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Editability Verification */}
          <div className="pt-2 border-t border-white/10 space-y-1">
            <div className="text-[10px] font-semibold text-slate-300 uppercase tracking-wider">
              Editability Checks
            </div>
            <div className="grid grid-cols-2 gap-1 text-[10px]">
              {[
                ['Editable text', report.editability.hasEditableText],
                ['Replaceable photo', report.editability.hasReplaceableImage || !profile?.subject.present],
                ['No baked text bg', report.editability.noBakedTextOverlay],
                ['Clean background', report.editability.notFlattenedReferenceBg],
              ].map(([lbl, ok]) => (
                <div
                  key={String(lbl)}
                  className={`flex items-center gap-1 px-2 py-1 rounded bg-white/[0.03] ${
                    ok ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {ok ? (
                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                  )}
                  <span className="truncate">{lbl}</span>
                </div>
              ))}
            </div>
            <div className="text-[10px] text-slate-500">
              {report.editability.totalLayers} layers · {report.editability.textLayerCount} text ·{' '}
              {report.editability.imageLayerCount} image slots
            </div>
          </div>

          {report.issues.length > 0 && (
            <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-2 space-y-1">
              {report.issues.map((issue, idx) => (
                <p key={idx} className="text-[10px] text-amber-200 leading-snug">
                  • {issue}
                </p>
              ))}
            </div>
          )}
        </div>
      )}

      {/* V3 Sibling Design Uniqueness Matrix */}
      {activeUniqueness && (
        <div className="rounded-xl border border-white/10 bg-[#0c131d] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold text-white">Sibling Uniqueness Matrix</div>
              <div className="text-[10px] text-slate-400">
                Min {activeUniqueness.minChangedDimensions}/6 design dimensions changed vs siblings
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded-md border text-xs font-mono font-bold ${
                activeUniqueness.passed
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
              }`}
            >
              {activeUniqueness.averageUniqueness}%
            </span>
          </div>

          <div className="space-y-1.5">
            {activeUniqueness.siblingComparisons.map((cmp) => (
              <button
                key={cmp.siblingId}
                type="button"
                onClick={() => onJumpToTemplateId?.(cmp.siblingId)}
                className="w-full text-left rounded-lg border border-white/10 bg-[#080d14] hover:border-[#22FF88]/40 p-2 space-y-1 transition-colors"
              >
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-mono font-bold text-slate-100">
                    vs {cmp.siblingVariant}{' '}
                    <span className="text-slate-400 font-sans capitalize">({cmp.siblingDirection})</span>
                  </span>
                  <span
                    className={`font-mono font-bold ${
                      cmp.passed ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {cmp.changedDimensions}/6 dims · {cmp.uniquenessScore}%
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${cmp.passed ? 'bg-[#22FF88]' : 'bg-rose-400'}`}
                    style={{ width: `${cmp.uniquenessScore}%` }}
                  />
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Optional AI Clean Background Reconstruction */}
      {profile && (
        <div className="rounded-xl border border-[#22FF88]/25 bg-[#22FF88]/[0.05] p-3 space-y-2">
          <div className="text-[11px] font-bold text-white flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#22FF88]" />
            Clean AI Background Plate
          </div>
          <p className="text-[10px] text-slate-300 leading-snug">
            Generate a strictly text-free background inspired by {profile.refCode} while keeping all Bengali text and photo layers 100% editable.
          </p>
          <button
            type="button"
            disabled={generatingBg}
            onClick={handleGenerateCleanBg}
            className="w-full h-9 rounded-lg bg-[#22FF88] hover:bg-[#1be679] disabled:opacity-50 text-[#05140c] text-xs font-bold flex items-center justify-center gap-1.5"
          >
            {generatingBg ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Generating plate...
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                Generate Text-Free Background
              </>
            )}
          </button>
          {bgError && <p className="text-[10px] text-rose-300">{bgError}</p>}
        </div>
      )}

      {/* Persistent 20-Reference / 100-Template Queue */}
      <div className="space-y-2 pt-2 border-t border-white/10">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold text-white">Reconstruction Queue</div>
            <div className="text-[10px] text-slate-400">
              {completedRefs}/20 refs · {totalCompleted}/100 passed
              {totalFailed > 0 ? ` · ${totalFailed} failed` : ''}
            </div>
          </div>
          <button
            type="button"
            onClick={onRevalidateAll}
            className="h-8 px-2.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-[10px] font-semibold text-slate-200 flex items-center gap-1 shrink-0"
          >
            <RefreshCw className="w-3 h-3" />
            Revalidate
          </button>
        </div>

        <div className="space-y-1.5">
          {queueState.items.map((item) => {
            const hasFail = item.failedCount > 0;
            return (
              <div
                key={item.refCode}
                className="rounded-lg border border-white/10 bg-[#0d141d] p-2 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onJumpToRef(item.refCode)}
                    className="flex items-center gap-1.5 min-w-0 text-left hover:opacity-85"
                  >
                    <span className="text-[10px] font-mono font-bold text-[#22FF88] shrink-0">
                      {item.refCode}
                    </span>
                    <span className="text-[10px] font-medium text-white truncate">{item.title}</span>
                  </button>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`text-[10px] font-mono font-bold ${
                        hasFail ? 'text-rose-300' : 'text-emerald-300'
                      }`}
                    >
                      {item.uniquenessAverage !== undefined ? `U${item.uniquenessAverage}%` : `${item.fidelityAverage}%`}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRetryReference(item.refCode)}
                      title={`Revalidate ${item.refCode}`}
                      aria-label={`Retry ${item.refCode}`}
                      className="w-6 h-6 rounded border border-white/10 bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-300"
                    >
                      <RefreshCw className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1">
                    {VARIANTS.map((v) => {
                      const st = item.templateStatuses[v];
                      return (
                        <span
                          key={v}
                          className={`px-1 py-0.5 rounded text-[8px] font-mono font-bold ${
                            st === 'completed'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : st === 'failed'
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-white/10 text-slate-400'
                          }`}
                        >
                          {v}
                        </span>
                      );
                    })}
                  </div>
                  <span className="text-[9px] text-slate-500">
                    {item.completedCount}/5{item.retryCount > 0 ? ` · r${item.retryCount}` : ''}
                  </span>
                </div>
                {item.lastError && (
                  <p className="text-[9px] text-rose-300 leading-snug">{item.lastError}</p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
