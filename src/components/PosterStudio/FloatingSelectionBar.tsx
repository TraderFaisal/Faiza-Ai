import React from 'react';
import {
  AlignCenterHorizontal,
  ArrowDownToLine,
  ArrowUpToLine,
  Bold,
  Copy,
  FlipHorizontal2,
  Lock,
  Minus,
  Plus,
  Scissors,
  Trash2,
  Unlock,
} from 'lucide-react';
import type { ImageLayer, PosterLayer, TextLayer } from '../../types/posterStudio.ts';

interface FloatingSelectionBarProps {
  layer: PosterLayer | null;
  selectedCount: number;
  onUpdate: (id: string, patch: Partial<PosterLayer>, recordHistory?: boolean) => void;
  onReorder: (id: string, dir: 'top' | 'bottom') => void;
  onCenterH: (layer: PosterLayer) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onOpenCutoutRefine?: (layer: ImageLayer) => void;
}

export const FloatingSelectionBar: React.FC<FloatingSelectionBarProps> = ({
  layer,
  selectedCount,
  onUpdate,
  onReorder,
  onCenterH,
  onDuplicate,
  onDelete,
  onOpenCutoutRefine,
}) => {
  if (!layer || selectedCount !== 1) return null;

  return (
    <div className="flex items-center gap-1 px-2 py-1 rounded-xl border border-white/15 bg-[#0D111C]/95 backdrop-blur-md shadow-2xl overflow-x-auto max-w-full">
      {layer.type === 'text' && (
        <>
          <button
            type="button"
            onClick={() =>
              onUpdate(
                layer.id,
                { fontSize: Math.max(12, (layer as TextLayer).fontSize - 4) },
                true
              )
            }
            title="Decrease Font Size"
            className="h-7 w-7 rounded-lg hover:bg-white/10 text-slate-200 flex items-center justify-center shrink-0"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] font-semibold text-slate-200 tabular-nums px-1 shrink-0">
            {(layer as TextLayer).fontSize}
          </span>
          <button
            type="button"
            onClick={() =>
              onUpdate(
                layer.id,
                { fontSize: Math.min(180, (layer as TextLayer).fontSize + 4) },
                true
              )
            }
            title="Increase Font Size"
            className="h-7 w-7 rounded-lg hover:bg-white/10 text-slate-200 flex items-center justify-center shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdate(
                layer.id,
                { fontWeight: (layer as TextLayer).fontWeight >= 700 ? 400 : 800 },
                true
              )
            }
            title="Toggle Bold"
            className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 ${
              (layer as TextLayer).fontWeight >= 700
                ? 'bg-rose-500/25 text-rose-200'
                : 'hover:bg-white/10 text-slate-300'
            }`}
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <div className="w-px h-5 bg-white/10 mx-0.5 shrink-0" />
        </>
      )}

      {layer.type === 'image' && (layer as ImageLayer).src && (
        <>
          <button
            type="button"
            onClick={() => onOpenCutoutRefine?.(layer as ImageLayer)}
            className="h-7 px-2 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-[11px] font-medium text-cyan-200 flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Scissors className="w-3 h-3" /> Refine Cutout
          </button>
          <button
            type="button"
            onClick={() =>
              onUpdate(layer.id, { flipX: !(layer as ImageLayer).flipX }, true)
            }
            title="Flip Horizontal"
            className="h-7 w-7 rounded-lg hover:bg-white/10 text-slate-200 flex items-center justify-center shrink-0"
          >
            <FlipHorizontal2 className="w-3.5 h-3.5" />
          </button>
          <div className="w-px h-5 bg-white/10 mx-0.5 shrink-0" />
        </>
      )}

      <button
        type="button"
        onClick={() => onCenterH(layer)}
        title="Center Horizontally"
        className="h-7 w-7 rounded-lg hover:bg-white/10 text-slate-200 flex items-center justify-center shrink-0"
      >
        <AlignCenterHorizontal className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => onReorder(layer.id, 'top')}
        title="Bring to Front"
        className="h-7 w-7 rounded-lg hover:bg-white/10 text-slate-200 flex items-center justify-center shrink-0"
      >
        <ArrowUpToLine className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => onReorder(layer.id, 'bottom')}
        title="Send to Back"
        className="h-7 w-7 rounded-lg hover:bg-white/10 text-slate-200 flex items-center justify-center shrink-0"
      >
        <ArrowDownToLine className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => onUpdate(layer.id, { locked: !layer.locked }, true)}
        title={layer.locked ? 'Unlock' : 'Lock'}
        className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 ${
          layer.locked ? 'text-amber-400 bg-amber-500/15' : 'hover:bg-white/10 text-slate-200'
        }`}
      >
        {layer.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
      </button>
      <button
        type="button"
        onClick={onDuplicate}
        title="Duplicate (Ctrl+D)"
        className="h-7 w-7 rounded-lg hover:bg-white/10 text-slate-200 flex items-center justify-center shrink-0"
      >
        <Copy className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={onDelete}
        title="Delete"
        className="h-7 w-7 rounded-lg hover:bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
