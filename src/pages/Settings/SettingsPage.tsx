import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Download,
  ExternalLink,
  Flame,
  KeyRound,
  LayoutTemplate,
  LogOut,
  Mail,
  Mic,
  RefreshCw,
  Shield,
  Sliders,
  Sparkles,
  Trash2,
  User,
  Volume2,
  Wrench,
} from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { FAIZA_THEME_COLORS } from '../../constants/themes.ts';
import {
  DEFAULT_SAVAGE_INTENSITY,
  SAVAGE_AVATAR_FALLBACK_SRC,
  SAVAGE_AVATAR_IMAGE_SRC,
  SAVAGE_INTENSITY_LEVELS,
  SAVAGE_ROAST_STYLES,
  SAVAGE_VOICE_PERSONALITIES,
  normalizeSavageStyle,
} from '../../constants/savageConfig.ts';
import { HUMAN_HOLOGRAM_IMAGE_SRC } from '../../components/Avatar/FaizaHumanHologram.tsx';
import { ISLAMIC_AVATAR_IMAGE_SRC } from '../../components/Avatar/FaizaIslamicHologram.tsx';
import { BUSINESSMAN_AVATAR_IMAGE_SRC } from '../../components/Avatar/FaizaBusinessmanHologram.tsx';
import { GIRLFRIEND_AVATAR_IMAGE_SRC } from '../../components/Avatar/FaizaGirlfriendAvatar.tsx';
import { ULTRON_CHARACTER_IMAGE_SRC } from '../../constants/ultronConfig.ts';
import { UltronSettingsPanel } from '../../components/Ultron/UltronSettingsPanel.tsx';
import { ItachiSettingsSection } from '../../components/Research/ItachiSettingsSection.tsx';
import { UI_DESIGN_OPTIONS } from '../../components/HUD/hudHelpers.ts';
import { apiClient } from '../../services/apiClient.ts';
import { VOICE_EMOTION_PRESETS } from '../../services/gemini/emotionAnalyzer.ts';
import { faizaVoicePlayer } from '../../services/voice/speechSynthesis.ts';
import { DeviceAutomationBridge } from '../../services/automation/DeviceAutomationBridge.ts';
import { PermissionStatus } from '../../components/Automation/PermissionStatus.tsx';
import { UniversalPermissionCenter } from '../../components/Permissions/UniversalPermissionCenter.tsx';
import { getGmailConnectionInfo } from '../../lib/firebase.ts';
import { FounderBrainTab } from '../../components/Settings/FounderBrainTab.tsx';
import { VoiceDiagnosticsPanel } from '../../components/Settings/VoiceDiagnosticsPanel.tsx';
import { AiProviderControlCenter } from '../../components/Settings/AiProviderControlCenter.tsx';
import { Time12HourPicker } from '../../components/Common/Time12HourPicker.tsx';
import {
  formatHHMM24h,
  formatTime12h,
  parseHHMMTo24h,
} from '../../utils/timeFormat.ts';
import type {
  AppPage,
  AvatarVisualMode,
  CompanionPersonalityId,
  DiagnosticsSubsystemReport,
  LanguagePreference,
  MarketDataProviderStatus,
  RoutingMode,
  SavageRoastIntensity,
  SavageRoastStyle,
  SavageVoicePersonality,
  ScaleLevel,
  SilenceBehavior,
  UiDesignId,
  VoiceEmotionPreset,
} from '../../types/faiza.ts';

