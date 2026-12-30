import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Film,
  Loader2,
  Lock,
  Share2,
  X,
} from 'lucide-react';
import { GoldCrownSvg } from '../Billing/GoldTierBadge.tsx';
import type {
  MotionCapabilities,
  MotionExportFormat,
  MotionExportQuality,
  MotionExportResolution,
  MotionProject,
} from '../../types/motionStudio.ts';
import {
  exportCanvasFramePng,
  exportMotionProject,
  type ExportProgressUpdate,
} from '../../services/motionStudio/canvasRenderer.ts';
import { formatBytes } from '../../services/voiceStudioClient.ts';

interface MotionExportModalProps {
  open: boolean;
  onClose: () => void;
  project: MotionProject;
  videoUrl: string | null;
  bgmUrl: string | null;
  capabilities: MotionCapabilities | null;
  previewVideoRef?: React.RefObject<HTMLVideoElement | null>;
  currentTimeSec?: number;
  canHdExport?: boolean;
  can4kExport?: boolean;
  can60Fps?: boolean;
  currentPlanCode?: string;
  onRequestUpgrade?: (featureTitle: string, reason: string, recommendedCode?: string) => void;
}

export const MotionExportModal: React.FC<MotionExportModalProps> = ({
  open,
  onClose,
  project,
  videoUrl,
  bgmUrl,
  capabilities,
  previewVideoRef,
  currentTimeSec = 0,
  canHdExport = true,
  can4kExport = true,
  can60Fps = true,
  currentPlanCode = 'FREE',
  onRequestUpgrade,
}) => {
  const [resolution, setResolution] = useState<MotionExportResolution>(canHdExport ? '1080p' : '720p');
  const [format, setFormat] = useState<MotionExportFormat>(
    capabilities?.mp4TranscodeSupported === false ? 'webm' : 'mp4'
  );
  const [fps, setFps] = useState<24 | 30 | 60>(30);
  const [quality, setQuality] = useState<MotionExportQuality>('standard');
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState<ExportProgressUpdate | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ blob: Blob; filename: string; url: string } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const mp4Ready = capabilities?.mp4TranscodeSupported ?? true;
  const gifReady = capabilities?.gifExportSupported ?? mp4Ready;

  useEffect(() => {
    if (!canHdExport && resolution !== '720p') {
      setResolution('720p');
    } else if (!can4kExport && (resolution === '1440p' || resolution === '4k')) {
      setResolution('1080p');
    }
  }, [canHdExport, can4kExport, resolution]);

  useEffect(() => {
    if (!can60Fps && fps === 60) {
      setFps(30);
    }
  }, [can60Fps, fps]);

  useEffect(() => {
    if (capabilities?.mp4TranscodeSupported === false && (format === 'mp4' || format === 'gif')) {
      setFormat('webm');
    }
  }, [capabilities?.mp4TranscodeSupported, format]);

  useEffect(() => {
    return () => {
      if (result?.url) URL.revokeObjectURL(result.url);
    };
  }, [result?.url]);

  if (!open) return null;

  const handleStartExport = async () => {
    setError(null);
    setResult((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
    setExporting(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      if (format === 'png') {
        setProgress({ phase: 'rendering', pct: 40, label: `Capturing ${resolution.toUpperCase()} PNG frame…` });
        const pngOut = await exportCanvasFramePng({
          project,
          video: previewVideoRef?.current ?? null,
          timeSec: currentTimeSec,
          resolution,
        });
        setProgress({ phase: 'done', pct: 100, label: 'PNG frame ready!' });
        const url = URL.createObjectURL(pngOut.blob);
        setResult({ blob: pngOut.blob, filename: pngOut.filename, url });
      } else {
        const out = await exportMotionProject({
          project,
          videoUrl,
          bgmUrl,
          resolution,
          format,
          fps,
          quality,
          signal: controller.signal,
          onProgress: setProgress,
        });
        const url = URL.createObjectURL(out.blob);
        setResult({ blob: out.blob, filename: out.filename, url });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExporting(false);
      abortRef.current = null;
    }
  };

  const handleCancel = () => {
    if (abortRef.current) {
      abortRef.current.abort();
    } else {
      onClose();
    }
  };

  const handleDownload = () => {
    if (!result) return;
    const a = document.createElement('a');
    a.href = result.url;
    a.download = result.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleShare = async () => {
    if (!result) return;
    try {
      const file = new File([result.blob], result.filename, { type: result.blob.type || 'video/mp4' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: project.title,
          text: 'Created with FAIZA Motion Studio',
        });
      } else {
        handleDownload();
      }
    } catch {
      // User cancelled share sheet
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !exporting) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-white/15 bg-[#090D14] shadow-2xl overflow-hidden text-white">
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-yellow-300/20 bg-gradient-to-r from-[#141008] to-[#0A0F1A] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-yellow-300/35 flex items-center justify-center shrink-0">
              <Film className="w-4 h-4 text-yellow-200" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold truncate">Export Center</h2>
              <p className="text-[11px] text-[#9AA8C7] font-mono tabular-nums">
                {project.aspectRatio} · {Math.round(project.durationSec * 10) / 10}s · {currentPlanCode}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCancel}
            aria-label="Close export modal"
            className="w-10 h-10 flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain p-5 sm:p-6 space-y-5">
          {/* Resolution */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-300">Resolution</label>
              <span className="text-[10px] font-mono text-yellow-200/80">
                Max: {can4kExport ? '4K UHD' : canHdExport ? '1080p HD' : '720p Free'}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
              {(['720p', '1080p', '1440p', '4k'] as MotionExportResolution[]).map((r) => {
                const locked =
                  (r === '1080p' && !canHdExport) ||
                  ((r === '1440p' || r === '4k') && !can4kExport);
                return (
                  <button
                    key={r}
                    type="button"
                    disabled={exporting}
                    onClick={() => {
                      if (locked) {
                        onRequestUpgrade?.(
                          `${r.toUpperCase()} Video Export`,
                          r === '1080p'
                            ? 'Full HD 1080p export unlocks on 1-Day Creator Pass or higher.'
                            : `${r.toUpperCase()} ultra-HD export unlocks on 15-Day Pass, Monthly plans, or higher.`,
                          r === '1080p' ? 'PASS_1D' : 'PASS_15D'
                        );
                        return;
                      }
                      setResolution(r);
                    }}
                    className={`relative py-2.5 min-h-[42px] rounded-xl border text-[11px] sm:text-xs font-semibold uppercase transition cursor-pointer flex items-center justify-center gap-1 ${
                      resolution === r && !locked
                        ? 'border-yellow-300 bg-amber-400/15 text-yellow-100'
                        : locked
                          ? 'border-yellow-300/20 bg-[#120F09] text-amber-200/70 hover:border-yellow-300/50'
                          : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.06]'
                    }`}
                  >
                    {locked && <Lock className="w-3 h-3 text-yellow-300 shrink-0" />}
                    <span>{r === '4k' ? '4K' : r.toUpperCase()}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Format & FPS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-300">Format</label>
              <div className="grid grid-cols-4 gap-1.5">
                {(['mp4', 'webm', 'gif', 'png'] as MotionExportFormat[]).map((f) => {
                  const disabled =
                    exporting ||
                    (f === 'mp4' && !mp4Ready) ||
                    (f === 'gif' && !gifReady);
                  return (
                    <button
                      key={f}
                      type="button"
                      disabled={disabled}
                      onClick={() => setFormat(f)}
                      className={`py-2.5 rounded-xl border text-[11px] font-semibold uppercase transition cursor-pointer disabled:opacity-40 ${
                        format === f
                          ? 'border-cyan-400 bg-cyan-400/15 text-cyan-200'
                          : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.06]'
                      }`}
                    >
                      {f.toUpperCase()}
                    </button>
                  );
                })}
              </div>
              {!mp4Ready && (
                <p className="text-[10px] text-amber-300/90">
                  Server FFmpeg unavailable; WebM & PNG frame enabled.
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-300">Frame Rate</label>
              <div className="grid grid-cols-3 gap-1.5">
                {([24, 30, 60] as Array<24 | 30 | 60>).map((n) => {
                  const locked = n === 60 && !can60Fps;
                  return (
                    <button
                      key={n}
                      type="button"
                      disabled={exporting}
                      onClick={() => {
                        if (locked) {
                          onRequestUpgrade?.(
                            '60 FPS Smooth Export',
                            'Smooth 60 FPS video export unlocks on 1-Day Creator Pass or higher.',
                            'PASS_1D'
                          );
                          return;
                        }
                        setFps(n);
                      }}
                      className={`py-2.5 rounded-xl border text-xs font-mono tabular-nums font-semibold transition cursor-pointer inline-flex items-center justify-center gap-1 ${
                        fps === n && !locked
                          ? 'border-yellow-300 bg-amber-400/15 text-yellow-100'
                          : locked
                            ? 'border-yellow-300/20 bg-[#120F09] text-amber-200/70 hover:border-yellow-300/50'
                            : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.06]'
                      }`}
                    >
                      {locked && <GoldCrownSvg className="w-3 h-3" />}
                      <span>{n}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Quality */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-300">Quality Preset</label>
            <div className="grid grid-cols-3 gap-2">
              {(['draft', 'standard', 'high'] as MotionExportQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={exporting}
                  onClick={() => setQuality(q)}
                  className={`py-2 rounded-xl border text-xs font-semibold capitalize transition cursor-pointer ${
                    quality === q
                      ? 'border-emerald-400 bg-emerald-400/15 text-emerald-200'
                      : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.06]'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {exporting && progress && (
            <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-2 text-emerald-200 font-medium">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  {progress.label}
                </span>
                <span className="font-mono tabular-nums text-emerald-300 font-semibold">
                  {progress.pct}%
                </span>
              </div>
              <div className="h-2 rounded-full bg-black/40 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#00F5A0] to-[#00D9FF] transition-all duration-150"
                  style={{ width: `${progress.pct}%` }}
                />
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          {result && (
            <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">{result.filename}</p>
                  <p className="text-[11px] font-mono tabular-nums text-emerald-200/80">
                    {formatBytes(result.blob.size)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleShare}
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-3 py-2 min-h-[40px] text-xs font-semibold text-white hover:bg-white/[0.12] cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Share
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#00F5A0] to-[#00D9FF] px-3.5 py-2 min-h-[40px] text-xs font-bold text-[#05070B] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Save
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 px-5 sm:px-6 pt-3.5 pb-[calc(1rem+env(safe-area-inset-bottom))] border-t border-white/10 bg-[#070A10] shrink-0">
          <button
            type="button"
            onClick={handleCancel}
            className="px-4 py-2.5 min-h-[44px] rounded-xl border border-white/10 text-xs font-semibold text-slate-300 hover:text-white hover:bg-white/[0.06] cursor-pointer"
          >
            {exporting ? 'Cancel Export' : 'Close'}
          </button>
          {!exporting && (
            <button
              type="button"
              onClick={handleStartExport}
              className="faiza-plan-gold-ribbon inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl text-xs font-bold hover:brightness-105 transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{result ? 'Export Again' : `Export ${format.toUpperCase()}`}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
