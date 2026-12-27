import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Download, Loader2, Lock } from 'lucide-react';
import {
  canExportTrueVectorSvg,
  getExportFormatLabel,
  resolveExportDimensions,
} from '../../services/logoStudio/logoPromptEngine.ts';
import { exportLogoFile } from '../../services/logoStudio/logoExportEngine.ts';
import type {
  LogoCanvasDocument,
  LogoExportFormat,
  LogoExportOptions,
} from '../../types/logoStudio.ts';

interface LogoExportPanelProps {
  doc: LogoCanvasDocument;
  hdExportAllowed?: boolean;
  svgExportAllowed?: boolean;
  onRequireUpgrade?: (title: string, reason: string, recommendedCode?: string) => void;
}

export const LogoExportPanel: React.FC<LogoExportPanelProps> = ({
  doc,
  hdExportAllowed = true,
  svgExportAllowed = true,
  onRequireUpgrade,
}) => {
  const [format, setFormat] = useState<LogoExportFormat>('png');
  const [preset, setPreset] = useState<LogoExportOptions['preset']>(
    doc.aspectRatio === '4:5' ? '4:5' : doc.aspectRatio === '16:9' ? '16:9' : '1:1'
  );
  const [customWidth, setCustomWidth] = useState(doc.customWidth || 1024);
  const [customHeight, setCustomHeight] = useState(doc.customHeight || 1024);
  const [scale, setScale] = useState<1 | 2>(1);
  const [exporting, setExporting] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const svgAllowed = canExportTrueVectorSvg(doc);
  const dims = resolveExportDimensions(preset, customWidth, customHeight, scale);

  const handleExport = async () => {
    if (format === 'svg' && !svgExportAllowed) {
      onRequireUpgrade?.(
        'Unlock True Vector SVG Export',
        'SVG vector logo downloads are available on the 15-Day Plan (৳179) and above.',
        'PASS_15D'
      );
      return;
    }
    if (format === 'svg' && !svgAllowed) {
      setStatus({
        ok: false,
        text: 'SVG export is disabled when a raster mascot image is present so we never wrap fake vectors.',
      });
      return;
    }
    if (scale > 1 && !hdExportAllowed) {
      onRequireUpgrade?.(
        'Unlock HD 2× Ultra Export',
        'High-resolution 2× logo exports require a 1-Day Pass (৳29) or higher.',
        'PASS_1D'
      );
      return;
    }
    setExporting(true);
    setStatus(null);
    try {
      const result = await exportLogoFile(doc, {
        format,
        preset,
        width: customWidth,
        height: customHeight,
        scale,
        jpgQuality: 0.92,
        transparentBg: format === 'transparent-png',
      });
      setStatus({
        ok: true,
        text: `Downloaded ${result.fileName} (${result.width}×${result.height}px)`,
      });
    } catch (err) {
      setStatus({
        ok: false,
        text: err instanceof Error ? err.message : 'Export failed.',
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="rounded-2xl bg-[#0C0F1A]/85 backdrop-blur-md border border-white/10 p-4 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#22FF88] flex items-center gap-1.5">
          <Download className="w-4 h-4" />
          <span>Export Logo</span>
        </h3>
        <span className="text-[11px] font-mono text-[#CBD5E1]">
          {dims.width} × {dims.height}px
        </span>
      </div>

      {/* Formats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {(['png', 'transparent-png', 'webp', 'jpg', 'svg'] as LogoExportFormat[]).map((fmt) => {
          const planLocked = fmt === 'svg' && !svgExportAllowed;
          const disabled = fmt === 'svg' && !svgAllowed && svgExportAllowed;
          const active = format === fmt;
          return (
            <button
              key={fmt}
              type="button"
              disabled={disabled}
              onClick={() => {
                if (planLocked) {
                  onRequireUpgrade?.(
                    'Unlock True Vector SVG Export',
                    'SVG vector logo downloads are available on the 15-Day Plan (৳179) and above.',
                    'PASS_15D'
                  );
                  return;
                }
                setFormat(fmt);
              }}
              className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold border transition-all text-left truncate flex items-center justify-between gap-1.5 ${
                disabled
                  ? 'bg-[#06070B]/40 border-white/5 text-[#64748B] cursor-not-allowed'
                  : planLocked
                    ? 'bg-amber-500/10 border-amber-400/30 text-amber-200 hover:bg-amber-500/20'
                    : active
                      ? 'bg-[#A855F7]/25 border-[#A855F7] text-white'
                      : 'bg-[#06070B] border-white/10 text-[#CBD5E1] hover:border-white/25'
              }`}
            >
              <span className="truncate">{getExportFormatLabel(fmt)}</span>
              {planLocked && <Lock className="w-3 h-3 shrink-0 text-amber-300" />}
            </button>
          );
        })}
      </div>

      {!svgAllowed && (
        <p className="text-[11px] text-[#94A3B8]">
          True vector SVG export is reserved for pure vector emblem designs (no embedded raster AI image). Use PNG, Transparent PNG, or WebP for mascot artwork.
        </p>
      )}

      {/* Presets */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {([
          { id: '1:1', label: '1:1 Avatar' },
          { id: '4:5', label: '4:5 Portrait' },
          { id: '16:9', label: '16:9 Banner' },
          { id: 'custom', label: 'Custom Size' },
        ] as Array<{ id: LogoExportOptions['preset']; label: string }>).map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setPreset(p.id)}
            className={`min-h-[42px] px-2.5 rounded-xl text-xs font-medium border ${
              preset === p.id
                ? 'bg-[#22FF88]/15 border-[#22FF88] text-[#22FF88]'
                : 'bg-[#06070B] border-white/10 text-[#CBD5E1]'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {preset === 'custom' && (
        <div className="grid grid-cols-2 gap-2.5">
          <label className="space-y-1 block">
            <span className="text-[11px] text-[#94A3B8]">Width (px)</span>
            <input
              type="number"
              min={256}
              max={4096}
              value={customWidth}
              onChange={(e) => setCustomWidth(Number(e.target.value))}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#06070B] border border-white/15 text-xs font-mono text-white"
            />
          </label>
          <label className="space-y-1 block">
            <span className="text-[11px] text-[#94A3B8]">Height (px)</span>
            <input
              type="number"
              min={256}
              max={4096}
              value={customHeight}
              onChange={(e) => setCustomHeight(Number(e.target.value))}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#06070B] border border-white/15 text-xs font-mono text-white"
            />
          </label>
        </div>
      )}

      {/* Resolution Multiplier */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-[#CBD5E1]">Resolution Multiplier</span>
        <div className="flex gap-1.5">
          {([1, 2] as const).map((s) => {
            const locked = s === 2 && !hdExportAllowed;
            return (
              <button
                key={s}
                type="button"
                onClick={() => {
                  if (locked) {
                    onRequireUpgrade?.(
                      'Unlock HD 2× Ultra Export',
                      'High-resolution 2× logo exports require a 1-Day Pass (৳29) or higher.',
                      'PASS_1D'
                    );
                    return;
                  }
                  setScale(s);
                }}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 ${
                  locked
                    ? 'bg-amber-500/10 border-amber-400/30 text-amber-200'
                    : scale === s
                      ? 'bg-[#A855F7]/25 border-[#A855F7] text-white'
                      : 'bg-[#06070B] border-white/10 text-[#94A3B8]'
                }`}
              >
                {locked && <Lock className="w-3 h-3 text-amber-300" />}
                <span>{s}× {s === 2 ? 'Ultra' : 'Standard'}</span>
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        disabled={exporting}
        onClick={() => void handleExport()}
        className="w-full min-h-[48px] rounded-xl bg-[#22FF88] hover:bg-[#16E577] disabled:opacity-60 text-[#040906] text-sm font-bold flex items-center justify-center gap-2 transition-colors"
      >
        {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
        <span>{exporting ? 'Rendering Export...' : `Download ${getExportFormatLabel(format)}`}</span>
      </button>

      {status && (
        <div
          className={`rounded-xl px-3 py-2 text-xs flex items-start gap-2 border ${
            status.ok
              ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/50 border-rose-500/40 text-rose-200'
          }`}
        >
          {status.ok ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#22FF88]" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
          )}
          <span>{status.text}</span>
        </div>
      )}
    </div>
  );
};
