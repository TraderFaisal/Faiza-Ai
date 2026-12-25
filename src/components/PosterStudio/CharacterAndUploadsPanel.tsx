import React, { useRef, useState } from 'react';
import { Scissors, Trash2, Upload, User } from 'lucide-react';
import type {
  CutoutOutlineStyle,
  ImageClipMask,
  ImageLayer,
  SavedPosterAsset,
} from '../../types/posterStudio.ts';
import {
  processUploadImageFile,
  removeImageBackgroundClient,
} from '../../services/posterStudio/imageProcessing.ts';

interface CharacterAndUploadsPanelProps {
  assets: SavedPosterAsset[];
  selectedImageLayer: ImageLayer | null;
  targetPlaceholderId: string | null;
  onAddOrReplaceImage: (
    dataUrl: string,
    name: string,
    width: number,
    height: number,
    replaceLayerId?: string | null
  ) => void;
  onSaveAsset: (payload: {
    name: string;
    assetType: 'character' | 'background' | 'element';
    mimeType: string;
    dataUrl: string;
    width: number;
    height: number;
  }) => Promise<void>;
  onDeleteAsset: (id: string) => Promise<void>;
  onUpdateImageLayer: (id: string, patch: Partial<ImageLayer>, recordHistory?: boolean) => void;
  onOpenCutoutRefine?: (layer: ImageLayer) => void;
  sampledTargetRgb?: [number, number, number] | null;
  onClearSampledRgb?: () => void;
}

const OUTLINE_OPTIONS: Array<{ id: CutoutOutlineStyle; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'white', label: 'White' },
  { id: 'double', label: 'Double' },
  { id: 'red', label: 'Crimson' },
  { id: 'black', label: 'Black' },
  { id: 'gold', label: 'Gold' },
  { id: 'custom', label: 'Custom' },
];

const MASK_OPTIONS: Array<{ id: ImageClipMask; label: string }> = [
  { id: 'none', label: 'Full' },
  { id: 'circle', label: 'Circle' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'arch', label: 'Arch' },
  { id: 'hexagon', label: 'Hexagon' },
  { id: 'diamond', label: 'Diamond' },
];

