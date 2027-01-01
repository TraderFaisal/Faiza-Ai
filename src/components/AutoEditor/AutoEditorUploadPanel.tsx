import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Film,
  Loader2,
  RotateCcw,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type {
  AutoEditorAspectRatio,
  AutoEditorCapabilities,
  AutoEditorPlatform,
} from '../../types/autoEditor.ts';

interface Props {
  capabilities: AutoEditorCapabilities | null;
  uploading: boolean;
  uploadPct: number;
  uploadStatusText: string;
  uploadError: string | null;
  hasSourceVideo: boolean;
  sourceFilename: string | null;
  onStartUpload: (file: File, config: {
    title: string;
    description: string;
    targetPlatform: AutoEditorPlatform;
    aspectRatio: AutoEditorAspectRatio;
    stylePreset: string;
    language: string;
    silenceThresholdDb: number;
    silenceMinSec: number;
  }) => void;
  onCancelUpload: () => void;
  onRetryUpload: () => void;
  onAnalyzeNow: () => void;
  isAnalyzing: boolean;
}

const FORMAT_BADGES = ['MP4', 'MOV', 'WebM', 'MKV', 'H.264', 'H.265*'];

export const AutoEditorUploadPanel: React.FC<Props> = ({
  capabilities,
  uploading,
  uploadPct,
  uploadStatusText,
  uploadError,
  hasSourceVideo,
  sourceFilename,
  onStartUpload,
  onCancelUpload,
  onRetryUpload,
  onAnalyzeNow,
  isAnalyzing,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [targetPlatform, setTargetPlatform] = useState<AutoEditorPlatform>('reels');
  const [aspectRatio, setAspectRatio] = useState<AutoEditorAspectRatio>('9:16');
  const [stylePreset, setStylePreset] = useState('viral_reels');
  const [language, setLanguage] = useState('auto');
  const [silenceThresholdDb, setSilenceThresholdDb] = useState(-35);
  const [silenceMinSec, setSilenceMinSec] = useState(0.5);
  const [localError, setLocalError] = useState<string | null>(null);

  const maxMb = Math.round((capabilities?.maxUploadBytes || 500 * 1024 * 1024) / (1024 * 1024));

  const validateAndStage = (file: File | null | undefined) => {
    setLocalError(null);
    if (!file) return;
    const ext = file.name.toLowerCase().slice(file.name.lastIndexOf('.'));
    if (!['.mp4', '.mov', '.webm', '.mkv'].includes(ext)) {
      setLocalError(`Unsupported format "${ext || file.type}". Upload MP4, MOV, WebM, or MKV.`);
      return;
    }
    if (file.size <= 0) {
      setLocalError('Selected file is empty (0 bytes).');
      return;
    }
    if (file.size > (capabilities?.maxUploadBytes || 500 * 1024 * 1024)) {
      setLocalError(`File exceeds ${maxMb} MB limit.`);
      return;
    }
    setSelectedFile(file);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, '').slice(0, 80));
    }
  };

  const handleUploadClick = () => {
    if (!selectedFile) {
      inputRef.current?.click();
      return;
    }
    onStartUpload(selectedFile, {
      title: title.trim() || selectedFile.name.replace(/\.[^.]+$/, ''),
      description: description.trim(),
      targetPlatform,
      aspectRatio,
      stylePreset,
      language,
      silenceThresholdDb,
      silenceMinSec,
    });
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* Dropzone */}
      <div className="xl:col-span-7 flex flex-col gap-4">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            validateAndStage(e.dataTransfer.files?.[0]);
          }}
          onClick={() => !uploading && inputRef.current?.click()}
          className={`relative rounded-2xl border-2 border-dashed p-8 transition-all cursor-pointer flex flex-col items-center justify-center text-center min-h-[260px] ${
            dragging
              ? 'border-cyan-400 bg-cyan-500/10'
              : 'border-white/15 bg-white/[0.025] hover:border-cyan-400/50 hover:bg-white/[0.04]'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".mp4,.mov,.webm,.mkv,video/mp4,video/quicktime,video/webm"
            className="hidden"
            onChange={(e) => {
              validateAndStage(e.target.files?.[0]);
              e.target.value = '';
            }}
          />

          <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-emerald-500/20 border border-cyan-400/30 flex items-center justify-center mb-4">
            <Film className="h-7 w-7 text-cyan-300" />
          </div>

          <h3 className="text-base font-semibold text-white">
            {selectedFile ? selectedFile.name : 'Drop your raw video here'}
          </h3>
          <p className="text-xs text-slate-400 mt-1 max-w-md">
            {selectedFile
              ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB — uploaded in 8 MB resumable chunks (never loaded all into RAM).`
              : `Supports MP4, MOV, WebM & MKV up to ${maxMb} MB. Real container & FFprobe corruption validation on arrival.`}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-1.5 mt-4">
            {FORMAT_BADGES.map((b) => (
              <span
                key={b}
                className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/10 text-slate-300"
              >
                {b}
              </span>
            ))}
          </div>

          {!uploading && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                inputRef.current?.click();
              }}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 px-4 py-2 text-xs font-medium text-white transition"
            >
              <Upload className="h-3.5 w-3.5" />
              {selectedFile ? 'Choose Different File' : 'Browse Video File'}
            </button>
          )}
        </div>

        {/* Upload progress */}
        {(uploading || uploadPct > 0) && (
          <div className="rounded-xl border border-cyan-400/25 bg-cyan-950/20 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-cyan-200 flex items-center gap-2">
                {uploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                )}
                {uploadStatusText || (uploading ? 'Uploading chunks...' : 'Upload verified')}
              </span>
              <span className="font-mono text-cyan-300">{uploadPct}%</span>
            </div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-200"
                style={{ width: `${uploadPct}%` }}
              />
            </div>
            {uploading && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onCancelUpload}
                  className="inline-flex items-center gap-1 text-[11px] text-rose-300 hover:text-rose-200"
                >
                  <X className="h-3 w-3" /> Cancel Upload
                </button>
              </div>
            )}
          </div>
        )}

        {/* Errors */}
        {(localError || uploadError) && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-950/30 p-3.5 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs text-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
              <span>{localError || uploadError}</span>
            </div>
            {uploadError && selectedFile && (
              <button
                type="button"
                onClick={onRetryUpload}
                className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/30 px-2.5 py-1 text-[11px] font-medium text-rose-100"
              >
                <RotateCcw className="h-3 w-3" /> Retry
              </button>
            )}
          </div>
        )}

        {/* Already uploaded banner */}
        {hasSourceVideo && !uploading && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-emerald-100">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>
                Ready for analysis: <strong className="text-white">{sourceFilename}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={onAnalyzeNow}
              disabled={isAnalyzing}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 px-4 py-2 text-xs font-semibold text-slate-950 transition"
            >
              {isAnalyzing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              Run AI Video Analysis
            </button>
          </div>
        )}
      </div>

      {/* Edit Configuration */}
      <div className="xl:col-span-5 rounded-2xl border border-white/10 bg-white/[0.03] p-5 space-y-4">
        <div>
          <h4 className="text-sm font-semibold text-white">Auto Edit Target &amp; Rules</h4>
          <p className="text-[11px] text-slate-400 mt-0.5">
            AI Director builds a structured editing plan strictly from measured signals and real video frames.
          </p>
        </div>

        <div className="space-y-3">
          <div>
            <label className="text-[11px] font-medium text-slate-300">Project Title</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Product Launch Reel"
              className="mt-1 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-cyan-400/60 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-medium text-slate-300">Platform</label>
              <select
                value={targetPlatform}
                onChange={(e) => {
                  const p = e.target.value as AutoEditorPlatform;
                  setTargetPlatform(p);
                  if (p === 'youtube') setAspectRatio('16:9');
                  else if (p === 'reels' || p === 'shorts' || p === 'tiktok') setAspectRatio('9:16');
                }}
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#0B101D] px-3 py-2 text-xs text-white focus:border-cyan-400/60 focus:outline-none"
              >
                <option value="reels">Instagram / FB Reels</option>
                <option value="shorts">YouTube Shorts</option>
                <option value="tiktok">TikTok</option>
                <option value="youtube">YouTube Landscape</option>
                <option value="podcast">Podcast Clip</option>
                <option value="custom">Custom</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-medium text-slate-300">Aspect Ratio</label>
              <select
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value as AutoEditorAspectRatio)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#0B101D] px-3 py-2 text-xs text-white focus:border-cyan-400/60 focus:outline-none"
              >
                <option value="9:16">9:16 Vertical</option>
                <option value="16:9">16:9 Widescreen</option>
                <option value="1:1">1:1 Square</option>
                <option value="4:5">4:5 Feed Portrait</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-medium text-slate-300">Style Preset</label>
              <select
                value={stylePreset}
                onChange={(e) => setStylePreset(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#0B101D] px-3 py-2 text-xs text-white focus:border-cyan-400/60 focus:outline-none"
              >
                <option value="viral_reels">Viral Vivid Reels</option>
                <option value="cinematic">Cinema Teal</option>
                <option value="tech_cyber">Tech Cyber</option>
                <option value="warm_story">Warm Story</option>
                <option value="minimal_clean">Minimal Clean</option>
                <option value="noir">Noir B&amp;W</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-medium text-slate-300">Speech Language</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#0B101D] px-3 py-2 text-xs text-white focus:border-cyan-400/60 focus:outline-none"
              >
                <option value="auto">Auto Detect</option>
                <option value="bn">Bengali (বাংলা)</option>
                <option value="en">English</option>
                <option value="bn-Latn">Banglish</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <div className="flex justify-between text-[11px] text-slate-300">
                <span>Silence Threshold</span>
                <span className="font-mono text-cyan-300">{silenceThresholdDb} dB</span>
              </div>
              <input
                type="range"
                min={-55}
                max={-20}
                value={silenceThresholdDb}
                onChange={(e) => setSilenceThresholdDb(Number(e.target.value))}
                className="mt-1 w-full accent-cyan-400"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px] text-slate-300">
                <span>Min Pause Cut</span>
                <span className="font-mono text-cyan-300">{silenceMinSec.toFixed(2)}s</span>
              </div>
              <input
                type="range"
                min={0.3}
                max={2.0}
                step={0.05}
                value={silenceMinSec}
                onChange={(e) => setSilenceMinSec(Number(e.target.value))}
                className="mt-1 w-full accent-cyan-400"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-medium text-slate-300">Director Instructions (optional)</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g., Fast pacing, punchy hook caption, Bengali highlights..."
              className="mt-1 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-cyan-400/60 focus:outline-none resize-none"
            />
          </div>
        </div>

        <button
          type="button"
          disabled={uploading}
          onClick={handleUploadClick}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 hover:brightness-110 disabled:opacity-50 px-4 py-2.5 text-xs font-bold text-slate-950 transition shadow-lg shadow-cyan-500/20"
        >
          {uploading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Uploading ({uploadPct}%)...
            </>
          ) : (
            <>
              <Upload className="h-4 w-4" />
              {selectedFile ? 'Upload & Validate Video' : 'Select Video & Upload'}
            </>
          )}
        </button>

        {capabilities && (
          <div className="pt-2 border-t border-white/10 flex flex-wrap gap-1.5 text-[10px] text-slate-400">
            <span className={capabilities.ffmpegAvailable ? 'text-emerald-300' : 'text-rose-300'}>
              FFmpeg {capabilities.ffmpegAvailable ? 'Ready' : 'Missing'}
            </span>
            <span>·</span>
            <span className={capabilities.hasBengaliFont ? 'text-emerald-300' : 'text-amber-300'}>
              Bengali Fonts {capabilities.hasBengaliFont ? 'Installed' : 'Fallback'}
            </span>
            <span>·</span>
            <span>Storage: {capabilities.storageBackend === 'gcs' ? 'Cloud' : 'Server Disk'}</span>
            <span>·</span>
            <span>Gemini Vision: {capabilities.aiProvidersConfigured.gemini ? 'Ready' : 'Rule Mode'}</span>
          </div>
        )}
      </div>
    </div>
  );
};
