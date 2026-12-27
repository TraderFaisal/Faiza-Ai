import React from 'react';
import {
  FlipHorizontal2,
  FlipVertical2,
  ImagePlus,
  Layers,
  Loader2,
  RotateCcw,
  Scissors,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { CutoutOutlineStyle, ImageClipMask, ImageLayer } from '../../types/posterStudio.ts';

interface NewsPhotoPanelProps {
  imageLayers: ImageLayer[];
  activeImageLayer: ImageLayer | null;
  hasLogoLayer: boolean;
  uploading: boolean;
  cuttingOut: boolean;
  onSelectImageLayer: (layerId: string) => void;
  onTriggerMainUpload: () => void;
  onTriggerLogoUpload: () => void;
  onTriggerExtraUpload: () => void;
  onUpdateImageLayer: (layerId: string, patch: Partial<ImageLayer>, recordHistory?: boolean) => void;
  onClearImageLayer: (layerId: string) => void;
  onDeleteImageLayer: (layerId: string) => void;
  onAutoCutout: (layer: ImageLayer) => void;
  onOpenRefineCutout: (layer: ImageLayer) => void;
}

const CLIP_MASKS: Array<{ id: ImageClipMask; label: string }> = [
  { id: 'none', label: 'Full' },
  { id: 'rounded', label: 'Round' },
  { id: 'circle', label: 'Circle' },
  { id: 'arch', label: 'Arch' },
  { id: 'hexagon', label: 'Hex' },
  { id: 'diamond', label: 'Diamond' },
];

const OUTLINE_STYLES: Array<{ id: CutoutOutlineStyle; label: string; swatch: string }> = [
  { id: 'none', label: 'None', swatch: 'transparent' },
  { id: 'white', label: 'White', swatch: '#ffffff' },
  { id: 'red', label: 'Red', swatch: '#b91c1c' },
  { id: 'gold', label: 'Gold', swatch: '#d4af37' },
  { id: 'black', label: 'Dark', swatch: '#111827' },
  { id: 'double', label: 'Double', swatch: 'linear-gradient(135deg,#fff 50%,#7f0606 50%)' },
  { id: 'custom', label: 'Custom', swatch: 'conic-gradient(#f43f5e,#f59e0b,#22c55e,#3b82f6,#f43f5e)' },
];

const FILTER_PRESETS: Array<{
  id: string;
  label: string;
  brightness: number;
  contrast: number;
  saturation: number;
}> = [
  { id: 'orig', label: 'Original', brightness: 100, contrast: 100, saturation: 100 },
  { id: 'vivid', label: 'Vivid', brightness: 106, contrast: 112, saturation: 122 },
  { id: 'bw', label: 'News B&W', brightness: 104, contrast: 124, saturation: 0 },
  { id: 'warm', label: 'Warm', brightness: 108, contrast: 106, saturation: 114 },
  { id: 'moody', label: 'Moody', brightness: 90, contrast: 120, saturation: 82 },
];

const NewsPhotoPanelBase: React.FC<NewsPhotoPanelProps> = ({
  imageLayers,
  activeImageLayer,
  hasLogoLayer,
  uploading,
  cuttingOut,
  onSelectImageLayer,
  onTriggerMainUpload,
  onTriggerLogoUpload,
  onTriggerExtraUpload,
  onUpdateImageLayer,
  onClearImageLayer,
  onDeleteImageLayer,
  onAutoCutout,
  onOpenRefineCutout,
}) => {
  const hasPhotoSrc = Boolean(activeImageLayer?.src);

  return (
    <div className="p-3.5 space-y-4 overflow-y-auto h-full min-h-0">
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-white">
            Photo &amp; Cutout Studio
          </span>
          {(uploading || cuttingOut) && (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#22FF88]">
              <Loader2 className="w-3 h-3 animate-spin" />
              {uploading ? 'Optimizing...' : 'Cutting out...'}
            </span>
          )}
        </div>
        <p className="text-[11px] text-slate-400 leading-snug">
          Upload any phone photo (auto-resized for smooth mobile editing), add a logo, mask, or one-tap cutout.
        </p>
      </div>

      {/* Primary Upload Actions */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={uploading}
          onClick={onTriggerMainUpload}
          className="h-12 px-2.5 rounded-xl border border-[#22FF88]/50 bg-[#22FF88]/15 hover:bg-[#22FF88]/25 disabled:opacity-60 text-[#22FF88] text-xs font-bold flex flex-col items-center justify-center gap-0.5 transition-colors"
        >
          <span className="flex items-center gap-1.5">
            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImagePlus className="w-4 h-4" />}
            {hasPhotoSrc ? 'Replace Photo' : 'Add Photo'}
          </span>
          <span className="text-[9px] font-normal text-[#22FF88]/80">PNG / JPG / WEBP</span>
        </button>

        <button
          type="button"
          disabled={uploading}
          onClick={onTriggerLogoUpload}
          className="h-12 px-2.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 disabled:opacity-60 text-slate-100 text-xs font-semibold flex flex-col items-center justify-center gap-0.5 transition-colors"
        >
          <span className="flex items-center gap-1.5">
            <Upload className="w-4 h-4" />
            {hasLogoLayer ? 'Replace Logo' : 'Add Logo'}
          </span>
          <span className="text-[9px] font-normal text-slate-400">Brand corner badge</span>
        </button>
      </div>

      <button
        type="button"
        disabled={uploading}
        onClick={onTriggerExtraUpload}
        className="w-full h-10 px-3 rounded-lg border border-dashed border-cyan-400/40 bg-cyan-500/10 hover:bg-cyan-500/15 text-cyan-200 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
      >
        <Layers className="w-3.5 h-3.5" />
        Add Extra Photo Overlay Layer
      </button>

      {/* Active Image Layer Picker */}
      {imageLayers.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-medium text-slate-300">
            Photo Layers ({imageLayers.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {imageLayers.map((layer) => {
              const selected = activeImageLayer?.id === layer.id;
              return (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => onSelectImageLayer(layer.id)}
                  className={`h-9 pl-1.5 pr-2.5 rounded-lg border text-[11px] font-medium flex items-center gap-2 max-w-full transition-colors ${
                    selected
                      ? 'border-[#22FF88] bg-[#22FF88]/12 text-white'
                      : 'border-white/12 bg-white/[0.03] text-slate-300 hover:bg-white/[0.08]'
                  }`}
                >
                  <span className="w-6 h-6 rounded overflow-hidden bg-black/50 border border-white/15 shrink-0 flex items-center justify-center">
                    {layer.src ? (
                      <img src={layer.src} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <ImagePlus className="w-3.5 h-3.5 text-slate-400" />
                    )}
                  </span>
                  <span className="truncate max-w-[120px]">{layer.name || 'Photo'}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Selected Photo Controls */}
      {activeImageLayer ? (
        <div className="space-y-4 pt-2 border-t border-white/10">
          {/* Preview & Quick Cutout */}
          <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white/[0.03] border border-white/10">
            <div className="w-16 h-16 rounded-lg overflow-hidden border border-white/15 bg-[repeating-conic-gradient(#1f2937_0_25%,#111827_0_50%)] bg-[length:12px_12px] shrink-0 flex items-center justify-center">
              {activeImageLayer.src ? (
                <img
                  src={activeImageLayer.src}
                  alt={activeImageLayer.name}
                  className="w-full h-full object-contain"
                />
              ) : (
                <ImagePlus className="w-6 h-6 text-slate-500" />
              )}
            </div>
            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="text-xs font-semibold text-white truncate">{activeImageLayer.name}</div>
              <div className="flex flex-wrap gap-1.5">
                {hasPhotoSrc && (
                  <>
                    <button
                      type="button"
                      disabled={cuttingOut}
                      onClick={() => onAutoCutout(activeImageLayer)}
                      className="h-7 px-2 rounded-md bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-200 text-[10px] font-semibold flex items-center gap-1"
                    >
                      {cuttingOut ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Sparkles className="w-3 h-3" />
                      )}
                      Auto Cutout
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenRefineCutout(activeImageLayer)}
                      className="h-7 px-2 rounded-md bg-white/10 hover:bg-white/15 text-slate-100 text-[10px] font-semibold flex items-center gap-1"
                    >
                      <Scissors className="w-3 h-3" />
                      Refine
                    </button>
                  </>
                )}
                {hasPhotoSrc && (
                  <button
                    type="button"
                    onClick={() => onClearImageLayer(activeImageLayer.id)}
                    className="h-7 px-2 rounded-md bg-white/5 hover:bg-white/10 text-amber-300 text-[10px] font-medium"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onDeleteImageLayer(activeImageLayer.id)}
                  aria-label="Delete photo layer"
                  className="h-7 px-2 rounded-md bg-white/5 hover:bg-rose-500/20 text-rose-300 text-[10px] font-medium flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>

          {/* Fit & Flip */}
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <span className="text-[11px] font-medium text-slate-300">Fit Mode</span>
              <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-black/40 border border-white/10">
                {(['contain', 'cover'] as const).map((fit) => (
                  <button
                    key={fit}
                    type="button"
                    onClick={() => onUpdateImageLayer(activeImageLayer.id, { objectFit: fit }, true)}
                    className={`h-7 rounded-md text-[10px] font-semibold capitalize ${
                      activeImageLayer.objectFit === fit
                        ? 'bg-[#22FF88] text-[#05140c]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {fit}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1">
              <span className="text-[11px] font-medium text-slate-300">Flip</span>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateImageLayer(activeImageLayer.id, { flipX: !activeImageLayer.flipX }, true)
                  }
                  className={`h-8 rounded-lg border text-[10px] font-semibold flex items-center justify-center gap-1 ${
                    activeImageLayer.flipX
                      ? 'border-[#22FF88] bg-[#22FF88]/15 text-[#22FF88]'
                      : 'border-white/15 bg-white/5 text-slate-200'
                  }`}
                >
                  <FlipHorizontal2 className="w-3.5 h-3.5" /> H
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateImageLayer(activeImageLayer.id, { flipY: !activeImageLayer.flipY }, true)
                  }
                  className={`h-8 rounded-lg border text-[10px] font-semibold flex items-center justify-center gap-1 ${
                    activeImageLayer.flipY
                      ? 'border-[#22FF88] bg-[#22FF88]/15 text-[#22FF88]'
                      : 'border-white/15 bg-white/5 text-slate-200'
                  }`}
                >
                  <FlipVertical2 className="w-3.5 h-3.5" /> V
                </button>
              </div>
            </div>
          </div>

          {/* Frame / Clip Mask */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-medium text-slate-300">Frame Shape</span>
            <div className="grid grid-cols-3 gap-1.5">
              {CLIP_MASKS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onUpdateImageLayer(activeImageLayer.id, { clipMask: m.id }, true)}
                  className={`h-8 rounded-lg border text-[10px] font-semibold transition-colors ${
                    (activeImageLayer.clipMask || 'none') === m.id
                      ? 'border-[#22FF88] bg-[#22FF88]/15 text-[#22FF88]'
                      : 'border-white/12 bg-white/[0.03] text-slate-300 hover:bg-white/[0.08]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* Outline / Cutout Border */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-300">Cutout Outline</span>
              <span className="text-[10px] font-mono text-slate-400">
                {activeImageLayer.outlineWidth || 0}px
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {OUTLINE_STYLES.map((st) => {
                const active = (activeImageLayer.outlineStyle || 'none') === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() =>
                      onUpdateImageLayer(
                        activeImageLayer.id,
                        {
                          outlineStyle: st.id,
                          outlineWidth: st.id === 'none' ? 0 : Math.max(6, activeImageLayer.outlineWidth || 8),
                        },
                        true
                      )
                    }
                    className={`h-7 px-2 rounded-md border text-[10px] font-medium flex items-center gap-1.5 ${
                      active
                        ? 'border-[#22FF88] bg-[#22FF88]/15 text-white'
                        : 'border-white/12 bg-white/[0.03] text-slate-300'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-white/30"
                      style={{ background: st.swatch }}
                    />
                    {st.label}
                  </button>
                );
              })}
            </div>
            {activeImageLayer.outlineStyle !== 'none' && (
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={2}
                  max={24}
                  value={activeImageLayer.outlineWidth || 8}
                  onChange={(e) =>
                    onUpdateImageLayer(
                      activeImageLayer.id,
                      { outlineWidth: Number(e.target.value) },
                      false
                    )
                  }
                  className="flex-1 accent-[#22FF88]"
                />
                {(activeImageLayer.outlineStyle === 'custom' ||
                  activeImageLayer.outlineStyle === 'double') && (
                  <input
                    type="color"
                    value={activeImageLayer.outlineColor || '#ffffff'}
                    onChange={(e) =>
                      onUpdateImageLayer(
                        activeImageLayer.id,
                        { outlineColor: e.target.value },
                        false
                      )
                    }
                    aria-label="Outline color"
                    className="w-8 h-7 rounded bg-black/40 border border-white/15 p-0.5 cursor-pointer"
                  />
                )}
              </div>
            )}
          </div>

          {/* Quick Filters & Adjustments */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-300">Quick Filters</span>
              <button
                type="button"
                onClick={() =>
                  onUpdateImageLayer(
                    activeImageLayer.id,
                    { brightness: 100, contrast: 100, saturation: 100, opacity: 1 },
                    true
                  )
                }
                className="text-[10px] text-slate-400 hover:text-white flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {FILTER_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() =>
                    onUpdateImageLayer(
                      activeImageLayer.id,
                      {
                        brightness: p.brightness,
                        contrast: p.contrast,
                        saturation: p.saturation,
                      },
                      true
                    )
                  }
                  className="h-7 rounded-md border border-white/12 bg-white/[0.04] hover:bg-white/[0.1] text-[10px] font-medium text-slate-200"
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="space-y-2 pt-1">
              {(
                [
                  ['opacity', 'Opacity', 0.1, 1, 0.05, `${Math.round((activeImageLayer.opacity ?? 1) * 100)}%`],
                  ['brightness', 'Brightness', 50, 160, 1, `${activeImageLayer.brightness ?? 100}%`],
                  ['contrast', 'Contrast', 50, 170, 1, `${activeImageLayer.contrast ?? 100}%`],
                  ['saturation', 'Saturation', 0, 200, 1, `${activeImageLayer.saturation ?? 100}%`],
                ] as const
              ).map(([key, label, min, max, step, display]) => (
                <label key={key} className="block space-y-0.5">
                  <div className="flex justify-between text-[10px] text-slate-400">
                    <span>{label}</span>
                    <span className="font-mono">{display}</span>
                  </div>
                  <input
                    type="range"
                    min={min}
                    max={max}
                    step={step}
                    value={activeImageLayer[key] ?? (key === 'opacity' ? 1 : 100)}
                    onChange={(e) =>
                      onUpdateImageLayer(
                        activeImageLayer.id,
                        { [key]: Number(e.target.value) } as Partial<ImageLayer>,
                        false
                      )
                    }
                    className="w-full accent-[#22FF88]"
                  />
                </label>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-xl border border-dashed border-white/15 bg-white/[0.02] text-center space-y-2">
          <ImagePlus className="w-7 h-7 text-slate-500 mx-auto" />
          <p className="text-xs text-slate-300 font-medium">No photo layer on this card yet</p>
          <p className="text-[11px] text-slate-500">
            Tap &ldquo;Add Photo&rdquo; above to insert a framed editable photo without changing your template.
          </p>
        </div>
      )}
    </div>
  );
};

export const NewsPhotoPanel = React.memo(NewsPhotoPanelBase);
