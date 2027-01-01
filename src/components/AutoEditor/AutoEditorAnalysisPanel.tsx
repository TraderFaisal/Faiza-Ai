import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  AudioLines,
  CheckCircle2,
  Eye,
  Info,
  Loader2,
  RefreshCw,
  Save,
  Scissors,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type {
  AutoEditorAnalysis,
  AutoEditorSilenceRange,
  AutoEditorTranscriptSegment,
} from '../../types/autoEditor.ts';

interface Props {
  analysis: AutoEditorAnalysis;
  silenceThresholdDb: number;
  silenceMinSec: number;
  onSaveTranscript: (segments: AutoEditorTranscriptSegment[]) => Promise<void>;
  onUpdateSilences: (ranges: AutoEditorSilenceRange[]) => Promise<void>;
  onRedetectSilences: (noiseDb: number, minSec: number) => Promise<void>;
  onRegeneratePlan: () => Promise<void>;
  isBusy: boolean;
}

export const AutoEditorAnalysisPanel: React.FC<Props> = ({
  analysis,
  silenceThresholdDb,
  silenceMinSec,
  onSaveTranscript,
  onUpdateSilences,
  onRedetectSilences,
  onRegeneratePlan,
  isBusy,
}) => {
  const [segments, setSegments] = useState<AutoEditorTranscriptSegment[]>(analysis.transcript.segments);
  const [silences, setSilences] = useState<AutoEditorSilenceRange[]>(analysis.silenceRanges);
  const [noiseDb, setNoiseDb] = useState(silenceThresholdDb);
  const [minSec, setMinSec] = useState(silenceMinSec);
  const [saving, setSaving] = useState<'none' | 'transcript' | 'silences' | 'redetect'>('none');

  useEffect(() => {
    setSegments(analysis.transcript.segments);
  }, [analysis.transcript.segments]);

  useEffect(() => {
    setSilences(analysis.silenceRanges);
  }, [analysis.silenceRanges]);

  const toggleSilence = (id: string) => {
    setSilences((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const effective = r.userOverride ?? r.suggestedAction;
        return { ...r, userOverride: effective === 'cut' ? 'keep' : 'cut' };
      })
    );
  };

  const handleSaveTranscript = async () => {
    setSaving('transcript');
    try {
      await onSaveTranscript(segments);
    } finally {
      setSaving('none');
    }
  };

  const handleSaveSilences = async () => {
    setSaving('silences');
    try {
      await onUpdateSilences(silences);
    } finally {
      setSaving('none');
    }
  };

  const handleRedetect = async () => {
    setSaving('redetect');
    try {
      await onRedetectSilences(noiseDb, minSec);
    } finally {
      setSaving('none');
    }
  };

  const p = analysis.probe;
  const v = analysis.visual;
  const a = analysis.audioMetrics;

  return (
    <div className="space-y-5">
      {/* Measured Media Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        {[
          { label: 'Resolution', value: `${p.displayWidth}x${p.displayHeight}`, tag: p.orientation },
          { label: 'Duration', value: `${p.durationSec.toFixed(2)}s`, tag: `${p.fps} fps` },
          { label: 'Video Codec', value: (p.videoCodec || 'n/a').toUpperCase(), tag: p.isVariableFrameRate ? 'VFR' : 'CFR' },
          { label: 'Audio Track', value: p.hasAudio ? (p.audioCodec || 'yes').toUpperCase() : 'NO AUDIO', tag: p.audioSampleRate ? `${Math.round(p.audioSampleRate / 1000)}kHz` : 'silent' },
          { label: 'Audio Quality', value: a.qualityRating.replace('_', ' '), tag: `noise: ${a.backgroundNoiseLevel}` },
          { label: 'Scene Changes', value: String(analysis.sceneCuts.length), tag: `${silences.length} pauses` },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] uppercase tracking-wider text-slate-400">{item.label}</span>
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-medium">
                Measured
              </span>
            </div>
            <div className="text-sm font-semibold text-white mt-1 truncate">{item.value}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">{item.tag}</div>
          </div>
        ))}
      </div>

      {/* Honesty / uncertainty notes */}
      {analysis.uncertaintySummary.length > 0 && (
        <div className="rounded-xl border border-amber-400/25 bg-amber-950/20 p-3.5 space-y-1">
          <div className="text-[11px] font-semibold text-amber-200 flex items-center gap-1.5">
            <Info className="h-3.5 w-3.5 text-amber-400" />
            Analysis Confidence &amp; Notes
          </div>
          <ul className="text-[11px] text-amber-100/85 space-y-0.5 list-disc pl-4">
            {analysis.uncertaintySummary.map((note, idx) => (
              <li key={idx}>{note}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Visual Vision Summary */}
        <div className="xl:col-span-5 rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold text-white flex items-center gap-2">
              <Eye className="h-4 w-4 text-cyan-300" /> Visual &amp; Subject Inspection
            </h4>
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                v.status === 'completed'
                  ? 'bg-cyan-500/15 text-cyan-200'
                  : 'bg-slate-500/20 text-slate-300'
              }`}
            >
              {v.status === 'completed' ? `AI Estimate · ${v.framesAnalyzed} frames` : 'Unavailable'}
            </span>
          </div>

          <p className="text-[11px] text-slate-300">{v.note}</p>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-lg bg-black/25 border border-white/10 p-2.5">
              <div className="text-[10px] text-slate-400">Visible People</div>
              <div className="font-semibold text-white mt-0.5 flex items-center gap-1.5">
                <UserCheck className="h-3.5 w-3.5 text-emerald-400" />
                {v.visiblePeopleCount.value === null ? 'Unknown' : v.visiblePeopleCount.value}
                {v.visiblePeopleCount.uncertain && (
                  <span className="text-[9px] text-amber-300">(uncertain)</span>
                )}
              </div>
            </div>
            <div className="rounded-lg bg-black/25 border border-white/10 p-2.5">
              <div className="text-[10px] text-slate-400">Camera Motion</div>
              <div className="font-semibold text-white mt-0.5 capitalize">
                {v.cameraMovement.value}{' '}
                <span className="text-[10px] text-slate-400 font-normal">
                  ({Math.round(v.cameraMovement.confidence * 100)}%)
                </span>
              </div>
            </div>
          </div>

          {v.objects.length > 0 && (
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">Detected Objects</div>
              <div className="flex flex-wrap gap-1.5">
                {v.objects.map((obj, idx) => (
                  <span
                    key={idx}
                    className={`text-[10px] px-2 py-0.5 rounded-md border ${
                      obj.uncertain
                        ? 'border-amber-400/30 bg-amber-500/10 text-amber-200'
                        : 'border-cyan-400/25 bg-cyan-500/10 text-cyan-200'
                    }`}
                  >
                    {obj.label} ({Math.round(obj.confidence * 100)}%)
                  </span>
                ))}
              </div>
            </div>
          )}

          {v.safeTextZones.length > 0 && (
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">Face-Safe Text Zones</div>
              <div className="flex flex-wrap gap-1.5">
                {v.safeTextZones.map((z) => (
                  <span
                    key={z.zone}
                    className="text-[10px] px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-200 border border-emerald-400/25 capitalize"
                  >
                    {z.zone.replace('_', ' ')} ({Math.round(z.score * 100)}%)
                  </span>
                ))}
              </div>
            </div>
          )}

          {v.importantMoments.length > 0 && (
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">Key Visual Moments</div>
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {v.importantMoments.map((m, i) => (
                  <div key={i} className="text-[11px] bg-black/25 rounded-lg px-2.5 py-1.5 flex items-start gap-2">
                    <span className="font-mono text-cyan-300 shrink-0">{m.timeSec.toFixed(1)}s</span>
                    <span className="text-slate-200">{m.description}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Silence Removal Controls */}
        <div className="xl:col-span-7 rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-semibold text-white flex items-center gap-2">
              <Scissors className="h-4 w-4 text-emerald-300" /> Silence &amp; Dead-Air Cut Suggestions ({silences.length})
            </h4>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRedetect}
                disabled={!p.hasAudio || saving === 'redetect' || isBusy}
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/15 px-2.5 py-1 text-[11px] text-white disabled:opacity-50"
              >
                {saving === 'redetect' ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                Re-detect
              </button>
              <button
                type="button"
                onClick={handleSaveSilences}
                disabled={saving === 'silences' || isBusy}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 px-2.5 py-1 text-[11px] text-emerald-200 disabled:opacity-50"
              >
                <Save className="h-3 w-3" /> Save Cuts
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-[11px]">
            <div>
              <div className="flex justify-between text-slate-300">
                <span>Threshold</span>
                <span className="font-mono text-cyan-300">{noiseDb} dB</span>
              </div>
              <input
                type="range"
                min={-55}
                max={-20}
                value={noiseDb}
                onChange={(e) => setNoiseDb(Number(e.target.value))}
                className="w-full accent-cyan-400 mt-1"
              />
            </div>
            <div>
              <div className="flex justify-between text-slate-300">
                <span>Min Silence</span>
                <span className="font-mono text-cyan-300">{minSec.toFixed(2)}s</span>
              </div>
              <input
                type="range"
                min={0.3}
                max={2.0}
                step={0.05}
                value={minSec}
                onChange={(e) => setMinSec(Number(e.target.value))}
                className="w-full accent-cyan-400 mt-1"
              />
            </div>
          </div>

          {silences.length === 0 ? (
            <div className="rounded-xl bg-black/20 border border-white/10 p-4 text-xs text-slate-400 text-center">
              {p.hasAudio
                ? 'No silence pauses crossed the selected threshold. Natural speech pacing preserved.'
                : 'Source video has no audio stream — silence detection skipped.'}
            </div>
          ) : (
            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {silences.map((r) => {
                const action = r.userOverride ?? r.suggestedAction;
                const isCut = action === 'cut';
                return (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-black/25 border border-white/10 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono text-cyan-300 shrink-0">
                        {r.startSec.toFixed(2)}s – {r.endSec.toFixed(2)}s
                      </span>
                      <span className="text-[11px] text-slate-400 shrink-0">({r.durationSec.toFixed(2)}s)</span>
                      <span className="text-[11px] text-slate-300 truncate">{r.reason}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleSilence(r.id)}
                      className={`shrink-0 text-[10px] font-semibold px-2.5 py-1 rounded-md border transition ${
                        isCut
                          ? 'bg-rose-500/20 border-rose-400/40 text-rose-200'
                          : 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                      }`}
                    >
                      {isCut ? 'CUT' : 'KEEP'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Editable Multilingual Transcript */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="text-xs font-semibold text-white flex items-center gap-2">
              <AudioLines className="h-4 w-4 text-cyan-300" /> Editable Transcript
            </h4>
            {analysis.transcript.detectedLanguage && (
              <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-200 uppercase">
                {analysis.transcript.detectedLanguage}
              </span>
            )}
            <span
              className={`text-[10px] px-2 py-0.5 rounded ${
                analysis.transcript.hasWordTimestamps
                  ? 'bg-emerald-500/15 text-emerald-200'
                  : 'bg-white/10 text-slate-300'
              }`}
            >
              {analysis.transcript.hasWordTimestamps ? 'Real Word Timings' : 'Segment Timings Only'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSaveTranscript}
              disabled={saving === 'transcript' || segments.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/15 px-3 py-1.5 text-[11px] font-medium text-white disabled:opacity-50"
            >
              {saving === 'transcript' ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
              Save Edits
            </button>
            <button
              type="button"
              onClick={onRegeneratePlan}
              disabled={isBusy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-400 to-emerald-400 px-3 py-1.5 text-[11px] font-bold text-slate-950 disabled:opacity-50"
            >
              <Sparkles className="h-3 w-3" /> Rebuild AI Plan
            </button>
          </div>
        </div>

        {segments.length === 0 ? (
          <div className="rounded-xl bg-black/20 border border-white/10 p-4 text-xs text-slate-400 flex items-center gap-2">
            {analysis.transcript.status === 'unavailable' ? (
              <>
                <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
                <span>{analysis.transcript.errorMessage || 'Configure an STT API key to transcribe speech automatically.'}</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4 text-slate-400 shrink-0" />
                <span>No spoken segments detected in this video.</span>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {segments.map((seg, idx) => (
              <div key={seg.id} className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-xl bg-black/25 border border-white/10 p-2.5">
                <div className="flex items-center gap-2 shrink-0 text-[10px] font-mono text-cyan-300 w-36">
                  <span>{seg.startSec.toFixed(1)}s–{seg.endSec.toFixed(1)}s</span>
                  <span className="px-1.5 py-0.5 rounded bg-white/10 text-slate-300">{seg.speakerKey}</span>
                </div>
                <input
                  value={seg.text}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSegments((prev) => prev.map((item, i) => (i === idx ? { ...item, text: val } : item)));
                  }}
                  className="flex-1 rounded-lg bg-white/[0.04] border border-white/10 px-2.5 py-1.5 text-xs text-white focus:border-cyan-400/60 focus:outline-none"
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
