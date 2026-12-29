import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Loader2,
  LocateFixed,
  Merge,
  Play,
  Redo2,
  RotateCcw,
  Save,
  Scissors,
  Search,
  Sparkles,
  Undo2,
  Users,
  WrapText,
} from 'lucide-react';
import type {
  VoiceStudioSegment,
  VoiceStudioSpeaker,
  VoiceStudioTranscriptMode,
} from '../../types/voiceStudio.ts';
import { formatClock } from '../../services/voiceStudioClient.ts';

interface TranscriptEditorTabProps {
  segments: VoiceStudioSegment[];
  speakers: VoiceStudioSpeaker[];
  currentTimeSec: number;
  saving: boolean;
  correcting: boolean;
  hasCorrectedTranscript: boolean;
  onSeek: (timeSec: number) => void;
  onSaveSegments: (
    updates: Array<{ id: string; text?: string; speakerKey?: string; startSec?: number; endSec?: number }>
  ) => Promise<void>;
  onRenameSpeakers: (speakers: Array<{ labelKey: string; displayName: string; color?: string }>) => Promise<void>;
  onRestoreOriginal: () => Promise<void>;
  onGenerateCorrection: (applyToEditable: boolean) => Promise<void>;
  onSplitSegment: (segmentId: string) => Promise<void>;
  onMergeSegment: (segmentId: string) => Promise<void>;
}

function wrapLineText(text: string, maxChars = 42): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 2) return text;
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    if (line && `${line} ${w}`.length > maxChars) {
      lines.push(line);
      line = w;
    } else {
      line = line ? `${line} ${w}` : w;
    }
  }
  if (line) lines.push(line);
  return lines.join('\n');
}

