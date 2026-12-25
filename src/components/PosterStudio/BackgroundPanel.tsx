import React, { useRef } from 'react';
import { Upload } from 'lucide-react';
import type { BackgroundPatternKind, PosterBackground } from '../../types/posterStudio.ts';
import {
  BACKGROUND_PRESETS,
  PATTERN_OPTIONS,
} from '../../services/posterStudio/backgroundPresets.ts';
import { processUploadImageFile } from '../../services/posterStudio/imageProcessing.ts';
import {
  POSTER_PALETTE_THEMES,
  type PosterPaletteTheme,
} from '../../services/posterStudio/paletteThemes.ts';

interface BackgroundPanelProps {
  background: PosterBackground;
  onChangeBackground: (patch: Partial<PosterBackground>, recordHistory?: boolean) => void;
  onApplyPaletteTheme?: (theme: PosterPaletteTheme) => void;
}

export const BackgroundPanel: React.FC<BackgroundPanelProps> = ({
  background,
  onChangeBackground,
  onApplyPaletteTheme,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleBgUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const processed = await processUploadImageFile(file, 1600);
      onChangeBackground(
        {
          mode: 'image',
          imageUrl: processed.dataUrl,
          imageFit: 'cover',
          opacity: 1,
        },
        true
      );
    } catch {
      // ignore invalid image
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0 overflow-y-auto p-3 space-y-4">
      {/* One-Click Full Poster Palette Theme Switcher */}
      {onApplyPaletteTheme && (
        <div className="space-y-2 border-b border-white/10 pb-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
              1-Click Color Themes
            </h3>
            <span className="text-[10px] text-slate-400">Re-themes all layers</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {POSTER_PALETTE_THEMES.map((theme) => (
              <button
                key={theme.id}
                type="button"
                onClick={() => onApplyPaletteTheme(theme)}
                className="rounded-lg border border-white/10 hover:border-rose-500/60 bg-white/[0.03] hover:bg-white/[0.07] p-1.5 flex items-center gap-2 text-left transition-colors"
              >
                <div className="flex -space-x-1 shrink-0">
                  {theme.preview.map((c, idx) => (
                    <span
                      key={idx}
                      className="w-3.5 h-3.5 rounded-full border border-black/40"
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
                <span className="text-[10px] font-medium text-slate-200 truncate">
                  {theme.name}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
          Background Design
        </h3>
        <div className="grid grid-cols-3 gap-1">
          {(['solid', 'gradient', 'image'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onChangeBackground({ mode: m }, true)}
              className={`h-8 rounded text-[11px] font-medium capitalize border ${
                background.mode === m
                  ? 'border-rose-500 bg-rose-500/20 text-white'
                  : 'border-white/10 bg-white/5 text-slate-300'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {background.mode === 'solid' && (
        <label className="flex items-center justify-between gap-2 text-xs text-slate-300">
          <span>Canvas Color</span>
          <input
            type="color"
            value={background.color}
            onChange={(e) => onChangeBackground({ color: e.target.value }, false)}
            className="w-12 h-8 rounded bg-transparent border border-white/15 cursor-pointer"
          />
        </label>
      )}

      {background.mode === 'gradient' && (
        <label className="space-y-1 block text-xs text-slate-300">
          <span>CSS Gradient</span>
          <textarea
            rows={2}
            value={background.gradient}
            onChange={(e) => onChangeBackground({ gradient: e.target.value }, false)}
            className="w-full p-2 rounded-lg bg-[#141926] border border-white/15 text-[11px] font-mono text-slate-200 focus:outline-none focus:border-rose-500"
          />
        </label>
      )}

      {background.mode === 'image' && (
        <div className="space-y-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleBgUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-full h-9 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-medium text-slate-100 flex items-center justify-center gap-2"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload Background Image
          </button>
          <label className="text-[11px] text-slate-400 space-y-1 block">
            <div className="flex justify-between">
              <span>Blur</span>
              <span>{background.blur}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={24}
              value={background.blur}
              onChange={(e) => onChangeBackground({ blur: Number(e.target.value) }, false)}
              className="w-full accent-rose-500"
            />
          </label>
          <label className="text-[11px] text-slate-400 space-y-1 block">
            <div className="flex justify-between">
              <span>Opacity</span>
              <span>{Math.round((background.opacity ?? 1) * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={background.opacity ?? 1}
              onChange={(e) => onChangeBackground({ opacity: Number(e.target.value) }, false)}
              className="w-full accent-rose-500"
            />
          </label>
        </div>
      )}

      {/* Split Editorial Right Panel */}
      <div className="border-t border-white/10 pt-3 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-slate-300">Split Right Panel</span>
          {background.splitRightColor && (
            <button
              type="button"
              onClick={() =>
                onChangeBackground({ splitRightColor: null, splitRightWidthPct: 0 }, true)
              }
              className="text-[10px] text-rose-400 hover:underline"
            >
              Remove
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2 items-end">
          <label className="text-[11px] text-slate-400 space-y-1">
            <span>Panel Color</span>
            <input
              type="color"
              value={background.splitRightColor || '#7f0606'}
              onChange={(e) =>
                onChangeBackground(
                  {
                    splitRightColor: e.target.value,
                    splitRightWidthPct: background.splitRightWidthPct || 42,
                  },
                  false
                )
              }
              className="w-full h-7 rounded bg-transparent border border-white/15 cursor-pointer"
            />
          </label>
          <label className="text-[11px] text-slate-400 space-y-1">
            <div className="flex justify-between">
              <span>Width</span>
              <span>{background.splitRightWidthPct || 0}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={65}
              value={background.splitRightWidthPct || 0}
              onChange={(e) => {
                const w = Number(e.target.value);
                onChangeBackground(
                  {
                    splitRightWidthPct: w,
                    splitRightColor: w > 0 ? background.splitRightColor || '#7f0606' : null,
                  },
                  false
                );
              }}
              className="w-full accent-rose-500"
            />
          </label>
        </div>
      </div>

      {/* Patterns, Overlay, Noise, Vignette */}
      <div className="border-t border-white/10 pt-3 space-y-2.5">
        <label className="text-[11px] font-medium text-slate-300 space-y-1 block">
          <span>Geometric / Texture Pattern</span>
          <select
            value={background.pattern}
            onChange={(e) =>
              onChangeBackground({ pattern: e.target.value as BackgroundPatternKind }, true)
            }
            className="w-full h-8 px-2 rounded bg-[#141926] border border-white/15 text-xs text-slate-200"
          >
            {PATTERN_OPTIONS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>

        {background.pattern !== 'none' && (
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[11px] text-slate-400 space-y-1">
              <span>Pattern Color</span>
              <input
                type="color"
                value={background.patternColor}
                onChange={(e) => onChangeBackground({ patternColor: e.target.value }, false)}
                className="w-full h-7 rounded bg-transparent border border-white/15"
              />
            </label>
            <label className="text-[11px] text-slate-400 space-y-1">
              <div className="flex justify-between">
                <span>Opacity</span>
                <span>{Math.round(background.patternOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={0.45}
                step={0.02}
                value={background.patternOpacity}
                onChange={(e) =>
                  onChangeBackground({ patternOpacity: Number(e.target.value) }, false)
                }
                className="w-full accent-rose-500"
              />
            </label>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <label className="text-[11px] text-slate-400 space-y-1">
            <div className="flex justify-between">
              <span>Vignette</span>
              <span>{Math.round(background.vignette * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={0.85}
              step={0.05}
              value={background.vignette}
              onChange={(e) => onChangeBackground({ vignette: Number(e.target.value) }, false)}
              className="w-full accent-rose-500"
            />
          </label>
          <label className="text-[11px] text-slate-400 space-y-1">
            <div className="flex justify-between">
              <span>Grain / Noise</span>
              <span>{Math.round(background.noise * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={0.45}
              step={0.02}
              value={background.noise}
              onChange={(e) => onChangeBackground({ noise: Number(e.target.value) }, false)}
              className="w-full accent-rose-500"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="text-[11px] text-slate-400 space-y-1">
            <span>Color Overlay</span>
            <input
              type="color"
              value={background.overlayColor}
              onChange={(e) => onChangeBackground({ overlayColor: e.target.value }, false)}
              className="w-full h-7 rounded bg-transparent border border-white/15"
            />
          </label>
          <label className="text-[11px] text-slate-400 space-y-1">
            <div className="flex justify-between">
              <span>Overlay Opacity</span>
              <span>{Math.round(background.overlayOpacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={0.8}
              step={0.05}
              value={background.overlayOpacity}
              onChange={(e) =>
                onChangeBackground({ overlayOpacity: Number(e.target.value) }, false)
              }
              className="w-full accent-rose-500"
            />
          </label>
        </div>
      </div>

      {/* Curated Presets */}
      <div className="border-t border-white/10 pt-3 space-y-2">
        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
          Curated Presets
        </h4>
        <div className="grid grid-cols-2 gap-2">
          {BACKGROUND_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChangeBackground(preset.background, true)}
              className="rounded-lg border border-white/10 hover:border-rose-500/60 overflow-hidden text-left transition-colors"
            >
              <div
                className="h-14 w-full relative"
                style={
                  preset.background.mode === 'gradient'
                    ? { background: preset.background.gradient }
                    : { backgroundColor: preset.background.color }
                }
              >
                {preset.background.splitRightColor && (
                  <div
                    className="absolute top-0 right-0 bottom-0"
                    style={{
                      width: `${preset.background.splitRightWidthPct || 40}%`,
                      backgroundColor: preset.background.splitRightColor,
                    }}
                  />
                )}
              </div>
              <div className="px-2 py-1 text-[10px] font-medium text-slate-200 truncate bg-black/40">
                {preset.label}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
