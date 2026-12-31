import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  CalendarCheck2,
  CheckCircle2,
  Circle,
  Clock,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { NCTB_SUBJECTS } from '../../../data/nctbCurriculum.ts';
import { eduHubClient } from '../../../services/eduHubClient.ts';
import type {
  EduHomeworkItem,
  EduPriority,
  EduStudentProfile,
} from '../../../types/eduHub.ts';
import {
  EDU_BTN_PRIMARY,
  EDU_BTN_SECONDARY,
  EDU_CARD,
  EDU_INPUT,
  EDU_SELECT,
  EduEmptyState,
  EduErrorBanner,
  EduInlineSpinner,
  EduSkeleton,
} from './eduUi.tsx';

interface HomeworkPlannerStudioProps {
  profile: EduStudentProfile;
  onDataChanged: () => void;
}

function todayIso(): string {
  const d = new Date();
  return d.toISOString().slice(0, 10);
}

function computeDaysUntil(isoDate: string | null): number | null {
  if (!isoDate) return null;
  const target = Date.parse(`${isoDate}T00:00:00`);
  if (!Number.isFinite(target)) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.ceil((target - now.getTime()) / 86_400_000);
}

export const HomeworkPlannerStudio: React.FC<HomeworkPlannerStudioProps> = ({
  profile,
  onDataChanged,
}) => {
  const [items, setItems] = useState<EduHomeworkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [planning, setPlanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<'daily' | 'weekly'>('daily');
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(profile.dailyGoalMinutes || 90);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>('default');
  const notifiedIdsRef = useRef<Set<string>>(new Set());

  const [form, setForm] = useState({
    title: '',
    subjectName: NCTB_SUBJECTS[4].nameBn,
    chapterTitle: '',
    dueDate: todayIso(),
    priority: 'medium' as EduPriority,
    estimatedMinutes: 30,
    notes: '',
    reminderEnabled: false,
    reminderAt: '',
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifPerm('unsupported');
    } else {
      setNotifPerm(Notification.permission);
    }
  }, []);

  const loadHomework = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await eduHubClient.listHomework();
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load homework planner.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadHomework();
  }, []);

  // Poll browser reminders for upcoming tasks when permission is granted
  useEffect(() => {
    if (notifPerm !== 'granted' || typeof window === 'undefined') return;
    const checkReminders = () => {
      const now = Date.now();
      for (const item of items) {
        if (
          item.status === 'completed' ||
          !item.reminderEnabled ||
          !item.reminderAt ||
          notifiedIdsRef.current.has(item.id)
        ) {
          continue;
        }
        const t = Date.parse(item.reminderAt);
        if (Number.isFinite(t) && t <= now + 60_000 && t >= now - 30 * 60_000) {
          notifiedIdsRef.current.add(item.id);
          try {
            new Notification('AI Sir Homework Reminder', {
              body: `${item.title} (${item.subjectName}) — ${item.estimatedMinutes} min`,
            });
          } catch {
            // ignore browser restrictions
          }
        }
      }
    };
    checkReminders();
    const timer = window.setInterval(checkReminders, 30_000);
    return () => window.clearInterval(timer);
  }, [items, notifPerm]);

  const requestNotifPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifPerm('unsupported');
      return;
    }
    const res = await Notification.requestPermission();
    setNotifPerm(res);
  };

  const resetForm = () => {
    setEditingId(null);
    setForm({
      title: '',
      subjectName: NCTB_SUBJECTS[4].nameBn,
      chapterTitle: '',
      dueDate: todayIso(),
      priority: 'medium',
      estimatedMinutes: 30,
      notes: '',
      reminderEnabled: false,
      reminderAt: '',
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    setError(null);
    setStatusNote(null);
    try {
      const payload = {
        title: form.title.trim(),
        subjectName: form.subjectName,
        chapterTitle: form.chapterTitle.trim(),
        dueDate: form.dueDate,
        priority: form.priority,
        estimatedMinutes: Math.max(5, Number(form.estimatedMinutes) || 30),
        notes: form.notes.trim(),
        reminderEnabled: form.reminderEnabled,
        reminderAt: form.reminderEnabled && form.reminderAt ? form.reminderAt : null,
      };
      if (editingId) {
        const res = await eduHubClient.updateHomework(editingId, payload);
        setItems((prev) => prev.map((it) => (it.id === res.item.id ? res.item : it)));
        setStatusNote('Homework task updated.');
      } else {
        const res = await eduHubClient.createHomework(payload);
        setItems((prev) => [res.item, ...prev]);
        setStatusNote('Homework task added.');
      }
      resetForm();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save homework task.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleDone = async (item: EduHomeworkItem) => {
    const nextStatus = item.status === 'completed' ? 'pending' : 'completed';
    setError(null);
    try {
      const res = await eduHubClient.updateHomework(item.id, { status: nextStatus });
      setItems((prev) => prev.map((it) => (it.id === res.item.id ? res.item : it)));
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update task status.');
    }
  };

  const handleEdit = (item: EduHomeworkItem) => {
    setEditingId(item.id);
    setForm({
      title: item.title,
      subjectName: item.subjectName,
      chapterTitle: item.chapterTitle || '',
      dueDate: item.dueDate,
      priority: item.priority,
      estimatedMinutes: item.estimatedMinutes,
      notes: item.notes || '',
      reminderEnabled: item.reminderEnabled,
      reminderAt: item.reminderAt ? item.reminderAt.slice(0, 16) : '',
    });
  };

  const handleDelete = async (id: string) => {
    setError(null);
    try {
      await eduHubClient.deleteHomework(id);
      setItems((prev) => prev.filter((it) => it.id !== id));
      if (editingId === id) resetForm();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete task.');
    }
  };

  const handleSmartPlan = async () => {
    setPlanning(true);
    setError(null);
    setStatusNote(null);
    try {
      const res = await eduHubClient.smartPlanHomework(dailyGoalMinutes);
      setItems(res.items);
      setStatusNote(
        `Balanced ${res.scheduledCount} pending task${res.scheduledCount === 1 ? '' : 's'} within ${res.dailyGoalMinutes} min/day.`
      );
      setViewMode('weekly');
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to balance workload.');
    } finally {
      setPlanning(false);
    }
  };

  const daysUntilExam = computeDaysUntil(profile.targetExamDate);
  const completedCount = items.filter((i) => i.status === 'completed').length;
  const totalMinutesPending = items
    .filter((i) => i.status !== 'completed')
    .reduce((sum, i) => sum + i.estimatedMinutes, 0);
  const progressPct = items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

  const groupedByDate = useMemo(() => {
    const map = new Map<string, EduHomeworkItem[]>();
    for (const item of items) {
      const key = item.scheduledDate || item.dueDate || 'Unscheduled';
      const arr = map.get(key) || [];
      arr.push(item);
      map.set(key, arr);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [items]);

  const dailyTasks = useMemo(() => {
    const today = todayIso();
    return items.filter(
      (i) => i.status !== 'completed' && ((i.scheduledDate || i.dueDate) <= today)
    );
  }, [items]);

  const priorityTone = (p: EduPriority) => {
    if (p === 'high') return 'text-rose-600 dark:text-rose-400';
    if (p === 'medium') return 'text-amber-600 dark:text-amber-400';
    return 'text-slate-500 dark:text-slate-400';
  };

  const renderTaskRow = (item: EduHomeworkItem) => {
    const done = item.status === 'completed';
    return (
      <div
        key={item.id}
        className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
          done
            ? 'border-slate-200/60 dark:border-white/5 bg-slate-50/40 dark:bg-white/[0.01] opacity-70'
            : 'border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-[#070B14]/70'
        }`}
      >
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <button
            type="button"
            aria-label={done ? 'Mark incomplete' : 'Mark complete'}
            onClick={() => void handleToggleDone(item)}
            className="mt-0.5 text-emerald-600 dark:text-[#4ADE80] cursor-pointer shrink-0"
          >
            {done ? <CheckCircle2 className="w-5 h-5" /> : <Circle className="w-5 h-5" />}
          </button>
          <div className="min-w-0 flex-1">
            <p
              className={`text-sm font-medium text-slate-900 dark:text-[#EEF4F0] ${
                done ? 'line-through' : ''
              }`}
            >
              {item.title}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {item.subjectName}
              {item.chapterTitle ? ` · ${item.chapterTitle}` : ''} · Due {item.dueDate}
              {item.scheduledSlot ? ` · ${item.scheduledSlot}` : ''}
            </p>
            {item.notes && (
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{item.notes}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {item.estimatedMinutes} min
          </span>
          <span className={`text-xs font-medium capitalize ${priorityTone(item.priority)}`}>
            {item.priority}
          </span>
          {item.reminderEnabled && (
            <Bell className="w-3.5 h-3.5 text-emerald-600 dark:text-[#4ADE80]" />
          )}
          <button
            type="button"
            aria-label={`Edit ${item.title}`}
            onClick={() => handleEdit(item)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-500/10 cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label={`Delete ${item.title}`}
            onClick={() => void handleDelete(item.id)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5 pb-8">
      {/* Summary Header */}
      <section className={`${EDU_CARD} p-5 space-y-4`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-[#EEF4F0] flex items-center gap-2">
              <CalendarCheck2 className="w-5 h-5 text-emerald-600 dark:text-[#4ADE80]" />
              AI Homework Planner
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Organize daily and weekly study tasks, balance your workload, and stay ahead of your exam date.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {notifPerm === 'default' && (
              <button
                type="button"
                onClick={() => void requestNotifPermission()}
                className={EDU_BTN_SECONDARY + ' text-xs'}
              >
                <Bell className="w-3.5 h-3.5" />
                <span>Enable Reminders</span>
              </button>
            )}
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={20}
                max={480}
                value={dailyGoalMinutes}
                onChange={(e) => setDailyGoalMinutes(Number(e.target.value) || 90)}
                className={`${EDU_INPUT} w-20 py-2 text-xs tabular-nums`}
                aria-label="Daily study minutes"
              />
              <button
                type="button"
                disabled={planning || items.filter((i) => i.status !== 'completed').length === 0}
                onClick={() => void handleSmartPlan()}
                className={EDU_BTN_PRIMARY + ' text-xs'}
              >
                {planning ? (
                  <EduInlineSpinner label="Balancing..." />
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Smart Balance</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div className="rounded-xl border border-slate-200/70 dark:border-white/10 bg-slate-50/70 dark:bg-[#070B14]/70 p-3.5">
            <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-emerald-600 dark:text-[#4ADE80]" />
              Exam Countdown
            </p>
            <p className="font-display text-xl font-semibold text-slate-900 dark:text-[#EEF4F0] mt-1 tabular-nums">
              {daysUntilExam !== null ? (daysUntilExam >= 0 ? `${daysUntilExam} days left` : 'Completed') : 'Set date in Profile'}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/70 dark:border-white/10 bg-slate-50/70 dark:bg-[#070B14]/70 p-3.5">
            <p className="text-xs text-slate-500 dark:text-slate-400">Pending Workload</p>
            <p className="font-display text-xl font-semibold text-slate-900 dark:text-[#EEF4F0] mt-1 tabular-nums">
              {totalMinutesPending} min
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/70 dark:border-white/10 bg-slate-50/70 dark:bg-[#070B14]/70 p-3.5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Completion</span>
              <span className="tabular-nums font-semibold text-emerald-700 dark:text-[#4ADE80]">
                {progressPct}%
              </span>
            </div>
            <div className="mt-2.5 h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {error && <EduErrorBanner message={error} onDismiss={() => setError(null)} />}
      {statusNote && (
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-200">
          {statusNote}
        </div>
      )}

      {/* Add / Edit Form */}
      <form onSubmit={(e) => void handleSubmit(e)} className={`${EDU_CARD} p-5 space-y-3`}>
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-[#EEF4F0]">
            {editingId ? 'Edit Homework Task' : 'Add New Homework'}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs text-slate-500 hover:underline cursor-pointer"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            className={`${EDU_INPUT} sm:col-span-2`}
            placeholder="Task title (e.g., Solve Chapter 3 Exercise 3.2)"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            required
          />
          <select
            className={EDU_SELECT}
            value={form.subjectName}
            onChange={(e) => setForm({ ...form, subjectName: e.target.value })}
          >
            {NCTB_SUBJECTS.map((s) => (
              <option key={s.id} value={s.nameBn}>
                {s.nameBn}
              </option>
            ))}
          </select>
          <input
            className={EDU_INPUT}
            placeholder="Chapter (optional)"
            value={form.chapterTitle}
            onChange={(e) => setForm({ ...form, chapterTitle: e.target.value })}
          />
          <input
            type="date"
            className={EDU_INPUT}
            value={form.dueDate}
            onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
          />
          <select
            className={EDU_SELECT}
            value={form.priority}
            onChange={(e) => setForm({ ...form, priority: e.target.value as EduPriority })}
          >
            <option value="high">High Priority</option>
            <option value="medium">Medium Priority</option>
            <option value="low">Low Priority</option>
          </select>
          <input
            type="number"
            min={5}
            max={480}
            className={EDU_INPUT}
            placeholder="Minutes"
            value={form.estimatedMinutes}
            onChange={(e) => setForm({ ...form, estimatedMinutes: Number(e.target.value) || 30 })}
          />
          <input
            className={EDU_INPUT}
            placeholder="Notes (optional)"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={form.reminderEnabled}
                onChange={(e) => setForm({ ...form, reminderEnabled: e.target.checked })}
                className="accent-emerald-500 w-4 h-4 rounded"
              />
              <span>Browser reminder</span>
            </label>
            {form.reminderEnabled && (
              <input
                type="datetime-local"
                className={`${EDU_INPUT} w-auto py-1.5 text-xs`}
                value={form.reminderAt}
                onChange={(e) => setForm({ ...form, reminderAt: e.target.value })}
              />
            )}
          </div>
          <button type="submit" disabled={saving || !form.title.trim()} className={EDU_BTN_PRIMARY}>
            {saving ? (
              <EduInlineSpinner label="Saving..." />
            ) : (
              <>
                <Plus className="w-4 h-4" />
                <span>{editingId ? 'Save Changes' : 'Add Homework'}</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Daily vs Weekly Schedule */}
      <section className={`${EDU_CARD} p-5 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-[#EEF4F0]">
            Study Schedule
          </h3>
          <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-[#070B14] border border-slate-200 dark:border-white/10">
            {(['daily', 'weekly'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer ${
                  viewMode === mode
                    ? 'bg-emerald-600 text-white dark:bg-[#22C55E] dark:text-[#04140B]'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {mode} View
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <EduSkeleton rows={3} />
        ) : items.length === 0 ? (
          <EduEmptyState
            icon={CalendarCheck2}
            title="Your homework list is empty"
            description="Add assignments, chapter revisions, or practice sets above to build a balanced daily study plan."
          />
        ) : viewMode === 'daily' ? (
          <div className="space-y-4">
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-emerald-700 dark:text-[#4ADE80]">
                Due Today or Scheduled Today ({dailyTasks.length})
              </p>
              {dailyTasks.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                  No urgent homework due today. Switch to Weekly View to inspect upcoming tasks.
                </p>
              ) : (
                dailyTasks.map(renderTaskRow)
              )}
            </div>
            {items.filter((i) => i.status === 'completed').length > 0 && (
              <div className="space-y-2.5 pt-2 border-t border-slate-200/70 dark:border-white/10">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Completed ({completedCount})
                </p>
                {items.filter((i) => i.status === 'completed').map(renderTaskRow)}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            {groupedByDate.map(([dateKey, group]) => {
              const totalMin = group.reduce((s, i) => s + i.estimatedMinutes, 0);
              return (
                <div key={dateKey} className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs border-b border-slate-200/60 dark:border-white/10 pb-1.5">
                    <span className="font-semibold text-slate-800 dark:text-[#EEF4F0]">
                      {dateKey}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                      {group.length} task{group.length === 1 ? '' : 's'} · {totalMin} min
                    </span>
                  </div>
                  <div className="space-y-2">{group.map(renderTaskRow)}</div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
