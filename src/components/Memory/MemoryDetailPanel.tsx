import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  Copy,
  Link2,
  Pencil,
  Pin,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  MEMORY_FORM_CATEGORY_OPTIONS,
  formatRawCategoryLabel,
  mapMemoryToNeuralCluster,
  NEURAL_CLUSTERS,
  type NeuralMemoryNode,
} from '../../features/memory/neuralBrainModel.ts';
import type { MemoryCategory, MemoryItem } from '../../types/faiza.ts';

interface MemoryDetailPanelProps {
  memory: MemoryItem;
  connectedNodes: NeuralMemoryNode[];
  onSelectMemory: (memoryId: string) => void;
  onUpdateMemory: (
    id: string,
    patch: Partial<Pick<MemoryItem, 'title' | 'memoryType' | 'memoryContent' | 'importance' | 'isPinned'>>
  ) => Promise<void>;
  onRequestDelete: (memory: MemoryItem) => void;
  onClose: () => void;
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const MemoryDetailPanel: React.FC<MemoryDetailPanelProps> = ({
  memory,
  connectedNodes,
  onSelectMemory,
  onUpdateMemory,
  onRequestDelete,
  onClose,
}) => {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(memory.title);
  const [memoryType, setMemoryType] = useState<MemoryCategory>(memory.memoryType);
  const [memoryContent, setMemoryContent] = useState(memory.memoryContent);
  const [importance, setImportance] = useState(memory.importance);
  const [isPinned, setIsPinned] = useState(memory.isPinned);
  const [saving, setSaving] = useState(false);
  const [pinBusy, setPinBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setEditing(false);
    setTitle(memory.title);
    setMemoryType(memory.memoryType);
    setMemoryContent(memory.memoryContent);
    setImportance(memory.importance);
    setIsPinned(memory.isPinned);
    setError(null);
    setCopied(false);
  }, [
    memory.id,
    memory.title,
    memory.memoryType,
    memory.memoryContent,
    memory.importance,
    memory.isPinned,
  ]);

  const cluster = NEURAL_CLUSTERS[mapMemoryToNeuralCluster(memory.memoryType)];
  const rawLabel = formatRawCategoryLabel(memory.memoryType);

