import React, { useMemo, useState } from 'react';
import {
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  FileText,
  ListTodo,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { apiClient } from '../../services/apiClient.ts';
import type { AssistantItem, TaskPriority } from '../../types/faiza.ts';

type FilterTab = 'all' | 'unfinished' | 'completed' | 'task' | 'reminder' | 'note';

const PRIORITY_STYLES: Record<TaskPriority, string> = {
  high: 'text-rose-400',
  medium: 'text-[#77DDF7]',
  low: 'text-slate-400 dark:text-[#8E9BB2]',
};

function toDateTimeLocal(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const TaskCenter: React.FC = () => {
  const { assistantItems, refreshAssistantItems, sendMessage, setActivePage } = useFaiza();

  const [filter, setFilter] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Create form state
  const [itemType, setItemType] = useState<'task' | 'reminder' | 'note'>('task');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [category, setCategory] = useState('General');
  const [dueAt, setDueAt] = useState('');

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editPriority, setEditPriority] = useState<TaskPriority>('medium');
  const [editCategory, setEditCategory] = useState('General');
  const [editDueAt, setEditDueAt] = useState('');

  const actionableItems = useMemo(
    () => assistantItems.filter((i) => i.itemType === 'task' || i.itemType === 'reminder'),
    [assistantItems]
  );
  const completedCount = useMemo(
    () => actionableItems.filter((i) => i.completed).length,
    [actionableItems]
  );
  const progressPct =
    actionableItems.length > 0 ? Math.round((completedCount / actionableItems.length) * 100) : 0;

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return assistantItems.filter((item) => {
      if (filter === 'unfinished' && item.completed) return false;
      if (filter === 'completed' && !item.completed) return false;
      if ((filter === 'task' || filter === 'reminder' || filter === 'note') && item.itemType !== filter) {
        return false;
      }
      if (q) {
        const hay = `${item.title} ${item.content} ${item.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [assistantItems, filter, searchQuery]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || submitting) return;
    setSubmitting(true);
    try {
      await apiClient.createAssistantItem({
        itemType,
        title: title.trim(),
        content: content.trim(),
        priority,
        category: category.trim() || 'General',
        dueAt: dueAt ? new Date(dueAt).toISOString() : null,
      });
      setTitle('');
      setContent('');
      setPriority('medium');
      setCategory('General');
      setDueAt('');
      setShowCreate(false);
      await refreshAssistantItems();
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleComplete = async (item: AssistantItem) => {
    await apiClient.updateAssistantItem(item.id, { completed: !item.completed });
    await refreshAssistantItems();
  };

  const startEdit = (item: AssistantItem) => {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditContent(item.content);
    setEditPriority(item.priority || 'medium');
    setEditCategory(item.category || 'General');
    setEditDueAt(toDateTimeLocal(item.dueAt));
  };

  const handleSaveEdit = async (id: string) => {
    if (!editTitle.trim()) return;
    await apiClient.updateAssistantItem(id, {
      title: editTitle.trim(),
      content: editContent.trim(),
      priority: editPriority,
      category: editCategory.trim() || 'General',
      dueAt: editDueAt ? new Date(editDueAt).toISOString() : null,
    });
    setEditingId(null);
    await refreshAssistantItems();
  };

  const handleDelete = async (id: string) => {
    await apiClient.deleteAssistantItem(id);
    await refreshAssistantItems();
  };

  const handleSummarizeUnfinished = () => {
    setActivePage('hud');
    void sendMessage({
      text: 'Summarize my unfinished tasks and reminders by priority, and help me decide what to tackle first.',
    });
  };

  return (
    <div className="flex-1 overflow-y-auto bg-white dark:bg-[#070911] p-4 sm:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-white/10 pb-5">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-[#EAF0FA]">
              Task Center
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-[#8E9BB2]">
              Organize tasks, reminders, and notes — synced seamlessly with FAIZA’s assistant tools.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleSummarizeUnfinished}
              disabled={actionableItems.filter((i) => !i.completed).length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#17112A] text-[#EAF0FA] border border-[#B78CFF]/40 hover:border-[#77DDF7]/60 disabled:opacity-40"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#F0A8D5]" />
              <span>Summarize Unfinished</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#B78CFF] text-[#070911] hover:bg-[#c8a8ff]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showCreate ? 'Close Form' : 'New Item'}</span>
            </button>
          </div>
        </div>

        {/* Progress Summary */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-mono text-xs text-[#77DDF7]">COMPLETION PROGRESS</p>
            <p className="text-sm text-slate-700 dark:text-[#EAF0FA]">
              {completedCount} of {actionableItems.length} tasks & reminders completed
              {assistantItems.some((i) => i.itemType === 'note')
                ? ` · ${assistantItems.filter((i) => i.itemType === 'note').length} notes saved`
                : ''}
            </p>
          </div>
          <div className="w-full sm:w-64 space-y-1.5">
            <div className="flex justify-between font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2]">
              <span>PROGRESS</span>
              <span className="text-[#77DDF7]">{progressPct}%</span>
            </div>
            <div className="h-2 rounded-full bg-slate-200 dark:bg-[#070911] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Create Form */}
        {showCreate && (
          <form
            onSubmit={(e) => void handleCreate(e)}
            className="p-5 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-[#B78CFF]/35 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2] mb-1">
                  TYPE
                </label>
                <select
                  value={itemType}
                  onChange={(e) => setItemType(e.target.value as 'task' | 'reminder' | 'note')}
                  className="w-full px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10"
                >
                  <option value="task">Task</option>
                  <option value="reminder">Reminder</option>
                  <option value="note">Note</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2] mb-1">
                  PRIORITY
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  className="w-full px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10"
                >
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2] mb-1">
                  CATEGORY
                </label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Work, Study, Personal..."
                  className="w-full px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2] mb-1">
                  DEADLINE / REMIND AT
                </label>
                <input
                  type="datetime-local"
                  value={dueAt}
                  onChange={(e) => setDueAt(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10"
                />
              </div>
            </div>

            <div className="space-y-3">
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="What needs to get done?"
                className="w-full px-3.5 py-2.5 rounded-lg text-sm bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 focus:outline-none focus:border-[#77DDF7]"
              />
              <textarea
                rows={2}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Optional notes or context..."
                className="w-full px-3.5 py-2 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 focus:outline-none focus:border-[#77DDF7]"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-3.5 py-2 rounded-lg text-xs border border-slate-200 dark:border-white/15"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !title.trim()}
                className="px-4 py-2 rounded-lg text-xs font-medium bg-[#77DDF7] text-[#070911] disabled:opacity-50"
              >
                {submitting ? 'Saving...' : 'Create Item'}
              </button>
            </div>
          </form>
        )}

        {/* Filter & Search Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'unfinished', label: 'Unfinished' },
                { id: 'completed', label: 'Completed' },
                { id: 'task', label: 'Tasks' },
                { id: 'reminder', label: 'Reminders' },
                { id: 'note', label: 'Notes' },
              ] as Array<{ id: FilterTab; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  filter === tab.id
                    ? 'bg-[#17112A] text-[#EAF0FA] border border-[#B78CFF]/45'
                    : 'text-slate-500 dark:text-[#8E9BB2] hover:bg-slate-100 dark:hover:bg-white/5 border border-transparent'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter tasks or notes..."
              className="w-full pl-8 pr-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 focus:outline-none focus:border-[#77DDF7]"
            />
          </div>
        </div>

        {/* Item List */}
        {filteredItems.length === 0 ? (
          <div className="p-10 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 text-center space-y-2">
            <p className="text-sm text-slate-700 dark:text-[#EAF0FA]">
              No matching items in this view.
            </p>
            <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
              Create an item above or simply tell FAIZA in chat or Call Mode to add a task, reminder, or note.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredItems.map((item) => {
              const isEditing = editingId === item.id;
              const TypeIcon =
                item.itemType === 'reminder'
                  ? Bell
                  : item.itemType === 'note'
                    ? FileText
                    : ListTodo;

              return (
                <div
                  key={item.id}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 transition-colors hover:border-[#B78CFF]/30"
                >
                  {isEditing ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <select
                          value={editPriority}
                          onChange={(e) => setEditPriority(e.target.value as TaskPriority)}
                          className="px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10"
                        >
                          <option value="high">High Priority</option>
                          <option value="medium">Medium Priority</option>
                          <option value="low">Low Priority</option>
                        </select>
                        <input
                          type="text"
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value)}
                          placeholder="Category"
                          className="px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10"
                        />
                        <input
                          type="datetime-local"
                          value={editDueAt}
                          onChange={(e) => setEditDueAt(e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10"
                        />
                      </div>
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg text-sm bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10"
                      />
                      <textarea
                        rows={2}
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs border border-white/15"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Cancel</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSaveEdit(item.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs bg-[#77DDF7] text-[#070911] font-medium"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Save</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => void handleToggleComplete(item)}
                          aria-label={item.completed ? 'Mark incomplete' : 'Mark complete'}
                          className="mt-0.5 text-slate-400 hover:text-[#77DDF7] shrink-0"
                        >
                          {item.completed ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                          ) : (
                            <Circle className="w-5 h-5" />
                          )}
                        </button>

                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`text-sm font-medium ${
                                item.completed
                                  ? 'line-through text-slate-400 dark:text-[#8E9BB2]'
                                  : 'text-slate-900 dark:text-[#EAF0FA]'
                              }`}
                            >
                              {item.title}
                            </span>
                          </div>

                          {item.content && (
                            <p className="text-xs text-slate-600 dark:text-[#8E9BB2] whitespace-pre-wrap">
                              {item.content}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2]">
                            <span className="inline-flex items-center gap-1 text-[#B78CFF]">
                              <TypeIcon className="w-3 h-3" />
                              {item.itemType.toUpperCase()}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className={PRIORITY_STYLES[item.priority || 'medium']}>
                              {(item.priority || 'medium').toUpperCase()} PRIORITY
                            </span>
                            {item.category && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{item.category}</span>
                              </>
                            )}
                            {item.dueAt && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 text-[#F0A8D5]">
                                  <Calendar className="w-3 h-3" />
                                  {new Date(item.dueAt).toLocaleString([], {
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          aria-label="Edit item"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-[#77DDF7] hover:bg-white/5"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(item.id)}
                          aria-label="Delete item"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
