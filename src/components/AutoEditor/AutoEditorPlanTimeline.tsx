import React, { useEffect, useState } from 'react';
import {
  Film,
  Loader2,
  Music,
  Palette,
  Save,
  Sparkles,
  Subtitles,
  Trash2,
  Type,
  ZoomIn,
} from 'lucide-react';
import type {
  AutoEditPlan,
  AutoEditorAspectRatio,
  AutoEditorAssetRecord,
  AutoEditorColorProfile,
  AutoEditorEditPlanRecord,
  AutoEditorTransition,
} from '../../types/autoEditor.ts';

interface Props {
  planRecord: AutoEditorEditPlanRecord;
  bgmAssets: AutoEditorAssetRecord[];
  onSavePlan: (next: AutoEditPlan) => Promise<void>;
  onUploadBgm: (file: File) => Promise<void>;
  onOpenRender: () => void;
  onRegeneratePlan: (prompt: string) => Promise<void>;
  isBusy: boolean;
}

const COLOR_PROFILES: Array<{ id: AutoEditorColorProfile; label: string }> = [
  { id: 'original', label: 'Original' },
  { id: 'vivid_reels', label: 'Vivid Reels' },
  { id: 'cinema_teal', label: 'Cinema Teal' },
  { id: 'emerald_cyber', label: 'Emerald Cyber' },
  { id: 'warm_golden', label: 'Warm Golden' },
  { id: 'cool_slate', label: 'Cool Slate' },
  { id: 'pastel_soft', label: 'Pastel Soft' },
  { id: 'noir_bw', label: 'Noir B&W' },
];

const TRANSITIONS: AutoEditorTransition[] = ['none', 'fade', 'wipeleft', 'wiperight', 'slideleft', 'slideright', 'circleopen', 'smoothleft'];