  const handleCopy = async () => {
    const payload = `${memory.title}\n${memory.memoryContent}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(payload);
      } else {
        const el = document.createElement('textarea');
        el.value = payload;
        el.style.position = 'fixed';
        el.style.opacity = '0';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('Clipboard copy unavailable on this device.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !memoryContent.trim()) {
      setError('Title and memory text are required.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onUpdateMemory(memory.id, {
        title: title.trim(),
        memoryType,
        memoryContent: memoryContent.trim(),
        importance,
        isPinned,
      });
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePin = async () => {
    if (pinBusy) return;
    setPinBusy(true);
    setError(null);
    try {
      await onUpdateMemory(memory.id, { isPinned: !memory.isPinned });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update pin state.');
    } finally {
      setPinBusy(false);
    }
  };

  return (
    <aside
      aria-label="Selected Memory Details"
      style={{
        borderColor: `${cluster.color}55`,
        boxShadow: `0 22px 54px rgba(2, 6, 20, 0.85), 0 0 0 1px ${cluster.color}22 inset`,
      }}
      className="z-20 w-full md:w-[400px] max-h-[66dvh] md:max-h-[calc(100%-24px)] faiza-mobile-scroll rounded-2xl border bg-[#070E22]/[0.95] text-slate-100 p-4 sm:p-5 space-y-4"
    >
      {/* Top Spectrum Accent Strip */}
      <div
        aria-hidden="true"
        className="h-1 w-full rounded-full opacity-90"
        style={{
          background: `linear-gradient(90deg, ${cluster.color}, rgba(168, 85, 247, 0.55), transparent)`,
        }}
      />

      {/* Header Row */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-300">
            <span
              className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
              style={{
                backgroundColor: cluster.color,
                boxShadow: `0 0 10px ${cluster.color}`,
              }}
            />
            <span className="font-semibold" style={{ color: cluster.color }}>
              {cluster.label}
            </span>
            {rawLabel !== cluster.label && (
              <>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span className="text-slate-400">{rawLabel}</span>
              </>
            )}
            {memory.isPinned && (
              <span className="inline-flex items-center gap-1 rounded-md border border-violet-400/40 bg-violet-500/15 px-1.5 py-0.5 text-[10px] text-violet-200">
                <Pin className="w-2.5 h-2.5" />
                Core
              </span>
            )}
          </div>
          {!editing && (
            <h2 className="font-display text-lg font-semibold text-white leading-snug break-words">
              {memory.title}
            </h2>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close detail panel"
          className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] text-slate-300 hover:text-white hover:border-cyan-400/50 transition-colors shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-500/45 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
          {error}
        </div>
      )}

      {editing ? (
        <form onSubmit={(e) => void handleSave(e)} className="space-y-3.5">
          <div>
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mb-1">
              <label htmlFor="memory-edit-title">Memory Title</label>
              <span className="tabular-nums">{title.length}/120</span>
            </div>
            <input
              id="memory-edit-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-[#040816] border border-white/15 text-sm text-white focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <label htmlFor="memory-edit-category" className="block text-[11px] font-mono text-slate-400 mb-1">
              Category Cluster
            </label>
            <select
              id="memory-edit-category"
              value={memoryType}
              onChange={(e) => setMemoryType(e.target.value as MemoryCategory)}
              className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-[#040816] border border-white/15 text-sm text-white focus:outline-none focus:border-cyan-400"
            >
              {MEMORY_FORM_CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mb-1">
              <label htmlFor="memory-edit-content">Memory Text</label>
              <span className="tabular-nums">{memoryContent.length}/1000</span>
            </div>
            <textarea
              id="memory-edit-content"
              rows={4}
              value={memoryContent}
              onChange={(e) => setMemoryContent(e.target.value)}
              maxLength={1000}
              className="w-full px-3 py-2 rounded-lg bg-[#040816] border border-white/15 text-sm text-white leading-relaxed focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
            <label className="flex items-center gap-2.5 text-xs text-slate-300 font-mono tabular-nums">
              <span>Importance {importance}/5</span>
              <input
                type="range"
                min={1}
                max={5}
                value={importance}
                onChange={(e) => setImportance(Number(e.target.value))}
                className="w-28 accent-cyan-400"
              />
            </label>

            <button
              type="button"
              onClick={() => setIsPinned((v) => !v)}
              className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                isPinned
                  ? 'border-violet-400/55 bg-violet-500/20 text-violet-200'
                  : 'border-white/15 bg-white/[0.03] text-slate-300'
              }`}
            >
              <Pin className="w-3 h-3" />
              <span>{isPinned ? 'Pinned' : 'Pin'}</span>
            </button>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setTitle(memory.title);
                setMemoryType(memory.memoryType);
                setMemoryContent(memory.memoryContent);
                setImportance(memory.importance);
                setIsPinned(memory.isPinned);
                setError(null);
              }}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-white/15 text-xs font-medium text-slate-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[38px] px-4 py-1.5 rounded-lg bg-cyan-400 text-[#050916] text-xs font-semibold hover:bg-cyan-300 disabled:opacity-50 inline-flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      ) : (
        <>
          {/* Complete Original Memory Text */}
          <div className="rounded-xl border border-white/12 bg-[#040919]/90 p-3.5 text-sm text-slate-100 leading-relaxed whitespace-pre-wrap break-words">
            {memory.memoryContent}
          </div>

          {/* Metadata Importance Meter & Timestamps */}
          <div className="space-y-2 text-xs font-mono tabular-nums text-slate-400 border-t border-white/10 pt-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                <span>Synaptic Weight</span>
              </span>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1" aria-hidden="true">
                  {[1, 2, 3, 4, 5].map((lvl) => (
                    <span
                      key={lvl}
                      className="w-3.5 h-1.5 rounded-sm transition-colors"
                      style={{
                        backgroundColor:
                          lvl <= memory.importance ? cluster.color : 'rgba(148, 163, 184, 0.22)',
                      }}
                    />
                  ))}
                </div>
                <span className="text-slate-200">{memory.importance}/5</span>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>Created</span>
              </span>
              <span className="text-slate-200">{formatDateTime(memory.createdAt)}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="pl-5">Updated</span>
              <span className="text-slate-200">{formatDateTime(memory.updatedAt)}</span>
            </div>
          </div>

          {/* Connected Neural Pathways */}
          {connectedNodes.length > 0 && (
            <div className="space-y-2 border-t border-white/10 pt-3">
              <p className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-cyan-400" />
                <span>Connected Neural Pathways ({connectedNodes.length})</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {connectedNodes.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => onSelectMemory(n.id)}
                    className="min-h-[34px] max-w-full px-2.5 py-1 rounded-lg border border-white/12 bg-white/[0.04] hover:border-cyan-400/55 text-xs text-slate-200 truncate inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: n.cluster.color }}
                    />
                    <span className="truncate">{n.memory.title}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Actions Bar */}
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="min-h-[40px] px-3 py-1.5 rounded-lg border border-white/15 bg-white/[0.04] hover:border-cyan-400/50 text-xs font-medium text-slate-200 inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy Text'}</span>
            </button>

            <button
              type="button"
              onClick={() => setEditing(true)}
              className="min-h-[40px] px-3 py-1.5 rounded-lg border border-cyan-400/40 bg-cyan-400/12 hover:bg-cyan-400/20 text-xs font-medium text-cyan-200 inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>

            <button
              type="button"
              disabled={pinBusy}
              onClick={() => void handleTogglePin()}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 ${
                memory.isPinned
                  ? 'border-violet-400/55 bg-violet-400/18 text-violet-200'
                  : 'border-white/15 bg-white/[0.04] text-slate-300 hover:border-violet-400/45'
              }`}
            >
              <Pin className="w-3.5 h-3.5" />
              <span>{memory.isPinned ? 'Pinned' : 'Pin'}</span>
            </button>

            <button
              type="button"
              onClick={() => onRequestDelete(memory)}
              className="min-h-[40px] px-3 py-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-medium text-rose-200 inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>
        </>
      )}
    </aside>
  );
};
