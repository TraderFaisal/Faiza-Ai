import React, { useEffect, useRef, useState } from 'react';
import {
  Crop,
  Eraser,
  FlipHorizontal,
  Layers,
  Loader2,
  Plus,
  Redo2,
  RotateCcw,
  Trash2,
  Undo2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  processUploadImageFile,
  removeImageBackgroundClient,
} from '../../services/posterStudio/imageProcessing.ts';
import {
  LOGO_BACKGROUND_OPTIONS,
  createShapeLayer,
} from '../../services/logoStudio/logoPromptEngine.ts';
import { renderLogoDocumentToCanvas } from '../../services/logoStudio/logoExportEngine.ts';
import type {
  LogoBackgroundStyle,
  LogoCanvasDocument,
  LogoShapeLayer,
  LogoShapeType,
} from '../../types/logoStudio.ts';

interface LogoCanvasProps {
  doc: LogoCanvasDocument;
  canUndo: boolean;
  canRedo: boolean;
  onUpdateDoc: (updater: (prev: LogoCanvasDocument) => LogoCanvasDocument, recordHistory?: boolean) => void;
  onUndo: () => void;
  onRedo: () => void;
  onResetCanvas: () => void;
  compactPreviewOnly?: boolean;
}

type DragTarget =
  | { kind: 'mascot' }
  | { kind: 'brand' }
  | { kind: 'tagline' }
  | { kind: 'shape'; id: string };

const SHAPE_LIBRARY: Array<{ type: LogoShapeType; label: string }> = [
  { type: 'shield', label: 'Shield' },
  { type: 'hexagon', label: 'Hexagon' },
  { type: 'circle-ring', label: 'Halo Ring' },
  { type: 'diamond', label: 'Diamond' },
  { type: 'crown', label: 'Crown' },
  { type: 'lightning', label: 'Bolt' },
  { type: 'star-burst', label: 'Burst' },
  { type: 'bracket-frame', label: 'Brackets' },
  { type: 'crosshair', label: 'Crosshair' },
  { type: 'slash-bar', label: 'Slash' },
];