export const CharacterAndUploadsPanel: React.FC<CharacterAndUploadsPanelProps> = ({
  assets,
  selectedImageLayer,
  targetPlaceholderId,
  onAddOrReplaceImage,
  onSaveAsset,
  onDeleteAsset,
  onUpdateImageLayer,
  onOpenCutoutRefine,
  sampledTargetRgb,
  onClearSampledRgb,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [tolerance, setTolerance] = useState(42);
  const [feather, setFeather] = useState(14);
  const [removalMode, setRemovalMode] = useState<'flood' | 'global'>('flood');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
      setStatusMsg('Please upload PNG, JPG, JPEG, or WEBP.');
      return;
    }
    setBusy(true);
    setStatusMsg(null);
    try {
      const processed = await processUploadImageFile(file, 1400);
      const name = file.name.replace(/\.(png|jpe?g|webp)$/i, '').slice(0, 60) || 'Portrait';
      onAddOrReplaceImage(
        processed.dataUrl,
        name,
        processed.width,
        processed.height,
        targetPlaceholderId
      );
      await onSaveAsset({
        name,
        assetType: 'character',
        mimeType: processed.mimeType,
        dataUrl: processed.dataUrl,
        width: processed.width,
        height: processed.height,
      });
      setStatusMsg(
        targetPlaceholderId
          ? 'Portrait placed into template frame and saved to your library.'
          : 'Image added to canvas and saved to your character library.'
      );
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to process image.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveBackground = async () => {
    if (!selectedImageLayer || !selectedImageLayer.src) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await removeImageBackgroundClient(selectedImageLayer.src, {
        tolerance,
        feather,
        mode: removalMode,
        targetRgb: sampledTargetRgb || undefined,
      });
      onUpdateImageLayer(
        selectedImageLayer.id,
        { src: res.dataUrl, hasCutoutApplied: true },
        true
      );
      setStatusMsg(
        `Removed ${Math.round(res.removedRatio * 100)}% backdrop pixels. Adjust tolerance or use Undo if needed.`
      );
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Background removal failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col h-full min-h-0 overflow-y-auto p-3 space-y-4">
      <div className="space-y-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
          <User className="w-3.5 h-3.5 text-rose-400" />
          Characters & Portraits
        </h3>

        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleUpload}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          className="w-full h-10 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-xs font-medium text-white flex items-center justify-center gap-2 transition-colors"
        >
          <Upload className="w-4 h-4" />
          {busy
            ? 'Processing...'
            : targetPlaceholderId
              ? 'Upload Portrait Into Selected Slot'
              : 'Upload Portrait / Cutout PNG'}
        </button>

        {statusMsg && (
          <p className="text-[11px] leading-snug text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-md px-2.5 py-2">
            {statusMsg}
          </p>
        )}
      </div>

      {/* Real Client-Side Background Remover */}
      {selectedImageLayer && selectedImageLayer.src && (
        <div className="border-t border-white/10 pt-3.5 space-y-3">
          <h4 className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
            <Scissors className="w-3.5 h-3.5 text-cyan-400" />
            Remove Background (In-Browser)
          </h4>
          <p className="text-[10px] text-slate-400 leading-relaxed">
            Best for solid, white, studio, or uniform backdrops. Edge flood-fill preserves matching
            inner colors like white clothing. For complex crowded backgrounds, adjust tolerance or
            upload a transparent PNG.
          </p>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setRemovalMode('flood')}
              className={`h-7 rounded text-[11px] font-medium border ${
                removalMode === 'flood'
                  ? 'border-cyan-500 bg-cyan-500/20 text-white'
                  : 'border-white/10 bg-white/5 text-slate-300'
              }`}
            >
              Edge Flood-Fill
            </button>
            <button
              type="button"
              onClick={() => setRemovalMode('global')}
              className={`h-7 rounded text-[11px] font-medium border ${
                removalMode === 'global'
                  ? 'border-cyan-500 bg-cyan-500/20 text-white'
                  : 'border-white/10 bg-white/5 text-slate-300'
              }`}
            >
              Global Color Key
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="text-[11px] text-slate-400 space-y-1">
              <div className="flex justify-between">
                <span>Tolerance</span>
                <span>{tolerance}</span>
              </div>
              <input
                type="range"
                min={10}
                max={140}
                value={tolerance}
                onChange={(e) => setTolerance(Number(e.target.value))}
                className="w-full accent-cyan-400"
              />
            </label>
            <label className="text-[11px] text-slate-400 space-y-1">
              <div className="flex justify-between">
                <span>Feather</span>
                <span>{feather}</span>
              </div>
              <input
                type="range"
                min={0}
                max={50}
                value={feather}
                onChange={(e) => setFeather(Number(e.target.value))}
                className="w-full accent-cyan-400"
              />
            </label>
          </div>

          {sampledTargetRgb && (
            <div className="flex items-center justify-between text-[11px] text-cyan-200 bg-cyan-500/10 border border-cyan-500/25 rounded px-2.5 py-1.5">
              <span className="flex items-center gap-2">
                <span
                  className="w-3.5 h-3.5 rounded border border-white/30"
                  style={{ backgroundColor: `rgb(${sampledTargetRgb.join(',')})` }}
                />
                Target BG Sampled
              </span>
              <button
                type="button"
                onClick={onClearSampledRgb}
                className="text-[10px] underline text-cyan-300"
              >
                Auto
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={handleRemoveBackground}
              disabled={busy}
              className="h-9 rounded-lg border border-cyan-500/40 bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-50 text-[11px] font-medium text-cyan-200 flex items-center justify-center gap-1"
            >
              <Scissors className="w-3.5 h-3.5" />
              Auto Cutout
            </button>
            <button
              type="button"
              onClick={() => onOpenCutoutRefine?.(selectedImageLayer)}
              className="h-9 rounded-lg border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 text-[11px] font-medium text-rose-200 flex items-center justify-center gap-1"
            >
              Brush / Eyedropper
            </button>
          </div>

          {/* Sticker Outline Controls */}
          <div className="space-y-1.5 pt-2 border-t border-white/10">
            <label className="text-[11px] font-medium text-slate-300">Cutout Sticker Outline</label>
            <div className="grid grid-cols-4 gap-1">
              {OUTLINE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    onUpdateImageLayer(selectedImageLayer.id, { outlineStyle: opt.id }, true)
                  }
                  className={`h-7 rounded text-[10px] font-medium border ${
                    selectedImageLayer.outlineStyle === opt.id
                      ? 'border-rose-500 bg-rose-500/20 text-white'
                      : 'border-white/10 bg-white/5 text-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {selectedImageLayer.outlineStyle !== 'none' && (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <label className="text-[11px] text-slate-400 space-y-1">
                  <div className="flex justify-between">
                    <span>Width</span>
                    <span>{selectedImageLayer.outlineWidth}px</span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={22}
                    value={selectedImageLayer.outlineWidth}
                    onChange={(e) =>
                      onUpdateImageLayer(
                        selectedImageLayer.id,
                        { outlineWidth: Number(e.target.value) },
                        false
                      )
                    }
                    className="w-full accent-rose-500"
                  />
                </label>
                <label className="text-[11px] text-slate-400 space-y-1">
                  <span>Outline Color</span>
                  <input
                    type="color"
                    value={selectedImageLayer.outlineColor}
                    onChange={(e) =>
                      onUpdateImageLayer(
                        selectedImageLayer.id,
                        { outlineColor: e.target.value },
                        false
                      )
                    }
                    className="w-full h-7 rounded bg-transparent border border-white/15 cursor-pointer"
                  />
                </label>
              </div>
            )}
          </div>

          {/* Clipping Mask */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-slate-300">Portrait Mask</label>
            <div className="grid grid-cols-3 gap-1">
              {MASK_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    onUpdateImageLayer(selectedImageLayer.id, { clipMask: opt.id }, true)
                  }
                  className={`h-7 rounded text-[11px] font-medium border ${
                    selectedImageLayer.clipMask === opt.id
                      ? 'border-rose-500 bg-rose-500/20 text-white'
                      : 'border-white/10 bg-white/5 text-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() =>
                onUpdateImageLayer(
                  selectedImageLayer.id,
                  { flipX: !selectedImageLayer.flipX },
                  true
                )
              }
              className="h-8 rounded border border-white/15 bg-white/5 hover:bg-white/10 text-[11px] text-slate-200"
            >
              Flip Horizontal
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateImageLayer(
                  selectedImageLayer.id,
                  { flipY: !selectedImageLayer.flipY },
                  true
                )
              }
              className="h-8 rounded border border-white/15 bg-white/5 hover:bg-white/10 text-[11px] text-slate-200"
            >
              Flip Vertical
            </button>
          </div>
        </div>
      )}

      {/* Personal Saved Character Library */}
      <div className="border-t border-white/10 pt-3.5 space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-semibold text-slate-200">Saved Uploads</h4>
          <span className="text-[11px] text-slate-500">{assets.length}</span>
        </div>

        {assets.length === 0 ? (
          <p className="text-[11px] text-slate-500 py-4 text-center">
            Uploaded portraits and cutouts are saved here for reuse across posters.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {assets.map((asset) => (
              <div
                key={asset.id}
                className="group relative rounded-lg border border-white/10 bg-black/40 p-1.5"
              >
                <button
                  type="button"
                  onClick={() =>
                    onAddOrReplaceImage(
                      asset.dataUrl,
                      asset.name,
                      asset.width || 600,
                      asset.height || 600,
                      targetPlaceholderId
                    )
                  }
                  className="w-full space-y-1 text-left"
                >
                  <div
                    className="w-full h-24 rounded flex items-center justify-center overflow-hidden"
                    style={{
                      backgroundImage:
                        'repeating-conic-gradient(#1f2937 0% 25%, #111827 0% 50%)',
                      backgroundSize: '12px 12px',
                    }}
                  >
                    <img
                      src={asset.dataUrl}
                      alt={asset.name}
                      className="max-w-full max-h-full object-contain"
                    />
                  </div>
                  <div className="text-[10px] text-slate-300 truncate">{asset.name}</div>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteAsset(asset.id)}
                  aria-label={`Delete ${asset.name}`}
                  className="absolute top-2 right-2 p-1 rounded bg-black/80 text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