type SettingsTab =
  | 'GENERAL'
  | 'COMPANION'
  | 'AI_MODEL'
  | 'VOICE'
  | 'APPEARANCE'
  | 'PRIVACY'
  | 'ACCOUNT'
  | 'SYSTEM'
  | 'FOUNDER';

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
    ultronSettings,
    updateUltronSettings,
    resetUltronSettings,
    ultronFullscreenOpen,
    setUltronFullscreenOpen,
    requestedSettingsTab,
    setRequestedSettingsTab,
    requestedSettingsAnchor,
    setRequestedSettingsAnchor,
    gmailConnected,
    gmailModifyGranted,
    connectGmail,
    disconnectGmail,
    openGmailHub,
    isSavageModeActive,
    activateSavageMode,
    deactivateSavageMode,
    savageAdminConfig,
    clearSavageComedyMemory,
  } = useFaiza();
  const isAdminUser = Boolean(
    userProfile?.isAdmin ||
      firebaseUser?.email?.toLowerCase() === 'faisal.sokal55@gmail.com'
  );
  const isVerifiedFounder =
    userProfile?.email?.toLowerCase() === 'faisal.sokal55@gmail.com' &&
    Boolean(userProfile?.isAdmin);
  const visibleTabs = isVerifiedFounder
    ? [...TABS, { id: 'FOUNDER' as SettingsTab, label: 'Founder Brain' }]
    : TABS;

  const [tab, setTab] = useState<SettingsTab>('GENERAL');
  const [micPermission, setMicPermission] = useState<string>('Checking...');
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [marketStatusDiag, setMarketStatusDiag] = useState<MarketDataProviderStatus | null>(null);
  const [subsystems, setSubsystems] = useState<DiagnosticsSubsystemReport[]>([]);
  const [diagCheckedAt, setDiagCheckedAt] = useState<string | null>(null);
  const [diagLoading, setDiagLoading] = useState(false);
  const [activeVoiceSample, setActiveVoiceSample] = useState<VoiceEmotionPreset | null>(null);

  const loadMarketDiag = useCallback(async () => {
    try {
      const res = await apiClient.getMarketDataStatus(false);
      setMarketStatusDiag(res.status);
    } catch {
      setMarketStatusDiag(null);
    }
  }, []);

  const runFullDiagnostics = useCallback(async () => {
    setDiagLoading(true);
    try {
      const isNative = DeviceAutomationBridge.isNativeAndroid();
      const online = typeof navigator !== 'undefined' ? navigator.onLine : true;

      let micState: 'granted' | 'denied' | 'prompt' | 'unknown' = 'unknown';
      try {
        if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
          const perm = await navigator.permissions.query({ name: 'microphone' as PermissionName });
          micState = perm.state;
        }
      } catch {
        micState = 'unknown';
      }

      const [nativeDiag, imeStatus, serverDiag] = await Promise.all([
        isNative ? DeviceAutomationBridge.getNativeDiagnostics() : Promise.resolve(null),
        isNative ? DeviceAutomationBridge.getKeyboardImeStatus() : Promise.resolve(null),
        apiClient.getServerDiagnostics().catch(() => null),
      ]);

      const gmailInfo = getGmailConnectionInfo();
      const speechRecOk = isNative
        ? Boolean(nativeDiag?.speechRecognizerAvailable)
        : typeof window !== 'undefined' &&
          Boolean(
            (window as unknown as Record<string, unknown>).SpeechRecognition ||
              (window as unknown as Record<string, unknown>).webkitSpeechRecognition
          );
      const ttsOk =
        typeof window !== 'undefined' &&
        Boolean(
          (window as unknown as { AudioContext?: unknown; webkitAudioContext?: unknown })
            .AudioContext ||
            (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext
        );
      const screenCapBrowser =
        typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getDisplayMedia);
      const webNotifPerm =
        typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'default';

      const reports: DiagnosticsSubsystemReport[] = [
        {
          id: 'microphone',
          label: '1. Microphone',
          status:
            (isNative ? nativeDiag?.microphone : micState === 'granted')
              ? 'Connected'
              : micState === 'denied'
                ? 'Error'
                : 'Permission required',
          detail: isNative
            ? nativeDiag?.microphone
              ? 'Android RECORD_AUDIO granted'
              : 'Android microphone permission needed'
            : `Browser permission: ${micState}`,
          fixActionLabel:
            (isNative ? !nativeDiag?.microphone : micState !== 'granted') ? 'Grant Mic' : undefined,
          fixActionKey: 'fix_mic',
        },
        {
          id: 'overlay',
          label: '2. Overlay Permission',
          status: !isNative
            ? 'Not supported'
            : nativeDiag?.overlay
              ? 'Connected'
              : 'Permission required',
          detail: !isNative
            ? 'Android SYSTEM_ALERT_WINDOW applies only in Android APK'
            : nativeDiag?.overlay
              ? 'Floating overlay permitted'
              : 'Display over other apps permission required',
          fixActionLabel: isNative && !nativeDiag?.overlay ? 'Grant Overlay' : undefined,
          fixActionKey: 'fix_overlay',
        },
        {
          id: 'foreground_service',
          label: '3. Foreground Service',
          status: !isNative
            ? 'Not supported'
            : nativeDiag?.backgroundVoiceActive || nativeDiag?.floatingOrbActive
              ? 'Connected'
              : 'Disconnected',
          detail: !isNative
            ? 'Native Android foreground assistant service (APK only)'
            : nativeDiag?.floatingOrbActive
              ? 'Floating Companion service active'
              : nativeDiag?.backgroundVoiceActive
                ? 'Background Voice service active'
                : 'Foreground assistant service idle',
          fixActionLabel:
            isNative && !nativeDiag?.floatingOrbActive && !nativeDiag?.backgroundVoiceActive
              ? 'Open Mobile Control'
              : undefined,
          fixActionKey: 'open_mobile_control',
        },
        {
          id: 'speech_recognition',
          label: '4. Speech Recognition',
          status: speechRecOk ? 'Connected' : isNative ? 'Error' : 'Not supported',
          detail: isNative
            ? nativeDiag?.speechRecognizerAvailable
              ? 'Android SpeechRecognizer available'
              : 'No speech recognition service found'
            : speechRecOk
              ? 'Web Speech API / Audio recorder ready'
              : 'Web Speech API unsupported in this browser (server transcription still available)',
        },
        {
          id: 'tts',
          label: '5. Exclusive Custom Voice',
          status: ttsOk ? 'Connected' : 'Error',
          detail: ttsOk
            ? 'FAIZA Custom Voice (Gemini TTS) ready · Browser & native robotic fallbacks disabled'
            : 'Web Audio output unavailable · Robotic fallback permanently disabled',
        },
        {
          id: 'gemini_api',
          label: '6. Gemini API',
          status: serverDiag ? serverDiag.geminiApi.status : online ? 'Error' : 'Disconnected',
          detail: serverDiag
            ? serverDiag.geminiApi.detail
            : online
              ? 'Could not reach /api/diagnostics'
              : 'Offline',
          fixActionLabel: serverDiag?.geminiApi.status !== 'Connected' ? 'Check Keys' : undefined,
          fixActionKey: 'open_userpanel',
        },
        {
          id: 'internet',
          label: '7. Internet Connection',
          status: !online ? 'Disconnected' : serverDiag ? 'Connected' : 'Error',
          detail: !online
            ? 'Device offline'
            : serverDiag
              ? 'Online · Backend API reachable'
              : 'Browser online but backend health probe failed',
        },
        {
          id: 'gmail_oauth',
          label: '8. Gmail OAuth',
          status: gmailInfo.connected ? 'Connected' : 'Disconnected',
          detail: gmailInfo.connected
            ? `Active session token (${gmailInfo.hasModifyScope ? 'Read + Compose + Send + Modify' : 'Baseline: Read + Compose + Send'})`
            : 'Not connected — connect in Gmail Hub when needed',
          fixActionLabel: !gmailInfo.connected ? 'Connect Gmail' : 'Open Gmail',
          fixActionKey: !gmailInfo.connected ? 'connect_gmail' : 'open_gmail',
        },
        {
          id: 'gmail_api',
          label: '9. Gmail API',
          status: serverDiag ? serverDiag.gmailApi.status : 'Disconnected',
          detail: serverDiag ? serverDiag.gmailApi.detail : 'Waiting for Gmail probe',
          fixActionLabel: serverDiag?.gmailApi.status !== 'Connected' ? 'Reconnect Gmail' : undefined,
          fixActionKey: 'connect_gmail',
        },
        {
          id: 'faiza_keyboard',
          label: '10. FAIZA Keyboard',
          status: !isNative
            ? 'Not supported'
            : imeStatus?.selectedAsDefault
              ? 'Connected'
              : imeStatus?.installed
                ? 'Permission required'
                : 'Error',
          detail: !isNative
            ? 'Android InputMethodService applies only in Android APK'
            : imeStatus?.selectedAsDefault
              ? 'FAIZA Keyboard active as default IME'
              : imeStatus?.enabled
                ? 'Enabled — switch active keyboard to FAIZA Keyboard'
                : 'Bundled — enable in Android Keyboard settings',
          fixActionLabel: isNative && !imeStatus?.selectedAsDefault ? 'Setup Keyboard' : undefined,
          fixActionKey: 'fix_keyboard',
        },
        {
          id: 'screen_capture',
          label: '11. Screen Capture',
          status: isNative
            ? nativeDiag?.screenCapture
              ? 'Connected'
              : 'Permission required'
            : screenCapBrowser
              ? 'Connected'
              : 'Not supported',
          detail: isNative
            ? nativeDiag?.screenCapture
              ? 'MediaProjection active'
              : 'Start Screen Vision capture when needed'
            : screenCapBrowser
              ? 'DisplayMedia screen capture supported'
              : 'Screen capture unavailable in this browser view',
          fixActionLabel: 'Open Vision',
          fixActionKey: 'open_vision',
        },
        {
          id: 'memory_service',
          label: '12. Memory Service',
          status: !preferences.memoryEnabled
            ? 'Disconnected'
            : serverDiag
              ? serverDiag.memoryService.status
              : 'Error',
          detail: !preferences.memoryEnabled
            ? 'Paused by user preference'
            : serverDiag
              ? serverDiag.memoryService.detail
              : 'Database unreachable',
          fixActionLabel: 'Open Memory',
          fixActionKey: 'open_memory',
        },
        {
          id: 'notification_service',
          label: '13. Notification Service',
          status: isNative
            ? nativeDiag?.notifications
              ? 'Connected'
              : 'Permission required'
            : webNotifPerm === 'granted'
              ? 'Connected'
              : webNotifPerm === 'denied'
                ? 'Error'
                : 'Permission required',
          detail: isNative
            ? `${nativeDiag?.notifications ? 'POST_NOTIFICATIONS granted' : 'Notification permission required'} · ${nativeDiag?.exactAlarmsPermitted ? 'Exact alarms allowed' : 'Inexact alarm fallback'}`
            : `Browser notification permission: ${webNotifPerm} · ${serverDiag?.notificationService.detail || ''}`,
          fixActionLabel:
            (isNative ? !nativeDiag?.notifications : webNotifPerm === 'default')
              ? 'Grant Notifications'
              : undefined,
          fixActionKey: 'fix_notifications',
        },
        {
          id: 'automation_service',
          label: '14. Automation Service',
          status: !isNative
            ? 'Not supported'
            : nativeDiag?.accessibilityConnected
              ? 'Connected'
              : 'Permission required',
          detail: !isNative
            ? 'Android AccessibilityService applies only in Android APK'
            : nativeDiag?.accessibilityConnected
              ? 'Accessibility automation service connected'
              : 'Enable FAIZA Accessibility Service in Android Settings',
          fixActionLabel: isNative && !nativeDiag?.accessibilityConnected ? 'Enable Service' : undefined,
          fixActionKey: 'fix_accessibility',
        },
      ];

      setSubsystems(reports);
      setDiagCheckedAt(serverDiag?.checkedAt || new Date().toISOString());
    } finally {
      setDiagLoading(false);
    }
  }, [preferences.memoryEnabled]);

  useEffect(() => {
    if (tab === 'SYSTEM') {
      void loadMarketDiag();
      void runFullDiagnostics();
    }
  }, [tab, loadMarketDiag, runFullDiagnostics]);

  useEffect(() => {
    if (
      requestedSettingsTab &&
      (
        ['GENERAL', 'COMPANION', 'AI_MODEL', 'VOICE', 'APPEARANCE', 'PRIVACY', 'ACCOUNT', 'SYSTEM'].includes(
          requestedSettingsTab
        ) ||
        (requestedSettingsTab === 'FOUNDER' && isVerifiedFounder)
      )
    ) {
      setTab(requestedSettingsTab as SettingsTab);
      setRequestedSettingsTab(null);
    }
  }, [requestedSettingsTab, setRequestedSettingsTab, isVerifiedFounder]);

  useEffect(() => {
    if (!requestedSettingsAnchor) return;
    const timer = window.setTimeout(() => {
      const el = document.getElementById(requestedSettingsAnchor);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.classList.add('ring-2', 'ring-[#77DDF7]', 'ring-offset-2', 'ring-offset-[#0C1220]', 'rounded-xl');
        window.setTimeout(() => {
          el.classList.remove('ring-2', 'ring-[#77DDF7]', 'ring-offset-2', 'ring-offset-[#0C1220]', 'rounded-xl');
        }, 2400);
      }
      setRequestedSettingsAnchor(null);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [requestedSettingsAnchor, tab, setRequestedSettingsAnchor]);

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
    <div className="flex-1 min-h-0 faiza-mobile-scroll bg-white dark:bg-[#070911] p-3.5 sm:p-8 pb-[max(5.5rem,env(safe-area-inset-bottom))]">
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
          {visibleTabs.map((t) => (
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
            <div id="settings-general" className="space-y-5">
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
                    <option value="savage">Savage Mode</option>
                    <option value="nokia-games">Nokia Retro Arcade</option>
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

              <div className="pt-4 border-t border-slate-200 dark:border-white/10 space-y-3">
                <h3 className="text-xs font-semibold text-slate-700 dark:text-[#EAF0FA]">
                  Interaction &amp; Notifications
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="flex items-center justify-between gap-2 p-3 rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 cursor-pointer">
                    <div>
                      <p className="text-xs font-medium text-slate-800 dark:text-[#EAF0FA]">
                        Haptic Feedback
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2]">
                        Gentle touch vibration
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={preferences.hapticFeedback !== false}
                      onChange={(e) => void updatePreferences({ hapticFeedback: e.target.checked })}
                      className="accent-[#77DDF7]"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-2 p-3 rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 cursor-pointer">
                    <div>
                      <p className="text-xs font-medium text-slate-800 dark:text-[#EAF0FA]">
                        In-App Notifications
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2]">
                        Alerts &amp; announcements
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={preferences.notificationsEnabled !== false}
                      onChange={(e) =>
                        void updatePreferences({ notificationsEnabled: e.target.checked })
                      }
                      className="accent-[#77DDF7]"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-2 p-3 rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 cursor-pointer">
                    <div>
                      <p className="text-xs font-medium text-slate-800 dark:text-[#EAF0FA]">
                        Reduced Motion
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2]">
                        Minimize UI animations
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(preferences.reducedMotion)}
                      onChange={(e) => void updatePreferences({ reducedMotion: e.target.checked })}
                      className="accent-[#B78CFF]"
                    />
                  </label>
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
                  onClick={() => setActivePage('savage')}
                  className="min-h-[40px] px-3.5 py-2 rounded-lg text-xs border border-fuchsia-400/45 text-fuchsia-300 hover:border-rose-400"
                >
                  Open Savage Mode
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

              {/* Savage Mode Settings */}
              <div className="pt-5 border-t border-fuchsia-500/25 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <div className="w-9 h-9 rounded-xl border border-fuchsia-500/40 bg-[#090412] overflow-hidden flex items-center justify-center shrink-0">
                      <img
                        src={SAVAGE_AVATAR_IMAGE_SRC}
                        alt="Savage Mode FAIZA"
                        onError={(e) => {
                          e.currentTarget.src = SAVAGE_AVATAR_FALLBACK_SRC;
                        }}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <Flame className="w-4 h-4 text-rose-400" />
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-[#EAF0FA]">
                          Savage Mode Settings
                        </h3>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                        Customize FAIZA&apos;s smart roast intensity, comedy style, animations, expressions, and voice persona.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActivePage('savage')}
                    className="min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-fuchsia-600/80 to-rose-600/80 text-white border border-fuchsia-400/50 hover:from-fuchsia-500 hover:to-rose-500 shrink-0"
                  >
                    Open Savage Studio
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                  {[
                    {
                      label: 'Savage Personality',
                      desc: 'Enable Savage 2.0 persona, avatar & prompts',
                      active: preferences.savageModeEnabled !== false,
                      onToggle: () => {
                        const nextEnabled = !(preferences.savageModeEnabled !== false);
                        void updatePreferences({ savageModeEnabled: nextEnabled });
                        if (!nextEnabled && isSavageModeActive) {
                          deactivateSavageMode();
                        }
                      },
                    },
                    {
                      label: 'Emotion Animation',
                      desc: 'Floating, embers, tear & glow transforms',
                      active: preferences.savageAnimationEnabled !== false,
                      onToggle: () =>
                        void updatePreferences({
                          savageAnimationEnabled: !(preferences.savageAnimationEnabled !== false),
                        }),
                    },
                    {
                      label: 'Auto Emotion Detection',
                      desc: 'Sync 5 emotions & expressions with AI reply',
                      active: preferences.savageAutoExpression !== false,
                      onToggle: () =>
                        void updatePreferences({
                          savageAutoExpression: !(preferences.savageAutoExpression !== false),
                        }),
                    },
                    {
                      label: 'Profanity',
                      desc: 'Optional mild playful slang in roasts (safe)',
                      active: preferences.savageProfanityEnabled === true,
                      onToggle: () =>
                        void updatePreferences({
                          savageProfanityEnabled: !(preferences.savageProfanityEnabled === true),
                        }),
                    },
                    {
                      label: 'Savage Comedy Memory',
                      desc: 'Use inside jokes & context in roasts',
                      active: preferences.savageComedyMemory !== false,
                      onToggle: () =>
                        void updatePreferences({
                          savageComedyMemory: !(preferences.savageComedyMemory !== false),
                        }),
                    },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={item.onToggle}
                      className={`p-3 rounded-xl border text-left transition-colors ${
                        item.active
                          ? 'bg-[#12071F] border-fuchsia-400/55 text-[#F6ECFF]'
                          : 'bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-500 dark:text-[#8E9BB2]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold">{item.label}</span>
                        <span
                          className={`text-[10px] font-mono ${
                            item.active ? 'text-rose-300' : 'text-slate-400'
                          }`}
                        >
                          {item.active ? 'ON' : 'OFF'}
                        </span>
                      </div>
                      <p className="text-[11px] opacity-75 mt-1">{item.desc}</p>
                    </button>
                  ))}
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="block text-xs font-medium text-slate-700 dark:text-[#EAF0FA]">
                      Savage Intensity (Playful / Medium / Extreme)
                    </label>
                    <div className="inline-flex items-center gap-1 rounded-lg border border-fuchsia-500/30 bg-[#0D0618] p-0.5">
                      {(
                        [
                          { tier: 'Playful', level: 2 },
                          { tier: 'Medium', level: 4 },
                          { tier: 'Extreme', level: 5 },
                        ] as const
                      ).map((opt) => {
                        const currentLvl =
                          preferences.savageIntensity ??
                          savageAdminConfig.defaultIntensity ??
                          DEFAULT_SAVAGE_INTENSITY;
                        const activeTier =
                          (opt.tier === 'Playful' && currentLvl <= 2) ||
                          (opt.tier === 'Medium' && currentLvl >= 3 && currentLvl <= 4) ||
                          (opt.tier === 'Extreme' && currentLvl >= 5);
                        return (
                          <button
                            key={opt.tier}
                            type="button"
                            onClick={() =>
                              void updatePreferences({
                                savageIntensity: opt.level as SavageRoastIntensity,
                              })
                            }
                            className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-semibold transition-colors ${
                              activeTier
                                ? 'bg-gradient-to-r from-fuchsia-600 to-rose-600 text-white'
                                : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            {opt.tier}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {SAVAGE_INTENSITY_LEVELS.map((lvl) => {
                      const active =
                        (preferences.savageIntensity ??
                          savageAdminConfig.defaultIntensity ??
                          DEFAULT_SAVAGE_INTENSITY) === lvl.level;
                      return (
                        <button
                          key={lvl.level}
                          type="button"
                          onClick={() =>
                            void updatePreferences({
                              savageIntensity: lvl.level as SavageRoastIntensity,
                            })
                          }
                          className={`min-h-[44px] px-2.5 py-2 rounded-lg border text-left transition-colors ${
                            active
                              ? 'bg-gradient-to-r from-fuchsia-600/35 to-rose-600/35 border-fuchsia-400 text-white'
                              : 'bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#A2A8BC]'
                          }`}
                        >
                          <p className="font-mono text-[10px] text-rose-300">Level {lvl.level}</p>
                          <p className="text-xs font-semibold truncate">{lvl.label}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-[#EAF0FA]">
                      Default Roast Style (15 Styles + Auto)
                    </label>
                    <select
                      value={normalizeSavageStyle(preferences.savageStyle || 'Auto')}
                      onChange={(e) =>
                        void updatePreferences({
                          savageStyle: e.target.value as SavageRoastStyle,
                        })
                      }
                      className="w-full px-3 py-2.5 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10"
                    >
                      {SAVAGE_ROAST_STYLES.filter(
                        (st) =>
                          st.id === 'Auto' ||
                          savageAdminConfig.availableStyles.length === 0 ||
                          savageAdminConfig.availableStyles.includes(st.id)
                      ).map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.label} — {st.hint}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-[#EAF0FA]">
                      Savage Voice Personality
                    </label>
                    <select
                      value={
                        preferences.savageVoicePersonality ||
                        savageAdminConfig.defaultVoicePersonality ||
                        'Savage Queen'
                      }
                      onChange={(e) =>
                        void updatePreferences({
                          savageVoicePersonality: e.target.value as SavageVoicePersonality,
                        })
                      }
                      className="w-full px-3 py-2.5 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10"
                    >
                      {SAVAGE_VOICE_PERSONALITIES.map((vp) => (
                        <option key={vp.id} value={vp.id}>
                          {vp.label} — {vp.tagline}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-slate-500 dark:text-[#8E9BB2]">
                    Quick Mood Status:{' '}
                    <strong className={isSavageModeActive ? 'text-rose-400' : 'text-slate-400'}>
                      {isSavageModeActive ? 'SAVAGE MODE ACTIVE' : 'STANDBY'}
                    </strong>
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void clearSavageComedyMemory()
                          .then((res) =>
                            setStatusNotice(
                              res.count > 0
                                ? `Cleared ${res.count} Savage comedy memory items.`
                                : 'No comedy callback memories stored yet.'
                            )
                          )
                          .catch((err) =>
                            setStatusNotice(
                              err instanceof Error ? err.message : 'Unable to clear comedy memory.'
                            )
                          );
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium border border-rose-500/35 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 inline-flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Clear Comedy Memory</span>
                    </button>
                    <button
                      type="button"
                      disabled={preferences.savageModeEnabled === false || !savageAdminConfig.enabled}
                      onClick={() => {
                        if (isSavageModeActive) deactivateSavageMode();
                        else activateSavageMode({ switchAvatar: true });
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium border border-fuchsia-400/45 bg-fuchsia-500/15 text-fuchsia-200 hover:bg-fuchsia-500/25 disabled:opacity-40"
                    >
                      {isSavageModeActive ? 'Deactivate Savage Mode' : 'Activate Savage Mode Now'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Companion Control Center */}
              <div className="pt-5 border-t border-slate-200 dark:border-white/10 space-y-5">
                <div className="flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[#77DDF7]" />
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-[#EAF0FA]">
                    Companion Control Center
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium">Overlay Idle Sleep Timeout</span>
                      <span className="font-mono text-[#77DDF7]">
                        {preferences.sleepTimeoutSec ?? 45}s
                      </span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={300}
                      step={5}
                      value={preferences.sleepTimeoutSec ?? 45}
                      onChange={(e) =>
                        void updatePreferences({ sleepTimeoutSec: Number(e.target.value) })
                      }
                      className="w-full accent-[#77DDF7]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-[#EAF0FA]">
                      Floating Companion Edge
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(['left', 'right'] as const).map((side) => (
                        <button
                          key={side}
                          type="button"
                          onClick={() => void updatePreferences({ floatingSide: side })}
                          className={`py-2 rounded-lg text-xs font-medium capitalize border ${
                            (preferences.floatingSide || 'right') === side
                              ? 'bg-[#77DDF7]/20 text-[#77DDF7] border-[#77DDF7]/50'
                              : 'bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-500'
                          }`}
                        >
                          {side} Edge
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {[
                    {
                      label: 'Touch to Wake',
                      desc: 'Tap sleeping avatar to wake',
                      active: preferences.wakeTouchEnabled !== false,
                      onToggle: () =>
                        void updatePreferences({
                          wakeTouchEnabled: !(preferences.wakeTouchEnabled !== false),
                        }),
                    },
                    {
                      label: 'Voice Wake',
                      desc: 'Wake overlay on voice trigger',
                      active: preferences.wakeVoiceEnabled !== false,
                      onToggle: () =>
                        void updatePreferences({
                          wakeVoiceEnabled: !(preferences.wakeVoiceEnabled !== false),
                        }),
                    },
                    {
                      label: 'Compact Overlay',
                      desc: 'Minimal orb footprint',
                      active: Boolean(preferences.floatingCompactMode),
                      onToggle: () =>
                        void updatePreferences({
                          floatingCompactMode: !preferences.floatingCompactMode,
                        }),
                    },
                    {
                      label: 'Focus Mode',
                      desc: 'Mute proactive nudges',
                      active: Boolean(preferences.focusMode),
                      onToggle: () =>
                        void updatePreferences({ focusMode: !preferences.focusMode }),
                    },
                    {
                      label: 'Emotion Engine',
                      desc: 'Dynamic tone & facial expressions',
                      active: preferences.emotionEngineEnabled !== false,
                      onToggle: () =>
                        void updatePreferences({
                          emotionEngineEnabled: !(preferences.emotionEngineEnabled !== false),
                        }),
                    },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={item.onToggle}
                      className={`p-3 rounded-xl border text-left transition-colors ${
                        item.active
                          ? 'bg-[#17112A] border-[#77DDF7]/50 text-[#EAF0FA]'
                          : 'bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-500 dark:text-[#8E9BB2]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold">{item.label}</span>
                        <span
                          className={`text-[10px] font-mono ${
                            item.active ? 'text-[#77DDF7]' : 'text-slate-400'
                          }`}
                        >
                          {item.active ? 'ON' : 'OFF'}
                        </span>
                      </div>
                      <p className="text-[11px] opacity-75 mt-1">{item.desc}</p>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium">Proactive Frequency</label>
                    <select
                      value={preferences.proactiveFrequency || 'Balanced'}
                      onChange={(e) =>
                        void updatePreferences({
                          proactiveFrequency: e.target.value as ScaleLevel,
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10"
                    >
                      <option value="Low">Low (Gentle)</option>
                      <option value="Balanced">Balanced</option>
                      <option value="High">High (Frequent)</option>
                    </select>
                  </div>

                  {(() => {
                    const start = parseHHMMTo24h(preferences.proactiveQuietStart || '23:00', 23, 0);
                    return (
                      <Time12HourPicker
                        label="Quiet Hours Start"
                        hour24={start.hour24}
                        minute={start.minute}
                        zoneBadge="UTC+6"
                        onChange={({ hour24, minute }) =>
                          void updatePreferences({ proactiveQuietStart: formatHHMM24h(hour24, minute) })
                        }
                      />
                    );
                  })()}

                  {(() => {
                    const end = parseHHMMTo24h(preferences.proactiveQuietEnd || '07:00', 7, 0);
                    return (
                      <Time12HourPicker
                        label="Quiet Hours End"
                        hour24={end.hour24}
                        minute={end.minute}
                        zoneBadge="UTC+6"
                        onChange={({ hour24, minute }) =>
                          void updatePreferences({ proactiveQuietEnd: formatHHMM24h(hour24, minute) })
                        }
                      />
                    );
                  })()}
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-medium">
                    Battery &amp; Animation Performance Mode
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['Auto', 'Performance', 'Saver'] as const).map((bm) => (
                      <button
                        key={bm}
                        type="button"
                        onClick={() => void updatePreferences({ batteryOptimizationMode: bm })}
                        className={`py-2 rounded-lg text-xs font-medium border transition-colors ${
                          (preferences.batteryOptimizationMode || 'Auto') === bm
                            ? 'bg-[#B78CFF] text-[#070911] border-[#B78CFF]'
                            : 'bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#8E9BB2]'
                        }`}
                      >
                        {bm === 'Saver' ? 'Battery Saver' : bm}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 10-State Emotional Voice Tester */}
              <div className="pt-5 border-t border-slate-200 dark:border-white/10 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-[#EAF0FA] flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-[#B78CFF]" />
                      <span>10-State Emotional Voice Studio</span>
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                      Preview FAIZA’s expressive tone presets in Bengali or English.
                    </p>
                  </div>
                  {isSpeaking && (
                    <button
                      type="button"
                      onClick={() => {
                        stopSpeaking();
                        setActiveVoiceSample(null);
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs bg-rose-500/20 text-rose-300 border border-rose-500/35"
                    >
                      Stop Playback
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {Object.values(VOICE_EMOTION_PRESETS).map((vp) => {
                    const playing = activeVoiceSample === vp.preset && isSpeaking;
                    return (
                      <div
                        key={vp.preset}
                        className={`p-3 rounded-xl border space-y-2 ${
                          playing
                            ? 'border-[#77DDF7] bg-[#17112A]'
                            : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#070911]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900 dark:text-[#EAF0FA]">
                            {vp.label}
                          </span>
                          <span className="font-mono text-[10px] text-[#77DDF7]">
                            {vp.speedFactor.toFixed(2)}x · p{vp.pitchFactor.toFixed(2)}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2] line-clamp-1">
                          {vp.styleHint}
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveVoiceSample(vp.preset);
                              faizaVoicePlayer.unlockAudio();
                              void faizaVoicePlayer.speakWithPreset({
                                preset: vp.preset,
                                text: vp.sampleBengali,
                                voiceId: preferences.voiceId,
                                speed: Number(preferences.voiceSpeed) || 0.92,
                                volume: Number(preferences.voiceVolume) || 1.0,
                                onEnd: () => setActiveVoiceSample(null),
                                onError: () => setActiveVoiceSample(null),
                              });
                            }}
                            className="flex-1 py-1.5 rounded-lg text-[11px] font-medium bg-[#B78CFF]/15 text-[#B78CFF] border border-[#B78CFF]/35 hover:bg-[#B78CFF]/25"
                          >
                            Test বাংলা
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveVoiceSample(vp.preset);
                              faizaVoicePlayer.unlockAudio();
                              void faizaVoicePlayer.speakWithPreset({
                                preset: vp.preset,
                                text: vp.sampleEnglish,
                                voiceId: preferences.voiceId,
                                speed: Number(preferences.voiceSpeed) || 0.92,
                                volume: Number(preferences.voiceVolume) || 1.0,
                                onEnd: () => setActiveVoiceSample(null),
                                onError: () => setActiveVoiceSample(null),
                              });
                            }}
                            className="flex-1 py-1.5 rounded-lg text-[11px] font-medium bg-[#77DDF7]/15 text-[#77DDF7] border border-[#77DDF7]/35 hover:bg-[#77DDF7]/25"
                          >
                            Test English
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div id="settings-voice-diagnostics">
                <VoiceDiagnosticsPanel
                  configuredVoiceId={preferences.voiceId}
                  speed={Number(preferences.voiceSpeed) || 0.96}
                  volume={Number(preferences.voiceVolume) || 1.0}
                />
              </div>
            </div>
          )}

          {tab === 'AI_MODEL' && (
            <div className="space-y-5">
              <div id="settings-ai-routing" className="space-y-2 transition-all">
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

              <div id="settings-ai-model" className="space-y-2 transition-all">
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

              <div id="settings-ai-providers" className="pt-4 border-t border-slate-200 dark:border-white/10 transition-all">
                <AiProviderControlCenter />
              </div>
            </div>
          )}

          {tab === 'VOICE' && (
            <div className="space-y-5">
              <div id="settings-voice-persona" className="space-y-2 transition-all">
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
                <div id="settings-voice-speed" className="space-y-2 p-2 -m-2 transition-all">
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

                <div id="settings-voice-volume" className="space-y-2 p-2 -m-2 transition-all">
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
              <div id="settings-appearance-theme" className="space-y-2 transition-all">
                <label className="text-xs font-medium text-slate-700 dark:text-[#EAF0FA]">
                  Interface Theme
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['dark', 'light'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => void updatePreferences({ theme: t })}
                      className={`py-2.5 rounded-lg text-xs font-semibold capitalize border transition-all ${
                        preferences.theme === t
                          ? 'faiza-theme-btn border-transparent'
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
                    {FAIZA_THEME_COLORS.length} UI Theme Colors
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2]">
                      {FAIZA_THEME_COLORS.find((t) => t.id === preferences.accentColor)?.name || 'Nebula Violet'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const pool = FAIZA_THEME_COLORS.filter((t) => t.id !== preferences.accentColor);
                        const next = pool[Math.floor(Math.random() * pool.length)] ?? FAIZA_THEME_COLORS[0];
                        void updatePreferences({ accentColor: next.id });
                      }}
                      className="px-2 py-1 rounded-md text-[10px] font-semibold border border-slate-200 dark:border-white/15 bg-white dark:bg-[#070911] text-slate-700 dark:text-[#CBD5EA] hover:border-[var(--faiza-accent)] transition-colors"
                    >
                      Shuffle
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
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
                    Font Size
                  </label>
                  <span className="text-[11px] text-slate-400 dark:text-[#8E9BB2] capitalize">
                    {preferences.fontSize || 'medium'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['small', 'medium', 'large'] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => void updatePreferences({ fontSize: sz })}
                      className={`py-2 rounded-lg text-xs font-medium capitalize border transition-colors ${
                        (preferences.fontSize || 'medium') === sz
                          ? 'bg-[#B78CFF] text-[#070911] border-[#B78CFF]'
                          : 'bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#8E9BB2]'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>

              <div id="settings-appearance-animation" className="space-y-2 transition-all">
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

              <div id="settings-appearance-layout" className="pt-4 border-t border-slate-200 dark:border-white/10 space-y-3 transition-all">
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
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'ai_mask', label: 'AI Mask', sub: 'Cybernetic Visor' },
                      { id: 'human_hologram', label: 'Arabian Genie', sub: 'Anime Genie Hologram' },
                      { id: 'girlfriend', label: 'Girlfriend', sub: 'Cute Rose Avatar' },
                      { id: 'ultron', label: 'Ultron', sub: 'Crimson Cyber AI' },
                      { id: 'anime_hologram', label: 'Anime Rig', sub: 'Expressive SVG Rig' },
                      { id: 'ai_orb', label: 'AI Orb', sub: 'Luminous Core' },
                      { id: 'islamic', label: 'Islamic', sub: 'FAIZA Islamic Edition' },
                      { id: 'businessman', label: 'Businessman', sub: 'CEO & Business Brain' },
                      { id: 'savage', label: 'Savage', sub: 'No Mercy Roasts' },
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
                            ? av.id === 'ultron'
                              ? 'bg-[#1A060A] text-red-100 border-red-500'
                              : av.id === 'girlfriend'
                                ? 'bg-[#1D0B20] text-pink-100 border-pink-400'
                                : av.id === 'islamic'
                                  ? 'bg-emerald-950/60 text-emerald-100 border-emerald-400'
                                  : av.id === 'businessman'
                                    ? 'bg-[#0B1220] text-amber-100 border-amber-400'
                                    : av.id === 'savage'
                                      ? 'bg-[#12061E] text-fuchsia-100 border-fuchsia-400'
                                      : 'bg-[#17112A] text-[#EAF0FA] border-[#8B5CF6]'
                            : 'bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#8E9BB2]'
                        }`}
                      >
                        {av.id === 'ultron' && (
                          <img
                            src={ULTRON_CHARACTER_IMAGE_SRC}
                            alt="FAIZA Ultron AI Character preview"
                            referrerPolicy="no-referrer"
                            className="w-10 h-11 rounded-md object-contain bg-[#090406] shrink-0"
                          />
                        )}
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
                        {av.id === 'girlfriend' && (
                          <img
                            src={GIRLFRIEND_AVATAR_IMAGE_SRC}
                            alt="FAIZA Cute Girlfriend Avatar preview"
                            className="w-10 h-11 rounded-md object-contain bg-[#120718] shrink-0"
                          />
                        )}
                        {av.id === 'savage' && (
                          <img
                            src={SAVAGE_AVATAR_IMAGE_SRC}
                            alt="FAIZA Savage Mode preview"
                            onError={(e) => {
                              e.currentTarget.src = SAVAGE_AVATAR_FALLBACK_SRC;
                            }}
                            className="w-10 h-11 rounded-md object-contain bg-[#090412] shrink-0"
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
                {avatarMode === 'ultron' && (
                  <div className="pt-4">
                    <div className="rounded-xl border border-red-500/35 bg-[#090507] p-4 space-y-3">
                      <div>
                        <p className="text-sm font-semibold text-red-100">
                          Ultron Character Settings
                        </p>
                        <p className="text-xs text-neutral-400">
                          Customize size, position, animations, glow intensity, and fullscreen view.
                        </p>
                      </div>
                      <UltronSettingsPanel
                        settings={ultronSettings}
                        onChange={updateUltronSettings}
                        onReset={resetUltronSettings}
                        fullscreenActive={ultronFullscreenOpen}
                        onToggleFullscreen={() => setUltronFullscreenOpen(!ultronFullscreenOpen)}
                      />
                    </div>
                  </div>
                )}
                <ItachiSettingsSection
                  userKey={firebaseUser?.uid || null}
                  onOpenResearchHud={() => setActivePage('research')}
                />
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
                <div className="pt-4 border-t border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-[#EAF0FA]">
                      Gmail OAuth Integration
                    </p>
                    <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                      {gmailConnected
                        ? `Connected (${gmailModifyGranted ? 'Read, Compose, Send & Trash/Modify' : 'Least-privilege Baseline: Read, Compose & Send'})`
                        : 'Not connected — Gmail is optional and requested only when needed.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {gmailConnected ? (
                      <>
                        <button
                          type="button"
                          onClick={() => openGmailHub('inbox')}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-[#77DDF7]/40 text-[#77DDF7]"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>Open Gmail</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void disconnectGmail();
                            setStatusNotice('Gmail OAuth token revoked and cleared.');
                          }}
                          className="px-3 py-2 rounded-lg text-xs font-medium border border-rose-500/35 text-rose-400 hover:bg-rose-500/10"
                        >
                          Disconnect Gmail
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void connectGmail()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#77DDF7]/15 text-[#77DDF7] border border-[#77DDF7]/40"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Connect Gmail</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-[#EAF0FA]">
                      Privacy Policy &amp; Data Disclosure
                    </p>
                    <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                      Review how FAIZA handles voice, screen vision, memory, and Google OAuth permissions.
                    </p>
                  </div>
                  <a
                    href="/privacy"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]/60 shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#77DDF7]" />
                    <span>Open Privacy Policy</span>
                  </a>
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
            <div className="space-y-6">
              <UniversalPermissionCenter />

              <div className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1020]">
                <PermissionStatus />
              </div>

              <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-[#EAF0FA] flex items-center gap-1.5">
                    <Activity className="w-4 h-4 text-[#77DDF7]" />
                    <span>14-Subsystem Live Diagnostics Center</span>
                  </h3>
                  {diagCheckedAt && (
                    <p className="text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2] tabular-nums">
                      Last verified: {formatTime12h(diagCheckedAt, { includeZone: true })}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  disabled={diagLoading}
                  onClick={() => {
                    void refreshHealth();
                    void loadMarketDiag();
                    void runFullDiagnostics();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[#77DDF7]/40 text-[#77DDF7] hover:bg-[#77DDF7]/10 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${diagLoading ? 'animate-spin' : ''}`} />
                  <span>{diagLoading ? 'Probing...' : 'Run All Probes'}</span>
                </button>
              </div>

              <div className="divide-y divide-slate-200 dark:divide-white/10 text-xs">
                {subsystems.map((sub) => {
                  const badgeStyle =
                    sub.status === 'Connected'
                      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35'
                      : sub.status === 'Permission required'
                        ? 'bg-amber-500/15 text-amber-400 border-amber-500/35'
                        : sub.status === 'Error'
                          ? 'bg-rose-500/15 text-rose-400 border-rose-500/35'
                          : sub.status === 'Not supported'
                            ? 'bg-slate-500/15 text-slate-400 border-slate-500/30'
                            : 'bg-slate-500/15 text-slate-300 border-white/15';

                  return (
                    <div
                      key={sub.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-mono font-semibold text-slate-900 dark:text-[#EAF0FA]">
                          {sub.label}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2] truncate">
                          {sub.detail}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-mono border ${badgeStyle}`}
                        >
                          {sub.status}
                        </span>
                        {sub.fixActionLabel && sub.fixActionKey && (
                          <button
                            type="button"
                            onClick={() => {
                              const k = sub.fixActionKey;
                              if (k === 'fix_mic') {
                                void (DeviceAutomationBridge.isNativeAndroid()
                                  ? DeviceAutomationBridge.requestPermission('microphone')
                                  : requestMicPermission()
                                ).finally(() => void runFullDiagnostics());
                              } else if (k === 'fix_overlay') {
                                void DeviceAutomationBridge.requestPermission('overlay').finally(() =>
                                  void runFullDiagnostics()
                                );
                              } else if (k === 'fix_accessibility') {
                                void DeviceAutomationBridge.requestPermission('accessibility').finally(
                                  () => void runFullDiagnostics()
                                );
                              } else if (k === 'fix_keyboard') {
                                void DeviceAutomationBridge.openInputMethodSettings();
                              } else if (k === 'fix_notifications') {
                                if (typeof window !== 'undefined' && 'Notification' in window) {
                                  void Notification.requestPermission().finally(() =>
                                    void runFullDiagnostics()
                                  );
                                } else {
                                  setActivePage('tasks');
                                }
                              } else if (k === 'connect_gmail') {
                                void connectGmail().finally(() => void runFullDiagnostics());
                              } else if (k === 'open_gmail') {
                                openGmailHub('inbox');
                              } else if (k === 'open_mobile_control') {
                                setActivePage('mobile-control');
                              } else if (k === 'open_vision') {
                                setActivePage('vision');
                              } else if (k === 'open_memory') {
                                setActivePage('memory');
                              } else if (k === 'open_userpanel') {
                                setActivePage('userpanel');
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-medium border border-[#77DDF7]/40 text-[#77DDF7] hover:bg-[#77DDF7]/10"
                          >
                            <Wrench className="w-3 h-3" />
                            <span>{sub.fixActionLabel}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-white/10 divide-y divide-slate-200 dark:divide-white/10 text-xs">
                {[
                  {
                    label: 'TWELVE DATA FEED',
                    value: marketStatusDiag
                      ? marketStatusDiag.configured
                        ? `${marketStatusDiag.feedState} (${marketStatusDiag.deliveryMode} · ${marketStatusDiag.keySource})`
                        : 'NOT CONFIGURED'
                      : 'CHECKING',
                  },
                  { label: 'DATABASE (CLOUD SQL)', value: health?.database || 'CHECKING' },
                ].map((row) => (
                  <div key={row.label} className="py-2.5 flex items-center justify-between gap-2">
                    <span className="font-mono text-slate-500 dark:text-[#8E9BB2]">{row.label}</span>
                    <span className="font-mono font-medium text-right text-emerald-600 dark:text-[#77DDF7]">
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>
              </div>
            </div>
          )}

          {tab === 'FOUNDER' && isVerifiedFounder && <FounderBrainTab />}
        </div>
      </div>
    </div>
  );
};