export const AutoEditorPlanTimeline: React.FC<Props> = ({
  planRecord,
  bgmAssets,
  onSavePlan,
  onUploadBgm,
  onOpenRender,
  onRegeneratePlan,
  isBusy,
}) => {
  const [draft, setDraft] = useState<AutoEditPlan>(planRecord.plan);
  const [directorPrompt, setDirectorPrompt] = useState(planRecord.prompt || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(planRecord.plan);
  }, [planRecord.id, planRecord.plan]);

  const totalDur = draft.cuts.reduce((acc, c) => acc + c.durationSec, 0);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSavePlan(draft);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Plan header & AI Director prompt */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-white">AI Edit Plan v{planRecord.version}</span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-200 uppercase">
                {planRecord.generatedBy.replace('_', ' ')}
              </span>
              {planRecord.providerUsed && (
                <span className="text-[10px] text-slate-400">via {planRecord.providerUsed}</span>
              )}
            </div>
            <p className="text-[11px] text-slate-300 mt-1">{planRecord.summary}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || isBusy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/15 px-3 py-2 text-xs font-medium text-white disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Save Changes
            </button>
            <button
              type="button"
              onClick={onOpenRender}
              disabled={isBusy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-4 py-2 text-xs font-bold text-slate-950 disabled:opacity-50"
            >
              <Film className="h-3.5 w-3.5" /> Render Video
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            value={directorPrompt}
            onChange={(e) => setDirectorPrompt(e.target.value)}
            placeholder="Ask AI Director to tweak pacing, color, overlays or hook..."
            className="flex-1 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-cyan-400/60 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => void onRegeneratePlan(directorPrompt)}
            disabled={isBusy}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/30 px-3.5 py-2 text-xs font-medium text-cyan-200 disabled:opacity-50 shrink-0"
          >
            <Sparkles className="h-3.5 w-3.5" /> Re-Direct
          </button>
        </div>
      </div>

      {/* Format, Color & Audio quick controls */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5 space-y-2.5">
          <div className="text-[11px] font-semibold text-white flex items-center gap-1.5">
            <Film className="h-3.5 w-3.5 text-cyan-300" /> Format &amp; Framing
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <select
              value={draft.outputFormat.aspectRatio}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  outputFormat: { ...draft.outputFormat, aspectRatio: e.target.value as AutoEditorAspectRatio },
                })
              }
              className="rounded-lg bg-[#0B101D] border border-white/10 px-2 py-1.5 text-white"
            >
              <option value="9:16">9:16 Vertical</option>
              <option value="16:9">16:9 Landscape</option>
              <option value="1:1">1:1 Square</option>
              <option value="4:5">4:5 Feed</option>
            </select>
            <select
              value={draft.composition.cropMode}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  composition: {
                    ...draft.composition,
                    cropMode: e.target.value as AutoEditPlan['composition']['cropMode'],
                  },
                })
              }
              className="rounded-lg bg-[#0B101D] border border-white/10 px-2 py-1.5 text-white"
            >
              <option value="smart_face_center">Smart Face</option>
              <option value="center_fill">Center Fill</option>
              <option value="blur_pad_fit">Blur Pad Fit</option>
            </select>
          </div>
          <div className="text-[10px] text-slate-400">
            Estimated Output: <span className="text-cyan-300 font-mono">{totalDur.toFixed(1)}s</span>
            {draft.timelineTracks.totalRemovedSec > 0 && (
              <span className="text-emerald-300"> ({draft.timelineTracks.totalRemovedSec.toFixed(1)}s silence removed)</span>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5 space-y-2.5">
          <div className="text-[11px] font-semibold text-white flex items-center gap-1.5">
            <Palette className="h-3.5 w-3.5 text-amber-300" /> Color Profile &amp; Ending
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <select
              value={draft.colorProfile}
              onChange={(e) => setDraft({ ...draft, colorProfile: e.target.value as AutoEditorColorProfile })}
              className="rounded-lg bg-[#0B101D] border border-white/10 px-2 py-1.5 text-white"
            >
              {COLOR_PROFILES.map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
            <select
              value={draft.ending.style}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  ending: { ...draft.ending, style: e.target.value as AutoEditPlan['ending']['style'] },
                })
              }
              className="rounded-lg bg-[#0B101D] border border-white/10 px-2 py-1.5 text-white"
            >
              <option value="fade_out">Fade Out</option>
              <option value="freeze_cta">CTA End Card</option>
              <option value="clean_cut">Clean Cut</option>
            </select>
          </div>
          {draft.ending.style === 'freeze_cta' && (
            <input
              value={draft.ending.ctaText}
              onChange={(e) => setDraft({ ...draft, ending: { ...draft.ending, ctaText: e.target.value } })}
              placeholder="CTA text..."
              className="w-full rounded-lg bg-black/30 border border-white/10 px-2 py-1 text-[11px] text-white"
            />
          )}
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5 space-y-2">
          <div className="text-[11px] font-semibold text-white flex items-center gap-1.5">
            <Music className="h-3.5 w-3.5 text-emerald-300" /> Audio Mastering &amp; BGM
          </div>
          <div className="flex flex-wrap gap-3 text-[11px] text-slate-300">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.audio.denoise}
                onChange={(e) => setDraft({ ...draft, audio: { ...draft.audio, denoise: e.target.checked } })}
                className="accent-cyan-400"
              />
              Denoise
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.audio.normalizeLoudness}
                onChange={(e) => setDraft({ ...draft, audio: { ...draft.audio, normalizeLoudness: e.target.checked } })}
                className="accent-cyan-400"
              />
              Loudnorm
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.audio.duckBgmUnderSpeech}
                onChange={(e) => setDraft({ ...draft, audio: { ...draft.audio, duckBgmUnderSpeech: e.target.checked } })}
                className="accent-cyan-400"
              />
              Duck BGM
            </label>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={draft.audio.bgmAssetId || ''}
              onChange={(e) =>
                setDraft({ ...draft, audio: { ...draft.audio, bgmAssetId: e.target.value || null } })
              }
              className="flex-1 rounded-lg bg-[#0B101D] border border-white/10 px-2 py-1 text-[11px] text-white"
            >
              <option value="">No BGM track</option>
              {bgmAssets.map((a) => (
                <option key={a.id} value={a.id}>{a.originalFilename}</option>
              ))}
            </select>
            <label className="cursor-pointer rounded-lg bg-white/10 hover:bg-white/15 px-2 py-1 text-[10px] text-white shrink-0">
              + BGM
              <input
                type="file"
                accept=".mp3,.wav,.m4a,.ogg,.aac"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void onUploadBgm(f);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        </div>
      </div>

      {/* Visual Track Timeline */}
      <div className="rounded-2xl border border-white/10 bg-[#070B14] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-white uppercase tracking-wider">
            Video Segments ({draft.cuts.length})
          </span>
          <span className="text-[10px] text-slate-400 font-mono">Total {totalDur.toFixed(2)}s</span>
        </div>

        {/* Proportional clip bar */}
        <div className="flex gap-1 h-10 w-full rounded-xl bg-black/50 p-1 overflow-x-auto">
          {draft.cuts.map((c, idx) => {
            const pct = totalDur > 0 ? Math.max(8, (c.durationSec / totalDur) * 100) : 100 / draft.cuts.length;
            return (
              <div
                key={c.id}
                style={{ width: `${pct}%` }}
                className={`min-w-[60px] rounded-lg border px-2 flex flex-col justify-center text-[10px] ${
                  c.zoom.enabled
                    ? 'bg-gradient-to-r from-cyan-500/30 to-emerald-500/30 border-cyan-400/50'
                    : 'bg-cyan-500/15 border-cyan-400/25'
                }`}
              >
                <span className="font-semibold text-white truncate">#{idx + 1} · {c.durationSec.toFixed(1)}s</span>
                <span className="text-[9px] text-cyan-200/80 truncate">{c.zoom.enabled ? 'Zoom' : 'Standard'}</span>
              </div>
            );
          })}
        </div>

        {/* Editable cut list */}
        <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
          {draft.cuts.map((c, idx) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/[0.03] border border-white/10 px-3 py-2 text-[11px]">
              <span className="font-mono text-cyan-300">
                #{idx + 1} · {c.sourceStartSec.toFixed(2)}s→{c.sourceEndSec.toFixed(2)}s
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      cuts: draft.cuts.map((item, i) =>
                        i === idx
                          ? {
                              ...item,
                              zoom: {
                                ...item.zoom,
                                enabled: !item.zoom.enabled,
                                startScale: 1.0,
                                endScale: 1.1,
                              },
                            }
                          : item
                      ),
                    })
                  }
                  className={`inline-flex items-center gap-1 rounded px-2 py-0.5 border text-[10px] ${
                    c.zoom.enabled
                      ? 'border-emerald-400/40 bg-emerald-500/20 text-emerald-200'
                      : 'border-white/10 bg-white/5 text-slate-300'
                  }`}
                >
                  <ZoomIn className="h-3 w-3" /> {c.zoom.enabled ? 'Zoom ON' : 'Zoom OFF'}
                </button>
                {idx < draft.cuts.length - 1 && (
                  <select
                    value={c.transitionOut}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        cuts: draft.cuts.map((item, i) =>
                          i === idx
                            ? {
                                ...item,
                                transitionOut: e.target.value as AutoEditorTransition,
                                transitionDurationSec: e.target.value === 'none' ? 0 : 0.25,
                              }
                            : item
                        ),
                      })
                    }
                    className="rounded bg-[#0B101D] border border-white/10 px-1.5 py-0.5 text-[10px] text-white"
                  >
                    {TRANSITIONS.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Captions & Overlays Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/10">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-white flex items-center gap-1.5">
                <Subtitles className="h-3.5 w-3.5 text-cyan-300" /> Captions ({draft.captions.items.length})
              </span>
              <label className="text-[10px] text-slate-300 inline-flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.captions.enabled}
                  onChange={(e) => setDraft({ ...draft, captions: { ...draft.captions, enabled: e.target.checked } })}
                  className="accent-cyan-400"
                />
                Enabled
              </label>
            </div>
            <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
              {draft.captions.items.slice(0, 8).map((item) => (
                <div key={item.id} className="text-[10px] rounded bg-black/30 px-2 py-1 text-slate-200 truncate">
                  <span className="font-mono text-cyan-300 mr-1.5">{item.startSec.toFixed(1)}s</span>
                  {item.text}
                </div>
              ))}
              {draft.captions.items.length === 0 && (
                <div className="text-[10px] text-slate-500">No captions queued.</div>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-white flex items-center gap-1.5">
              <Type className="h-3.5 w-3.5 text-amber-300" /> Kinetic Overlays ({draft.typography.length})
            </div>
            <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
              {draft.typography.map((ov, idx) => (
                <div key={ov.id} className="flex items-center justify-between gap-2 text-[10px] rounded bg-black/30 px-2 py-1">
                  <span className="text-amber-200 truncate">
                    <span className="font-mono text-slate-400 mr-1">{ov.startSec.toFixed(1)}s</span>
                    {ov.text}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({ ...draft, typography: draft.typography.filter((_, i) => i !== idx) })
                    }
                    className="text-slate-500 hover:text-rose-300 shrink-0"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
              {draft.typography.length === 0 && (
                <div className="text-[10px] text-slate-500">No overlays added.</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
