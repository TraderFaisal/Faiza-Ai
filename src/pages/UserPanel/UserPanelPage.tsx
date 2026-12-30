import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bell,
  Bot,
  Brain,
  Check,
  Clock,
  Copy,
  Cpu,
  Download,
  Eye,
  EyeOff,
  Flame,
  Globe,
  Image,
  KeyRound,
  Mail,
  Minus,
  Moon,
  Newspaper,
  Pause,
  Pencil,
  Pin,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  User,
  Volume2,
  Zap,
} from 'lucide-react';
import { FAIZA_THEME_COLORS, getThemeColorMeta } from '../../constants/themes.ts';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { apiClient } from '../../services/apiClient.ts';
import {
  DeviceResetSection,
  type DeviceResetStatusPayload,
} from '../../components/UserPanel/DeviceResetSection.tsx';
import { TemplatePurchasesCard } from '../../components/UserPanel/TemplatePurchasesCard.tsx';
import {
  fetchMyTemplatePurchases,
  type TemplatePurchaseRecord,
} from '../../services/creativeCatalog/templatePurchaseClient.ts';
import type {
  LanguagePreference,
  RoutingMode,
  UserPanelDashboardData,
  UserShortcutItem,
} from '../../types/faiza.ts';

const PRESET_FOCUS_MINUTES = [25, 15, 5];
const SHORTCUT_CATEGORIES = ['All', 'Productivity', 'Planning', 'Conversation', 'Study', 'Wellness'] as const;
const FOCUS_TRACKER_KEY = 'faiza_user_focus_tracker_v1';

interface DailyFocusTracker {
  date: string;
  completedSessions: number;
  totalMinutes: number;
  dailyGoal: number;
}

const STARTER_PRESETS: Array<{
  title: string;
  category: string;
  prompt: string;
  useVoice: boolean;
}> = [
  {
    title: 'Morning Briefing',
    category: 'Planning',
    prompt: 'Give me a concise morning briefing with my top 3 priorities, a calm mindset tip, and one quick win for today.',
    useVoice: true,
  },
  {
    title: 'News Headline Helper',
    category: 'Productivity',
    prompt: 'Write 5 punchy, high-CTR Bengali news card headlines and a short sub-headline about this topic: [paste topic].',
    useVoice: false,
  },
  {
    title: 'Poster Idea Draft',
    category: 'Productivity',
    prompt: 'Suggest 3 distinct poster layout concepts with color palette, headline, CTA, and visual mood for: [describe campaign].',
    useVoice: false,
  },
  {
    title: 'Study Flashcards',
    category: 'Study',
    prompt: 'Turn this topic into 6 concise Q&A flashcards plus a 2-sentence memory hook: [paste topic].',
    useVoice: false,
  },
];

function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function readDailyFocusTracker(): DailyFocusTracker {
  const today = getTodayIsoDate();
  try {
    const raw = localStorage.getItem(FOCUS_TRACKER_KEY);
    if (!raw) return { date: today, completedSessions: 0, totalMinutes: 0, dailyGoal: 4 };
    const parsed = JSON.parse(raw) as Partial<DailyFocusTracker>;
    const goal = Math.min(16, Math.max(1, Number(parsed.dailyGoal) || 4));
    if (parsed.date !== today) {
      return { date: today, completedSessions: 0, totalMinutes: 0, dailyGoal: goal };
    }
    return {
      date: today,
      completedSessions: Math.max(0, Number(parsed.completedSessions) || 0),
      totalMinutes: Math.max(0, Number(parsed.totalMinutes) || 0),
      dailyGoal: goal,
    };
  } catch {
    return { date: today, completedSessions: 0, totalMinutes: 0, dailyGoal: 4 };
  }
}

function writeDailyFocusTracker(tracker: DailyFocusTracker): void {
  try {
    localStorage.setItem(FOCUS_TRACKER_KEY, JSON.stringify(tracker));
  } catch {
    // ignore storage quota errors
  }
}

