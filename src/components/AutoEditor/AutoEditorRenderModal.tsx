import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import type {
  AutoEditPlan,
  AutoEditorJobStage,
  AutoEditorRenderJobRecord,
} from '../../types/autoEditor.ts';
import { resolveAutoEditorUrl } from '../../services/autoEditor/autoEditorClient.ts';

interface Props {
  open: boolean;
  onClose: () => void;
  plan: AutoEditPlan | null;
  activeJob: AutoEditorRenderJobRecord | null;
  onStartRender: (settings: {
    jobType: 'preview_render' | 'final_render';
    resolution: AutoEditPlan['outputFormat']['resolution'];
    fps: number;
    quality: AutoEditPlan['renderSettings']['quality'];
    codec: AutoEditPlan['outputFormat']['codec'];
    burnCaptions: boolean;
  }) => Promise<void>;
  onCancelJob: (jobId: string) => Promise<void>;
  onRetryJob: (jobId: string) => Promise<void>;
  onOpenInManualEditor: () => Promise<void>;
}

const PIPELINE_STAGES: Array<{ key: AutoEditorJobStage; label: string }> = [
  { key: 'uploading', label: 'Uploading' },
  { key: 'analyzing', label: 'Analyzing' },
  { key: 'creating_plan', label: 'Creating editing plan' },
  { key: 'processing_audio', label: 'Processing audio' },
  { key: 'creating_graphics', label: 'Creating graphics' },
  { key: 'rendering', label: 'Rendering' },
  { key: 'quality_checking', label: 'Quality checking' },
  { key: 'completed', label: 'Completed' },
];

function stageIndex(stage: AutoEditorJobStage): number {
  const idx = PIPELINE_STAGES.findIndex((s) => s.key === stage);
  return idx >= 0 ? idx : stage === 'queued' ? 3 : -1;
}

