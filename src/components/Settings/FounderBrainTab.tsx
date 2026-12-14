import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Brain,
  Check,
  Edit3,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { apiClient } from '../../services/apiClient.ts';
import type {
  FounderMemoryCategory,
  FounderMemoryRecord,
  FounderProfileData,
} from '../../types/faiza.ts';

const MEMORY_CATEGORIES: FounderMemoryCategory[] = [
  'PROJECT',
  'GOAL',
  'PREFERENCE',
  'STYLE',
  'KNOWLEDGE',
  'DECISION',
];

export const FounderBrainTab: React.FC = () => {
  const [profile, setProfile] = useState<FounderProfileData | null>(null);
  const [memories, setMemories] = useState<FounderMemoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingMemory, setSavingMemory] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [categoryFilter, setCategoryFilter] = useState<FounderMemoryCategory | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // New memory state
  const [newCategory, setNewCategory] = useState<FounderMemoryCategory>('PROJECT');
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newProjectKey, setNewProjectKey] = useState('');
  const [newApproved, setNewApproved] = useState(true);

  // Edit memory state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCategory, setEditCategory] = useState<FounderMemoryCategory>('PROJECT');
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editProjectKey, setEditProjectKey] = useState('');

  const loadFounderBrain = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.getFounderBrain();
      setProfile(res.profile);
      setMemories(res.memories || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Founder Brain.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFounderBrain();
  }, [loadFounderBrain]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSavingProfile(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiClient.updateFounderProfile({
        fullName: profile.fullName,
        roleTitle: profile.roleTitle,
        bio: profile.bio,
        primaryLanguage: profile.primaryLanguage,
        secondaryLanguage: profile.secondaryLanguage,
        workingStyle: profile.workingStyle,
        communicationPrefs: profile.communicationPrefs,
      });
      setProfile(res.profile);
      setNotice('Founder profile updated and synced into FAIZA Brain.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save founder profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCreateMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) return;
    setSavingMemory(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiClient.createFounderMemory({
        category: newCategory,
        title: newTitle.trim(),
        content: newContent.trim(),
        projectKey: newProjectKey.trim() || null,
        approved: newApproved,
        isEnabled: true,
      });
      setMemories((prev) => [res.memory, ...prev]);
      setNewTitle('');
      setNewContent('');
      setNewProjectKey('');
      setNotice('Founder memory stored.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create founder memory.');
    } finally {
      setSavingMemory(false);
    }
  };

  const startEditMemory = (m: FounderMemoryRecord) => {
    setEditingId(m.id);
    setEditCategory(m.category);
    setEditTitle(m.title);
    setEditContent(m.content);
    setEditProjectKey(m.projectKey || '');
  };

  const handleSaveEditMemory = async (id: string) => {
    if (!editTitle.trim() || !editContent.trim()) return;
    setSavingMemory(true);
    setError(null);
    try {
      const res = await apiClient.updateFounderMemory(id, {
        category: editCategory,
        title: editTitle.trim(),
        content: editContent.trim(),
        projectKey: editProjectKey.trim() || null,
      });
      setMemories((prev) => prev.map((m) => (m.id === id ? res.memory : m)));
      setEditingId(null);
      setNotice('Founder memory updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update founder memory.');
    } finally {
      setSavingMemory(false);
    }
  };

  const handleToggleField = async (
    m: FounderMemoryRecord,
    field: 'approved' | 'isEnabled',
    nextVal: boolean
  ) => {
    try {
      const res = await apiClient.updateFounderMemory(m.id, { [field]: nextVal });
      setMemories((prev) => prev.map((item) => (item.id === m.id ? res.memory : item)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update memory flag.');
    }
  };

  const handleDeleteMemory = async (id: string) => {
    try {
      await apiClient.deleteFounderMemory(id);
      setMemories((prev) => prev.filter((m) => m.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete memory.');
    }
  };

  const filteredMemories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return memories.filter((m) => {
      if (categoryFilter !== 'ALL' && m.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.content.toLowerCase().includes(q) ||
        (m.projectKey || '').toLowerCase().includes(q)
      );
    });
  }, [memories, categoryFilter, searchQuery]);

  if (loading) {
    return (
      <div className="py-10 text-center text-xs font-mono text-[#77DDF7]">
        LOADING PRIVATE FOUNDER INTELLIGENCE BRAIN...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-white/10">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-[#EAF0FA] flex items-center gap-2">
            <Brain className="w-4 h-4 text-[#B78CFF]" />
            <span>Founder Identity &amp; Personal Intelligence Brain</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-[#8E9BB2] mt-0.5">
            Strictly scoped to the verified creator account ({profile?.ownerEmail || 'faisal.sokal55@gmail.com'}). Never exposed to other users.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadFounderBrain()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-[#77DDF7]/40 text-[#77DDF7] hover:bg-[#77DDF7]/10"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
          {error}
        </div>
      )}

      {notice && (
        <div className="p-3 rounded-lg bg-[#77DDF7]/10 border border-[#77DDF7]/35 text-xs text-[#77DDF7] flex items-center justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Editable Founder Profile */}
      {profile && (
        <form
          onSubmit={(e) => void handleSaveProfile(e)}
          className="p-4 rounded-xl bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-mono uppercase tracking-wider text-[#B78CFF] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Founder Profile</span>
            </h3>
            <span className="font-mono text-[11px] text-slate-400 dark:text-[#8E9BB2]">
              {profile.ownerEmail}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500 dark:text-[#8E9BB2]">Full Name</label>
              <input
                type="text"
                value={profile.fullName}
                onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
                className="w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500 dark:text-[#8E9BB2]">Role / Title</label>
              <input
                type="text"
                value={profile.roleTitle}
                onChange={(e) => setProfile({ ...profile, roleTitle: e.target.value })}
                className="w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500 dark:text-[#8E9BB2]">Primary Language</label>
              <input
                type="text"
                value={profile.primaryLanguage}
                onChange={(e) => setProfile({ ...profile, primaryLanguage: e.target.value })}
                className="w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500 dark:text-[#8E9BB2]">Secondary Language</label>
              <input
                type="text"
                value={profile.secondaryLanguage}
                onChange={(e) => setProfile({ ...profile, secondaryLanguage: e.target.value })}
                className="w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] text-slate-500 dark:text-[#8E9BB2]">Founder Bio &amp; Vision</label>
            <textarea
              rows={2}
              value={profile.bio}
              onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
              className="w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500 dark:text-[#8E9BB2]">Working Style</label>
              <textarea
                rows={2}
                value={profile.workingStyle}
                onChange={(e) => setProfile({ ...profile, workingStyle: e.target.value })}
                className="w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] text-slate-500 dark:text-[#8E9BB2]">Communication Preferences</label>
              <textarea
                rows={2}
                value={profile.communicationPrefs}
                onChange={(e) => setProfile({ ...profile, communicationPrefs: e.target.value })}
                className="w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911] disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingProfile ? 'Saving...' : 'Save Founder Profile'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Add New Founder Memory */}
      <form
        onSubmit={(e) => void handleCreateMemory(e)}
        className="p-4 rounded-xl bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 space-y-3"
      >
        <h3 className="text-xs font-mono uppercase tracking-wider text-[#77DDF7]">
          Add Founder Knowledge / Project / Decision
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value as FounderMemoryCategory)}
            className="px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10"
          >
            {MEMORY_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Title (e.g., FAIZA Android APK)"
            required
            className="px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10"
          />
          <input
            type="text"
            value={newProjectKey}
            onChange={(e) => setNewProjectKey(e.target.value)}
            placeholder="Project key (optional, e.g., faiza-v3)"
            className="px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10"
          />
        </div>

        <textarea
          rows={2}
          value={newContent}
          onChange={(e) => setNewContent(e.target.value)}
          placeholder="Details FAIZA should keep in founder context..."
          required
          className="w-full px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-[#A2A8BC] cursor-pointer">
            <input
              type="checkbox"
              checked={newApproved}
              onChange={(e) => setNewApproved(e.target.checked)}
              className="accent-[#77DDF7]"
            />
            <span>Approved for immediate AI prompt injection</span>
          </label>
          <button
            type="submit"
            disabled={savingMemory || !newTitle.trim() || !newContent.trim()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#17112A] border border-[#B78CFF]/45 text-[#EAF0FA] hover:border-[#77DDF7] disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5 text-[#77DDF7]" />
            <span>Add Memory</span>
          </button>
        </div>
      </form>

      {/* Search & Filter Memories */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex flex-wrap gap-1">
            {(['ALL', ...MEMORY_CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border transition-colors ${
                  categoryFilter === cat
                    ? 'bg-[#B78CFF]/20 border-[#B78CFF]/50 text-[#EAF0FA]'
                    : 'bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-500 dark:text-[#8E9BB2]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#8E9BB2]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search founder memories..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 focus:outline-none focus:border-[#77DDF7]"
            />
          </div>
        </div>

        {filteredMemories.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-[#8E9BB2] py-4 text-center">
            No founder memories match the current filter.
          </p>
        ) : (
          <div className="space-y-2.5">
            {filteredMemories.map((m) => {
              const isEditing = editingId === m.id;
              return (
                <div
                  key={m.id}
                  className="p-3.5 rounded-xl bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 space-y-2.5"
                >
                  {isEditing ? (
                    <div className="space-y-2">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <select
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value as FounderMemoryCategory)}
                          className="px-2.5 py-1.5 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-white/10"
                        >
                          {MEMORY_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-white/10"
                        />
                        <input
                          type="text"
                          value={editProjectKey}
                          onChange={(e) => setEditProjectKey(e.target.value)}
                          placeholder="Project key"
                          className="px-2.5 py-1.5 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-white/10"
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-white/10"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs text-slate-400 hover:text-white"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Cancel</span>
                        </button>
                        <button
                          type="button"
                          disabled={savingMemory}
                          onClick={() => void handleSaveEditMemory(m.id)}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded bg-[#77DDF7] text-[#070911] font-semibold text-xs"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Save</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2 py-0.5 rounded font-mono text-[10px] bg-[#B78CFF]/15 text-[#B78CFF] border border-[#B78CFF]/30">
                              {m.category}
                            </span>
                            {m.projectKey && (
                              <span className="px-2 py-0.5 rounded font-mono text-[10px] bg-[#77DDF7]/10 text-[#77DDF7]">
                                #{m.projectKey}
                              </span>
                            )}
                            <span className="text-xs font-semibold text-slate-900 dark:text-[#EAF0FA]">
                              {m.title}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 dark:text-[#A2A8BC] whitespace-pre-wrap">
                            {m.content}
                          </p>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditMemory(m)}
                            aria-label="Edit founder memory"
                            className="p-1.5 rounded hover:bg-white/10 text-slate-400 hover:text-[#77DDF7]"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteMemory(m.id)}
                            aria-label="Delete founder memory"
                            className="p-1.5 rounded hover:bg-rose-500/20 text-slate-400 hover:text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-white/5 text-[11px]">
                        <div className="flex items-center gap-4">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-500 dark:text-[#8E9BB2]">
                            <input
                              type="checkbox"
                              checked={m.approved}
                              onChange={(e) => void handleToggleField(m, 'approved', e.target.checked)}
                              className="accent-emerald-400"
                            />
                            <span>Approved</span>
                          </label>
                          <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-500 dark:text-[#8E9BB2]">
                            <input
                              type="checkbox"
                              checked={m.isEnabled}
                              onChange={(e) => void handleToggleField(m, 'isEnabled', e.target.checked)}
                              className="accent-[#77DDF7]"
                            />
                            <span>Enabled in AI Brain</span>
                          </label>
                        </div>
                        <span className="font-mono text-[10px] text-slate-400 dark:text-[#8E9BB2]">
                          Source: {m.source}
                        </span>
                      </div>
                    </>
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