export const UserPanelPage: React.FC = () => {
  const {
    firebaseUser,
    userProfile,
    entitlement,
    preferences,
    updatePreferences,
    notifications,
    unreadNotificationsCount,
    markNotificationRead,
    markAllNotificationsRead,
    assistantItems,
    refreshEntitlement,
    setActivePage,
    setHudChatOpen,
    sendMessage,
    speakText,
    openGmailHub,
    openPublicApisHub,
  } = useFaiza();

  const [panelData, setPanelData] = useState<UserPanelDashboardData | null>(null);
  const [deviceResetStatus, setDeviceResetStatus] = useState<DeviceResetStatusPayload | null>(null);
  const [templatePurchases, setTemplatePurchases] = useState<TemplatePurchaseRecord[]>([]);
  const [copiedLicense, setCopiedLicense] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // Editable Profile Name
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [savingName, setSavingName] = useState(false);

  // Shortcut Creator & Filters
  const [showShortcutForm, setShowShortcutForm] = useState(false);
  const [shortcutTitle, setShortcutTitle] = useState('');
  const [shortcutPrompt, setShortcutPrompt] = useState('');
  const [shortcutCategory, setShortcutCategory] = useState('Productivity');
  const [shortcutVoice, setShortcutVoice] = useState(true);
  const [shortcutPinned, setShortcutPinned] = useState(false);
  const [savingShortcut, setSavingShortcut] = useState(false);
  const [shortcutSearch, setShortcutSearch] = useState('');
  const [shortcutFilterCat, setShortcutFilterCat] = useState<string>('All');
  const [addingPresetTitle, setAddingPresetTitle] = useState<string | null>(null);

  // Personal BYOK Gemini Key
  const [byokLabel, setByokLabel] = useState('Personal Gemini Key');
  const [byokInput, setByokInput] = useState('');
  const [showByokInput, setShowByokInput] = useState(false);
  const [savingByok, setSavingByok] = useState(false);

  // Focus / Pomodoro Timer + Daily Goal Tracker
  const [focusMinutes, setFocusMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [announceFocusDone, setAnnounceFocusDone] = useState(true);
  const [focusTracker, setFocusTracker] = useState<DailyFocusTracker>(() => readDailyFocusTracker());

  const loadPanel = useCallback(async () => {
    setLoading(true);
    try {
      const [panelRes, resetRes, purchasesRes] = await Promise.allSettled([
        apiClient.getUserPanelDashboard(),
        apiClient.getMyDeviceResetStatus(),
        fetchMyTemplatePurchases(),
      ]);

      if (panelRes.status === 'fulfilled') {
        setPanelData(panelRes.value);
      } else {
        throw panelRes.reason;
      }

      if (resetRes.status === 'fulfilled') {
        setDeviceResetStatus(resetRes.value);
      }

      if (purchasesRes.status === 'fulfilled') {
        setTemplatePurchases(purchasesRes.value.purchases);
      }
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to load User Panel.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPanel();
  }, [loadPanel]);

  useEffect(() => {
    setNameInput(userProfile?.displayName || firebaseUser?.displayName || '');
  }, [userProfile?.displayName, firebaseUser?.displayName]);

  // Countdown tick for Focus Timer
  useEffect(() => {
    if (!timerRunning) return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning]);

  // StrictMode-safe completion side-effect when timer hits zero
  useEffect(() => {
    if (!timerRunning || secondsLeft > 0) return;
    setTimerRunning(false);
    setSecondsLeft(focusMinutes * 60);
    setFocusTracker((prev) => {
      const today = getTodayIsoDate();
      const base =
        prev.date === today
          ? prev
          : { date: today, completedSessions: 0, totalMinutes: 0, dailyGoal: prev.dailyGoal };
      const next: DailyFocusTracker = {
        ...base,
        completedSessions: base.completedSessions + 1,
        totalMinutes: base.totalMinutes + focusMinutes,
      };
      writeDailyFocusTracker(next);
      return next;
    });

    const linkedTask = assistantItems.find((t) => t.id === selectedTaskId);
    setNotice({
      ok: true,
      text: linkedTask
        ? `Focus session (${focusMinutes}m) completed for "${linkedTask.title}".`
        : `Focus session (${focusMinutes}m) completed. Great work!`,
    });
    if (announceFocusDone && !preferences.quietMode) {
      void speakText(
        linkedTask
          ? `Your focus session for ${linkedTask.title} is complete. Take a short breather when ready.`
          : 'Your focus session is complete. Great job staying on track.'
      );
    }
  }, [
    timerRunning,
    secondsLeft,
    focusMinutes,
    selectedTaskId,
    assistantItems,
    announceFocusDone,
    preferences.quietMode,
    speakText,
  ]);

  const adjustDailyFocusGoal = (delta: number) => {
    setFocusTracker((prev) => {
      const nextGoal = Math.min(16, Math.max(1, prev.dailyGoal + delta));
      const next: DailyFocusTracker = { ...prev, date: getTodayIsoDate(), dailyGoal: nextGoal };
      writeDailyFocusTracker(next);
      return next;
    });
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    setSavingName(true);
    setNotice(null);
    try {
      await apiClient.updateUserProfile(trimmed);
      await refreshEntitlement();
      setEditingName(false);
      setNotice({ ok: true, text: 'Display name updated.' });
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to update profile name.',
      });
    } finally {
      setSavingName(false);
    }
  };

  const handleExportArchive = async () => {
    try {
      const data = await apiClient.exportAllData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `faiza-user-archive-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setNotice({ ok: true, text: 'Personal data archive downloaded as JSON.' });
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Export failed.',
      });
    }
  };

  const handleCreateShortcut = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shortcutTitle.trim() || !shortcutPrompt.trim()) return;
    setSavingShortcut(true);
    setNotice(null);
    try {
      await apiClient.createUserShortcut({
        title: shortcutTitle.trim(),
        prompt: shortcutPrompt.trim(),
        category: shortcutCategory,
        useVoice: shortcutVoice,
        isPinned: shortcutPinned,
      });
      setShortcutTitle('');
      setShortcutPrompt('');
      setShortcutPinned(false);
      setShowShortcutForm(false);
      setNotice({ ok: true, text: 'Routine shortcut saved.' });
      await loadPanel();
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to save shortcut.',
      });
    } finally {
      setSavingShortcut(false);
    }
  };

  const handleRunShortcut = async (shortcut: UserShortcutItem) => {
    try {
      await apiClient.updateUserShortcut(shortcut.id, { incrementUsage: true });
    } catch {
      // non-fatal
    }
    setActivePage('hud');
    setHudChatOpen(true);
    void sendMessage({
      text: shortcut.prompt,
      speakResponse: shortcut.useVoice && !preferences.quietMode,
    });
  };

  const handleAddPresetShortcut = async (preset: (typeof STARTER_PRESETS)[number]) => {
    setAddingPresetTitle(preset.title);
    setNotice(null);
    try {
      await apiClient.createUserShortcut({
        title: preset.title,
        prompt: preset.prompt,
        category: preset.category,
        useVoice: preset.useVoice,
        isPinned: false,
      });
      setNotice({ ok: true, text: `Added starter routine "${preset.title}".` });
      await loadPanel();
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : `Failed to add "${preset.title}".`,
      });
    } finally {
      setAddingPresetTitle(null);
    }
  };

  const handleToggleShortcutPin = async (shortcut: UserShortcutItem) => {
    const nextPinned = !shortcut.isPinned;
    const previousShortcuts = panelData?.shortcuts || [];
    setPanelData((prev) => {
      if (!prev) return prev;
      const updated = prev.shortcuts
        .map((item) => (item.id === shortcut.id ? { ...item, isPinned: nextPinned } : item))
        .sort((a, b) => Number(b.isPinned) - Number(a.isPinned));
      return { ...prev, shortcuts: updated };
    });
    try {
      await apiClient.updateUserShortcut(shortcut.id, { isPinned: nextPinned });
    } catch (err) {
      setPanelData((prev) => (prev ? { ...prev, shortcuts: previousShortcuts } : prev));
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to update shortcut pin status.',
      });
    }
  };

  const handleDeleteShortcut = async (id: string) => {
    const previousShortcuts = panelData?.shortcuts || [];
    setPanelData((prev) =>
      prev ? { ...prev, shortcuts: prev.shortcuts.filter((item) => item.id !== id) } : prev
    );
    try {
      await apiClient.deleteUserShortcut(id);
      setNotice({ ok: true, text: 'Shortcut deleted.' });
    } catch (err) {
      setPanelData((prev) => (prev ? { ...prev, shortcuts: previousShortcuts } : prev));
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to delete shortcut.',
      });
    }
  };

  const handleSaveByok = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!byokInput.trim()) return;
    setSavingByok(true);
    setNotice(null);
    try {
      const updated = await apiClient.saveUserApiKey(
        byokLabel.trim() || 'Personal Gemini Key',
        byokInput.trim()
      );
      setByokInput('');
      setShowByokInput(false);
      setPanelData((prev) => (prev ? { ...prev, personalKey: updated } : prev));
      setNotice({
        ok: updated.key?.lastTestStatus === 'VALID',
        text:
          updated.key?.lastTestStatus === 'VALID'
            ? 'Your personal Gemini API key is verified, encrypted, and active.'
            : `Saved encrypted key (status: ${updated.key?.lastTestStatus || 'UNTESTED'}).`,
      });
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to save personal API key.',
      });
    } finally {
      setSavingByok(false);
    }
  };

  const handleToggleByok = async () => {
    if (!panelData?.personalKey.key) return;
    setSavingByok(true);
    try {
      const updated = await apiClient.toggleUserApiKey(!panelData.personalKey.key.isActive);
      setPanelData((prev) => (prev ? { ...prev, personalKey: updated } : prev));
      setNotice({
        ok: true,
        text: updated.key?.isActive
          ? 'Personal Gemini key enabled for your requests.'
          : 'Personal Gemini key paused; using platform keys.',
      });
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to toggle personal key.',
      });
    } finally {
      setSavingByok(false);
    }
  };

  const handleDeleteByok = async () => {
    setSavingByok(true);
    try {
      const updated = await apiClient.deleteUserApiKey();
      setPanelData((prev) => (prev ? { ...prev, personalKey: updated } : prev));
      setNotice({ ok: true, text: 'Personal Gemini key removed.' });
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to remove personal key.',
      });
    } finally {
      setSavingByok(false);
    }
  };

  const openTasks = useMemo(
    () => assistantItems.filter((i) => i.itemType === 'task' && !i.completed),
    [assistantItems]
  );

  const filteredShortcuts = useMemo(() => {
    const list = panelData?.shortcuts || [];
    const q = shortcutSearch.trim().toLowerCase();
    return list.filter((s) => {
      if (shortcutFilterCat !== 'All' && s.category !== shortcutFilterCat) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.prompt.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
    });
  }, [panelData?.shortcuts, shortcutSearch, shortcutFilterCat]);

  const maxWeeklyMessages = useMemo(() => {
    if (!panelData?.weeklyActivity.length) return 1;
    return Math.max(1, ...panelData.weeklyActivity.map((d) => d.messages));
  }, [panelData?.weeklyActivity]);

  const displayName = userProfile?.displayName || firebaseUser?.displayName || 'FAIZA User';
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const dailyUsed = entitlement?.dailyMessagesUsed ?? 0;
  const dailyLimit = entitlement?.limits.dailyMessages ?? 40;
  const dailyPct = Math.min(100, Math.round((dailyUsed / Math.max(1, dailyLimit)) * 100));

  const memUsed = entitlement?.memoryCount ?? panelData?.stats.memoriesCount ?? 0;
  const memLimit = entitlement?.limits.maxMemories ?? 35;
  const memPct = Math.min(100, Math.round((memUsed / Math.max(1, memLimit)) * 100));

  const timerMM = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const timerSS = String(secondsLeft % 60).padStart(2, '0');
  const focusGoalPct = Math.min(
    100,
    Math.round((focusTracker.completedSessions / Math.max(1, focusTracker.dailyGoal)) * 100)
  );
  const formatLimitBadge = (val: number | undefined, suffix: string) => {
    if (val === undefined) return 'Included';
    if (val >= 9999) return `Unlimited ${suffix}`;
    return `${val} ${suffix}`;
  };
  const studioCards = [
    {
      page: 'news-card-studio' as const,
      title: 'News Card Studio',
      subtitle: formatLimitBadge(entitlement?.limits.newsCardMaxTemplates, 'templates'),
      icon: Newspaper,
      accent: 'text-[#77DDF7]',
      border: 'hover:border-[#77DDF7]/50',
    },
    {
      page: 'poster-studio' as const,
      title: 'Poster Studio',
      subtitle: formatLimitBadge(entitlement?.limits.posterMaxTemplates, 'templates'),
      icon: Image,
      accent: 'text-[#B78CFF]',
      border: 'hover:border-[#B78CFF]/50',
    },
    {
      page: 'logo-studio' as const,
      title: 'Logo Studio',
      subtitle: formatLimitBadge(entitlement?.limits.logoMaxTemplates, 'templates'),
      icon: Sparkles,
      accent: 'text-amber-300',
      border: 'hover:border-amber-300/50',
    },
    {
      page: 'agentic' as const,
      title: 'Agentic Mode',
      subtitle: entitlement?.limits.advancedTools ? 'Multi-step unlocked' : 'Standard access',
      icon: Cpu,
      accent: 'text-emerald-300',
      border: 'hover:border-emerald-300/50',
    },
    {
      page: 'agents' as const,
      title: 'Agents Hub',
      subtitle: 'Specialized AI agents',
      icon: Bot,
      accent: 'text-sky-300',
      border: 'hover:border-sky-300/50',
    },
    {
      page: 'memory' as const,
      title: 'Memory Vault',
      subtitle: `${memUsed} / ${memLimit} slots used`,
      icon: Brain,
      accent: 'text-fuchsia-300',
      border: 'hover:border-fuchsia-300/50',
    },
  ];

  return (
    <div className="flex-1 min-h-0 faiza-mobile-scroll bg-white dark:bg-[#070911] text-slate-900 dark:text-[#EAF0FA] p-3.5 sm:p-8 pb-[max(5.5rem,env(safe-area-inset-bottom))]">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Profile Header */}
        <section className="p-5 sm:p-6 rounded-2xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#77DDF7]/25 to-[#B78CFF]/30 border border-[#77DDF7]/45 flex items-center justify-center font-display text-base font-bold text-[#77DDF7] shrink-0">
              {initials || <User className="w-5 h-5" />}
            </div>

            <div className="min-w-0 space-y-1">
              {editingName ? (
                <form onSubmit={handleSaveName} className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#070911] border border-[#77DDF7]/50 text-sm font-medium focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={savingName}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#77DDF7] text-[#070911]"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{savingName ? 'Saving...' : 'Save'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingName(false)}
                    className="px-2.5 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-white/15"
                  >
                    Cancel
                  </button>
                </form>
              ) : (
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="font-display text-xl sm:text-2xl font-semibold truncate">
                    {displayName}
                  </h1>
                  <button
                    type="button"
                    onClick={() => setEditingName(true)}
                    title="Edit display name"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-[#77DDF7] hover:bg-white/5"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-[11px] font-semibold px-2.5 py-0.5 rounded-md bg-[#17112A] border border-[#B78CFF]/40 text-[#77DDF7]">
                    {entitlement?.effectivePlanName || 'FREE'}{' '}
                    {entitlement?.isLifetime ? '· LIFETIME' : ''}
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-slate-500 dark:text-[#8E9BB2] min-w-0">
                <span className="truncate">{userProfile?.email || firebaseUser?.email}</span>
                {entitlement?.activeLicense && (
                  <button
                    type="button"
                    onClick={() => {
                      const licenseNo = entitlement.activeLicense?.licenseNumber;
                      if (!licenseNo) return;
                      navigator.clipboard?.writeText(licenseNo).catch(() => {});
                      setCopiedLicense(true);
                      window.setTimeout(() => setCopiedLicense(false), 1800);
                    }}
                    title="Copy license number"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/80 dark:bg-[#070911] border border-slate-200 dark:border-white/10 hover:border-[#77DDF7]/60 text-[11px] text-slate-700 dark:text-[#C5D2E8] shrink-0"
                  >
                    <span>License {entitlement.activeLicense.licenseNumber}</span>
                    {copiedLicense ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3 text-[#77DDF7]" />
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openGmailHub('compose')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#0E162E] border border-[#77DDF7]/45 text-[#77DDF7] hover:border-[#77DDF7] whitespace-nowrap"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Gmail AI</span>
            </button>
            <button
              type="button"
              onClick={() => openPublicApisHub()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#0E162E] border border-[#77DDF7]/45 text-[#77DDF7] hover:border-[#77DDF7] whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Public APIs</span>
            </button>
            <button
              type="button"
              onClick={() => setActivePage('billing')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#17112A] border border-[#B78CFF]/45 text-[#EAF0FA] hover:border-[#77DDF7] whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#B78CFF]" />
              <span>Plans &amp; License</span>
            </button>
            <button
              type="button"
              onClick={() => void handleExportArchive()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]/60 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[#77DDF7]" />
              <span>Export Archive</span>
            </button>
            <button
              type="button"
              onClick={() => void Promise.all([loadPanel(), refreshEntitlement()])}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]/60 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </section>

        {notice && (
          <div
            className={`p-3.5 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-3 ${
              notice.ok
                ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
            }`}
          >
            <span>{notice.text}</span>
            <div className="flex items-center gap-3 shrink-0">
              {!notice.ok && (
                <button
                  type="button"
                  onClick={() => void Promise.all([loadPanel(), refreshEntitlement()])}
                  className="inline-flex items-center gap-1 font-semibold underline"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Retry</span>
                </button>
              )}
              <button type="button" onClick={() => setNotice(null)} className="underline">
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Quick Studio & Workspace Launcher */}
        <section className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-[#8E9BB2]">
              Quick Studios &amp; Workspaces
            </h2>
            {typeof entitlement?.daysRemaining === 'number' && !entitlement.isLifetime && (
              <span className="font-mono text-[11px] text-amber-300">
                {entitlement.daysRemaining > 0
                  ? `${entitlement.daysRemaining}d remaining on ${entitlement.effectivePlanName}`
                  : 'Plan expired · Renew for full access'}
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {studioCards.map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.page}
                  type="button"
                  onClick={() => setActivePage(card.page)}
                  className={`text-left p-3 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 ${card.border} transition-colors flex flex-col gap-1.5 min-w-0`}
                >
                  <Icon className={`w-4 h-4 ${card.accent} shrink-0`} />
                  <span className="text-xs font-semibold truncate">{card.title}</span>
                  <span className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2] truncate">
                    {card.subtitle}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Usage & Productivity KPI Strip */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#8E9BB2]">
              <span>Daily Messages</span>
              <span className="font-mono tabular-nums text-[#77DDF7]">
                {dailyUsed} / {dailyLimit}
              </span>
            </div>
            <p className="font-mono text-2xl font-semibold tabular-nums">{dailyPct}%</p>
            <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#77DDF7] to-[#B78CFF]"
                style={{ width: `${dailyPct}%` }}
              />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#8E9BB2]">
              <span>Memory Slots</span>
              <span className="font-mono tabular-nums text-[#B78CFF]">
                {memUsed} / {memLimit}
              </span>
            </div>
            <p className="font-mono text-2xl font-semibold tabular-nums">{memPct}%</p>
            <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#B78CFF]"
                style={{ width: `${memPct}%` }}
              />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-1.5">
            <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">Tasks &amp; Notes</p>
            <p className="font-mono text-2xl font-semibold tabular-nums">
              {panelData?.stats.tasksCompleted ?? 0} / {panelData?.stats.tasksTotal ?? 0}
            </p>
            <p className="text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2] tabular-nums">
              {panelData?.stats.notesCount ?? 0} notes · {panelData?.stats.remindersCount ?? 0} reminders
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-1.5">
            <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">Conversation Archive</p>
            <p className="font-mono text-2xl font-semibold tabular-nums">
              {panelData?.stats.totalConversations ?? 0}
            </p>
            <p className="text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2] tabular-nums">
              {panelData?.stats.totalMessages ?? 0} total messages
            </p>
          </div>
        </section>

        {/* Main 2-Column Workspace: Routines + Focus + BYOK | Activity Chart + Preferences + Logs */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left 7 Cols */}
          <div className="lg:col-span-7 space-y-6">
            {/* Saved Prompt Shortcuts & Daily Routines */}
            <section className="p-5 rounded-2xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-[#77DDF7]" />
                  <div>
                    <h2 className="text-sm font-semibold">Saved Shortcuts &amp; Daily Routines</h2>
                    <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                      Launch multi-step assistant prompts in one click or voice cue.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowShortcutForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#17112A] border border-[#77DDF7]/45 text-[#77DDF7] whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{showShortcutForm ? 'Close' : 'New Shortcut'}</span>
                </button>
              </div>

              {showShortcutForm && (
                <form
                  onSubmit={handleCreateShortcut}
                  className="p-4 rounded-xl bg-white dark:bg-[#070911] border border-[#77DDF7]/35 space-y-3 text-xs"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1">
                        Title
                      </label>
                      <input
                        type="text"
                        required
                        value={shortcutTitle}
                        onChange={(e) => setShortcutTitle(e.target.value)}
                        placeholder="Evening Wrap-Up"
                        className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/15"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1">
                        Category
                      </label>
                      <select
                        value={shortcutCategory}
                        onChange={(e) => setShortcutCategory(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/15"
                      >
                        <option value="Productivity">Productivity</option>
                        <option value="Planning">Planning</option>
                        <option value="Conversation">Conversation</option>
                        <option value="Study">Study</option>
                        <option value="Wellness">Wellness</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1">
                      Prompt Instruction
                    </label>
                    <textarea
                      rows={2}
                      required
                      value={shortcutPrompt}
                      onChange={(e) => setShortcutPrompt(e.target.value)}
                      placeholder="Summarize what I got done today and suggest 3 priorities for tomorrow..."
                      className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/15"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-4">
                      <label className="inline-flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={shortcutVoice}
                          onChange={(e) => setShortcutVoice(e.target.checked)}
                        />
                        <span>Speak response</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={shortcutPinned}
                          onChange={(e) => setShortcutPinned(e.target.checked)}
                        />
                        <span>Pin to top</span>
                      </label>
                    </div>
                    <button
                      type="submit"
                      disabled={savingShortcut}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911]"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{savingShortcut ? 'Saving...' : 'Save Routine'}</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Search & Category Filter */}
              <div className="space-y-2.5">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={shortcutSearch}
                    onChange={(e) => setShortcutSearch(e.target.value)}
                    placeholder="Search routines by title or prompt..."
                    className="w-full pl-9 pr-3 py-2 rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/15 text-xs focus:outline-none focus:border-[#77DDF7]"
                  />
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {SHORTCUT_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setShortcutFilterCat(cat)}
                      className={`shrink-0 px-2.5 py-1 rounded-md font-mono text-[11px] border transition-colors ${
                        shortcutFilterCat === cat
                          ? 'bg-[#17112A] border-[#77DDF7]/60 text-[#77DDF7]'
                          : 'bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-500 dark:text-[#8E9BB2]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                {loading && !panelData ? (
                  <p className="text-xs font-mono text-[#8E9BB2] py-4 text-center">
                    Loading your shortcuts...
                  </p>
                ) : !panelData || panelData.shortcuts.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-[#8E9BB2] py-3 text-center">
                    No routines yet. Create a shortcut or tap a starter preset below.
                  </p>
                ) : filteredShortcuts.length === 0 ? (
                  <div className="py-4 text-center space-y-2">
                    <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                      No routines match your search/filter.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setShortcutSearch('');
                        setShortcutFilterCat('All');
                      }}
                      className="text-xs text-[#77DDF7] hover:underline"
                    >
                      Clear filters
                    </button>
                  </div>
                ) : (
                  filteredShortcuts.map((s) => (
                    <div
                      key={s.id}
                      className="p-3.5 rounded-xl bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold truncate">{s.title}</span>
                          <span className="font-mono text-[10px] text-[#B78CFF]">{s.category}</span>
                          {s.useVoice && (
                            <Volume2 className="w-3 h-3 text-[#77DDF7]" aria-label="Voice enabled" />
                          )}
                          <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                            · {s.usageCount} runs
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-[#8E9BB2] line-clamp-2">
                          {s.prompt}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleToggleShortcutPin(s)}
                          title={s.isPinned ? 'Unpin' : 'Pin'}
                          className={`p-1.5 rounded-lg border border-slate-200 dark:border-white/10 ${
                            s.isPinned ? 'text-[#B78CFF] border-[#B78CFF]/40' : 'text-slate-400'
                          }`}
                        >
                          <Pin className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteShortcut(s.id)}
                          title="Delete shortcut"
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-rose-400 hover:bg-rose-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRunShortcut(s)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911] whitespace-nowrap"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>Run with FAIZA</span>
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* One-Tap Starter Presets */}
              <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-2">
                <p className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-[#8E9BB2]">
                  One-Tap Starter Routines
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {STARTER_PRESETS.map((preset) => {
                    const alreadyAdded = Boolean(
                      panelData?.shortcuts.some(
                        (s) => s.title.toLowerCase() === preset.title.toLowerCase()
                      )
                    );
                    const busy = addingPresetTitle === preset.title;
                    return (
                      <button
                        key={preset.title}
                        type="button"
                        disabled={alreadyAdded || busy}
                        onClick={() => void handleAddPresetShortcut(preset)}
                        className="text-left p-2.5 rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 hover:border-[#77DDF7]/50 disabled:opacity-55 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-medium truncate">{preset.title}</p>
                          <p className="font-mono text-[10px] text-[#B78CFF]">{preset.category}</p>
                        </div>
                        <span className="shrink-0 font-mono text-[10px] text-[#77DDF7]">
                          {alreadyAdded ? 'Added' : busy ? 'Adding...' : '+ Add'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Focus & Pomodoro Timer */}
            <section className="p-5 rounded-2xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#B78CFF]" />
                  <div>
                    <h2 className="text-sm font-semibold">Deep-Work Focus Timer</h2>
                    <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                      Pair timed work sprints with your open tasks and voice finish cues.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {PRESET_FOCUS_MINUTES.map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => {
                        setTimerRunning(false);
                        setFocusMinutes(mins);
                        setSecondsLeft(mins * 60);
                      }}
                      className={`px-2.5 py-1 rounded-lg font-mono text-xs border ${
                        focusMinutes === mins
                          ? 'bg-[#17112A] border-[#77DDF7] text-[#77DDF7]'
                          : 'border-slate-200 dark:border-white/10 text-slate-500 dark:text-[#8E9BB2]'
                      }`}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="font-mono text-4xl font-bold tracking-tight tabular-nums text-[#77DDF7]">
                    {timerMM}:{timerSS}
                  </p>
                  <label className="mt-2 inline-flex items-center gap-2 text-xs text-slate-500 dark:text-[#8E9BB2]">
                    <input
                      type="checkbox"
                      checked={announceFocusDone}
                      onChange={(e) => setAnnounceFocusDone(e.target.checked)}
                    />
                    <span>FAIZA speaks gently when timer completes</span>
                  </label>
                </div>

                <div className="flex flex-col gap-2 min-w-[210px]">
                  <select
                    value={selectedTaskId}
                    onChange={(e) => setSelectedTaskId(e.target.value)}
                    className="px-3 py-2 rounded-lg text-xs bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/15"
                  >
                    <option value="">No linked task (General focus)</option>
                    {openTasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setTimerRunning((r) => !r)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911]"
                    >
                      {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{timerRunning ? 'Pause' : 'Start Focus'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTimerRunning(false);
                        setSecondsLeft(focusMinutes * 60);
                      }}
                      title="Reset timer"
                      className="p-2 rounded-lg border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]/50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
              {/* Daily Focus Progress Tracker */}
              <div className="p-3.5 rounded-xl bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-amber-400" />
                    <span className="font-medium">Today&apos;s Focus Goal</span>
                    <span className="font-mono text-[11px] text-[#77DDF7] tabular-nums">
                      {focusTracker.completedSessions} / {focusTracker.dailyGoal} sessions ({focusTracker.totalMinutes}m)
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => adjustDailyFocusGoal(-1)}
                      aria-label="Decrease daily focus goal"
                      className="p-1 rounded border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]/60"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="font-mono text-[11px] w-5 text-center tabular-nums">
                      {focusTracker.dailyGoal}
                    </span>
                    <button
                      type="button"
                      onClick={() => adjustDailyFocusGoal(1)}
                      aria-label="Increase daily focus goal"
                      className="p-1 rounded border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]/60"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#77DDF7] to-emerald-400 transition-all duration-300"
                    style={{ width: `${focusGoalPct}%` }}
                  />
                </div>
              </div>
            </section>

            {/* Personal Gemini API Key (BYOK) */}
            <section className="p-5 rounded-2xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#77DDF7]" />
                  <div>
                    <h2 className="text-sm font-semibold">Personal Gemini API Key (BYOK)</h2>
                    <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                      Optional encrypted key scoped exclusively to your own requests.
                    </p>
                  </div>
                </div>
                <span
                  className={`font-mono text-[11px] px-2.5 py-1 rounded-md border ${
                    panelData?.personalKey.allowedByAdmin
                      ? 'border-emerald-400/35 text-emerald-300 bg-emerald-500/10'
                      : 'border-white/10 text-[#8E9BB2]'
                  }`}
                >
                  {panelData?.personalKey.allowedByAdmin ? 'ALLOWED BY ADMIN' : 'MANAGED BY PLATFORM'}
                </span>
              </div>

              {!panelData?.personalKey.allowedByAdmin ? (
                <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                  Your administrator currently manages all AI API keys centrally. No personal API key is needed.
                </p>
              ) : (
                <div className="space-y-3">
                  {panelData.personalKey.hasKey && panelData.personalKey.key && (
                    <div className="p-3.5 rounded-xl bg-white dark:bg-[#070911] border border-[#77DDF7]/35 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div>
                        <p className="font-semibold">{panelData.personalKey.key.label}</p>
                        <p className="font-mono text-[11px] text-[#77DDF7]">
                          {panelData.personalKey.key.keyMasked} ·{' '}
                          <span
                            className={
                              panelData.personalKey.key.lastTestStatus === 'VALID'
                                ? 'text-emerald-400'
                                : 'text-amber-300'
                            }
                          >
                            {panelData.personalKey.key.lastTestStatus}
                          </span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={savingByok}
                          onClick={() => void handleToggleByok()}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 font-mono text-[11px]"
                        >
                          {panelData.personalKey.key.isActive ? 'Pause Key' : 'Enable Key'}
                        </button>
                        <button
                          type="button"
                          disabled={savingByok}
                          onClick={() => void handleDeleteByok()}
                          className="p-1.5 rounded-lg border border-rose-500/35 text-rose-400 hover:bg-rose-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}

                  <form onSubmit={handleSaveByok} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-xs">
                    <input
                      type="text"
                      value={byokLabel}
                      onChange={(e) => setByokLabel(e.target.value)}
                      placeholder="Key label"
                      className="sm:col-span-4 px-3 py-2 rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/15"
                    />
                    <div className="sm:col-span-5 relative">
                      <input
                        type={showByokInput ? 'text' : 'password'}
                        required
                        value={byokInput}
                        onChange={(e) => setByokInput(e.target.value)}
                        placeholder={
                          panelData.personalKey.hasKey
                            ? 'Paste new Gemini key to replace...'
                            : 'Paste your AIza... Gemini key'
                        }
                        autoComplete="off"
                        className="w-full pl-3 pr-9 py-2 rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/15 font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setShowByokInput((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                      >
                        {showByokInput ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                    <button
                      type="submit"
                      disabled={savingByok}
                      className="sm:col-span-3 px-3 py-2 rounded-lg font-semibold bg-[#17112A] border border-[#77DDF7]/45 text-[#77DDF7] hover:border-[#77DDF7] whitespace-nowrap"
                    >
                      {savingByok ? 'Saving...' : 'Save & Test Key'}
                    </button>
                  </form>
                </div>
              )}
            </section>
          </div>

          {/* Right 5 Cols */}
          <div className="lg:col-span-5 space-y-6">
            {/* 7-Day Activity Histogram */}
            <section className="p-5 rounded-2xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#77DDF7]" />
                  <h2 className="text-sm font-semibold">7-Day Conversation Activity</h2>
                </div>
                <span className="font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2]">
                  Messages / day
                </span>
              </div>

              <div className="h-36 flex items-end justify-between gap-2 pt-4">
                {(panelData?.weeklyActivity || []).map((day) => {
                  const pct = Math.max(8, Math.round((day.messages / maxWeeklyMessages) * 100));
                  return (
                    <div key={day.date} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                      <span className="font-mono text-[10px] text-[#77DDF7] tabular-nums">
                        {day.messages}
                      </span>
                      <div className="w-full max-w-[34px] flex-1 flex items-end bg-slate-200/70 dark:bg-white/5 rounded-t-md overflow-hidden">
                        <div
                          className="w-full rounded-t-md bg-gradient-to-t from-[#B78CFF] to-[#77DDF7] transition-all duration-300"
                          style={{ height: `${day.messages === 0 ? 4 : pct}%` }}
                        />
                      </div>
                      <span className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2]">
                        {day.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Quick Assistant Controls */}
            <section className="p-5 rounded-2xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">Quick Assistant Controls</h2>
                <button
                  type="button"
                  onClick={() => setActivePage('settings')}
                  className="text-xs text-[#77DDF7] hover:underline"
                >
                  All Settings
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1">
                    Language
                  </label>
                  <select
                    value={preferences.language}
                    onChange={(e) =>
                      void updatePreferences({ language: e.target.value as LanguagePreference })
                    }
                    className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/15"
                  >
                    <option value="Auto">Auto</option>
                    <option value="English">English</option>
                    <option value="Bangla">Bangla</option>
                    <option value="Banglish">Banglish</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1">
                    AI Routing
                  </label>
                  <select
                    value={preferences.routingMode || 'auto'}
                    onChange={(e) =>
                      void updatePreferences({ routingMode: e.target.value as RoutingMode })
                    }
                    className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/15"
                  >
                    <option value="auto">Auto Router</option>
                    <option value="fast">Fast Mode</option>
                    <option value="smart">Smart Mode</option>
                    <option value="deep">Deep Think</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => void updatePreferences({ autoSpeak: !preferences.autoSpeak })}
                  className={`flex items-center justify-between px-3 py-2 rounded-lg border ${
                    preferences.autoSpeak
                      ? 'bg-[#77DDF7]/15 border-[#77DDF7]/45 text-[#77DDF7]'
                      : 'bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-500'
                  }`}
                >
                  <span>Auto-Speak</span>
                  <span className="font-mono font-semibold">{preferences.autoSpeak ? 'ON' : 'OFF'}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void updatePreferences({ theme: preferences.theme === 'dark' ? 'light' : 'dark' })
                  }
                  className="flex items-center justify-between px-3 py-2 rounded-lg border bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10"
                >
                  <span className="inline-flex items-center gap-1.5">
                    {preferences.theme === 'dark' ? (
                      <Moon className="w-3.5 h-3.5 text-[#B78CFF]" />
                    ) : (
                      <Sun className="w-3.5 h-3.5 text-amber-400" />
                    )}
                    <span>Theme</span>
                  </span>
                  <span className="font-mono capitalize">{preferences.theme}</span>
                </button>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-[#8E9BB2]">
                    {FAIZA_THEME_COLORS.length} UI Theme Colors
                  </span>
                  <span className="font-mono text-[11px]" style={{ color: getThemeColorMeta(preferences.accentColor).primaryHex }}>
                    {getThemeColorMeta(preferences.accentColor).name}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {FAIZA_THEME_COLORS.map((t) => {
                    const active = preferences.accentColor === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        title={`${t.name} — ${t.tagline}`}
                        aria-label={`Select ${t.name} theme`}
                        onClick={() => void updatePreferences({ accentColor: t.id })}
                        className={`w-6 h-6 rounded-full border transition-transform ${
                          active
                            ? 'scale-110 border-white ring-2 ring-white/40'
                            : 'border-white/20 hover:scale-105'
                        }`}
                        style={{
                          background: `linear-gradient(135deg, ${t.primaryHex}, ${t.secondaryHex})`,
                          boxShadow: active ? `0 0 12px ${t.glowRgba}` : undefined,
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Notifications & Bound Device Security */}
            <section className="p-5 rounded-2xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[#B78CFF]" />
                  <h2 className="text-sm font-semibold">
                    Notifications ({unreadNotificationsCount} unread)
                  </h2>
                </div>
                {unreadNotificationsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void markAllNotificationsRead()}
                    className="text-[11px] text-[#77DDF7] hover:underline"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              {notifications.length === 0 ? (
                <p className="text-slate-500 dark:text-[#8E9BB2]">No notifications right now.</p>
              ) : (
                <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                  {notifications.slice(0, 5).map((n) => (
                    <div
                      key={n.id}
                      className={`p-3 rounded-xl border ${
                        n.isRead
                          ? 'bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 opacity-75'
                          : 'bg-[#17112A]/60 border-[#B78CFF]/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold">{n.title}</span>
                        {!n.isRead && (
                          <button
                            type="button"
                            onClick={() => void markNotificationRead(n.id)}
                            className="text-[10px] text-[#77DDF7] hover:underline"
                          >
                            Mark read
                          </button>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#8E9BB2]">
                        {n.message}
                      </p>
                    </div>
                  ))}
                </div>
              )}

            </section>

            {/* Self-Service Device Security & 15-Day Reset */}
            <DeviceResetSection
              firebaseUid={firebaseUser?.uid}
              status={deviceResetStatus}
              loading={loading}
              deviceAuthorized={entitlement?.deviceAuthorized !== false}
              fallbackCurrentDeviceId={entitlement?.currentDeviceId}
              onRefresh={async () => {
                await Promise.all([loadPanel(), refreshEntitlement()]);
              }}
              onNotice={setNotice}
            />

            {/* Single-Template Manual Payment Orders */}
            <TemplatePurchasesCard
              purchases={templatePurchases}
              onOpenStudio={(studio) =>
                setActivePage(
                  studio === 'poster'
                    ? 'poster-studio'
                    : studio === 'caption'
                      ? 'caption-studio'
                      : 'news-card-studio'
                )
              }
            />

            {/* Recent Account Activity */}
            <section className="p-5 rounded-2xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-3 text-xs">
              <h2 className="text-sm font-semibold">Recent Account Activity</h2>
              {!panelData || panelData.recentActivity.length === 0 ? (
                <p className="text-slate-500 dark:text-[#8E9BB2]">No recent security events logged.</p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-white/10 font-mono text-[11px]">
                  {panelData.recentActivity.slice(0, 6).map((ev) => (
                    <div key={ev.id} className="py-2 flex items-center justify-between gap-2">
                      <span className="text-[#77DDF7] truncate">{ev.action}</span>
                      <span className="text-slate-500 dark:text-[#8E9BB2] shrink-0">
                        {new Date(ev.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