export const AutoEditorRenderModal: React.FC<Props> = ({
  open,
  onClose,
  plan,
  activeJob,
  onStartRender,
  onCancelJob,
  onRetryJob,
  onOpenInManualEditor,
}) => {
  const [resolution, setResolution] = useState<AutoEditPlan['outputFormat']['resolution']>(
    plan?.outputFormat.resolution || '720p'
  );
  const [fps, setFps] = useState<number>(plan?.outputFormat.fps || 30);
  const [quality, setQuality] = useState<AutoEditPlan['renderSettings']['quality']>(
    plan?.renderSettings.quality || 'standard'
  );
  const [codec, setCodec] = useState<AutoEditPlan['outputFormat']['codec']>(
    plan?.outputFormat.codec || 'h264'
  );
  const [burnCaptions, setBurnCaptions] = useState(plan?.renderSettings.burnCaptions ?? true);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const isRunning = activeJob?.status === 'queued' || activeJob?.status === 'running';
  const curIdx = activeJob ? stageIndex(activeJob.stage) : -1;
  const qr = activeJob?.qualityReport;

  const trigger = async (jobType: 'preview_render' | 'final_render') => {
    setSubmitting(true);
    try {
      await onStartRender({ jobType, resolution, fps, quality, codec, burnCaptions });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-white/15 bg-[#080D18] p-5 shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <h3 className="text-base font-bold text-white">Export &amp; Background Render Pipeline</h3>
            <p className="text-[11px] text-slate-400">
              Real server-side FFmpeg worker with live progress &amp; mandatory post-render quality check.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Settings */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="text-[10px] uppercase text-slate-400">Resolution</label>
            <select
              value={resolution}
              onChange={(e) => setResolution(e.target.value as AutoEditPlan['outputFormat']['resolution'])}
              disabled={isRunning}
              className="mt-1 w-full rounded-xl bg-[#0D1424] border border-white/10 px-2.5 py-2 text-white"
            >
              <option value="480p">480p Fast</option>
              <option value="720p">720p HD</option>
              <option value="1080p">1080p Full HD</option>
              <option value="1440p">1440p 2K</option>
              <option value="4k">4K UHD</option>
            </select>
          </div>
          <div>
            <label className="text-[10px] uppercase text-slate-400">FPS</label>
            <select
              value={fps}
              onChange={(e) => setFps(Number(e.target.value))}
              disabled={isRunning}
              className="mt-1 w-full rounded-xl bg-[#0D1424] border border-white/10 px-2.5 py-2 text-white"
            >
              <option value={24}>24 fps</option>
              <option value={30}>30 fps</option>
              <option value={60}>60 fps</option>
            </select>
          </div>
          <div>
            <label className="text-[10px] uppercase text-slate-400">Quality</label>
            <select
              value={quality}
              onChange={(e) => setQuality(e.target.value as AutoEditPlan['renderSettings']['quality'])}
              disabled={isRunning}
              className="mt-1 w-full rounded-xl bg-[#0D1424] border border-white/10 px-2.5 py-2 text-white"
            >
              <option value="draft">Draft</option>
              <option value="standard">Standard</option>
              <option value="high">High (CRF 18)</option>
            </select>
          </div>
          <div>
            <label className="text-[10px] uppercase text-slate-400">Codec</label>
            <select
              value={codec}
              onChange={(e) => setCodec(e.target.value as AutoEditPlan['outputFormat']['codec'])}
              disabled={isRunning}
              className="mt-1 w-full rounded-xl bg-[#0D1424] border border-white/10 px-2.5 py-2 text-white"
            >
              <option value="h264">H.264 MP4</option>
              <option value="vp9">VP9 WebM</option>
            </select>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={burnCaptions}
            onChange={(e) => setBurnCaptions(e.target.checked)}
            disabled={isRunning}
            className="accent-cyan-400"
          />
          Burn ASS subtitles &amp; Bengali Noto typography into rendered video
        </label>

        {/* Action buttons */}
        {!isRunning && (
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={submitting || !plan}
              onClick={() => void trigger('preview_render')}
              className="flex-1 rounded-xl border border-white/15 bg-white/10 hover:bg-white/15 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              Fast Preview Render (480p)
            </button>
            <button
              type="button"
              disabled={submitting || !plan}
              onClick={() => void trigger('final_render')}
              className="flex-1 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 hover:brightness-110 px-4 py-2.5 text-xs font-bold text-slate-950 disabled:opacity-50"
            >
              Start Final Render ({resolution})
            </button>
          </div>
        )}

        {/* Real 8-stage progress stepper */}
        {activeJob && (
          <div className="rounded-xl border border-white/10 bg-black/35 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-white flex items-center gap-2">
                {activeJob.status === 'running' || activeJob.status === 'queued' ? (
                  <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
                ) : activeJob.status === 'completed' ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-rose-400" />
                )}
                {activeJob.stageLabel}
              </span>
              <span className="font-mono text-cyan-300">{activeJob.progressPct}%</span>
            </div>

            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  activeJob.status === 'failed'
                    ? 'bg-rose-500'
                    : activeJob.status === 'completed'
                      ? 'bg-emerald-400'
                      : 'bg-gradient-to-r from-cyan-400 to-emerald-400'
                }`}
                style={{ width: `${activeJob.progressPct}%` }}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px]">
              {PIPELINE_STAGES.map((st, idx) => {
                const done = activeJob.status === 'completed' || (curIdx > idx && activeJob.status !== 'failed');
                const current = st.key === activeJob.stage && activeJob.status === 'running';
                return (
                  <div
                    key={st.key}
                    className={`rounded-lg px-2 py-1 border ${
                      done
                        ? 'border-emerald-400/30 bg-emerald-500/15 text-emerald-200'
                        : current
                          ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-100'
                          : 'border-white/5 bg-white/[0.02] text-slate-500'
                    }`}
                  >
                    {idx + 1}. {st.label}
                  </div>
                );
              })}
            </div>

            {activeJob.errorMessage && (
              <div className="rounded-lg border border-rose-500/35 bg-rose-950/35 p-2.5 text-[11px] text-rose-200">
                {activeJob.errorMessage}
              </div>
            )}

            {/* Logs */}
            {activeJob.logs.length > 0 && (
              <div className="rounded-lg bg-black/50 border border-white/10 p-2.5 max-h-28 overflow-y-auto font-mono text-[10px] space-y-0.5 text-slate-300">
                {activeJob.logs.slice(-8).map((l, i) => (
                  <div key={i} className={l.level === 'error' ? 'text-rose-300' : l.level === 'warn' ? 'text-amber-300' : ''}>
                    [{l.stage}] {l.message}
                  </div>
                ))}
              </div>
            )}

            {/* Cancel / Retry */}
            <div className="flex flex-wrap gap-2">
              {isRunning && (
                <button
                  type="button"
                  onClick={() => void onCancelJob(activeJob.id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/30 px-3 py-1.5 text-xs text-rose-200"
                >
                  <X className="h-3.5 w-3.5" /> Cancel Render
                </button>
              )}
              {(activeJob.status === 'failed' || activeJob.status === 'cancelled') && (
                <button
                  type="button"
                  onClick={() => void onRetryJob(activeJob.id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/30 px-3 py-1.5 text-xs text-amber-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Retry Job
                </button>
              )}
            </div>
          </div>
        )}

        {/* Quality Report Card */}
        {qr && (
          <div className={`rounded-xl border p-4 space-y-2 ${qr.passed ? 'border-emerald-400/30 bg-emerald-950/20' : 'border-rose-400/30 bg-rose-950/20'}`}>
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <ShieldCheck className={`h-4 w-4 ${qr.passed ? 'text-emerald-400' : 'text-rose-400'}`} />
              Post-Render Quality Validation: {qr.passed ? 'PASSED' : 'FAILED'}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-slate-200">
              <div>Res: <strong className="font-mono">{qr.width}x{qr.height}</strong></div>
              <div>Duration: <strong className="font-mono">{qr.durationSec.toFixed(2)}s</strong></div>
              <div>Size: <strong className="font-mono">{(qr.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB</strong></div>
              <div>A/V Sync: <strong className="font-mono">{qr.audioVideoSyncDeltaSec !== null ? `${qr.audioVideoSyncDeltaSec.toFixed(3)}s` : 'n/a'}</strong></div>
              <div>Video: <strong className="uppercase">{qr.videoCodec || 'n/a'}</strong></div>
              <div>Audio: <strong className="uppercase">{qr.hasAudio ? qr.audioCodec : 'silent'}</strong></div>
              <div>Drift: <strong className="font-mono">{qr.durationDriftSec.toFixed(2)}s</strong></div>
              <div>Black Frames: <strong className="font-mono">{qr.blackFrameRatio !== null ? `${Math.round(qr.blackFrameRatio * 100)}%` : 'n/a'}</strong></div>
            </div>
            {qr.issues.length > 0 && (
              <ul className="list-disc pl-4 text-[11px] text-amber-200">
                {qr.issues.map((iss, i) => <li key={i}>{iss}</li>)}
              </ul>
            )}
          </div>
        )}

        {/* Download & Manual Handoff */}
        {activeJob?.status === 'completed' && activeJob.downloadUrl && (
          <div className="flex flex-wrap gap-2.5 pt-1">
            <a
              href={resolveAutoEditorUrl(activeJob.downloadUrl)}
              download
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 px-4 py-2.5 text-xs font-bold text-slate-950"
            >
              <Download className="h-4 w-4" /> Download Verified Video
            </a>
            <button
              type="button"
              onClick={() => void onOpenInManualEditor()}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-400/35 bg-cyan-500/15 hover:bg-cyan-500/25 px-4 py-2.5 text-xs font-semibold text-cyan-100"
            >
              <ExternalLink className="h-4 w-4" /> Open in Manual Editor
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