export const LogoCanvas: React.FC<LogoCanvasProps> = ({
  doc,
  canUndo,
  canRedo,
  onUpdateDoc,
  onUndo,
  onRedo,
  onResetCanvas,
  compactPreviewOnly = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [selectedLayer, setSelectedLayer] = useState<string>('mascot');
  const [dragging, setDragging] = useState<DragTarget | null>(null);
  const [removingBg, setRemovingBg] = useState(false);
  const [bgTolerance, setBgTolerance] = useState(42);
  const [bgMessage, setBgMessage] = useState<string | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);

  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const aspectClass =
    doc.aspectRatio === '4:5'
      ? 'aspect-[4/5]'
      : doc.aspectRatio === '16:9'
        ? 'aspect-[16/9]'
        : 'aspect-square';

  const logicalSize =
    doc.aspectRatio === '4:5'
      ? { w: 720, h: 900 }
      : doc.aspectRatio === '16:9'
        ? { w: 960, h: 540 }
        : { w: 768, h: 768 };

  useEffect(() => {
    let active = true;
    const render = async () => {
      const target = canvasRef.current;
      if (!target) return;
      try {
        const rendered = await renderLogoDocumentToCanvas(
          doc,
          logicalSize.w,
          logicalSize.h,
          doc.backgroundStyle === 'transparent'
        );
        if (!active) return;
        target.width = logicalSize.w;
        target.height = logicalSize.h;
        const ctx = target.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, target.width, target.height);
          ctx.drawImage(rendered, 0, 0);
        }
        setRenderError(null);
      } catch (err) {
        if (active) {
          setRenderError(err instanceof Error ? err.message : 'Preview render error');
        }
      }
    };
    void render();
    return () => {
      active = false;
    };
  }, [doc, logicalSize.w, logicalSize.h]);

  const getPointerCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { rect, clientX: e.clientX, clientY: e.clientY };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (compactPreviewOnly) return;
    const { rect, clientX, clientY } = getPointerCoords(e);
    const px = ((clientX - rect.left) / rect.width) * 100;
    const py = ((clientY - rect.top) / rect.height) * 100;

    // Pick closest active target
    let target: DragTarget | null = null;
    if (selectedLayer === 'brand' || (doc.brandText.visible && Math.abs(py - doc.brandText.y) < 9)) {
      target = { kind: 'brand' };
    } else if (selectedLayer === 'tagline' || (doc.taglineText.visible && Math.abs(py - doc.taglineText.y) < 6)) {
      target = { kind: 'tagline' };
    } else if (selectedLayer.startsWith('shape:')) {
      target = { kind: 'shape', id: selectedLayer.slice(6) };
    } else if (doc.mascotImageDataUrl) {
      target = { kind: 'mascot' };
    } else if (doc.shapes.length > 0) {
      target = { kind: 'shape', id: doc.shapes[doc.shapes.length - 1].id };
    }

    if (!target) return;

    let origX = 50;
    let origY = 50;
    if (target.kind === 'mascot') {
      origX = doc.mascotTransform.x;
      origY = doc.mascotTransform.y;
    } else if (target.kind === 'brand') {
      origX = doc.brandText.x;
      origY = doc.brandText.y;
    } else if (target.kind === 'tagline') {
      origX = doc.taglineText.x;
      origY = doc.taglineText.y;
    } else if (target.kind === 'shape') {
      const sh = doc.shapes.find((s) => s.id === target.id);
      if (sh) {
        origX = sh.x;
        origY = sh.y;
      }
    }

    void px;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(target);
    dragStartRef.current = { clientX, clientY, origX, origY };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragging || !dragStartRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = ((e.clientX - dragStartRef.current.clientX) / rect.width) * 100;
    const dy = ((e.clientY - dragStartRef.current.clientY) / rect.height) * 100;
    const nx = Math.max(4, Math.min(96, dragStartRef.current.origX + dx));
    const ny = Math.max(4, Math.min(96, dragStartRef.current.origY + dy));

    onUpdateDoc((prev) => {
      if (dragging.kind === 'mascot') {
        return { ...prev, mascotTransform: { ...prev.mascotTransform, x: nx, y: ny } };
      }
      if (dragging.kind === 'brand') {
        return { ...prev, brandText: { ...prev.brandText, x: nx, y: ny } };
      }
      if (dragging.kind === 'tagline') {
        return { ...prev, taglineText: { ...prev.taglineText, x: nx, y: ny } };
      }
      return {
        ...prev,
        shapes: prev.shapes.map((s) => (s.id === dragging.id ? { ...s, x: nx, y: ny } : s)),
      };
    }, false);
  };

  const handlePointerUp = () => {
    if (dragging) {
      setDragging(null);
      dragStartRef.current = null;
      onUpdateDoc((prev) => ({ ...prev, updatedAt: new Date().toISOString() }), true);
    }
  };

  const handleUploadMascot = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const processed = await processUploadImageFile(file, 1024);
      setBgMessage(null);
      onUpdateDoc((prev) => ({
        ...prev,
        mascotImageDataUrl: processed.dataUrl,
        mascotOriginalDataUrl: processed.dataUrl,
        hasVectorOnlyContent: false,
        updatedAt: new Date().toISOString(),
      }));
      setSelectedLayer('mascot');
    } catch (err) {
      setBgMessage(err instanceof Error ? err.message : 'Failed to load mascot image.');
    }
  };

  const handleRemoveBackground = async () => {
    const source = doc.mascotOriginalDataUrl || doc.mascotImageDataUrl;
    if (!source) return;
    setRemovingBg(true);
    setBgMessage(null);
    try {
      const result = await removeImageBackgroundClient(source, {
        tolerance: bgTolerance,
        feather: 14,
        mode: 'flood',
      });
      onUpdateDoc((prev) => ({
        ...prev,
        mascotImageDataUrl: result.dataUrl,
        mascotOriginalDataUrl: prev.mascotOriginalDataUrl || source,
        updatedAt: new Date().toISOString(),
      }));
      setBgMessage(`Edge background cutout complete (${Math.round(result.removedRatio * 100)}% removed).`);
    } catch (err) {
      setBgMessage(err instanceof Error ? err.message : 'Background removal failed.');
    } finally {
      setRemovingBg(false);
    }
  };

  const handleRestoreOriginal = () => {
    if (!doc.mascotOriginalDataUrl) return;
    onUpdateDoc((prev) => ({
      ...prev,
      mascotImageDataUrl: prev.mascotOriginalDataUrl || prev.mascotImageDataUrl,
      updatedAt: new Date().toISOString(),
    }));
    setBgMessage('Restored original mascot artwork.');
  };

  const handleAddShape = (type: LogoShapeType) => {
    const nextShape = createShapeLayer(type, {
      strokeColor: doc.backgroundSecondaryColor || '#22FF88',
      fillColor: doc.backgroundAccentColor || '#A855F7',
      glowColor: doc.backgroundAccentColor || '#A855F7',
    });
    onUpdateDoc((prev) => ({
      ...prev,
      shapes: [...prev.shapes, nextShape],
      updatedAt: new Date().toISOString(),
    }));
    setSelectedLayer(`shape:${nextShape.id}`);
  };

  const activeShape: LogoShapeLayer | undefined = selectedLayer.startsWith('shape:')
    ? doc.shapes.find((s) => s.id === selectedLayer.slice(6))
    : undefined;

  const mt = doc.mascotTransform;

  const checkerboardBg =
    'bg-[linear-gradient(45deg,#171a24_25%,transparent_25%),linear-gradient(-45deg,#171a24_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#171a24_75%),linear-gradient(-45deg,transparent_75%,#171a24_75%)] bg-[length:20px_20px] bg-[position:0_0,0_10px,10px_-10px,-10px_0] bg-[#0c0e14]';

  return (
    <div className="space-y-4">
      {/* Canvas Stage */}
      <div className="rounded-3xl bg-[#090B12] border border-white/10 p-3 sm:p-4 space-y-3 shadow-[0_20px_60px_rgba(0,0,0,0.65)]">
        {/* Stage Toolbar */}
        {!compactPreviewOnly && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                aria-label="Undo"
                className="min-h-[40px] min-w-[40px] rounded-xl bg-white/5 border border-white/10 text-white disabled:opacity-35 flex items-center justify-center hover:border-[#A855F7]"
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onRedo}
                disabled={!canRedo}
                aria-label="Redo"
                className="min-h-[40px] min-w-[40px] rounded-xl bg-white/5 border border-white/10 text-white disabled:opacity-35 flex items-center justify-center hover:border-[#A855F7]"
              >
                <Redo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
                aria-label="Zoom out"
                className="min-h-[40px] min-w-[40px] rounded-xl bg-white/5 border border-white/10 text-white flex items-center justify-center hover:border-[#22FF88]"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="text-[11px] font-mono text-[#CBD5E1] min-w-[42px] text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
                aria-label="Zoom in"
                className="min-h-[40px] min-w-[40px] rounded-xl bg-white/5 border border-white/10 text-white flex items-center justify-center hover:border-[#22FF88]"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <input
                ref={uploadInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => void handleUploadMascot(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => uploadInputRef.current?.click()}
                className="min-h-[40px] px-3 rounded-xl bg-white/5 border border-white/15 text-[11px] font-semibold text-white hover:border-[#22FF88] flex items-center gap-1.5 whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5 text-[#22FF88]" />
                <span>Upload Art</span>
              </button>
              <button
                type="button"
                onClick={onResetCanvas}
                className="min-h-[40px] px-3 rounded-xl bg-white/5 border border-white/10 text-[11px] font-semibold text-[#CBD5E1] hover:text-rose-300 hover:border-rose-500/40 flex items-center gap-1.5 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>
        )}

        {/* Viewport */}
        <div className={`w-full overflow-auto rounded-2xl flex items-center justify-center p-2 sm:p-4 ${checkerboardBg} min-h-[280px] sm:min-h-[380px]`}>
          <div
            style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
            className={`relative w-full max-w-[460px] ${aspectClass} rounded-xl overflow-hidden shadow-[0_0_50px_rgba(168,85,247,0.18)] border border-white/15 transition-transform duration-150`}
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className={`w-full h-full block touch-none ${compactPreviewOnly ? '' : 'cursor-grab active:cursor-grabbing'}`}
            />
            {!doc.mascotImageDataUrl && doc.shapes.length === 0 && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 text-center p-6">
                <span className="text-sm font-semibold text-white/90">Ready for Your Original Mascot</span>
                <span className="text-xs text-[#94A3B8] max-w-[260px]">
                  Click AI Generate, pick an editable Vector Emblem from Templates, or upload your own artwork.
                </span>
              </div>
            )}
          </div>
        </div>

        {renderError && (
          <p className="text-xs text-rose-400">{renderError}</p>
        )}

        {!compactPreviewOnly && (
          <p className="text-[11px] text-[#94A3B8] text-center">
            Drag directly on the canvas to reposition the active layer ({selectedLayer.startsWith('shape:') ? 'Vector Shape' : selectedLayer}).
          </p>
        )}
      </div>

      {/* Interactive Layer Controls (Hidden in compact live preview) */}
      {!compactPreviewOnly && (
        <div className="space-y-3">
          {/* Layer Selector */}
          <div className="rounded-2xl bg-[#0C0F1A]/85 backdrop-blur-md border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#22FF88] flex items-center gap-1.5">
                <Layers className="w-4 h-4" />
                <span>Active Layer</span>
              </h3>
              <span className="text-[11px] text-[#94A3B8]">
                {doc.hasVectorOnlyContent && !doc.mascotImageDataUrl ? 'Pure Vector' : 'Layered Canvas'}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'mascot', label: 'Mascot' },
                { id: 'brand', label: 'Brand Text' },
                { id: 'tagline', label: 'Tagline' },
                ...doc.shapes.map((s) => ({ id: `shape:${s.id}`, label: s.label })),
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedLayer(item.id)}
                  className={`min-h-[38px] px-3 rounded-xl text-[11px] font-semibold border whitespace-nowrap transition-colors ${
                    selectedLayer === item.id
                      ? 'bg-[#A855F7]/25 border-[#A855F7] text-white'
                      : 'bg-[#06070B] border-white/10 text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Mascot Transform + Background Removal */}
            {selectedLayer === 'mascot' && (
              <div className="space-y-3 pt-2 border-t border-white/10">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                  <label className="space-y-1 block">
                    <div className="flex justify-between text-[#CBD5E1]">
                      <span>Scale</span>
                      <span className="font-mono">{Math.round(mt.scale * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.35}
                      max={1.9}
                      step={0.02}
                      value={mt.scale}
                      onChange={(e) =>
                        onUpdateDoc((prev) => ({
                          ...prev,
                          mascotTransform: { ...prev.mascotTransform, scale: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-[#A855F7]"
                    />
                  </label>
                  <label className="space-y-1 block">
                    <div className="flex justify-between text-[#CBD5E1]">
                      <span>Rotation</span>
                      <span className="font-mono">{mt.rotation}°</span>
                    </div>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      value={mt.rotation}
                      onChange={(e) =>
                        onUpdateDoc((prev) => ({
                          ...prev,
                          mascotTransform: { ...prev.mascotTransform, rotation: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-[#A855F7]"
                    />
                  </label>
                  <label className="space-y-1 block">
                    <div className="flex justify-between text-[#CBD5E1]">
                      <span>Mascot Neon Glow</span>
                      <span className="font-mono">{mt.glowBlur}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={48}
                      value={mt.glowBlur}
                      onChange={(e) =>
                        onUpdateDoc((prev) => ({
                          ...prev,
                          mascotTransform: { ...prev.mascotTransform, glowBlur: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-[#22FF88]"
                    />
                  </label>
                  <label className="space-y-1 block">
                    <div className="flex justify-between text-[#CBD5E1]">
                      <span>Contrast</span>
                      <span className="font-mono">{mt.contrast}%</span>
                    </div>
                    <input
                      type="range"
                      min={60}
                      max={150}
                      value={mt.contrast}
                      onChange={(e) =>
                        onUpdateDoc((prev) => ({
                          ...prev,
                          mascotTransform: { ...prev.mascotTransform, contrast: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-[#22FF88]"
                    />
                  </label>
                </div>

                {/* Crop, Flip, Glow Color */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateDoc((prev) => ({
                        ...prev,
                        mascotTransform: { ...prev.mascotTransform, flipX: !prev.mascotTransform.flipX },
                      }))
                    }
                    className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                      mt.flipX
                        ? 'bg-[#A855F7]/25 border-[#A855F7] text-white'
                        : 'bg-[#06070B] border-white/10 text-[#CBD5E1]'
                    }`}
                  >
                    <FlipHorizontal className="w-3.5 h-3.5" />
                    <span>Flip</span>
                  </button>

                  <div className="flex items-center gap-1.5 px-2.5 min-h-[40px] rounded-xl bg-[#06070B] border border-white/10">
                    <Crop className="w-3.5 h-3.5 text-[#C084FC]" />
                    <select
                      value={mt.cropMode}
                      onChange={(e) =>
                        onUpdateDoc((prev) => ({
                          ...prev,
                          mascotTransform: {
                            ...prev.mascotTransform,
                            cropMode: e.target.value as LogoCanvasDocument['mascotTransform']['cropMode'],
                          },
                        }))
                      }
                      className="bg-transparent text-xs text-white focus:outline-none"
                    >
                      <option value="none" className="bg-[#0C0F1A]">No Crop</option>
                      <option value="circle" className="bg-[#0C0F1A]">Circle</option>
                      <option value="rounded" className="bg-[#0C0F1A]">Rounded</option>
                      <option value="shield" className="bg-[#0C0F1A]">Shield</option>
                      <option value="hexagon" className="bg-[#0C0F1A]">Hexagon</option>
                    </select>
                  </div>

                  <label className="flex items-center gap-2 px-2.5 min-h-[40px] rounded-xl bg-[#06070B] border border-white/10 cursor-pointer">
                    <input
                      type="color"
                      value={mt.glowColor}
                      onChange={(e) =>
                        onUpdateDoc((prev) => ({
                          ...prev,
                          mascotTransform: { ...prev.mascotTransform, glowColor: e.target.value },
                        }))
                      }
                      className="w-5 h-5 border-0 bg-transparent cursor-pointer"
                    />
                    <span className="text-[11px] text-[#CBD5E1]">Glow</span>
                  </label>
                </div>

                {/* Background Removal Cutout */}
                {doc.mascotImageDataUrl && (
                  <div className="rounded-xl bg-[#06070B] border border-white/10 p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                        <Eraser className="w-3.5 h-3.5 text-[#22FF88]" />
                        <span>Remove Mascot Background</span>
                      </span>
                      <span className="text-[11px] font-mono text-[#94A3B8]">
                        Tolerance {bgTolerance}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={120}
                      value={bgTolerance}
                      onChange={(e) => setBgTolerance(Number(e.target.value))}
                      className="w-full accent-[#22FF88]"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={removingBg}
                        onClick={() => void handleRemoveBackground()}
                        className="min-h-[40px] px-3.5 rounded-xl bg-[#22FF88]/15 hover:bg-[#22FF88]/25 border border-[#22FF88]/50 text-[#22FF88] text-xs font-semibold flex items-center gap-1.5 disabled:opacity-60"
                      >
                        {removingBg ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Eraser className="w-3.5 h-3.5" />}
                        <span>{removingBg ? 'Removing...' : 'Cut Out Edge Background'}</span>
                      </button>
                      {doc.mascotOriginalDataUrl && doc.mascotOriginalDataUrl !== doc.mascotImageDataUrl && (
                        <button
                          type="button"
                          onClick={handleRestoreOriginal}
                          className="min-h-[40px] px-3 rounded-xl border border-white/15 text-xs text-[#CBD5E1] hover:text-white"
                        >
                          Restore Original
                        </button>
                      )}
                    </div>
                    {bgMessage && <p className="text-[11px] text-[#94A3B8]">{bgMessage}</p>}
                  </div>
                )}
              </div>
            )}

            {/* Shape Layer Controls */}
            {activeShape && (
              <div className="space-y-3 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white">{activeShape.label}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDoc((prev) => ({
                          ...prev,
                          shapes: prev.shapes.map((s) =>
                            s.id === activeShape.id
                              ? { ...s, layerOrder: s.layerOrder === 'behind' ? 'front' : 'behind' }
                              : s
                          ),
                        }))
                      }
                      className="min-h-[36px] px-2.5 rounded-lg border border-white/15 text-[11px] text-[#CBD5E1]"
                    >
                      {activeShape.layerOrder === 'behind' ? 'Move Front' : 'Send Behind'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateDoc((prev) => ({
                          ...prev,
                          shapes: prev.shapes.filter((s) => s.id !== activeShape.id),
                        }));
                        setSelectedLayer('mascot');
                      }}
                      aria-label="Delete shape"
                      className="min-h-[36px] min-w-[36px] rounded-lg border border-rose-500/35 text-rose-400 flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 text-[11px]">
                  <label className="space-y-1 block">
                    <span className="text-[#CBD5E1]">Scale ({Math.round(activeShape.scale * 100)}%)</span>
                    <input
                      type="range"
                      min={0.3}
                      max={2.4}
                      step={0.05}
                      value={activeShape.scale}
                      onChange={(e) =>
                        onUpdateDoc((prev) => ({
                          ...prev,
                          shapes: prev.shapes.map((s) =>
                            s.id === activeShape.id ? { ...s, scale: Number(e.target.value) } : s
                          ),
                        }))
                      }
                      className="w-full accent-[#A855F7]"
                    />
                  </label>
                  <label className="space-y-1 block">
                    <span className="text-[#CBD5E1]">Rotate ({activeShape.rotation}°)</span>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      value={activeShape.rotation}
                      onChange={(e) =>
                        onUpdateDoc((prev) => ({
                          ...prev,
                          shapes: prev.shapes.map((s) =>
                            s.id === activeShape.id ? { ...s, rotation: Number(e.target.value) } : s
                          ),
                        }))
                      }
                      className="w-full accent-[#A855F7]"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <label className="flex items-center gap-2 px-2.5 min-h-[40px] rounded-xl bg-[#06070B] border border-white/10">
                    <input
                      type="color"
                      value={activeShape.fillColor}
                      onChange={(e) =>
                        onUpdateDoc((prev) => ({
                          ...prev,
                          shapes: prev.shapes.map((s) =>
                            s.id === activeShape.id ? { ...s, fillColor: e.target.value } : s
                          ),
                        }))
                      }
                      className="w-5 h-5 border-0 bg-transparent"
                    />
                    <span className="text-[11px] text-[#CBD5E1]">Fill</span>
                  </label>
                  <label className="flex items-center gap-2 px-2.5 min-h-[40px] rounded-xl bg-[#06070B] border border-white/10">
                    <input
                      type="color"
                      value={activeShape.strokeColor}
                      onChange={(e) =>
                        onUpdateDoc((prev) => ({
                          ...prev,
                          shapes: prev.shapes.map((s) =>
                            s.id === activeShape.id ? { ...s, strokeColor: e.target.value } : s
                          ),
                        }))
                      }
                      className="w-5 h-5 border-0 bg-transparent"
                    />
                    <span className="text-[11px] text-[#CBD5E1]">Stroke</span>
                  </label>
                  <label className="flex items-center gap-2 px-2.5 min-h-[40px] rounded-xl bg-[#06070B] border border-white/10">
                    <input
                      type="color"
                      value={activeShape.glowColor}
                      onChange={(e) =>
                        onUpdateDoc((prev) => ({
                          ...prev,
                          shapes: prev.shapes.map((s) =>
                            s.id === activeShape.id ? { ...s, glowColor: e.target.value } : s
                          ),
                        }))
                      }
                      className="w-5 h-5 border-0 bg-transparent"
                    />
                    <span className="text-[11px] text-[#CBD5E1]">Glow</span>
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* Background Style & Vector Shapes */}
          <div className="rounded-2xl bg-[#0C0F1A]/85 backdrop-blur-md border border-white/10 p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="space-y-1 block">
                <span className="text-[11px] text-[#94A3B8]">Canvas Background</span>
                <select
                  value={doc.backgroundStyle}
                  onChange={(e) =>
                    onUpdateDoc((prev) => ({
                      ...prev,
                      backgroundStyle: e.target.value as LogoBackgroundStyle,
                    }))
                  }
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#06070B] border border-white/15 text-xs text-white focus:outline-none focus:border-[#A855F7]"
                >
                  {LOGO_BACKGROUND_OPTIONS.map((bg) => (
                    <option key={bg.id} value={bg.id}>{bg.label}</option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-2 items-end">
                <label className="flex items-center gap-2 px-2.5 min-h-[42px] rounded-xl bg-[#06070B] border border-white/10">
                  <input
                    type="color"
                    value={doc.backgroundColor}
                    onChange={(e) =>
                      onUpdateDoc((prev) => ({ ...prev, backgroundColor: e.target.value }))
                    }
                    className="w-5 h-5 border-0 bg-transparent"
                  />
                  <span className="text-[11px] text-[#CBD5E1]">Base</span>
                </label>
                <label className="flex items-center gap-2 px-2.5 min-h-[42px] rounded-xl bg-[#06070B] border border-white/10">
                  <input
                    type="color"
                    value={doc.backgroundAccentColor}
                    onChange={(e) =>
                      onUpdateDoc((prev) => ({ ...prev, backgroundAccentColor: e.target.value }))
                    }
                    className="w-5 h-5 border-0 bg-transparent"
                  />
                  <span className="text-[11px] text-[#CBD5E1]">Accent</span>
                </label>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] text-[#94A3B8] flex items-center gap-1">
                <Plus className="w-3.5 h-3.5 text-[#22FF88]" />
                <span>Add Vector Emblem / Icon</span>
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                {SHAPE_LIBRARY.map((sh) => (
                  <button
                    key={sh.type}
                    type="button"
                    onClick={() => handleAddShape(sh.type)}
                    className="min-h-[38px] px-2 rounded-xl bg-[#06070B] border border-white/10 hover:border-[#22FF88]/60 text-[11px] text-[#CBD5E1] hover:text-white truncate transition-colors"
                  >
                    + {sh.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
