import React, { useEffect, useRef, useState } from 'react';
import { Check, Eraser, Pipette, Paintbrush, RotateCcw, Undo2, X } from 'lucide-react';
import { loadImageElement } from '../../services/posterStudio/imageProcessing.ts';

interface CutoutRefineModalProps {
  open: boolean;
  src: string;
  onClose: () => void;
  onApply: (dataUrl: string) => void;
  onPickTargetColor?: (rgb: [number, number, number]) => void;
}

type ToolMode = 'erase' | 'restore' | 'eyedropper';

export const CutoutRefineModal: React.FC<CutoutRefineModalProps> = ({
  open,
  src,
  onClose,
  onApply,
  onPickTargetColor,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const originalDataRef = useRef<ImageData | null>(null);
  const undoStackRef = useRef<ImageData[]>([]);
  const drawingRef = useRef(false);

  const [tool, setTool] = useState<ToolMode>('erase');
  const [brushSize, setBrushSize] = useState(34);
  const [softness, setSoftness] = useState(0.35);
  const [canUndo, setCanUndo] = useState(false);
  const [sampledHex, setSampledHex] = useState<string | null>(null);
  const [dims, setDims] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [status, setStatus] = useState<string>('Paint over unwanted background edges to erase, or switch to Restore.');

  useEffect(() => {
    if (!open || !src) return;
    let active = true;
    (async () => {
      try {
        const img = await loadImageElement(src);
        if (!active || !canvasRef.current) return;
        const maxSide = 900;
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (w > maxSide || h > maxSide) {
          const s = maxSide / Math.max(w, h);
          w = Math.max(1, Math.round(w * s));
          h = Math.max(1, Math.round(h * s));
        }
        const canvas = canvasRef.current;
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        originalDataRef.current = ctx.getImageData(0, 0, w, h);
        undoStackRef.current = [];
        setCanUndo(false);
        setDims({ w, h });
      } catch {
        setStatus('Could not load this image for brush editing.');
      }
    })();
    return () => {
      active = false;
    };
  }, [open, src]);

  if (!open) return null;

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const applyBrushAt = (cx: number, cy: number) => {
    const canvas = canvasRef.current;
    const orig = originalDataRef.current;
    if (!canvas || !orig) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const r = Math.max(4, Math.round(brushSize));
    const x0 = Math.max(0, Math.floor(cx - r));
    const y0 = Math.max(0, Math.floor(cy - r));
    const x1 = Math.min(canvas.width - 1, Math.ceil(cx + r));
    const y1 = Math.min(canvas.height - 1, Math.ceil(cy + r));
    const w = x1 - x0 + 1;
    const h = y1 - y0 + 1;
    if (w <= 0 || h <= 0) return;

    const current = ctx.getImageData(x0, y0, w, h);
    const curD = current.data;
    const origD = orig.data;
    const innerR = r * (1 - Math.max(0, Math.min(0.85, softness)));

    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const dx = px - cx;
        const dy = py - cy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > r) continue;
        const strength =
          dist <= innerR ? 1 : Math.max(0, 1 - (dist - innerR) / Math.max(1, r - innerR));
        const ci = ((py - y0) * w + (px - x0)) * 4;
        const oi = (py * canvas.width + px) * 4;

        if (tool === 'erase') {
          curD[ci + 3] = Math.round(curD[ci + 3] * (1 - strength));
        } else if (tool === 'restore') {
          curD[ci] = origD[oi];
          curD[ci + 1] = origD[oi + 1];
          curD[ci + 2] = origD[oi + 2];
          curD[ci + 3] = Math.min(
            origD[oi + 3],
            Math.round(curD[ci + 3] + (origD[oi + 3] - curD[ci + 3]) * strength)
          );
        }
      }
    }
    ctx.putImageData(current, x0, y0);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasPoint(e);
    const canvas = canvasRef.current;
    if (!pt || !canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    if (tool === 'eyedropper') {
      const px = ctx.getImageData(Math.floor(pt.x), Math.floor(pt.y), 1, 1).data;
      const rgb: [number, number, number] = [px[0], px[1], px[2]];
      const hex = `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
      setSampledHex(hex);
      onPickTargetColor?.(rgb);
      setStatus(`Sampled background color ${hex} for flood-fill removal.`);
      return;
    }

    // Save undo snapshot before stroke
    const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
    undoStackRef.current = [...undoStackRef.current.slice(-11), snap];
    setCanUndo(true);
    drawingRef.current = true;
    applyBrushAt(pt.x, pt.y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || tool === 'eyedropper') return;
    const pt = getCanvasPoint(e);
    if (pt) applyBrushAt(pt.x, pt.y);
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    if (!canvas || undoStackRef.current.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const last = undoStackRef.current.pop();
    if (last) ctx.putImageData(last, 0, 0);
    setCanUndo(undoStackRef.current.length > 0);
  };

  const handleReset = () => {
    const canvas = canvasRef.current;
    if (!canvas || !originalDataRef.current) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.putImageData(originalDataRef.current, 0, 0);
    undoStackRef.current = [];
    setCanUndo(false);
    setStatus('Reset image to its state when opened.');
  };

  const handleSave = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    onApply(canvas.toDataURL('image/png'));
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-4xl max-h-[92vh] rounded-2xl border border-white/15 bg-[#0D111C] shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 shrink-0">
          <div>
            <h2 className="text-sm font-semibold text-white">Cutout Brush & Eyedropper Studio</h2>
            <p className="text-[11px] text-slate-400 truncate max-w-md">{status}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cutout editor"
            className="p-2 rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tools Bar */}
        <div className="px-4 py-2.5 border-b border-white/10 bg-[#0A0E18] flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setTool('erase')}
            className={`h-8 px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 ${
              tool === 'erase'
                ? 'border-rose-500 bg-rose-500/20 text-white'
                : 'border-white/10 bg-white/5 text-slate-300'
            }`}
          >
            <Eraser className="w-3.5 h-3.5" /> Erase
          </button>
          <button
            type="button"
            onClick={() => setTool('restore')}
            className={`h-8 px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 ${
              tool === 'restore'
                ? 'border-emerald-500 bg-emerald-500/20 text-white'
                : 'border-white/10 bg-white/5 text-slate-300'
            }`}
          >
            <Paintbrush className="w-3.5 h-3.5" /> Restore
          </button>
          <button
            type="button"
            onClick={() => setTool('eyedropper')}
            className={`h-8 px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 ${
              tool === 'eyedropper'
                ? 'border-cyan-500 bg-cyan-500/20 text-white'
                : 'border-white/10 bg-white/5 text-slate-300'
            }`}
          >
            <Pipette className="w-3.5 h-3.5" /> Pick BG Color
          </button>

          {sampledHex && (
            <div className="flex items-center gap-1.5 px-2 h-8 rounded border border-white/15 bg-black/40 text-[11px] font-mono text-slate-200">
              <span className="w-3.5 h-3.5 rounded border border-white/25" style={{ backgroundColor: sampledHex }} />
              {sampledHex}
            </div>
          )}

          <div className="flex items-center gap-2 ml-auto">
            <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
              <span>Size {brushSize}</span>
              <input
                type="range"
                min={6}
                max={120}
                value={brushSize}
                onChange={(e) => setBrushSize(Number(e.target.value))}
                className="w-20 accent-rose-500"
              />
            </label>
            <label className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-300">
              <span>Soft</span>
              <input
                type="range"
                min={0}
                max={0.85}
                step={0.05}
                value={softness}
                onChange={(e) => setSoftness(Number(e.target.value))}
                className="w-16 accent-rose-500"
              />
            </label>
            <button
              type="button"
              onClick={handleUndo}
              disabled={!canUndo}
              title="Undo stroke"
              className="h-8 w-8 rounded border border-white/10 bg-white/5 hover:bg-white/10 disabled:opacity-35 flex items-center justify-center"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleReset}
              title="Reset image"
              className="h-8 w-8 rounded border border-white/10 bg-white/5 hover:bg-white/10 flex items-center justify-center"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Canvas Workspace */}
        <div
          className="flex-1 overflow-auto p-4 flex items-center justify-center min-h-[300px]"
          style={{
            backgroundImage: 'repeating-conic-gradient(#1f2937 0% 25%, #0f172a 0% 50%)',
            backgroundSize: '20px 20px',
          }}
        >
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerLeave={handlePointerUp}
            className="max-w-full max-h-[62vh] object-contain shadow-2xl border border-white/15 touch-none"
            style={{
              cursor: tool === 'eyedropper' ? 'crosshair' : 'cell',
            }}
          />
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-white/10 flex items-center justify-between gap-2 shrink-0 bg-[#0A0E18]">
          <span className="text-[11px] text-slate-400 tabular-nums">
            {dims.w > 0 ? `${dims.w}×${dims.h} PNG Cutout` : 'Loading...'}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-lg border border-white/15 text-xs font-medium text-slate-300 hover:bg-white/5"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="h-9 px-5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" /> Apply Cutout to Poster
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
