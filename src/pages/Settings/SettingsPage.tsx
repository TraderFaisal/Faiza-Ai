import React, { useEffect, useState } from 'react';
import {
  Activity,
  Download,
  KeyRound,
  LayoutTemplate,
  LogOut,
  Mic,
  Shield,
  Trash2,
  User,
  Volume2,
} from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { FAIZA_THEME_COLORS } from '../../constants/themes.ts';
import { HUMAN_HOLOGRAM_IMAGE_SRC } from '../../components/Avatar/FaizaHumanHologram.tsx';
import { ISLAMIC_AVATAR_IMAGE_SRC } from '../../components/Avatar/FaizaIslamicHologram.tsx';
import { BUSINESSMAN_AVATAR_IMAGE_SRC } from '../../components/Avatar/FaizaBusinessmanHologram.tsx';
import { UI_DESIGN_OPTIONS } from '../../components/HUD/hudHelpers.ts';
import { apiClient } from '../../services/apiClient.ts';
import type {
  AppPage,
  AvatarVisualMode,
  CompanionPersonalityId,
  LanguagePreference,
  MarketDataProviderStatus,
  RoutingMode,
  ScaleLevel,
  SilenceBehavior,
  UiDesignId,
} from '../../types/faiza.ts';

type SettingsTab =
  | 'GENERAL'
  | 'COMPANION'
  | 'AI_MODEL'
  | 'VOICE'
  | 'APPEARANCE'
  | 'PRIVACY'
  | 'ACCOUNT'
  | 'SYSTEM';

const TABS: Array<{ id: SettingsTab; label: string }> = [
  { id: 'GENERAL', label: 'General' },
  { id: 'COMPANION', label: 'Companion' },
  { id: 'AI_MODEL', label: 'AI Model' },
  { id: 'VOICE', label: 'Voice' },
  { id: 'APPEARANCE', label: 'Appearance' },
  { id: 'PRIVACY', label: 'Privacy' },
  { id: 'ACCOUNT', label: 'Account' },
  { id: 'SYSTEM', label: 'System Status' },
];

const VOICE_OPTIONS = [
  { id: 'Kore', label: 'Kore — Soft & Warm Feminine (Default)' },
  { id: 'Zephyr', label: 'Zephyr — Bright & Gentle' },
  { id: 'Puck', label: 'Puck — Playful & Expressive' },
  { id: 'Charon', label: 'Charon — Calm & Grounded' },
  { id: 'Fenrir', label: 'Fenrir — Deep & Clear' },
];

