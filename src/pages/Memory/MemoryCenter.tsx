import React, { useEffect, useState } from 'react';
import { Check, Pencil, Pin, Plus, Search, Trash2, X } from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { apiClient } from '../../services/apiClient.ts';
import type { MemoryCategory, MemoryItem } from '../../types/faiza.ts';

const CATEGORIES: Array<{ id: string; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'PROFILE', label: 'Profile' },
  { id: 'PREFERENCES', label: 'Preferences' },
  { id: 'GOALS', label: 'Goals' },
  { id: 'INTERESTS', label: 'Interests' },
  { id: 'PROJECTS', label: 'Projects' },
  { id: 'LEARNING_PROGRESS', label: 'Learning' },
  { id: 'IMPORTANT_CONTEXT', label: 'Context' },
  { id: 'COMMUNICATION_STYLE', label: 'Style' },
  { id: 'COMEDY', label: 'Comedy' },
];

export const MemoryCenter: React.FC = () => {
  const {
    memories,
    refreshMemories,
    preferences,
    updatePreferences,
    memoryCategoryFilter,
    setMemoryCategoryFilter,
  } = useFaiza();

  const [category, setCategory] = useState(memoryCategoryFilter || 'ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Add / Edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [memoryType, setMemoryType] = useState<MemoryCategory>('IMPORTANT_CONTEXT');
  const [memoryContent, setMemoryContent] = useState('');
  const [importance, setImportance] = useState(3);

  useEffect(() => {
    if (memoryCategoryFilter && memoryCategoryFilter !== category) {
      setCategory(memoryCategoryFilter);
      void refreshMemories(memoryCategoryFilter, searchQuery);
    }
  }, [category, memoryCategoryFilter, refreshMemories, searchQuery]);

  const handleFilter = (cat: string, q: string) => {
    setCategory(cat);
    setMemoryCategoryFilter(cat);
    setSearchQuery(q);
    void refreshMemories(cat, q);
  };

  const handleSaveNew = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!title.trim() || !memoryContent.trim()) {
      setError('Title and memory details are required.');
      return;
    }
    try {
      await apiClient.createMemory({
        title: title.trim(),
        memoryType,
        memoryContent: memoryContent.trim(),
        importance,
        isPinned: importance >= 5,
      });
      setTitle('');
      setMemoryContent('');
      setShowAddForm(false);
      await refreshMemories(category, searchQuery);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save memory.');
    }
  };

  const startEdit = (m: MemoryItem) => {
    setEditingId(m.id);
    setTitle(m.title);
    setMemoryType(m.memoryType);
    setMemoryContent(m.memoryContent);
    setImportance(m.importance);
  };

  const saveEdit = async (id: string) => {
    await apiClient.updateMemory(id, {
      title: title.trim(),
      memoryType,
      memoryContent: memoryContent.trim(),
      importance,
    });
    setEditingId(null);
    setTitle('');
    setMemoryContent('');
    await refreshMemories(category, searchQuery);
  };

  const togglePin = async (m: MemoryItem) => {
    await apiClient.updateMemory(m.id, { isPinned: !m.isPinned });
    await refreshMemories(category, searchQuery);
  };

  const handleDelete = async (id: string) => {
    await apiClient.deleteMemory(id);
    await refreshMemories(category, searchQuery);
  };

  const handleClearAll = async () => {
    await apiClient.clearAllMemories();
    setConfirmClear(false);
    await refreshMemories(category, searchQuery);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-white dark:bg-[#070911] p-4 sm:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-white/10 pb-5">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-[#EAF0FA]">
              Memory Control Center
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-[#8E9BB2]">
              Inspect, pin, edit, or clear what FAIZA remembers across sessions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() =>
                void updatePreferences({ memoryEnabled: !preferences.memoryEnabled })
              }
              className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
                preferences.memoryEnabled
                  ? 'bg-[#77DDF7]/15 text-[#77DDF7] border-[#77DDF7]/40'
                  : 'bg-slate-100 dark:bg-[#111827] text-slate-500 dark:text-[#8E9BB2] border-slate-200 dark:border-white/10'
              }`}
            >
              {preferences.memoryEnabled ? 'Memory Active' : 'Memory Paused'}
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setTitle('');
                setMemoryContent('');
                setShowAddForm((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#B78CFF] text-[#070911] hover:bg-[#c8a8ff] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Memory</span>
            </button>

            {memories.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="px-3.5 py-2 rounded-lg text-xs font-medium text-rose-400 border border-rose-500/30 hover:bg-rose-500/10 transition-colors"
              >
                Clear All
              </button>
            )}
          </div>
        </div>

        {/* Confirm Clear Modal */}
        {confirmClear && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-rose-800 dark:text-rose-200">
              Permanently erase all {memories.length} stored memories? This cannot be undone.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-3 py-1.5 rounded-lg text-xs border border-slate-300 dark:border-white/15 text-slate-700 dark:text-[#EAF0FA]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleClearAll()}
                className="px-3 py-1.5 rounded-lg text-xs bg-rose-500 text-white font-medium"
              >
                Confirm Erase
              </button>
            </div>
          </div>
        )}

        {/* Add Memory Form */}
        {showAddForm && (
          <form
            onSubmit={(e) => void handleSaveNew(e)}
            className="p-5 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-[#EAF0FA]">
                Add New Memory
              </h2>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {error && <p className="text-xs text-rose-400">{error}</p>}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Memory title (e.g. Current Goal)"
                className="sm:col-span-2 px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-[#EAF0FA] focus:outline-none focus:border-[#B78CFF]"
              />
              <select
                value={memoryType}
                onChange={(e) => setMemoryType(e.target.value as MemoryCategory)}
                className="px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-[#EAF0FA]"
              >
                {CATEGORIES.filter((c) => c.id !== 'ALL').map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <textarea
              rows={2}
              value={memoryContent}
              onChange={(e) => setMemoryContent(e.target.value)}
              placeholder="What should FAIZA remember?"
              className="w-full px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-[#EAF0FA] focus:outline-none focus:border-[#B78CFF]"
            />

            <div className="flex items-center justify-between">
              <label className="text-xs text-slate-500 dark:text-[#8E9BB2] flex items-center gap-2">
                <span>Importance ({importance}/5)</span>
                <input
                  type="range"
                  min={1}
                  max={5}
                  value={importance}
                  onChange={(e) => setImportance(Number(e.target.value))}
                  className="accent-[#B78CFF]"
                />
              </label>

              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-xs font-medium bg-[#B78CFF] text-[#070911]"
              >
                Save Memory
              </button>
            </div>
          </form>
        )}

        {/* Search & Filter Tabs */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1 overflow-x-auto pb-1">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => handleFilter(c.id, searchQuery)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  category === c.id
                    ? 'bg-[#17112A] text-[#EAF0FA] border border-[#B78CFF]/40'
                    : 'text-slate-500 dark:text-[#8E9BB2] hover:bg-slate-100 dark:hover:bg-white/5 border border-transparent'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => handleFilter(category, e.target.value)}
              placeholder="Search memories..."
              className="w-full pl-8 pr-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-[#EAF0FA] focus:outline-none focus:border-[#77DDF7]/60"
            />
          </div>
        </div>

        {/* Memory Cards Grid */}
        {memories.length === 0 ? (
          <div className="p-10 rounded-xl border border-dashed border-slate-200 dark:border-white/10 text-center space-y-2">
            <p className="text-sm font-medium text-slate-700 dark:text-[#EAF0FA]">
              No stored memories found
            </p>
            <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
              FAIZA automatically remembers helpful context from your chats when Memory is active, or you can add memories manually.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {memories.map((m) => (
              <div
                key={m.id}
                className="p-4 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 flex flex-col justify-between gap-3"
              >
                {editingId === m.id ? (
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg text-sm bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/15"
                    />
                    <textarea
                      rows={3}
                      value={memoryContent}
                      onChange={(e) => setMemoryContent(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/15"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-2.5 py-1 text-xs text-slate-400"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => void saveEdit(m.id)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs bg-[#77DDF7] text-[#070911] font-medium"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Save</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-[#EAF0FA]">
                          {m.title}
                        </h3>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => void togglePin(m)}
                            aria-label="Pin memory"
                            className={`p-1 rounded hover:bg-white/10 ${
                              m.isPinned ? 'text-[#B78CFF]' : 'text-slate-400'
                            }`}
                          >
                            <Pin className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => startEdit(m)}
                            aria-label="Edit memory"
                            className="p-1 rounded text-slate-400 hover:text-[#77DDF7]"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(m.id)}
                            aria-label="Delete memory"
                            className="p-1 rounded text-slate-400 hover:text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-[#8E9BB2] leading-relaxed">
                        {m.memoryContent}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-slate-200 dark:border-white/5 flex items-center gap-2 text-[11px] font-mono text-slate-400 dark:text-[#8E9BB2]">
                      <span className="text-[#77DDF7]">{m.memoryType}</span>
                      <span aria-hidden="true">·</span>
                      <span>Importance {m.importance}/5</span>
                      <span aria-hidden="true">·</span>
                      <span>{new Date(m.updatedAt).toLocaleDateString()}</span>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
