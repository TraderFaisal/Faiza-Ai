import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Download,
  FileAudio,
  FileVideo,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Info,
  Loader2,
  Music,
  RotateCcw,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type {
  AutoEditPlan,
  AutoEditorAspectRatio,
  AutoEditorAssetRecord,
  AutoEditorCapabilities,
  AutoEditorPlatform,
  AutoEditorProjectDetail,
} from '../../types/autoEditor.ts';
import { resolveAutoEditorUrl } from '../../services/autoEditor/autoEditorClient.ts';
import { formatFileSize, formatTimecode } from './studioTypes.ts';

type MediaTab = 'upload' | 'library' | 'info' | 'audio' | 'generated';

interface AutoEditorMediaPanelProps {
  project: AutoEditorProjectDetail | null;
  plan: AutoEditPlan | null;
  capabilities: AutoEditorCapabilities | null;
  uploading: boolean;
  uploadPct: number;
  uploadStatusText: string;
  uploadError: string | null;
  isAnalyzing: boolean;
  onStartUpload: (
    file: File,
    config: {
      title: string;
      description: string;
      targetPlatform: AutoEditorPlatform;
      aspectRatio: AutoEditorAspectRatio;
      stylePreset: string;
      language: string;
      silenceThresholdDb: number;
      silenceMinSec: number;
    }
  ) => void;
  onCancelUpload: () => void;
  onRetryUpload: () => void;
  onAnalyzeNow: () => void;
  onUploadBgm: (file: File) => Promise<void>;
  onSelectBgm: (assetId: string | null) => void;
  onOpenAnalysis: () => void;
}

