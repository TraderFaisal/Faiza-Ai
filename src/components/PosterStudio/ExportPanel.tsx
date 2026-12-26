import React, { useEffect, useState } from 'react';
import { ClipboardCopy, Download, ImagePlus, Share2 } from 'lucide-react';
import type { PosterExportFormat, PosterExportOptions } from '../../types/posterStudio.ts';
import type { NativeMediaResult } from '../../types/visualDesign.ts';

interface ExportPanelProps {
  defaultTitle: string;
  width: number;
  height: number;
  transparentBackground: boolean;
  onTransparentBackgroundChange: (val: boolean) => void;
  onExport: (options: PosterExportOptions) => Promise<{ filename: string; bytesEstimate: number }>;
  onCopyToClipboard?: (transparentBackground: boolean) => Promise<void>;
  onSaveToGallery?: (options: PosterExportOptions) => Promise<NativeMediaResult>;
  onShare?: (options: PosterExportOptions) => Promise<NativeMediaResult>;
  onResizeCanvas?: (width: number, height: number) => void;
}

const QUICK_SIZES = [
  { label: '1:1', w: 1080, h: 1080 },
  { label: '4:5', w: 1080, h: 1350 },
  { label: '9:16', w: 1080, h: 1920 },
];

export const ExportPanel: React.FC<ExportPanelProps> = ({
  defaultTitle,
  width,
  height,
  transparentBackground,
  onTransparentBackgroundChange,
  onExport,
  onCopyToClipboard,
  onSaveToGallery,
  onShare,
  onResizeCanvas,
}) => {
  const [format, setFormat] = useState<PosterExportFormat>('png');
  const [scale, setScale] = useState<1 | 2 | 3>(2);
  const [quality, setQuality] = useState(0.95);
  const [filename, setFilename] = useState(defaultTitle || 'faiza-poster');
  const [customW, setCustomW] = useState(String(width));
  const [customH, setCustomH] = useState(String(height));
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    setFilename(defaultTitle || 'faiza-poster');
  }, [defaultTitle]);

  useEffect(() => {
    setCustomW(String(width));
    setCustomH(String(height));
  }, [width, height]);

  const currentOptions = (): PosterExportOptions => ({
    format,
    scale,
    quality,
    transparentBackground: format === 'png' ? transparentBackground : false,
    filename: filename.trim() || defaultTitle || 'faiza-poster',
  });

  const handleDownload = async () => {
    setBusy(true);
    setFeedback(null);
    setIsError(false);
    try {
      const res = await onExport(currentOptions());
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

  const handleSaveToGallery = async () => {
    if (!onSaveToGallery) return;
    setBusy(true);
    setFeedback(null);
    setIsError(false);
    try {
      const res = await onSaveToGallery(currentOptions());
      setIsError(!res.ok);
      setFeedback(res.message);
    } catch (err) {
      setIsError(true);
      setFeedback(err instanceof Error ? err.message : 'Could not save to gallery.');
    } finally {
      setBusy(false);
    }
  };

  const handleShare = async () => {
    if (!onShare) return;
    setBusy(true);
    setFeedback(null);
    setIsError(false);
    try {
      const res = await onShare(currentOptions());
      setIsError(!res.ok);
      setFeedback(res.message);
    } catch (err) {
      setIsError(true);
      setFeedback(err instanceof Error ? err.message : 'Could not share image.');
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
      setFeedback('Copied PNG directly to clipboard.');
    } catch (err) {
      setIsError(true);
      setFeedback(
        err instanceof Error ? err.message : 'Clipboard copy unavailable. Use Download.'
      );
    } finally {
      setBusy(false);
    }
  };

  const applyCustomSize = () => {
    if (!onResizeCanvas) return;
    const w = Math.max(480, Math.min(2400, Math.round(Number(customW) || width)));
    const h = Math.max(480, Math.min(2400, Math.round(Number(customH) || height)));
    onResizeCanvas(w, h);
    setFeedback(`Canvas resized to ${w}×${h}px.`);
    setIsError(false);
  };

  return (
    <div className="p-3 space-y-4 overflow-y-auto h-full min-h-0">
      <div className="space-y-1">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
          Export & Share
        </h3>
        <p className="text-[11px] text-slate-400">
          Crisp Bengali & English typography without editor outlines.
        </p>
      </div>

      <label className="space-y-1 block text-xs text-slate-300">
        <span>File Name</span>
        <input
          type="text"
          value={filename}
          onChange={(e) => setFilename(e.target.value)}
          className="w-full h-11 px-3 rounded-lg bg-[#0c1218] border border-white/15 text-xs text-slate-100 focus:outline-none focus:border-[#22FF88]"
        />
      </label>

      {onResizeCanvas && (
        <div className="space-y-2">
          <span className="text-[11px] font-medium text-slate-300">Canvas Ratio</span>
          <div className="grid grid-cols-3 gap-1.5">
            {QUICK_SIZES.map((sz) => {
              const active = width === sz.w && height === sz.h;
              return (
                <button
                  key={sz.label}
                  type="button"
                  onClick={() => onResizeCanvas(sz.w, sz.h)}
                  className={`h-11 rounded-lg border flex flex-col items-center justify-center transition-colors ${
                    active
                      ? 'border-[#22FF88] bg-[#22FF88]/15 text-[#22FF88]'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <span className="text-xs font-semibold leading-none">{sz.label}</span>
                  <span className="text-[10px] opacity-75 tabular-nums mt-0.5">
                    {sz.w}×{sz.h}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={480}
              max={2400}
              value={customW}
              onChange={(e) => setCustomW(e.target.value)}
              aria-label="Custom width"
              className="w-full h-10 px-2 rounded-lg bg-[#0c1218] border border-white/15 text-xs text-slate-100 tabular-nums focus:outline-none focus:border-[#22FF88]"
            />
            <span className="text-xs text-slate-500">×</span>
            <input
              type="number"
              min={480}
              max={2400}
              value={customH}
              onChange={(e) => setCustomH(e.target.value)}
              aria-label="Custom height"
              className="w-full h-10 px-2 rounded-lg bg-[#0c1218] border border-white/15 text-xs text-slate-100 tabular-nums focus:outline-none focus:border-[#22FF88]"
            />
            <button
              type="button"
              onClick={applyCustomSize}
              className="h-10 px-3 shrink-0 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200"
            >
              Set
            </button>
          </div>
        </div>
      )}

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
              className={`h-11 rounded-lg border text-xs font-semibold transition-colors ${
                format === id
                  ? 'border-[#22FF88] bg-[#22FF88]/15 text-[#22FF88]'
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
          {(
            [
              [1, '1×', 'SD'],
              [2, '2×', 'HD'],
              [3, '3×', '4K'],
            ] as const
          ).map(([s, label, tier]) => (
            <button
              key={s}
              type="button"
              onClick={() => setScale(s)}
              className={`h-12 rounded-lg border flex flex-col items-center justify-center transition-colors ${
                scale === s
                  ? 'border-[#22FF88] bg-[#22FF88]/15 text-[#22FF88]'
                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <span className="text-xs font-bold leading-none">
                {label} · {tier}
              </span>
              <span className="text-[10px] opacity-80 tabular-nums mt-0.5">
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
            <span className="tabular-nums">{Math.round(quality * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.6}
            max={1}
            step={0.02}
            value={quality}
            onChange={(e) => setQuality(Number(e.target.value))}
            className="w-full accent-[#22FF88]"
          />
        </label>
      )}

      {format === 'png' && (
        <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer min-h-[36px]">
          <input
            type="checkbox"
            checked={transparentBackground}
            onChange={(e) => onTransparentBackgroundChange(e.target.checked)}
            className="accent-[#22FF88] w-4 h-4"
          />
          Transparent background (PNG cutout)
        </label>
      )}

      <div className="space-y-2">
        <button
          type="button"
          onClick={handleDownload}
          disabled={busy}
          className="w-full h-11 rounded-lg bg-[#22FF88] hover:bg-[#1be679] disabled:opacity-60 text-sm font-bold text-[#05140c] flex items-center justify-center gap-2 transition-colors"
        >
          <Download className="w-4 h-4" />
          {busy ? 'Rendering...' : `Download ${format.toUpperCase()}`}
        </button>

        {(onSaveToGallery || onShare) && (
          <div className="grid grid-cols-2 gap-2">
            {onSaveToGallery && (
              <button
                type="button"
                onClick={handleSaveToGallery}
                disabled={busy}
                className="h-11 rounded-lg border border-[#22FF88]/40 bg-[#22FF88]/10 hover:bg-[#22FF88]/20 disabled:opacity-50 text-xs font-semibold text-[#22FF88] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <ImagePlus className="w-4 h-4 shrink-0" />
                Save Gallery
              </button>
            )}
            {onShare && (
              <button
                type="button"
                onClick={handleShare}
                disabled={busy}
                className="h-11 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 disabled:opacity-50 text-xs font-semibold text-slate-100 flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Share2 className="w-4 h-4 shrink-0" />
                Share
              </button>
            )}
          </div>
        )}

        {onCopyToClipboard && (
          <button
            type="button"
            onClick={handleCopy}
            disabled={busy}
            className="w-full h-10 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 disabled:opacity-50 text-xs font-medium text-slate-200 flex items-center justify-center gap-2 transition-colors"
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
              : 'text-[#22FF88] bg-[#22FF88]/10 border-[#22FF88]/25'
          }`}
        >
          {feedback}
        </p>
      )}
    </div>
  );
};