export const TranscriptEditorTab: React.FC<TranscriptEditorTabProps> = ({
  segments,
  speakers,
  currentTimeSec,
  saving,
  correcting,
  hasCorrectedTranscript,
  onSeek,
  onSaveSegments,
  onRenameSpeakers,
  onRestoreOriginal,
  onGenerateCorrection,
  onSplitSegment,
  onMergeSegment,
}) => {
  const [viewMode, setViewMode] = useState<VoiceStudioTranscriptMode>('edited');
  const [searchQuery, setSearchQuery] = useState('');
  const [replaceValue, setReplaceValue] = useState('');
  const [showReplace, setShowReplace] = useState(false);
  const [draftEdits, setDraftEdits] = useState<Record<string, Partial<VoiceStudioSegment>>>({});
  const [undoStack, setUndoStack] = useState<Record<string, Partial<VoiceStudioSegment>>[]>([]);
  const [redoStack, setRedoStack] = useState<Record<string, Partial<VoiceStudioSegment>>[]>([]);
  const [speakerDrafts, setSpeakerDrafts] = useState<Record<string, string>>({});
  const [editingTimingId, setEditingTimingId] = useState<string | null>(null);
  const [showWordsId, setShowWordsId] = useState<string | null>(null);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [autoFollow, setAutoFollow] = useState(false);
  const [copiedTranscript, setCopiedTranscript] = useState(false);
  const activeRowRef = useRef<HTMLDivElement | null>(null);
  const lastFollowedIdRef = useRef<string | null>(null);

  const effectiveSegments = useMemo(() => {
    return segments.map((seg) => ({
      ...seg,
      ...(draftEdits[seg.id] || {}),
    }));
  }, [segments, draftEdits]);

  const filteredSegments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return effectiveSegments;
    return effectiveSegments.filter((seg) => {
      const display =
        viewMode === 'original'
          ? seg.originalText
          : viewMode === 'corrected'
            ? seg.correctedText || seg.text
            : seg.text;
      return display.toLowerCase().includes(q);
    });
  }, [effectiveSegments, searchQuery, viewMode]);

  const speakerMap = useMemo(
    () => new Map(speakers.map((s) => [s.labelKey, s])),
    [speakers]
  );

  const activeSegmentId = useMemo(() => {
    const found = effectiveSegments.find(
      (s) => currentTimeSec >= s.startSec && currentTimeSec <= s.endSec
    );
    return found?.id || null;
  }, [effectiveSegments, currentTimeSec]);

  useEffect(() => {
    if (!autoFollow || !activeSegmentId || activeSegmentId === lastFollowedIdRef.current) return;
    lastFollowedIdRef.current = activeSegmentId;
    activeRowRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [autoFollow, activeSegmentId]);

  const handleCopyFullTranscript = async () => {
    const text = effectiveSegments
      .map((seg) => {
        const line =
          viewMode === 'original'
            ? seg.originalText
            : viewMode === 'corrected'
              ? seg.correctedText || seg.text
              : seg.text;
        const speaker = speakerMap.get(seg.speakerKey)?.displayName || seg.speakerKey;
        return `[${formatClock(seg.startSec)}] ${speaker}: ${line}`;
      })
      .join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTranscript(true);
      window.setTimeout(() => setCopiedTranscript(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const pushDraftPatch = (next: Record<string, Partial<VoiceStudioSegment>>) => {
    setUndoStack((prev) => [...prev.slice(-24), draftEdits]);
    setRedoStack([]);
    setDraftEdits(next);
  };

  const updateField = (id: string, patch: Partial<VoiceStudioSegment>) => {
    const next = {
      ...draftEdits,
      [id]: { ...(draftEdits[id] || {}), ...patch },
    };
    pushDraftPatch(next);
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, draftEdits]);
    setUndoStack((u) => u.slice(0, -1));
    setDraftEdits(prev);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, draftEdits]);
    setRedoStack((r) => r.slice(0, -1));
    setDraftEdits(next);
  };

  const handleReplaceAll = () => {
    const q = searchQuery.trim();
    if (!q) return;
    const next = { ...draftEdits };
    let changed = 0;
    for (const seg of effectiveSegments) {
      if (seg.text.includes(q)) {
        next[seg.id] = { ...(next[seg.id] || {}), text: seg.text.split(q).join(replaceValue) };
        changed++;
      }
    }
    if (changed > 0) {
      setViewMode('edited');
      pushDraftPatch(next);
    }
  };

  const handleAutoWrapAll = () => {
    const next = { ...draftEdits };
    let changed = 0;
    for (const seg of effectiveSegments) {
      const wrapped = wrapLineText(seg.text, 42);
      if (wrapped !== seg.text) {
        next[seg.id] = { ...(next[seg.id] || {}), text: wrapped };
        changed++;
      }
    }
    if (changed > 0) {
      setViewMode('edited');
      pushDraftPatch(next);
    }
  };

  const dirtyIds = Object.keys(draftEdits);

  const handleSaveAll = async () => {
    if (dirtyIds.length === 0) return;
    const updates = dirtyIds.map((id) => ({
      id,
      text: draftEdits[id].text,
      speakerKey: draftEdits[id].speakerKey,
      startSec: draftEdits[id].startSec,
      endSec: draftEdits[id].endSec,
    }));
    await onSaveSegments(updates);
    setDraftEdits({});
    setUndoStack([]);
    setRedoStack([]);
  };

  const handleSaveSpeakers = async () => {
    const payload = speakers
      .filter((s) => typeof speakerDrafts[s.labelKey] === 'string' && speakerDrafts[s.labelKey].trim())
      .map((s) => ({
        labelKey: s.labelKey,
        displayName: speakerDrafts[s.labelKey].trim(),
        color: s.color,
      }));
    if (payload.length === 0) return;
    await onRenameSpeakers(payload);
    setSpeakerDrafts({});
  };

  if (segments.length === 0) {
    return (
      <div className="rounded-xl border border-zinc-800 bg-[#121715] p-8 text-center">
        <p className="text-sm font-medium text-zinc-200">No transcript segments yet</p>
        <p className="text-xs text-zinc-400 mt-1.5 max-w-md mx-auto">
          Run transcription first to edit sentences, split/merge captions, inspect word timings, and rename speakers.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Mode Switch + AI Proofreader Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl border border-zinc-800 bg-[#121715] p-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(['edited', 'original', 'corrected'] as VoiceStudioTranscriptMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              disabled={mode === 'corrected' && !hasCorrectedTranscript}
              onClick={() => setViewMode(mode)}
              className={`px-3 py-1.5 rounded-lg border text-xs capitalize transition-colors disabled:opacity-40 whitespace-nowrap shrink-0 ${
                viewMode === mode
                  ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300 font-semibold'
                  : 'border-zinc-800 bg-[#0D1210] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {mode === 'corrected' ? 'AI-Corrected' : mode === 'original' ? 'Original Verbatim' : 'Edited'}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => void onGenerateCorrection(false)}
          disabled={correcting}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 text-xs font-semibold hover:bg-emerald-500/20 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          {correcting ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Proofreading...
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5" />
              {hasCorrectedTranscript ? 'Re-Run AI Correction' : 'Generate AI Correction'}
            </>
          )}
        </button>
      </div>

      {/* Speaker Rename Bar */}
      {speakers.length > 0 && (
        <div className="rounded-xl border border-zinc-800 bg-[#121715] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2 text-xs font-medium text-zinc-200">
              <Users className="w-3.5 h-3.5 text-emerald-400" />
              <span>Speakers ({speakers.length})</span>
            </div>
            {Object.keys(speakerDrafts).length > 0 && (
              <button
                type="button"
                onClick={() => void handleSaveSpeakers()}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500 text-zinc-950 text-xs font-semibold hover:bg-emerald-400 whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <Check className="w-3.5 h-3.5" />
                Save Names
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {speakers.map((sp) => (
              <label
                key={sp.labelKey}
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-800 bg-[#0D1210] px-2.5 py-1.5"
              >
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: sp.color }} />
                <input
                  type="text"
                  value={speakerDrafts[sp.labelKey] ?? sp.displayName}
                  onChange={(e) =>
                    setSpeakerDrafts((prev) => ({ ...prev, [sp.labelKey]: e.target.value }))
                  }
                  className="bg-transparent text-xs text-zinc-100 w-28 focus:outline-none"
                  aria-label={`Rename ${sp.displayName}`}
                />
                <span className="text-[11px] font-mono tabular-nums text-zinc-500">
                  {sp.segmentCount ?? 0}
                </span>
              </label>
            ))}
          </div>
        </div>
      )}

      {/* Search / Replace / Wrap / Undo / Restore / Save Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
          <div className="relative flex-1 min-w-[160px] max-w-full sm:max-w-xs">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search transcript..."
              className="w-full pl-8 pr-3 py-2 sm:py-1.5 rounded-lg border border-zinc-800 bg-[#0D1210] text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500/60"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowReplace((v) => !v)}
            className="px-2.5 py-1.5 rounded-lg border border-zinc-800 bg-[#121715] text-xs text-zinc-300 hover:text-zinc-100 whitespace-nowrap shrink-0"
          >
            Replace
          </button>
          <button
            type="button"
            onClick={handleAutoWrapAll}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-800 bg-[#121715] text-xs text-zinc-300 hover:text-zinc-100 whitespace-nowrap shrink-0"
            title="Auto-wrap long subtitles at ~42 characters per line"
          >
            <WrapText className="w-3.5 h-3.5" />
            Wrap
          </button>
          <button
            type="button"
            onClick={() => setAutoFollow((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs whitespace-nowrap shrink-0 transition-colors ${
              autoFollow
                ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300 font-medium'
                : 'border-zinc-800 bg-[#121715] text-zinc-300 hover:text-zinc-100'
            }`}
            title="Automatically scroll to active line during playback"
          >
            <LocateFixed className="w-3.5 h-3.5" />
            Follow
          </button>
          <button
            type="button"
            onClick={() => void handleCopyFullTranscript()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-800 bg-[#121715] text-xs text-zinc-300 hover:text-zinc-100 whitespace-nowrap shrink-0"
            title="Copy full formatted transcript"
          >
            {copiedTranscript ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            {copiedTranscript ? 'Copied' : 'Copy All'}
          </button>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            className="p-1.5 rounded-lg border border-zinc-800 bg-[#121715] text-zinc-300 hover:text-zinc-100 disabled:opacity-35"
            aria-label="Undo edit"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            className="p-1.5 rounded-lg border border-zinc-800 bg-[#121715] text-zinc-300 hover:text-zinc-100 disabled:opacity-35"
            aria-label="Redo edit"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          {confirmRestore ? (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={async () => {
                  setConfirmRestore(false);
                  setDraftEdits({});
                  setUndoStack([]);
                  setRedoStack([]);
                  await onRestoreOriginal();
                }}
                className="px-2 py-1.5 rounded-lg bg-amber-500 text-zinc-950 text-xs font-semibold whitespace-nowrap shrink-0"
              >
                Confirm Restore
              </button>
              <button
                type="button"
                onClick={() => setConfirmRestore(false)}
                className="px-2 py-1.5 rounded-lg border border-zinc-700 text-xs text-zinc-300 whitespace-nowrap shrink-0"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmRestore(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-800 bg-[#121715] text-xs text-zinc-300 hover:text-amber-300 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restore Original
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleSaveAll()}
            disabled={dirtyIds.length === 0 || saving}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 text-zinc-950 text-xs font-semibold hover:bg-emerald-400 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : dirtyIds.length > 0 ? `Save (${dirtyIds.length})` : 'Saved'}
          </button>
        </div>
      </div>

      {showReplace && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-zinc-800 bg-[#121715] p-2.5">
          <input
            type="text"
            value={replaceValue}
            onChange={(e) => setReplaceValue(e.target.value)}
            placeholder="Replace matched text with..."
            className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-md border border-zinc-800 bg-[#0D1210] text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500/60"
          />
          <button
            type="button"
            onClick={handleReplaceAll}
            disabled={!searchQuery.trim()}
            className="px-3 py-1.5 rounded-md bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-medium hover:bg-emerald-500/25 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            Replace All
          </button>
        </div>
      )}

      {/* Segment List */}
      <div className="divide-y divide-zinc-800/90 rounded-xl border border-zinc-800 bg-[#121715] overflow-hidden">
        {filteredSegments.map((seg, idx) => {
          const isActive = currentTimeSec >= seg.startSec && currentTimeSec <= seg.endSec;
          const isDirty = Boolean(draftEdits[seg.id]);
          const sp = speakerMap.get(seg.speakerKey);
          const showTiming = editingTimingId === seg.id;
          const showWords = showWordsId === seg.id;
          const hasWordTimings = Array.isArray(seg.words) && seg.words.length > 0;
          const wordCount = seg.text.trim().split(/\s+/).filter(Boolean).length;
          const canMerge = idx < filteredSegments.length - 1 && !searchQuery.trim();

          const displayedText =
            viewMode === 'original'
              ? seg.originalText
              : viewMode === 'corrected'
                ? seg.correctedText || seg.text
                : seg.text;

          return (
            <div
              key={seg.id}
              ref={isActive ? activeRowRef : null}
              className={`p-3.5 transition-colors ${
                isActive ? 'bg-emerald-500/[0.08]' : 'hover:bg-white/[0.025]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => onSeek(seg.startSec)}
                    className="inline-flex items-center gap-1 text-[11px] font-mono tabular-nums text-emerald-400 hover:text-emerald-300 whitespace-nowrap shrink-0"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    {formatClock(seg.startSec)} – {formatClock(seg.endSec)}
                  </button>

                  <select
                    value={seg.speakerKey}
                    onChange={(e) => updateField(seg.id, { speakerKey: e.target.value })}
                    className="rounded border border-zinc-800 bg-[#0D1210] px-1.5 py-0.5 text-[11px] font-medium focus:outline-none focus:border-emerald-500/60"
                    style={{ color: sp?.color || '#4ade80' }}
                    aria-label="Speaker assignment"
                  >
                    {speakers.map((opt) => (
                      <option key={opt.labelKey} value={opt.labelKey} className="bg-zinc-900 text-zinc-100">
                        {opt.displayName}
                      </option>
                    ))}
                  </select>

                  {typeof seg.confidence === 'number' && (
                    <span className="text-[11px] font-mono tabular-nums text-zinc-500">
                      {seg.confidence}% conf
                    </span>
                  )}
                  {hasWordTimings && (
                    <button
                      type="button"
                      onClick={() => setShowWordsId(showWords ? null : seg.id)}
                      className="text-[10px] font-mono text-emerald-300 border border-emerald-500/30 bg-emerald-500/10 rounded px-1.5 py-0.5 hover:bg-emerald-500/20"
                    >
                      {seg.words!.length} words
                    </button>
                  )}
                  {isDirty && <span className="text-[11px] text-amber-400 font-medium">Edited</span>}
                </div>

                <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                  <button
                    type="button"
                    disabled={wordCount < 2 || saving}
                    onClick={() => void onSplitSegment(seg.id)}
                    className="inline-flex items-center gap-1 hover:text-zinc-100 disabled:opacity-35"
                    title="Split this caption into two"
                  >
                    <Scissors className="w-3 h-3" />
                    Split
                  </button>
                  {canMerge && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void onMergeSegment(seg.id)}
                      className="inline-flex items-center gap-1 hover:text-zinc-100 disabled:opacity-35"
                      title="Merge with next caption"
                    >
                      <Merge className="w-3 h-3" />
                      Merge
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditingTimingId(showTiming ? null : seg.id)}
                    className="inline-flex items-center gap-1 hover:text-zinc-100"
                  >
                    <Clock className="w-3 h-3" />
                    Timing
                  </button>
                </div>
              </div>

              {showTiming && (
                <div className="flex flex-wrap items-center gap-3 mb-2 text-[11px] text-zinc-400">
                  <label className="inline-flex items-center gap-1.5">
                    Start (s)
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={seg.startSec}
                      onChange={(e) =>
                        updateField(seg.id, { startSec: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="w-20 rounded border border-zinc-700 bg-[#0D1210] px-2 py-0.5 font-mono tabular-nums text-zinc-100"
                    />
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                    End (s)
                    <input
                      type="number"
                      step="0.1"
                      min="0.2"
                      value={seg.endSec}
                      onChange={(e) =>
                        updateField(seg.id, {
                          endSec: Math.max(seg.startSec + 0.2, Number(e.target.value) || 0.2),
                        })
                      }
                      className="w-20 rounded border border-zinc-700 bg-[#0D1210] px-2 py-0.5 font-mono tabular-nums text-zinc-100"
                    />
                  </label>
                </div>
              )}

              {viewMode === 'edited' ? (
                <textarea
                  value={seg.text}
                  rows={Math.max(1, Math.min(5, Math.ceil(seg.text.length / 72)))}
                  onChange={(e) => updateField(seg.id, { text: e.target.value })}
                  onFocus={() => onSeek(seg.startSec)}
                  className="w-full resize-none bg-transparent text-sm leading-relaxed text-zinc-100 focus:outline-none focus:bg-[#0D1210] focus:px-2 focus:py-1 focus:rounded-md transition-colors"
                  style={{ fontFamily: "'Noto Sans Bengali', 'Plus Jakarta Sans', sans-serif" }}
                  aria-label={`Transcript segment ${seg.segmentIndex + 1}`}
                />
              ) : (
                <div className="space-y-1.5">
                  <p
                    className="text-sm leading-relaxed text-zinc-200 whitespace-pre-line"
                    style={{ fontFamily: "'Noto Sans Bengali', 'Plus Jakarta Sans', sans-serif" }}
                  >
                    {displayedText}
                  </p>
                  {viewMode === 'corrected' && seg.correctedText && (
                    <button
                      type="button"
                      onClick={() => {
                        updateField(seg.id, { text: seg.correctedText! });
                        setViewMode('edited');
                      }}
                      className="text-[11px] text-emerald-400 hover:text-emerald-300 font-medium"
                    >
                      Apply to Edited Transcript
                    </button>
                  )}
                </div>
              )}

              {/* Genuine Word-Level Timings Inspector */}
              {showWords && hasWordTimings && (
                <div className="mt-2 flex flex-wrap gap-1.5 pt-2 border-t border-zinc-800/70">
                  {seg.words!.map((w, wi) => {
                    const activeWord = currentTimeSec >= w.startSec && currentTimeSec <= w.endSec;
                    return (
                      <button
                        key={`${w.word}-${wi}`}
                        type="button"
                        onClick={() => onSeek(w.startSec)}
                        className={`px-1.5 py-0.5 rounded text-[11px] font-mono tabular-nums border ${
                          activeWord
                            ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                            : 'border-zinc-800 bg-[#0D1210] text-zinc-400 hover:text-zinc-200'
                        }`}
                        title={`${w.startSec.toFixed(2)}s - ${w.endSec.toFixed(2)}s`}
                      >
                        {w.word} <span className="text-[10px] text-zinc-500">{w.startSec.toFixed(1)}s</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
