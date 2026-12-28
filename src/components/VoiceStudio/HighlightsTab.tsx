import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Film,
  Loader2,
  Play,
  Save,
  Scissors,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  VoiceStudioAspectRatio,
  VoiceStudioHighlight,
  VoiceStudioHighlightCategory,
} from '../../types/voiceStudio.ts';
import { formatClock } from '../../services/voiceStudioClient.ts';

interface HighlightsTabProps {
  hasTranscript: boolean;
  hasMedia: boolean;
  durationSec: number;
  highlights: VoiceStudioHighlight[];
  detecting: boolean;
  saving: boolean;
  renderingClipId: string | null;
  defaultAspectRatio: VoiceStudioAspectRatio;
  onDetect: () => Promise<void>;
  onSaveHighlights: (next: VoiceStudioHighlight[]) => Promise<void>;
  onSeek: (timeSec: number) => void;
  onRenderHighlightClip: (highlight: VoiceStudioHighlight, aspectRatio: VoiceStudioAspectRatio) => Promise<void>;
}

const CATEGORY_LABELS: Record<VoiceStudioHighlightCategory, string> = {
  important_discussion: 'Important',
  educational: 'Educational',
  motivational: 'Motivational',
  interesting_question: 'Question',
  memorable_quote: 'Quote',
  short_clip: 'Short Clip',
};

