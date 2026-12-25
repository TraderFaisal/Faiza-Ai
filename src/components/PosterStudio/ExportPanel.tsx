import React, { useEffect, useState } from 'react';
import { ClipboardCopy, Download } from 'lucide-react';
import type { PosterExportFormat, PosterExportOptions } from '../../types/posterStudio.ts';

interface ExportPanelProps {
  defaultTitle: string;
  width: number;
  height: number;
  transparentBackground: boolean;
  onTransparentBackgroundChange: (val: boolean) => void;
  onExport: (options: PosterExportOptions) => Promise<{ filename: string; bytesEstimate: number }>;
  onCopyToClipboard?: (transparentBackground: boolean) => Promise<void>;
}

export const ExportPanel: React.FC<ExportPanelProps> = ({
  defaultTitle,
  width,
  height,
  transparentBackground,
  onTransparentBackgroundChange,
  onExport,
  onCopyToClipboard,
}) => {
  const [format, setFormat] = useState<PosterExportFormat>('png');
  const [scale, setScale] = useState<1 | 2 | 3>(2);
  const [quality, setQuality] = useState(0.95);
  const [filename, setFilename] = useState(defaultTitle || 'faiza-poster');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    setFilename(defaultTitle || 'faiza-poster');
  }, [defaultTitle]);

  const handleDownload = async () => {
    setBusy(true);
    setFeedback(null);
    setIsError(false);
    try {
      const res = await onExport({
        format,
        scale,
        quality,
        transparentBackground: format === 'png' ? transparentBackground : false,
        filename: filename.trim() || defaultTitle || 'faiza-poster',
      });
      const kb = Math.round(res.bytesEstimate / 1024);
      setFeedback(
        `Downloaded ${res.filename} (~${kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`}).`
      );
    } catch (err) {
      setIsError(true);
      setFeedback(err instanceof Error ? err.message : 'Export failed. Try 1× scale.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async () => {
    if (!onCopyToClipboard) return;
    setBusy(true);
    setFeedback(null);
    setIsError(false);
    try {
      await onCopyToClipboard(format === 'png' ? transparentBackground : false);
      setFeedback('Copied poster PNG directly to clipboard!');
    } catch (err) {
      setIsError(true);
      setFeedback(
        err instanceof Error ? err.message : 'Clipboard copy unavailable. Use Download.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-3 space-y-4 overflow-y-auto h-full min-h-0">
      <div className="space-y-1">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
          Export High-Res Poster
        </h3>
        <p className="text-[11px] text-slate-400">
          Crisp Bengali & Arabic typography exported without editor borders or watermarks.
        </p>
      </div>

      <label className="space-y-1 block text-xs text-slate-300">
        <span>File Name</span>
        <input
          type="text"
          value={filename}
          onChange={(e) => setFilename(e.target.value)}
          className="w-full h-9 px-2.5 rounded-lg bg-[#141926] border border-white/15 text-xs text-slate-100 focus:outline-none focus:border-rose-500"
        />
      </label>

      <div className="space-y-1.5">
        <span className="text-[11px] font-medium text-slate-300">Format</span>
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              ['png', 'PNG'],
              ['jpeg', 'JPG'],
              ['webp', 'WEBP'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFormat(id)}
              className={`h-9 rounded-lg border text-xs font-semibold ${
                format === id
                  ? 'border-rose-500 bg-rose-500/20 text-white'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <span className="text-[11px] font-medium text-slate-300">Resolution Scale</span>
        <div className="grid grid-cols-3 gap-1.5">
          {([1, 2, 3] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setScale(s)}
              className={`h-11 rounded-lg border flex flex-col items-center justify-center ${
                scale === s
                  ? 'border-rose-500 bg-rose-500/20 text-white'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <span className="text-xs font-bold">{s}×</span>
              <span className="text-[10px] opacity-80 tabular-nums">
                {width * s}×{height * s}
              </span>
            </button>
          ))}
        </div>
      </div>

      {format !== 'png' && (
        <label className="space-y-1 block text-[11px] text-slate-400">
          <div className="flex justify-between">
            <span>Compression Quality</span>
            <span>{Math.round(quality * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.6}
            max={1}
            step={0.02}
            value={quality}
            onChange={(e) => setQuality(Number(e.target.value))}
            className="w-full accent-rose-500"
          />
        </label>
      )}

      {format === 'png' && (
        <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={transparentBackground}
            onChange={(e) => onTransparentBackgroundChange(e.target.checked)}
            className="accent-rose-500"
          />
          Transparent background (PNG cutout)
        </label>
      )}

      <div className="space-y-2">
        <button
          type="button"
          onClick={handleDownload}
          disabled={busy}
          className="w-full h-11 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-sm font-semibold text-white flex items-center justify-center gap-2 transition-colors shadow-lg shadow-rose-950/50"
        >
          <Download className="w-4 h-4" />
          {busy ? 'Rendering Export...' : `Download ${format.toUpperCase()}`}
        </button>

        {onCopyToClipboard && (
          <button
            type="button"
            onClick={handleCopy}
            disabled={busy}
            className="w-full h-9 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 disabled:opacity-50 text-xs font-medium text-slate-200 flex items-center justify-center gap-2 transition-colors"
          >
            <ClipboardCopy className="w-3.5 h-3.5" />
            Copy PNG to Clipboard
          </button>
        )}
      </div>

      {feedback && (
        <p
          className={`text-[11px] rounded-lg px-3 py-2 leading-snug border ${
            isError
              ? 'text-rose-300 bg-rose-500/10 border-rose-500/25'
              : 'text-emerald-300 bg-emerald-500/10 border-emerald-500/25'
          }`}
        >
          {feedback}
        </p>
      )}
    </div>
  );
};
