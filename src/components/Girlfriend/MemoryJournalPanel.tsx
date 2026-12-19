import React, { useMemo, useState } from 'react';
import { Pencil, Pin, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { apiClient } from '../../services/apiClient.ts';
import type { MemoryCategory, MemoryItem } from '../../types/faiza.ts';

const JOURNAL_CATEGORIES: Array<{ id: MemoryCategory; label: string }> = [
  { id: 'PREFERENCES', label: 'Preferences' },
  { id: 'PERSONAL_INFO', label: 'Personal' },
  { id: 'INTERESTS', label: 'Interests' },
  { id: 'GOALS', label: 'Goals' },
  { id: 'IMPORTANT_FACTS', label: 'Important' },
  { id: 'PROJECTS', label: 'Projects' },
  { id: 'CONVERSATIONS', label: 'Moments' },
  { id: 'OTHER_MEMORIES', label: 'Other' },
];

export const MemoryJournalPanel: React.FC = () => {
  const { memories, refreshMemories, preferences, updatePreferences } = useFaiza();
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'ALL' | MemoryCategory>('ALL');
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Add / Edit form state
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<MemoryItem | null>(null);
  const [title, setTitle] = useState('');
  const [memoryType, setMemoryType] = useState<MemoryCategory>('PREFERENCES');
  const [memoryContent, setMemoryContent] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [saving, setSaving] = useState(false);

  const memoryEnabled = preferences.memoryEnabled !== false;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return memories.filter((m) => {
      if (catFilter !== 'ALL' && m.memoryType !== catFilter) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.memoryContent.toLowerCase().includes(q) ||
        m.memoryType.toLowerCase().includes(q)
      );
    });
  }, [memories, catFilter, search]);

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setMemoryType('PREFERENCES');
    setMemoryContent('');
    setIsPinned(false);
    setErrorMsg(null);
    setFormOpen(true);
  };

  const openEdit = (item: MemoryItem) => {
    setEditing(item);
    setTitle(item.title);
    setMemoryType(item.memoryType);
    setMemoryContent(item.memoryContent);
    setIsPinned(Boolean(item.isPinned));
    setErrorMsg(null);
    setFormOpen(true);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    setErrorMsg(null);
    try {
      await refreshMemories();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not refresh memories.');
    } finally {
      setRefreshing(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanContent = memoryContent.trim();
    if (!cleanTitle || !cleanContent) {
      setErrorMsg('Please enter both a title and memory note.');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      if (editing) {
        await apiClient.updateMemory(editing.id, {
          title: cleanTitle,
          memoryType,
          memoryContent: cleanContent,
          isPinned,
        });
      } else {
        await apiClient.createMemory({
          title: cleanTitle,
          memoryType,
          memoryContent: cleanContent,
          importance: isPinned ? 5 : 3,
          isPinned,
        });
      }
      await refreshMemories();
      setFormOpen(false);
      setEditing(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save memory.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    setErrorMsg(null);
    try {
      await apiClient.deleteMemory(id);
      await refreshMemories();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete memory.');
    } finally {
      setBusyId(null);
    }
  };

  const handleTogglePin = async (item: MemoryItem) => {
    setBusyId(item.id);
    setErrorMsg(null);
    try {
      await apiClient.updateMemory(item.id, { isPinned: !item.isPinned });
      await refreshMemories();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update pin.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-2.5">
      {/* Header Controls: Memory ON/OFF, Refresh, Add */}
      <div className="flex items-center justify-between gap-1.5 flex-wrap">
        <button
          type="button"
          onClick={() => void updatePreferences({ memoryEnabled: !memoryEnabled })}
          className={`px-2 py-1 rounded-lg border text-[10px] font-mono transition-colors ${
            memoryEnabled
              ? 'border-pink-400/60 bg-pink-500/20 text-pink-100'
              : 'border-white/15 bg-[#09050F] text-[#9A90B0]'
          }`}
        >
          Memory: {memoryEnabled ? 'ON' : 'OFF'}
        </button>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={refreshing}
            className="p-1.5 rounded-lg border border-white/10 bg-[#09050F] text-pink-200 hover:border-pink-400/50 disabled:opacity-50"
            title="Refresh real saved memories"
          >
            <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-pink-400/50 bg-pink-500/20 text-[10px] font-medium text-pink-100 hover:bg-pink-500/30"
          >
            <Plus className="w-3 h-3" />
            <span>Add</span>
          </button>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="space-y-1.5">
        <div className="relative">
          <Search className="w-3 h-3 text-[#8E84A5] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search saved memories..."
            className="w-full pl-7 pr-2.5 py-1.5 rounded-lg bg-[#09050F] border border-white/10 text-[11px] text-white placeholder:text-[#7E7494] focus:outline-none focus:border-pink-400"
          />
        </div>
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => setCatFilter('ALL')}
            className={`px-2 py-0.5 rounded text-[10px] whitespace-nowrap shrink-0 border ${
              catFilter === 'ALL'
                ? 'border-pink-400/70 bg-pink-500/20 text-pink-100'
                : 'border-white/10 text-[#9A90B0]'
            }`}
          >
            All ({memories.length})
          </button>
          {JOURNAL_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCatFilter(c.id)}
              className={`px-2 py-0.5 rounded text-[10px] whitespace-nowrap shrink-0 border ${
                catFilter === c.id
                  ? 'border-pink-400/70 bg-pink-500/20 text-pink-100'
                  : 'border-white/10 text-[#9A90B0]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {errorMsg && (
        <p className="text-[10px] rounded-lg border border-rose-400/40 bg-rose-500/10 px-2 py-1 text-rose-200">
          {errorMsg}
        </p>
      )}

      {/* Inline Create / Edit Form */}
      {formOpen && (
        <form
          onSubmit={(e) => void handleSave(e)}
          className="rounded-xl border border-pink-400/40 bg-[#09050F] p-2.5 space-y-2"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase text-pink-200">
              {editing ? 'Edit Memory' : 'New Memory Note'}
            </span>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="text-[#8E84A5] hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <input
            type="text"
            maxLength={80}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Short title (e.g. Favorite snack)"
            className="w-full rounded-lg bg-[#140B1F] border border-white/15 px-2.5 py-1.5 text-[11px] text-white focus:outline-none focus:border-pink-400"
          />
          <select
            value={memoryType}
            onChange={(e) => setMemoryType(e.target.value as MemoryCategory)}
            className="w-full rounded-lg bg-[#140B1F] border border-white/15 px-2 py-1 text-[11px] text-pink-100 focus:outline-none focus:border-pink-400"
          >
            {JOURNAL_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          <textarea
            rows={2}
            maxLength={500}
            value={memoryContent}
            onChange={(e) => setMemoryContent(e.target.value)}
            placeholder="What should FAIZA remember?"
            className="w-full rounded-lg bg-[#140B1F] border border-white/15 px-2.5 py-1.5 text-[11px] text-white focus:outline-none focus:border-pink-400"
          />
          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-1.5 text-[10px] text-purple-200">
              <input
                type="checkbox"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
                className="accent-pink-400"
              />
              <span>Pin memory</span>
            </label>
            <button
              type="submit"
              disabled={saving}
              className="px-3 py-1 rounded-lg bg-pink-500/30 border border-pink-400/60 text-[10px] font-medium text-pink-50 disabled:opacity-50"
            >
              {saving ? 'Saving...' : editing ? 'Update' : 'Save'}
            </button>
          </div>
        </form>
      )}

      {/* Real Saved Memory List */}
      <div className="max-h-[205px] overflow-y-auto overscroll-contain space-y-1.5 pr-1">
        {filtered.length === 0 ? (
          <p className="text-[11px] text-[#9A90B0] py-4 text-center leading-relaxed">
            {memories.length === 0
              ? 'No saved memories yet. Tap Add to store something real in your FAIZA memory database.'
              : 'No memories match this search or category.'}
          </p>
        ) : (
          filtered.map((item) => {
            const busy = busyId === item.id;
            return (
              <div
                key={item.id}
                className="rounded-xl border border-white/10 bg-[#09050F] p-2 space-y-1"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-pink-50 truncate flex items-center gap-1">
                      {item.isPinned && <Pin className="w-2.5 h-2.5 text-pink-400 shrink-0" />}
                      <span className="truncate">{item.title}</span>
                    </p>
                    <p className="text-[9px] font-mono text-purple-300/80 uppercase">
                      {item.memoryType.replace(/_/g, ' ')}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleTogglePin(item)}
                      className={`p-1 rounded border text-[10px] ${
                        item.isPinned
                          ? 'border-pink-400/60 text-pink-300'
                          : 'border-white/10 text-[#8E84A5] hover:text-pink-200'
                      }`}
                      title={item.isPinned ? 'Unpin' : 'Pin'}
                    >
                      <Pin className="w-2.5 h-2.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => openEdit(item)}
                      className="p-1 rounded border border-white/10 text-[#9A90B0] hover:text-pink-100"
                      title="Edit memory"
                    >
                      <Pencil className="w-2.5 h-2.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDelete(item.id)}
                      className="p-1 rounded border border-white/10 text-[#9A90B0] hover:text-rose-300"
                      title="Delete memory"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-[#C8C0DA] leading-relaxed break-words">
                  {item.memoryContent}
                </p>
              </div>
            );
          })
        )}
      </div>

      <p className="text-[9px] text-[#8A80A1] leading-relaxed">
        Synced with your real FAIZA memory database. No placeholder memories are ever shown or invented.
      </p>
    </div>
  );
};