export const SettingsPage: React.FC = () => {
  const {
    firebaseUser,
    preferences,
    updatePreferences,
    userProfile,
    logout,
    health,
    refreshHealth,
    speakText,
    stopSpeaking,
    isSpeaking,
    setActivePage,
    selectConversation,
    avatarMode,
    setAvatarMode,
    requestedSettingsTab,
    setRequestedSettingsTab,
  } = useFaiza();
  const isAdminUser = Boolean(
    userProfile?.isAdmin ||
      firebaseUser?.email?.toLowerCase() === 'faisal.sokal55@gmail.com'
  );

  const [tab, setTab] = useState<SettingsTab>('GENERAL');
  const [micPermission, setMicPermission] = useState<string>('Checking...');
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [marketStatusDiag, setMarketStatusDiag] = useState<MarketDataProviderStatus | null>(null);

  const loadMarketDiag = async () => {
    try {
      const res = await apiClient.getMarketDataStatus(false);
      setMarketStatusDiag(res.status);
    } catch {
      setMarketStatusDiag(null);
    }
  };

  useEffect(() => {
    if (tab === 'SYSTEM') {
      void loadMarketDiag();
    }
  }, [tab]);

  useEffect(() => {
    if (
      requestedSettingsTab &&
      ['GENERAL', 'COMPANION', 'AI_MODEL', 'VOICE', 'APPEARANCE', 'PRIVACY', 'ACCOUNT', 'SYSTEM'].includes(
        requestedSettingsTab
      )
    ) {
      setTab(requestedSettingsTab as SettingsTab);
      setRequestedSettingsTab(null);
    }
  }, [requestedSettingsTab, setRequestedSettingsTab]);

  useEffect(() => {
    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'microphone' as PermissionName })
        .then((res) => {
          setMicPermission(res.state.toUpperCase());
          res.onchange = () => setMicPermission(res.state.toUpperCase());
        })
        .catch(() => setMicPermission('PROMPT'));
    } else {
      setMicPermission('BROWSER CONTROLLED');
    }
  }, []);

  const requestMicPermission = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setMicPermission('GRANTED');
    } catch {
      setMicPermission('DENIED');
    }
  };

  const handleExportAll = async () => {
    const data = await apiClient.exportAllData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `faiza-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusNotice('Your data archive has been downloaded.');
  };

  const handleClearHistory = async () => {
    await apiClient.clearChatHistory();
    await selectConversation(null);
    setConfirmClearHistory(false);
    setStatusNotice('All conversation history cleared.');
  };

  return (
    <div className="flex-1 overflow-y-auto bg-white dark:bg-[#070911] p-4 sm:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="border-b border-slate-200 dark:border-white/10 pb-5">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-[#EAF0FA]">
            Settings
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-[#8E9BB2]">
            Configure FAIZA’s intelligence model, voice synthesis, interface theme, and privacy.
          </p>
        </div>

        {/* Category Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                tab === t.id
                  ? 'bg-[#17112A] text-[#EAF0FA] border border-[#B78CFF]/40'
                  : 'text-slate-500 dark:text-[#8E9BB2] hover:bg-slate-100 dark:hover:bg-white/5 border border-transparent'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {statusNotice && (
          <div className="p-3 rounded-lg bg-[#77DDF7]/10 border border-[#77DDF7]/30 text-xs text-[#77DDF7] flex items-center justify-between">
            <span>{statusNotice}</span>
            <button type="button" onClick={() => setStatusNotice(null)} className="underline">
              Dismiss
            </button>
          </div>
        )}

        {/* Tab Panels */}
        <div className="p-5 sm:p-6 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-6">
          {tab === 'GENERAL' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <label className="text-xs font-medium text-slate-700 dark:text-[#EAF0FA]">
                    Conversation Language
                  </label>
                  <select
                    value={preferences.language}
                    onChange={(e) =>
                      void updatePreferences({ language: e.target.value as LanguagePreference })
                    }
                    className="w-full px-3 py-2.5 rounded-lg text-sm bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10"
                  >
                    <option value="Auto">Auto (English / Bangla / Banglish)</option>
                    <option value="English">English</option>
                    <option value="Bangla">Bengali (বাংলা)</option>
                    <option value="Banglish">Banglish</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-medium text-slate-700 dark:text-[#EAF0FA]">
                    Default Startup View
                  </label>
                  <select
                    value={preferences.defaultPage}
                    onChange={(e) =>
                      void updatePreferences({ defaultPage: e.target.value as AppPage })
                    }
                    className="w-full px-3 py-2.5 rounded-lg text-sm bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10"
                  >
                    <option value="hud">Assistant HUD</option>
                    <option value="companion">Companion Mode</option>
                    <option value="islamic">Islamic Guide</option>
                    <option value="business">Business Brain</option>
                    <option value="tools">Smart Tools Center</option>
                    <option value="userpanel">User Panel</option>
                    <option value="designlab">UI Design Lab</option>
                    <option value="tasks">Task Center</option>
                    <option value="memory">Memory Center</option>
                    <option value="personality">Personality Studio</option>
                    <option value="settings">Settings</option>
                  </select>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-white/10 space-y-2">
                <h3 className="text-xs font-semibold text-slate-700 dark:text-[#EAF0FA]">
                  Quick Shortcuts
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-500 dark:text-[#8E9BB2]">
                  <p className="font-mono">Enter · Send message</p>
                  <p className="font-mono">Shift + Enter · New line</p>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-white/10 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setActivePage('companion')}
                  className="min-h-[40px] px-3.5 py-2 rounded-lg text-xs border border-[#67DFFF]/40 text-[#67DFFF] hover:border-[#67DFFF]"
                >
                  Open Companion Mode
                </button>
                <button
                  type="button"
                  onClick={() => setActivePage('personality')}
                  className="min-h-[40px] px-3.5 py-2 rounded-lg text-xs border border-slate-200 dark:border-white/15 hover:border-[#B78CFF]/50"
                >
                  Open Personality Studio
                </button>
                <button
                  type="button"
                  onClick={() => setActivePage('memory')}
                  className="min-h-[40px] px-3.5 py-2 rounded-lg text-xs border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]/50"
                >
                  Open Memory Center
                </button>
              </div>
            </div>
          )}

          {tab === 'COMPANION' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-[#EAF0FA]">
                    Companion Personality Mode
                  </p>
                  <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                    Choose how FAIZA relates to you inside Companion conversations.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePage('companion')}
                  className="min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-medium bg-[#101421] text-[#67DFFF] border border-[#67DFFF]/45 shrink-0"
                >
                  Open Companion Mode
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    'friendly',
                    'calm',
                    'cheerful',
                    'caring',
                    'funny',
                    'intelligent',
                    'motivational',
                    'custom',
                  ] as CompanionPersonalityId[]
                ).map((p) => {
                  const selected = (preferences.companionPersonality || 'friendly') === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => void updatePreferences({ companionPersonality: p })}
                      className={`min-h-[44px] px-3 py-2 rounded-lg border text-xs font-medium capitalize transition-colors ${
                        selected
                          ? 'bg-[#101421] text-[#67DFFF] border-[#67DFFF]/60'
                          : 'bg-white dark:bg-[#070810] border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#A2A8BC]'
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-700 dark:text-[#EAF0FA]">
                  Custom Companion Prompt / Style Note
                </label>
                <textarea
                  rows={3}
                  value={preferences.companionCustomPrompt || ''}
                  onChange={(e) =>
                    void updatePreferences({ companionCustomPrompt: e.target.value })
                  }
                  placeholder="Optional custom instructions for Companion Mode..."
                  className="w-full px-3 py-2.5 rounded-lg text-xs bg-white dark:bg-[#070810] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-[#F4F6FF]"
                />
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-white/10 gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-[#EAF0FA]">
                    Companion Personal Memory
                  </p>
                  <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                    Let FAIZA recall saved goals, interests, and context in Companion chats.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void updatePreferences({
                      companionMemoryEnabled: !(preferences.companionMemoryEnabled !== false),
                    })
                  }
                  className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-medium border shrink-0 ${
                    preferences.companionMemoryEnabled !== false
                      ? 'bg-[#67DFFF]/15 text-[#67DFFF] border-[#67DFFF]/40'
                      : 'bg-slate-200 dark:bg-[#101421] text-slate-500 border-transparent'
                  }`}
                >
                  {preferences.companionMemoryEnabled !== false ? 'Enabled' : 'Paused'}
                </button>
              </div>
            </div>
          )}

          {tab === 'AI_MODEL' && (
            <div className="space-y-5">
              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-700 dark:text-[#EAF0FA]">
                  Intelligent Model Routing
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'auto', label: 'Auto Router', hint: 'Adaptive speed & depth' },
                      { id: 'fast', label: 'Fast Mode', hint: 'Ultra-low latency' },
                      { id: 'smart', label: 'Smart Mode', hint: 'Balanced reasoning' },
                      { id: 'deep', label: 'Deep Think', hint: 'Complex multi-step' },
                    ] as Array<{ id: RoutingMode; label: string; hint: string }>
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => void updatePreferences({ routingMode: mode.id })}
                      className={`p-2.5 rounded-lg text-left border transition-colors ${
                        (preferences.routingMode || 'auto') === mode.id
                          ? 'bg-[#17112A] text-[#EAF0FA] border-[#77DDF7]'
                          : 'bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#8E9BB2]'
                      }`}
                    >
                      <p className="text-xs font-semibold">{mode.label}</p>
                      <p className="text-[11px] opacity-75">{mode.hint}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-700 dark:text-[#EAF0FA]">
                  Base Gemini Model
                </label>
                <select
                  value={preferences.model}
                  onChange={(e) => void updatePreferences({ model: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-lg text-sm bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10"
                >
                  <option value="gemini-3.5-flash-lite">
                    gemini-3.5-flash-lite (Recommended — Fastest Text &amp; Voice)
                  </option>
                  <option value="gemini-3.5-flash">
                    gemini-3.5-flash (Standard JARVIS Text &amp; Voice)
                  </option>
                  <option value="gemini-4-hydrogen">
                    gemini-4-hydrogen (Deep Intelligence &amp; Reasoning)
                  </option>
                  <option value="gemini-3.1-flash-lite">
                    gemini-3.1-flash-lite (Legacy Lite)
                  </option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-700 dark:text-[#EAF0FA]">
                  Default Reasoning Depth (Smart Mode)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['LOW', 'MEDIUM', 'HIGH'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => void updatePreferences({ thinkingLevel: lvl })}
                      className={`py-2 rounded-lg text-xs font-mono border transition-colors ${
                        preferences.thinkingLevel === lvl
                          ? 'bg-[#B78CFF] text-[#070911] border-[#B78CFF]'
                          : 'bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#8E9BB2]'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-white/10">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-[#EAF0FA]">
                    Persistent Conversational Memory
                  </p>
                  <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                    Allow FAIZA to remember durable facts and use them as context.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void updatePreferences({ memoryEnabled: !preferences.memoryEnabled })
                  }
                  className={`px-3.5 py-2 rounded-lg text-xs font-medium border ${
                    preferences.memoryEnabled
                      ? 'bg-[#77DDF7]/15 text-[#77DDF7] border-[#77DDF7]/40'
                      : 'bg-slate-200 dark:bg-[#111827] text-slate-500 border-transparent'
                  }`}
                >
                  {preferences.memoryEnabled ? 'Enabled' : 'Disabled'}
                </button>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-white/10">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-[#EAF0FA]">
                    Personal Gemini API Key (BYOK)
                  </p>
                  <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                    Manage an optional personal Gemini key and prompt shortcuts in your User Panel.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePage('userpanel')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#17112A] text-[#77DDF7] border border-[#77DDF7]/40 hover:border-[#77DDF7] shrink-0"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Manage in User Panel</span>
                </button>
              </div>
            </div>
          )}

          {tab === 'VOICE' && (
            <div className="space-y-5">
              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-700 dark:text-[#EAF0FA]">
                  FAIZA Voice Persona
                </label>
                <select
                  value={preferences.voiceId}
                  onChange={(e) => void updatePreferences({ voiceId: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-lg text-sm bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10"
                >
                  {VOICE_OPTIONS.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <div className="flex justify-between text-xs">
                    <span>Speaking Speed</span>
                    <span className="font-mono text-[#77DDF7]">{preferences.voiceSpeed}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.7}
                    max={1.3}
                    step={0.02}
                    value={Number(preferences.voiceSpeed) || 0.92}
                    onChange={(e) =>
                      void updatePreferences({ voiceSpeed: Number(e.target.value).toFixed(2) })
                    }
                    className="w-full accent-[#B78CFF]"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between text-xs">
                    <span>Voice Volume</span>
                    <span className="font-mono text-[#77DDF7]">
                      {Math.round((Number(preferences.voiceVolume) || 1) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={1.0}
                    step={0.05}
                    value={Number(preferences.voiceVolume) || 1.0}
                    onChange={(e) =>
                      void updatePreferences({ voiceVolume: Number(e.target.value).toFixed(2) })
                    }
                    className="w-full accent-[#77DDF7]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-200 dark:border-white/10">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-[#EAF0FA]">
                      Voice Response
                    </p>
                    <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                      Read FAIZA’s responses aloud automatically.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void updatePreferences({ autoSpeak: !preferences.autoSpeak })}
                    className={`px-3.5 py-2 rounded-lg text-xs font-medium border shrink-0 ${
                      preferences.autoSpeak
                        ? 'bg-[#B78CFF]/20 text-[#B78CFF] border-[#B78CFF]/40'
                        : 'bg-slate-200 dark:bg-[#111827] text-slate-500 border-transparent'
                    }`}
                  >
                    {preferences.autoSpeak ? 'On' : 'Off'}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-[#EAF0FA]">
                      Auto-Listening Mode
                    </p>
                    <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                      Keep hands-free voice ready automatically when permitted.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void updatePreferences({ autoListening: !preferences.autoListening })
                    }
                    className={`px-3.5 py-2 rounded-lg text-xs font-medium border shrink-0 ${
                      preferences.autoListening
                        ? 'bg-[#77DDF7]/20 text-[#77DDF7] border-[#77DDF7]/40'
                        : 'bg-slate-200 dark:bg-[#111827] text-slate-500 border-transparent'
                    }`}
                  >
                    {preferences.autoListening ? 'On' : 'Off'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-200 dark:border-white/10">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-[#EAF0FA]">
                      Proactive Conversation
                    </p>
                    <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                      Allow natural follow-ups and gentle voice check-ins.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void updatePreferences({
                        proactiveConversation: !preferences.proactiveConversation,
                      })
                    }
                    className={`px-3.5 py-2 rounded-lg text-xs font-medium border shrink-0 ${
                      preferences.proactiveConversation
                        ? 'bg-[#B78CFF]/20 text-[#B78CFF] border-[#B78CFF]/40'
                        : 'bg-slate-200 dark:bg-[#111827] text-slate-500 border-transparent'
                    }`}
                  >
                    {preferences.proactiveConversation ? 'On' : 'Off'}
                  </button>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-700 dark:text-[#EAF0FA]">
                    Follow-Up Frequency
                  </label>
                  <select
                    value={preferences.followUpFrequency}
                    onChange={(e) =>
                      void updatePreferences({ followUpFrequency: e.target.value as ScaleLevel })
                    }
                    className="w-full px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10"
                  >
                    <option value="Low">Low (Minimal follow-ups)</option>
                    <option value="Balanced">Balanced (Natural)</option>
                    <option value="High">High (Engaged &amp; curious)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-200 dark:border-white/10">
                <div className="space-y-2">
                  <label className="text-xs font-medium text-slate-700 dark:text-[#EAF0FA]">
                    Call Mode Silence Behavior
                  </label>
                  <select
                    value={preferences.silenceBehavior}
                    onChange={(e) =>
                      void updatePreferences({ silenceBehavior: e.target.value as SilenceBehavior })
                    }
                    className="w-full px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10"
                  >
                    <option value="Silent">Silent (Wait quietly)</option>
                    <option value="GentlePrompt">Gentle Prompt (Check in once)</option>
                    <option value="Adaptive">Adaptive (Context-aware)</option>
                  </select>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-[#EAF0FA]">
                      Quiet Mode
                    </p>
                    <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                      Suppress all unsolicited voice output.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void updatePreferences({ quietMode: !preferences.quietMode })}
                    className={`px-3.5 py-2 rounded-lg text-xs font-medium border ${
                      preferences.quietMode
                        ? 'bg-[#77DDF7]/20 text-[#77DDF7] border-[#77DDF7]/40'
                        : 'bg-slate-200 dark:bg-[#111827] text-slate-500 border-transparent'
                    }`}
                  >
                    {preferences.quietMode ? 'Quiet' : 'Off'}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-white/10">
                <div className="flex items-center gap-2 text-xs">
                  <Mic className="w-4 h-4 text-[#77DDF7]" />
                  <span>Microphone Permission:</span>
                  <span className="font-mono text-[#77DDF7]">{micPermission}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void requestMicPermission()}
                    className="px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-white/15"
                  >
                    Check Microphone
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (isSpeaking) stopSpeaking();
                      else
                        void speakText(
                          "Hi, I'm Faiza. It's really lovely talking with you today."
                        );
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs bg-[#17112A] text-[#EAF0FA] border border-[#B78CFF]/40"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-[#F0A8D5]" />
                    <span>{isSpeaking ? 'Stop Test' : 'Test Voice'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'APPEARANCE' && (
            <div className="space-y-5">
              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-700 dark:text-[#EAF0FA]">
                  Interface Theme
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['dark', 'light'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => void updatePreferences({ theme: t })}
                      className={`py-2.5 rounded-lg text-xs font-medium capitalize border transition-colors ${
                        preferences.theme === t
                          ? 'bg-[#B78CFF] text-[#070911] border-[#B78CFF]'
                          : 'bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#8E9BB2]'
                      }`}
                    >
                      {t} Mode
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-medium text-slate-700 dark:text-[#EAF0FA]">
                    10 UI Theme Colors
                  </label>
                  <span className="font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2]">
                    {FAIZA_THEME_COLORS.find((t) => t.id === preferences.accentColor)?.name || 'Nebula Violet'}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {FAIZA_THEME_COLORS.map((themeItem) => {
                    const isSelected = preferences.accentColor === themeItem.id;
                    return (
                      <button
                        key={themeItem.id}
                        type="button"
                        onClick={() => void updatePreferences({ accentColor: themeItem.id })}
                        style={
                          isSelected
                            ? {
                                borderColor: themeItem.primaryHex,
                                boxShadow: `0 0 18px ${themeItem.glowRgba}`,
                              }
                            : undefined
                        }
                        className={`p-2.5 rounded-xl border text-left transition-all flex flex-col gap-1.5 ${
                          isSelected
                            ? 'bg-slate-900 text-white dark:bg-[#141A2E]'
                            : 'bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-700 dark:text-[#CBD5EA] hover:border-slate-300 dark:hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="w-5 h-5 rounded-full border border-white/25 shrink-0"
                            style={{
                              background: `linear-gradient(135deg, ${themeItem.primaryHex}, ${themeItem.secondaryHex})`,
                            }}
                          />
                          {isSelected && (
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: themeItem.primaryHex }}
                            />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold truncate">{themeItem.name}</p>
                          <p className="text-[10px] opacity-70 truncate">{themeItem.tagline}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-700 dark:text-[#EAF0FA]">
                    Animation Intensity &amp; Reduced Motion
                  </label>
                  <span className="text-[11px] text-slate-400 dark:text-[#8E9BB2]">
                    Low = Reduced motion
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['Low', 'Balanced', 'High'] as ScaleLevel[]).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => void updatePreferences({ animationIntensity: lvl })}
                      className={`py-2 rounded-lg text-xs font-medium border transition-colors ${
                        preferences.animationIntensity === lvl
                          ? 'bg-[#77DDF7] text-[#070911] border-[#77DDF7]'
                          : 'bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#8E9BB2]'
                      }`}
                    >
                      {lvl === 'Low' ? 'Low (Reduced)' : lvl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-white/10 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-[#EAF0FA]">
                      Active JARVIS UI Design
                    </p>
                    <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                      Switch between all 5 live HUD architectures or preview them in the Design Lab.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActivePage('designlab')}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-[#17112A] text-[#EAF0FA] border border-[#B78CFF]/45 hover:border-[#77DDF7] shrink-0"
                  >
                    <LayoutTemplate className="w-3.5 h-3.5 text-[#77DDF7]" />
                    <span>Open UI Design Lab</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {UI_DESIGN_OPTIONS.map((opt) => {
                    const active = (preferences.uiDesign || 'sentinel') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => void updatePreferences({ uiDesign: opt.id as UiDesignId })}
                        className={`p-3 rounded-lg text-left border transition-colors ${
                          active
                            ? 'bg-[#17112A] text-[#EAF0FA] border-[#77DDF7]'
                            : 'bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#8E9BB2]'
                        }`}
                      >
                        <p className="font-mono text-[10px]" style={{ color: opt.accentHex }}>
                          {opt.optionLabel.toUpperCase()}
                        </p>
                        <p className="text-xs font-semibold mt-0.5">{opt.name}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-white/10 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-[#EAF0FA]">
                      Central AI Visual / Avatar Mode
                    </p>
                    <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                      Choose what renders inside FAIZA&apos;s central holographic orbital core.
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  {(
                    [
                      { id: 'ai_mask', label: 'AI Mask', sub: 'Cybernetic Visor' },
                      { id: 'human_hologram', label: 'Arabian Genie', sub: 'Anime Genie Hologram' },
                      { id: 'anime_hologram', label: 'Anime Rig', sub: 'Expressive SVG Rig' },
                      { id: 'ai_orb', label: 'AI Orb', sub: 'Luminous Core' },
                      { id: 'islamic', label: 'Islamic', sub: 'FAIZA Islamic Edition' },
                      { id: 'businessman', label: 'Businessman', sub: 'CEO & Business Brain' },
                    ] as Array<{ id: AvatarVisualMode; label: string; sub: string }>
                  ).map((av) => {
                    const active = avatarMode === av.id;
                    return (
                      <button
                        key={av.id}
                        type="button"
                        onClick={() => setAvatarMode(av.id)}
                        className={`p-3 rounded-lg text-left border transition-colors flex items-center gap-2.5 ${
                          active
                            ? av.id === 'islamic'
                              ? 'bg-emerald-950/60 text-emerald-100 border-emerald-400'
                              : av.id === 'businessman'
                                ? 'bg-[#0B1220] text-amber-100 border-amber-400'
                                : 'bg-[#17112A] text-[#EAF0FA] border-[#8B5CF6]'
                            : 'bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#8E9BB2]'
                        }`}
                      >
                        {av.id === 'human_hologram' && (
                          <img
                            src={HUMAN_HOLOGRAM_IMAGE_SRC}
                            alt="Arabian Genie Hologram preview"
                            referrerPolicy="no-referrer"
                            className="w-10 h-11 rounded-md object-contain bg-[#070810] shrink-0"
                          />
                        )}
                        {av.id === 'islamic' && (
                          <img
                            src={ISLAMIC_AVATAR_IMAGE_SRC}
                            alt="FAIZA Islamic Edition preview"
                            referrerPolicy="no-referrer"
                            className="w-10 h-11 rounded-md object-contain bg-[#060A14] shrink-0"
                          />
                        )}
                        {av.id === 'businessman' && (
                          <img
                            src={BUSINESSMAN_AVATAR_IMAGE_SRC}
                            alt="FAIZA Businessman CEO preview"
                            referrerPolicy="no-referrer"
                            className="w-10 h-11 rounded-md object-contain bg-[#06070A] shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{av.label}</p>
                          <p className="text-[10px] opacity-70 mt-0.5 truncate">{av.sub}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'PRIVACY' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-[#EAF0FA]">
                    Export Personal Archive
                  </p>
                  <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                    Download all conversations, memories, notes, and preferences as JSON.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleExportAll()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]/60 shrink-0"
                >
                  <Download className="w-3.5 h-3.5 text-[#77DDF7]" />
                  <span>Export Data</span>
                </button>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-rose-400">Clear Conversation History</p>
                  <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                    Permanently delete all chat threads from the database.
                  </p>
                </div>
                {confirmClearHistory ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmClearHistory(false)}
                      className="px-3 py-1.5 rounded-lg text-xs border border-white/15"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleClearHistory()}
                      className="px-3 py-1.5 rounded-lg text-xs bg-rose-500 text-white font-medium"
                    >
                      Confirm Clear
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearHistory(true)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium text-rose-400 border border-rose-500/30 hover:bg-rose-500/10 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear History</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {tab === 'ACCOUNT' && (
            <div className="space-y-4">
              <div className="space-y-1">
                <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">Signed in as</p>
                <p className="text-base font-medium text-slate-900 dark:text-[#EAF0FA]">
                  {userProfile?.displayName || firebaseUser?.displayName || 'User'}
                </p>
                <p className="text-xs font-mono text-[#77DDF7]">
                  {userProfile?.email || firebaseUser?.email}
                </p>
              </div>

              <div className="p-4 rounded-xl border border-[#B78CFF]/35 bg-white dark:bg-[#070911] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-[#EAF0FA]">
                    Personal User Panel &amp; Productivity Hub
                  </p>
                  <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                    Edit display name, view 7-day analytics, run saved routines, use the focus timer, and manage your personal API key.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePage('userpanel')}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#17112A] border border-[#B78CFF]/45 text-[#EAF0FA] hover:border-[#77DDF7] shrink-0"
                >
                  <User className="w-3.5 h-3.5 text-[#77DDF7]" />
                  <span>Open User Panel</span>
                </button>
              </div>

              {isAdminUser && (
                <div className="p-4 rounded-xl border border-[#77DDF7]/35 bg-[#070911] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono text-[#B78CFF]">
                      ROLE: {userProfile?.adminRole || 'SUPER_ADMIN'}
                    </p>
                    <p className="text-sm font-medium text-[#EAF0FA] mt-0.5">
                      FAIZA Admin Control Panel
                    </p>
                    <p className="text-xs text-[#8E9BB2]">
                      Manage users, lifetime plans, redeem codes, licenses, payments, and device bindings.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActivePage('admin')}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911] shrink-0"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>Open Admin Panel</span>
                  </button>
                </div>
              )}

              <div className="pt-4 border-t border-slate-200 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30 hover:bg-rose-500/25"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}

          {tab === 'SYSTEM' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-[#EAF0FA]">
                  Live Subsystem Diagnostics
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    void refreshHealth();
                    void loadMarketDiag();
                  }}
                  className="inline-flex items-center gap-1.5 text-xs text-[#77DDF7] hover:underline"
                >
                  <Activity className="w-3.5 h-3.5" />
                  <span>Refresh</span>
                </button>
              </div>

              <div className="divide-y divide-slate-200 dark:divide-white/10 text-xs">
                {[
                  { label: 'AI CORE', value: health?.aiCore || 'ACTIVE' },
                  { label: 'GEMINI API', value: health?.geminiApi || 'CHECKING' },
                  {
                    label: 'TWELVE DATA FEED',
                    value: marketStatusDiag
                      ? marketStatusDiag.configured
                        ? `${marketStatusDiag.feedState} (${marketStatusDiag.deliveryMode} · ${marketStatusDiag.keySource})`
                        : 'NOT CONFIGURED'
                      : 'CHECKING',
                  },
                  { label: 'DATABASE (CLOUD SQL)', value: health?.database || 'CHECKING' },
                  { label: 'VOICE ENGINE', value: health?.voiceEngine || 'READY' },
                  { label: 'MICROPHONE', value: micPermission },
                  { label: 'MEMORY SYSTEM', value: preferences.memoryEnabled ? 'ACTIVE' : 'PAUSED' },
                ].map((row) => (
                  <div key={row.label} className="py-3 flex items-center justify-between gap-2">
                    <span className="font-mono text-slate-500 dark:text-[#8E9BB2]">{row.label}</span>
                    <span
                      className={`font-mono font-medium text-right ${
                        row.value === 'ERROR' ||
                        row.value === 'DISCONNECTED' ||
                        row.value === 'DENIED' ||
                        row.value === 'NOT CONFIGURED'
                          ? 'text-rose-400'
                          : 'text-emerald-600 dark:text-[#77DDF7]'
                      }`}
                    >
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