export const HighlightsTab: React.FC<HighlightsTabProps> = ({
  hasTranscript,
  hasMedia,
  durationSec,
  highlights,
  detecting,
  saving,
  renderingClipId,
  defaultAspectRatio,
  onDetect,
  onSaveHighlights,
  onSeek,
  onRenderHighlightClip,
}) => {
  const [draft, setDraft] = useState<VoiceStudioHighlight[]>(highlights);
  const [dirty, setDirty] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [clipRatio, setClipRatio] = useState<VoiceStudioAspectRatio>(
    defaultAspectRatio === 'original' ? '9:16' : defaultAspectRatio
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    setDraft(highlights);
    setDirty(false);
  }, [highlights]);

  const filtered = useMemo(() => {
    if (categoryFilter === 'all') return draft;
    return draft.filter((h) => h.category === categoryFilter);
  }, [draft, categoryFilter]);

  const updateItem = (id: string, patch: Partial<VoiceStudioHighlight>) => {
    setDraft((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
    setDirty(true);
  };

  const removeItem = (id: string) => {
    setDraft((prev) => prev.filter((item) => item.id !== id));
    setDirty(true);
  };

  const handleSave = async () => {
    await onSaveHighlights(draft);
    setDirty(false);
  };

  const handleCopyCaption = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1600);
  };

  if (!hasTranscript) {
    return (
      <div className="rounded-xl border border-zinc-800 bg-[#121715] p-8 text-center">
        <p className="text-sm font-medium text-zinc-200">Transcript needed to detect highlights</p>
        <p className="text-xs text-zinc-400 mt-1">
          Transcribe your audio or video first so FAIZA can identify notable moments using real timestamps.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-[#121715] p-3.5">
        <div>
          <p className="text-xs font-semibold text-zinc-100">AI Highlight Clip Detector</p>
          <p className="text-[11px] text-zinc-400 mt-0.5">
            Suggests self-contained editorial moments grounded strictly in your transcript timestamps. Trim times manually and render as captioned MP4.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <select
            value={clipRatio}
            onChange={(e) => setClipRatio(e.target.value as VoiceStudioAspectRatio)}
            className="rounded-lg border border-zinc-800 bg-[#0D1210] px-2.5 py-1.5 text-xs text-zinc-100"
            aria-label="Highlight clip aspect ratio"
          >
            <option value="9:16" className="bg-zinc-900">9:16 Shorts/Reels</option>
            <option value="1:1" className="bg-zinc-900">1:1 Square</option>
            <option value="16:9" className="bg-zinc-900">16:9 Landscape</option>
            <option value="original" className="bg-zinc-900">Original Ratio</option>
          </select>

          {dirty && (
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 text-xs font-semibold hover:bg-emerald-500/20 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Save Edits'}
            </button>
          )}

          <button
            type="button"
            onClick={() => void onDetect()}
            disabled={detecting}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 text-zinc-950 text-xs font-semibold hover:bg-emerald-400 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {detecting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Scanning...
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                {draft.length > 0 ? 'Re-Detect Highlights' : 'Detect Highlights'}
              </>
            )}
          </button>
        </div>
      </div>

      {draft.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`px-2.5 py-1 rounded-md border text-[11px] whitespace-nowrap shrink-0 ${
              categoryFilter === 'all'
                ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                : 'border-zinc-800 bg-[#121715] text-zinc-400'
            }`}
          >
            All ({draft.length})
          </button>
          {Object.entries(CATEGORY_LABELS).map(([key, label]) => {
            const count = draft.filter((d) => d.category === key).length;
            if (count === 0) return null;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setCategoryFilter(key)}
                className={`px-2.5 py-1 rounded-md border text-[11px] whitespace-nowrap shrink-0 ${
                  categoryFilter === key
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                    : 'border-zinc-800 bg-[#121715] text-zinc-400'
                }`}
              >
                {label} ({count})
              </button>
            );
          })}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-800 bg-[#0D1210] p-8 text-center">
          <Scissors className="w-6 h-6 text-zinc-600 mx-auto mb-2" />
          <p className="text-xs text-zinc-400">
            Click Detect Highlights to find notable clip moments from your transcript.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {filtered.map((h) => {
            const clipLen = Math.max(0, Math.round((h.endSec - h.startSec) * 10) / 10);
            const rendering = renderingClipId === h.id;
            return (
              <article
                key={h.id}
                className="rounded-xl border border-zinc-800 bg-[#121715] p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="font-mono text-emerald-400 uppercase tracking-wide">
                        {CATEGORY_LABELS[h.category] || h.category}
                      </span>
                      <span className="font-mono tabular-nums text-zinc-500">
                        {clipLen}s clip
                      </span>
                    </div>
                    <input
                      type="text"
                      value={h.title}
                      onChange={(e) => updateItem(h.id, { title: e.target.value })}
                      className="w-full bg-transparent text-sm font-semibold text-zinc-100 focus:outline-none focus:bg-[#0D1210] focus:px-2 focus:py-0.5 rounded"
                      aria-label="Highlight title"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(h.id)}
                    className="p-1.5 text-zinc-500 hover:text-red-400 shrink-0"
                    title="Remove highlight"
                    aria-label="Remove highlight"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {h.reason && (
                  <p className="text-xs leading-relaxed text-zinc-400">{h.reason}</p>
                )}

                {h.captionSuggestion && (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-zinc-800 bg-[#0D1210] px-3 py-2 text-xs text-zinc-200">
                    <span className="truncate">{h.captionSuggestion}</span>
                    <button
                      type="button"
                      onClick={() => void handleCopyCaption(h.id, h.captionSuggestion)}
                      className="inline-flex items-center gap-1 text-[11px] text-emerald-400 hover:text-emerald-300 shrink-0"
                    >
                      {copiedId === h.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copiedId === h.id ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                )}

                {/* Manual trim controls */}
                <div className="grid grid-cols-2 gap-2 text-[11px] text-zinc-400">
                  <label className="space-y-1">
                    <span>Start ({formatClock(h.startSec)})</span>
                    <input
                      type="number"
                      min={0}
                      max={Math.max(0, h.endSec - 0.5)}
                      step={0.5}
                      value={h.startSec}
                      onChange={(e) =>
                        updateItem(h.id, {
                          startSec: Math.max(0, Math.min(h.endSec - 0.5, Number(e.target.value) || 0)),
                        })
                      }
                      className="w-full rounded border border-zinc-800 bg-[#0D1210] px-2 py-1 font-mono tabular-nums text-zinc-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span>End ({formatClock(h.endSec)})</span>
                    <input
                      type="number"
                      min={h.startSec + 0.5}
                      max={Math.max(h.startSec + 1, durationSec)}
                      step={0.5}
                      value={h.endSec}
                      onChange={(e) =>
                        updateItem(h.id, {
                          endSec: Math.max(
                            h.startSec + 0.5,
                            Math.min(Math.max(h.startSec + 1, durationSec), Number(e.target.value) || h.startSec + 5)
                          ),
                        })
                      }
                      className="w-full rounded border border-zinc-800 bg-[#0D1210] px-2 py-1 font-mono tabular-nums text-zinc-100"
                    />
                  </label>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onSeek(h.startSec)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-700 text-xs text-zinc-200 hover:border-emerald-500/60 hover:text-emerald-300"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Preview
                  </button>
                  <button
                    type="button"
                    disabled={!hasMedia || renderingClipId !== null}
                    onClick={() => void onRenderHighlightClip(h, clipRatio)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 text-zinc-950 text-xs font-semibold hover:bg-emerald-400 disabled:opacity-40 whitespace-nowrap shrink-0"
                  >
                    {rendering ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Rendering...
                      </>
                    ) : (
                      <>
                        <Film className="w-3.5 h-3.5" />
                        Render Clip ({clipRatio})
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
