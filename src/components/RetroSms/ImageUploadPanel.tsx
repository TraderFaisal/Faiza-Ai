import React, { useRef, useState } from 'react';
import { Eye, EyeOff, ImagePlus, Trash2, Upload } from 'lucide-react';
import type {
  RetroImageBlend,
  RetroImagePlacement,
  RetroUploadedImage,
} from '../../types/retroSms.ts';

interface ImageUploadPanelProps {
  image: RetroUploadedImage | null;
  onChange: (next: RetroUploadedImage | null) => void;
}

const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_FILE_BYTES = 4 * 1024 * 1024; // 4 MB

const PLACEMENTS: Array<{ id: RetroImagePlacement; label: string }> = [
  { id: 'center', label: 'Center' },
  { id: 'signature', label: 'Signature' },
  { id: 'statusbar', label: 'Status Bar' },
  { id: 'custom', label: 'Custom' },
];

const BLENDS: Array<{ id: RetroImageBlend; label: string; hint: string }> = [
  { id: 'retro-mono', label: 'Retro Mono', hint: 'Matches LCD ink' },
  { id: 'multiply', label: 'Multiply', hint: 'Blends into glow' },
  { id: 'normal', label: 'Original', hint: 'Keep full color' },
];

export const ImageUploadPanel: React.FC<ImageUploadPanelProps> = ({ image, onChange }) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const handleFile = (file: File | null | undefined) => {
    if (!file) return;
    setError(null);
    if (!ALLOWED_TYPES.has(file.type)) {
      setError('Please upload a PNG, JPG, or WEBP image.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError('Image is too large. Keep it under 4 MB for fast export.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setError('Unable to read image file.');
        return;
      }
      onChange({
        dataUrl: reader.result,
        name: file.name.slice(0, 64),
        placement: image?.placement || 'center',
        size: image?.size || 96,
        offsetX: 0,
        offsetY: 0,
        rotation: 0,
        opacity: image?.opacity ?? 0.92,
        blendMode: image?.blendMode || 'retro-mono',
        visible: true,
      });
    };
    reader.onerror = () => setError('Failed to load selected image.');
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-4">
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          handleFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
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
        className={`w-full rounded-xl border border-dashed px-4 py-6 text-center transition-colors flex flex-col items-center gap-2 ${
          dragging
            ? 'border-[#FF9900] bg-[#FF9900]/12'
            : 'border-white/20 bg-neutral-900/60 hover:border-[#FF9900]/60'
        }`}
      >
        {image ? (
          <Upload className="w-5 h-5 text-[#FF9900]" />
        ) : (
          <ImagePlus className="w-6 h-6 text-[#FF9900]" />
        )}
        <span className="text-xs font-medium text-white">
          {image ? 'Replace Image' : 'Upload PNG, JPG, or WEBP'}
        </span>
        <span className="text-[11px] text-neutral-400">
          Supports transparent stickers &amp; icons · Max 4 MB
        </span>
      </button>

      {error && (
        <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      {image && (
        <div className="space-y-4 pt-2 border-t border-white/10">
          <div className="flex items-center justify-between gap-2 bg-neutral-900 border border-white/10 rounded-lg px-3 py-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={image.dataUrl}
                alt={image.name}
                className="w-9 h-9 rounded object-contain bg-neutral-800 shrink-0"
              />
              <span className="text-xs text-neutral-200 truncate">{image.name}</span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                aria-label={image.visible ? 'Hide image' : 'Show image'}
                onClick={() => onChange({ ...image, visible: !image.visible })}
                className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-md text-neutral-300 hover:bg-white/10"
              >
                {image.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </button>
              <button
                type="button"
                aria-label="Remove image"
                onClick={() => onChange(null)}
                className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-md text-rose-300 hover:bg-rose-500/15"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-neutral-300 block">Placement Area</span>
            <div className="grid grid-cols-2 gap-1.5">
              {PLACEMENTS.map((p) => {
                const active = image.placement === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      onChange({ ...image, placement: p.id, offsetX: 0, offsetY: 0 })
                    }
                    className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors min-h-[40px] ${
                      active
                        ? 'bg-[#FF9900] text-black border-[#FF9900]'
                        : 'bg-neutral-900 border-white/10 text-neutral-300 hover:border-white/25'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-neutral-300 block">Retro Blending</span>
            <div className="grid grid-cols-3 gap-1.5">
              {BLENDS.map((b) => {
                const active = image.blendMode === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    title={b.hint}
                    onClick={() => onChange({ ...image, blendMode: b.id })}
                    className={`px-2 py-2 rounded-lg text-[11px] font-medium border transition-colors min-h-[40px] ${
                      active
                        ? 'bg-[#FF9900]/16 border-[#FF9900] text-white'
                        : 'bg-neutral-900 border-white/10 text-neutral-400 hover:text-white'
                    }`}
                  >
                    {b.label}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="space-y-1 block">
            <div className="flex justify-between text-xs">
              <span className="text-neutral-300">Size</span>
              <span className="font-mono tabular-nums text-neutral-400">{image.size}px</span>
            </div>
            <input
              type="range"
              min={24}
              max={240}
              value={image.size}
              onChange={(e) => onChange({ ...image, size: Number(e.target.value) })}
              className="w-full accent-[#FF9900]"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <div className="flex justify-between text-[11px]">
                <span className="text-neutral-400">Position X</span>
                <span className="font-mono tabular-nums text-neutral-400">{image.offsetX}px</span>
              </div>
              <input
                type="range"
                min={-150}
                max={150}
                value={image.offsetX}
                onChange={(e) => onChange({ ...image, offsetX: Number(e.target.value) })}
                className="w-full accent-[#FF9900]"
              />
            </label>
            <label className="space-y-1 block">
              <div className="flex justify-between text-[11px]">
                <span className="text-neutral-400">Position Y</span>
                <span className="font-mono tabular-nums text-neutral-400">{image.offsetY}px</span>
              </div>
              <input
                type="range"
                min={-180}
                max={180}
                value={image.offsetY}
                onChange={(e) => onChange({ ...image, offsetY: Number(e.target.value) })}
                className="w-full accent-[#FF9900]"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <div className="flex justify-between text-[11px]">
                <span className="text-neutral-400">Rotation</span>
                <span className="font-mono tabular-nums text-neutral-400">{image.rotation}°</span>
              </div>
              <input
                type="range"
                min={-180}
                max={180}
                value={image.rotation}
                onChange={(e) => onChange({ ...image, rotation: Number(e.target.value) })}
                className="w-full accent-[#FF9900]"
              />
            </label>
            <label className="space-y-1 block">
              <div className="flex justify-between text-[11px]">
                <span className="text-neutral-400">Opacity</span>
                <span className="font-mono tabular-nums text-neutral-400">
                  {Math.round(image.opacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={image.opacity}
                onChange={(e) => onChange({ ...image, opacity: Number(e.target.value) })}
                className="w-full accent-[#FF9900]"
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
};