export const AutoEditorMediaPanel: React.FC<AutoEditorMediaPanelProps> = ({
  project,
  plan,
  capabilities,
  uploading,
  uploadPct,
  uploadStatusText,
  uploadError,
  isAnalyzing,
  onStartUpload,
  onCancelUpload,
  onRetryUpload,
  onAnalyzeNow,
  onUploadBgm,
  onSelectBgm,
  onOpenAnalysis,
}) => {
  const [subTab, setSubTab] = useState<MediaTab>(project?.sourceAssetId ? 'library' : 'upload');
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [title, setTitle] = useState(project?.title || '');
  const [platform, setPlatform] = useState<AutoEditorPlatform>(project?.targetPlatform || 'reels');
  const [aspectRatio, setAspectRatio] = useState<AutoEditorAspectRatio>(project?.aspectRatio || '9:16');
  const [language, setLanguage] = useState(project?.language || 'auto');
  const [bgmUploading, setBgmUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const bgmRef = useRef<HTMLInputElement>(null);

  const maxMb = Math.round((capabilities?.maxUploadBytes || 500 * 1024 * 1024) / (1024 * 1024));

  const handleFile = (file: File | null | undefined) => {
    setLocalError(null);
    if (!file) return;
    const ext = file.name.toLowerCase().slice(file.name.lastIndexOf('.'));
    if (!['.mp4', '.mov', '.webm', '.mkv'].includes(ext)) {
      setLocalError(`Unsupported format "${ext || file.type}". Use MP4, MOV, WebM, or MKV.`);
      return;
    }
    if (file.size <= 0) {
      setLocalError('Selected file is empty.');
      return;
    }
    if (file.size > (capabilities?.maxUploadBytes || 500 * 1024 * 1024)) {
      setLocalError(`File exceeds ${maxMb} MB limit.`);
      return;
    }
    const nextTitle = title.trim() || file.name.replace(/\.[^.]+$/, '').slice(0, 80);
    setTitle(nextTitle);
    onStartUpload(file, {
      title: nextTitle,
      description: project?.description || '',
      targetPlatform: platform,
      aspectRatio,
      stylePreset: project?.stylePreset || 'viral_reels',
      language,
      silenceThresholdDb: project?.silenceThresholdDb ?? -35,
      silenceMinSec: project?.silenceMinSec ?? 0.5,
    });
  };

  const assets = project?.assets || [];
  const sourceAssets = assets.filter((a) => a.kind === 'source_video' || a.kind === 'proxy_video' || a.kind === 'image_overlay' || a.kind === 'logo');
  const audioAssets = assets.filter((a) => a.kind === 'bgm' || a.kind === 'sfx');
  const generatedAssets = assets.filter((a) => a.kind === 'rendered_output' || a.kind === 'thumbnail' || a.kind === 'proxy_video');
  const probe = project?.latestAnalysis?.probe || assets.find((a) => a.kind === 'source_video')?.probe || null;

  const renderAssetRow = (asset: AutoEditorAssetRecord) => {
    const isSelectedBgm = plan?.audio.bgmAssetId === asset.id;
    const Icon =
      asset.kind === 'bgm' || asset.kind === 'sfx'
        ? FileAudio
        : asset.kind === 'image_overlay' || asset.kind === 'logo' || asset.kind === 'thumbnail'
          ? ImageIcon
          : FileVideo;
    return (
      <div
        key={asset.id}
        className="flex items-center justify-between gap-2 border-b border-white/[0.06] py-2.5 text-xs hover:bg-white/[0.025] px-1 rounded transition-colors"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-8 w-8 rounded-md bg-white/[0.05] border border-white/[0.08] flex items-center justify-center shrink-0 text-slate-300">
            <Icon className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0">
            <div className="text-slate-100 font-medium truncate" title={asset.originalFilename}>
              {asset.originalFilename}
            </div>
            <div className="text-[10px] text-slate-400 font-mono tabular-nums truncate">
              {asset.kind.replace('_', ' ')} · {formatFileSize(asset.sizeBytes)}
              {asset.probe?.durationSec ? ` · ${formatTimecode(asset.probe.durationSec)}` : ''}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {asset.kind === 'bgm' && (
            <button
              type="button"
              onClick={() => onSelectBgm(isSelectedBgm ? null : asset.id)}
              className={`h-7 px-2 rounded text-[10px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${
                isSelectedBgm
                  ? 'bg-cyan-400/20 text-cyan-200 border border-cyan-400/40'
                  : 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.1] border border-white/[0.08]'
              }`}
              aria-label={isSelectedBgm ? `Remove ${asset.originalFilename} as BGM` : `Use ${asset.originalFilename} as BGM`}
            >
              {isSelectedBgm ? <span className="inline-flex items-center gap-1"><Check className="h-3 w-3" /> Active</span> : 'Use'}
            </button>
          )}
          {asset.kind === 'rendered_output' && (
            <a
              href={resolveAutoEditorUrl(asset.streamUrl)}
              download={asset.originalFilename}
              className="h-7 w-7 rounded flex items-center justify-center text-slate-300 hover:text-cyan-200 hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
              aria-label={`Download ${asset.originalFilename}`}
            >
              <Download className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#080C16]">
      {/* Sub-navigation tabs */}
      <div
        role="tablist"
        aria-label="Media panel sections"
        className="shrink-0 flex items-center gap-1 border-b border-white/[0.08] px-2 pt-2 overflow-x-auto no-scrollbar"
      >
        {(
          [
            { id: 'upload', label: 'Upload', icon: Upload },
            { id: 'library', label: 'Media', icon: FolderOpen },
            { id: 'info', label: 'Info', icon: Info },
            { id: 'audio', label: 'Audio', icon: Music },
            { id: 'generated', label: 'Assets', icon: Film },
          ] as Array<{ id: MediaTab; label: string; icon: React.FC<{ className?: string }> }>
        ).map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(t.id)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 pb-2 pt-1.5 text-[11px] font-medium whitespace-nowrap border-b-2 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${
                active
                  ? 'border-cyan-400 text-cyan-200'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Scrollable body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
        {subTab === 'upload' && (
          <div className="space-y-3">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                handleFile(e.dataTransfer.files?.[0]);
              }}
              onClick={() => !uploading && fileRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !uploading) {
                  e.preventDefault();
                  fileRef.current?.click();
                }
              }}
              aria-label="Drop or select video file to upload"
              className={`rounded-lg border border-dashed p-5 text-center cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${
                dragging
                  ? 'border-cyan-400 bg-cyan-500/10'
                  : 'border-white/[0.16] bg-white/[0.02] hover:border-cyan-400/50 hover:bg-white/[0.04]'
              }`}
            >
              <input
                ref={fileRef}
                type="file"
                accept=".mp4,.mov,.webm,.mkv,video/mp4,video/quicktime,video/webm"
                className="hidden"
                onChange={(e) => {
                  handleFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <Upload className="h-6 w-6 text-cyan-300 mx-auto mb-2" />
              <div className="text-xs font-medium text-slate-100">Drop raw video or browse</div>
              <div className="text-[10px] text-slate-400 mt-1 font-mono tabular-nums">
                MP4 · MOV · WebM · MKV · max {maxMb} MB
              </div>
            </div>

            <div className="space-y-2 text-[11px]">
              <label className="block">
                <span className="text-slate-400 block mb-1">Project name</span>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Untitled edit"
                  className="w-full h-9 rounded-md border border-white/[0.1] bg-[#05070B] px-2.5 text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-400/60 focus:outline-none"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-slate-400 block mb-1">Platform</span>
                  <select
                    value={platform}
                    onChange={(e) => {
                      const p = e.target.value as AutoEditorPlatform;
                      setPlatform(p);
                      if (p === 'youtube') setAspectRatio('16:9');
                      else if (p === 'reels' || p === 'shorts' || p === 'tiktok') setAspectRatio('9:16');
                    }}
                    className="w-full h-9 rounded-md border border-white/[0.1] bg-[#05070B] px-2 text-xs text-slate-100 focus:border-cyan-400/60 focus:outline-none"
                  >
                    <option value="reels">Reels</option>
                    <option value="shorts">Shorts</option>
                    <option value="tiktok">TikTok</option>
                    <option value="youtube">YouTube</option>
                    <option value="podcast">Podcast</option>
                    <option value="custom">Custom</option>
                  </select>
                </label>
                <label className="block">
                  <span className="text-slate-400 block mb-1">Aspect</span>
                  <select
                    value={aspectRatio}
                    onChange={(e) => setAspectRatio(e.target.value as AutoEditorAspectRatio)}
                    className="w-full h-9 rounded-md border border-white/[0.1] bg-[#05070B] px-2 text-xs text-slate-100 focus:border-cyan-400/60 focus:outline-none"
                  >
                    <option value="9:16">9:16</option>
                    <option value="16:9">16:9</option>
                    <option value="1:1">1:1</option>
                    <option value="4:5">4:5</option>
                  </select>
                </label>
              </div>
              <label className="block">
                <span className="text-slate-400 block mb-1">Speech language</span>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full h-9 rounded-md border border-white/[0.1] bg-[#05070B] px-2 text-xs text-slate-100 focus:border-cyan-400/60 focus:outline-none"
                >
                  <option value="auto">Auto detect</option>
                  <option value="bn">Bengali (বাংলা)</option>
                  <option value="en">English</option>
                  <option value="bn-Latn">Banglish</option>
                </select>
              </label>
            </div>

            {(uploading || uploadPct > 0) && (
              <div className="border-t border-white/[0.08] pt-3 space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-slate-200 truncate flex items-center gap-1.5">
                    {uploading && <Loader2 className="h-3 w-3 animate-spin text-cyan-400 shrink-0" />}
                    {uploadStatusText || (uploading ? 'Uploading chunks…' : 'Upload verified')}
                  </span>
                  <span className="font-mono tabular-nums text-cyan-300 shrink-0">{uploadPct}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                  <div className="h-full bg-cyan-400 transition-all duration-150" style={{ width: `${uploadPct}%` }} />
                </div>
                {uploading && (
                  <button
                    type="button"
                    onClick={onCancelUpload}
                    className="inline-flex items-center gap-1 text-[11px] text-rose-300 hover:text-rose-200"
                  >
                    <X className="h-3 w-3" /> Cancel upload
                  </button>
                )}
              </div>
            )}

            {(localError || uploadError) && (
              <div className="rounded-md border border-rose-500/35 bg-rose-950/30 p-2.5 text-[11px] text-rose-200 space-y-2">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-3.5 w-3.5 text-rose-400 shrink-0 mt-0.5" />
                  <span>{localError || uploadError}</span>
                </div>
                {uploadError && (
                  <button
                    type="button"
                    onClick={onRetryUpload}
                    className="inline-flex items-center gap-1 rounded border border-rose-400/35 bg-rose-500/15 px-2 py-1 text-[10px] font-medium text-rose-100 hover:bg-rose-500/25"
                  >
                    <RotateCcw className="h-3 w-3" /> Retry upload
                  </button>
                )}
              </div>
            )}

            {project?.sourceAssetId && !uploading && (
              <div className="border-t border-white/[0.08] pt-3 space-y-2">
                <div className="text-[11px] text-slate-300 truncate">
                  Source ready: <span className="text-white font-medium">{project.sourceFilename}</span>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={onAnalyzeNow}
                    disabled={isAnalyzing}
                    className="flex-1 h-9 inline-flex items-center justify-center gap-1.5 rounded-md bg-cyan-400 hover:bg-cyan-300 disabled:opacity-50 text-xs font-semibold text-slate-950 transition-colors whitespace-nowrap"
                  >
                    {isAnalyzing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                    Analyze Video
                  </button>
                  {project.latestAnalysis && (
                    <button
                      type="button"
                      onClick={onOpenAnalysis}
                      className="h-9 px-3 rounded-md border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.08] text-xs text-slate-200 whitespace-nowrap"
                    >
                      Report
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {subTab === 'library' && (
          <div>
            {sourceAssets.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <p className="text-xs text-slate-400">No media files in this project yet.</p>
                <button
                  type="button"
                  onClick={() => setSubTab('upload')}
                  className="h-8 px-3 rounded-md bg-white/[0.07] hover:bg-white/[0.12] text-xs text-slate-100"
                >
                  Upload video
                </button>
              </div>
            ) : (
              sourceAssets.map(renderAssetRow)
            )}
          </div>
        )}

        {subTab === 'info' && (
          <div className="space-y-3">
            {!probe ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                Upload a video to inspect codec, frame rate, orientation, and audio metadata.
              </p>
            ) : (
              <dl className="divide-y divide-white/[0.06] text-xs">
                {[
                  ['Resolution', `${probe.displayWidth} × ${probe.displayHeight}`],
                  ['Orientation', probe.orientation],
                  ['Duration', `${probe.durationSec.toFixed(2)} s`],
                  ['Frame rate', `${probe.fps} fps (${probe.isVariableFrameRate ? 'VFR' : 'CFR'})`],
                  ['Video codec', (probe.videoCodec || 'n/a').toUpperCase()],
                  ['Container', probe.containerFormat || 'n/a'],
                  ['Pixel format', probe.pixelFormat || 'n/a'],
                  ['File size', formatFileSize(probe.sizeBytes)],
                  ['Audio track', probe.hasAudio ? `${(probe.audioCodec || 'audio').toUpperCase()} · ${probe.audioChannels || 1}ch` : 'None'],
                  ['Sample rate', probe.audioSampleRate ? `${Math.round(probe.audioSampleRate / 1000)} kHz` : 'n/a'],
                  ['Rotation', `${probe.rotation}°`],
                  ['Inspection source', probe.source],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between gap-2 py-2">
                    <dt className="text-slate-400">{label}</dt>
                    <dd className="text-slate-100 font-mono tabular-nums text-right truncate max-w-[60%]">{value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {project?.latestAnalysis && (
              <button
                type="button"
                onClick={onOpenAnalysis}
                className="w-full h-9 rounded-md border border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.08] text-xs text-slate-100 transition-colors"
              >
                Open Full Analysis &amp; Transcript
              </button>
            )}
          </div>
        )}

        {subTab === 'audio' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-300">Project audio tracks</span>
              <button
                type="button"
                disabled={!project || bgmUploading}
                onClick={() => bgmRef.current?.click()}
                className="h-8 px-2.5 inline-flex items-center gap-1 rounded-md border border-white/[0.12] bg-white/[0.05] hover:bg-white/[0.1] disabled:opacity-40 text-[11px] text-slate-100 whitespace-nowrap"
              >
                {bgmUploading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />}
                Add BGM
              </button>
              <input
                ref={bgmRef}
                type="file"
                accept=".mp3,.wav,.m4a,.ogg,.aac,audio/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    setBgmUploading(true);
                    void onUploadBgm(f).finally(() => setBgmUploading(false));
                  }
                  e.target.value = '';
                }}
              />
            </div>
            {audioAssets.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                No background music uploaded yet. Add MP3, WAV, M4A, OGG, or AAC.
              </p>
            ) : (
              audioAssets.map(renderAssetRow)
            )}
          </div>
        )}

        {subTab === 'generated' && (
          <div>
            {generatedAssets.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                Rendered exports, proxies, and thumbnails will appear here after processing.
              </p>
            ) : (
              generatedAssets.map(renderAssetRow)
            )}
          </div>
        )}
      </div>

      {/* Compact capability line at bottom (honest, unboxed) */}
      {capabilities && (
        <div className="shrink-0 border-t border-white/[0.07] px-3 py-2 text-[10px] text-slate-400 flex items-center justify-between gap-2">
          <span className="truncate">
            {capabilities.ffmpegAvailable ? 'FFmpeg ready' : 'FFmpeg missing'} ·{' '}
            {capabilities.hasBengaliFont ? 'Bengali fonts' : 'Fallback fonts'}
          </span>
          <span className="font-mono tabular-nums shrink-0 text-slate-500">
            {capabilities.storageBackend === 'gcs' ? 'Cloud' : 'Local'}
          </span>
        </div>
      )}
    </div>
  );
};
