import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  Check,
  Copy,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Lock,
  Pencil,
  Shapes,
  Trash2,
  Type,
  Unlock,
} from 'lucide-react';
import type { PosterLayer } from '../../types/posterStudio.ts';

interface LayersPanelProps {
  layers: PosterLayer[];
  selectedIds: string[];
  onSelect: (ids: string[]) => void;
  onUpdateLayer: (id: string, patch: Partial<PosterLayer>, recordHistory?: boolean) => void;
  onReorder: (id: string, direction: 'up' | 'down' | 'top' | 'bottom') => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
}

export const LayersPanel: React.FC<LayersPanelProps> = ({
  layers,
  selectedIds,
  onSelect,
  onUpdateLayer,
  onReorder,
  onDuplicate,
  onDelete,
}) => {
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const orderedTopDown = [...layers].sort((a, b) => b.zIndex - a.zIndex);

  const commitRename = () => {
    if (renamingId && renameDraft.trim()) {
      onUpdateLayer(renamingId, { name: renameDraft.trim().slice(0, 60) }, true);
    }
    setRenamingId(null);
  };

  return (
    <div className="p-3 space-y-2 overflow-y-auto h-full min-h-0">
      <div className="flex items-center justify-between pb-1">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
          Layers ({layers.length})
        </span>
        <span className="text-[10px] text-slate-500">Top to Bottom</span>
      </div>

      {orderedTopDown.length === 0 ? (
        <p className="text-xs text-slate-400 text-center py-8">Canvas has no layers yet.</p>
      ) : (
        <div className="space-y-1.5">
          {orderedTopDown.map((layer) => {
            const active = selectedIds.includes(layer.id);
            const isRenaming = renamingId === layer.id;
            const Icon =
              layer.type === 'text' ? Type : layer.type === 'image' ? ImageIcon : Shapes;

            return (
              <div
                key={layer.id}
                onClick={(e) => {
                  if (isRenaming) return;
                  if (e.shiftKey) {
                    onSelect(
                      active
                        ? selectedIds.filter((i) => i !== layer.id)
                        : [...selectedIds, layer.id]
                    );
                  } else {
                    onSelect([layer.id]);
                  }
                }}
                className={`rounded-lg border px-2 py-2 space-y-1.5 cursor-pointer transition-colors ${
                  active
                    ? 'border-rose-500 bg-rose-500/15 text-white'
                    : 'border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.06]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Icon className="w-3.5 h-3.5 shrink-0 text-rose-400" />
                  <div className="flex-1 min-w-0">
                    {isRenaming ? (
                      <div
                        className="flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          autoFocus
                          type="text"
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          onBlur={commitRename}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitRename();
                            if (e.key === 'Escape') setRenamingId(null);
                          }}
                          className="w-full h-6 px-1.5 rounded bg-black/50 border border-rose-400 text-xs text-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={commitRename}
                          className="p-0.5 text-emerald-400"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          setRenamingId(layer.id);
                          setRenameDraft(layer.name);
                        }}
                        className="text-xs font-medium truncate"
                      >
                        {layer.name}
                        {layer.groupId ? ' · G' : ''}
                      </div>
                    )}
                  </div>
                  <div
                    className="flex items-center gap-0.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      title="Rename"
                      onClick={() => {
                        setRenamingId(layer.id);
                        setRenameDraft(layer.name);
                      }}
                      className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      title={layer.hidden ? 'Show' : 'Hide'}
                      onClick={() => onUpdateLayer(layer.id, { hidden: !layer.hidden }, true)}
                      className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white"
                    >
                      {layer.hidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    </button>
                    <button
                      type="button"
                      title={layer.locked ? 'Unlock' : 'Lock'}
                      onClick={() => onUpdateLayer(layer.id, { locked: !layer.locked }, true)}
                      className={`p-1 rounded hover:bg-white/10 ${
                        layer.locked ? 'text-amber-400' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {layer.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                    </button>
                  </div>
                </div>

                <div
                  className="flex items-center justify-between gap-1 pt-1 border-t border-white/5"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      title="Bring to Front"
                      onClick={() => onReorder(layer.id, 'top')}
                      className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white"
                    >
                      <ArrowUpToLine className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      title="Move Up"
                      onClick={() => onReorder(layer.id, 'up')}
                      className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      title="Move Down"
                      onClick={() => onReorder(layer.id, 'down')}
                      className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      title="Send to Back"
                      onClick={() => onReorder(layer.id, 'bottom')}
                      className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white"
                    >
                      <ArrowDownToLine className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      title="Duplicate"
                      onClick={() => onDuplicate(layer.id)}
                      className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      title="Delete"
                      onClick={() => onDelete(layer.id)}
                      className="p-1 rounded hover:bg-rose-500/20 text-rose-400"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
