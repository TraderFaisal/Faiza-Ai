import React, { Suspense, useEffect, useState } from 'react';
import { FaizaProvider, useFaiza } from './contexts/FaizaContext.tsx';
import { Header } from './components/HUD/Header.tsx';
import { CommandPaletteModal } from './components/HUD/CommandPaletteModal.tsx';
import { QuickToolModals } from './components/HUD/QuickToolModals.tsx';
import { GmailModal } from './components/Gmail/GmailModal.tsx';
import { PublicApisModal } from './components/PublicApis/PublicApisModal.tsx';
import { SessionHistoryDrawer } from './components/HUD/SessionHistoryDrawer.tsx';
import { MediaPlayerDock } from './components/Media/MediaPlayerDock.tsx';
import { Sidebar } from './components/Sidebar/Sidebar.tsx';
import { ActivationScreen } from './components/Auth/ActivationScreen.tsx';
import { HudWorkspace } from './pages/Dashboard/HudWorkspace.tsx';
import { OpeningSplashScreen } from './components/Boot/OpeningSplashScreen.tsx';
import { FaizaAutomationPanel } from './components/Automation/FaizaAutomationPanel.tsx';
import { FaizaFloatingPet } from './components/FloatingCompanion/FaizaFloatingPet.tsx';
import { FloatingSharinganIcon } from './components/Research/FloatingSharinganIcon.tsx';
import { FloatingAutoReplyControl } from './components/AutoReply/FloatingAutoReplyControl.tsx';
import { HandyDictationOverlay } from './components/Voice/HandyDictationOverlay.tsx';
import { UltronFullscreenModal } from './components/Ultron/UltronFullscreenModal.tsx';
import { DevicePermissionsOnboardingModal } from './components/Permissions/DevicePermissionsOnboardingModal.tsx';
import { AppControlHud } from './components/AppControl/AppControlHud.tsx';
import { useMobileKeyboardViewport } from './hooks/useMobileKeyboardViewport.ts';
import {
  Camera,
  HeartHandshake,
  Home,
  MessageSquare,
  Monitor,
  OctagonAlert,
  Pause,
  Play,
  RefreshCw,
  Square,
  User,
  WifiOff,
  Wrench,
} from 'lucide-react';

/**
 * Retries transient dynamic import failures (e.g., right after a dev server restart)
 * before propagating the error to ErrorBoundary.
 */
function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
  retries = 2,
  delayMs = 500
): React.LazyExoticComponent<T> {
  return React.lazy(async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt <= retries; attempt += 1) {
      try {
        return await importer();
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        const isFetchChunkError = /Failed to fetch dynamically imported module|Loading chunk|Importing a module script failed/i.test(msg);
        if (!isFetchChunkError || attempt === retries) {
          throw err;
        }
        await new Promise((resolve) => setTimeout(resolve, delayMs * (attempt + 1)));
      }
    }
    throw lastError;
  });
}

const DesignLabPage = lazyWithRetry(() =>
  import('./pages/DesignLab/DesignLabPage.tsx').then((m) => ({ default: m.DesignLabPage }))
);
const PosterStudioPage = lazyWithRetry(() =>
  import('./pages/PosterStudio/PosterStudioPage.tsx').then((m) => ({
    default: m.PosterStudioPage,
  }))
);
const LogoStudioPage = lazyWithRetry(() =>
  import('./pages/LogoStudio/LogoStudioPage.tsx').then((m) => ({
    default: m.LogoStudioPage,
  }))
);
const VoiceStudioPage = lazyWithRetry(() =>
  import('./pages/VoiceStudio/VoiceStudioPage.tsx').then((m) => ({
    default: m.VoiceStudioPage,
  }))
);
const MotionStudioPage = lazyWithRetry(() =>
  import('./pages/MotionStudio/MotionStudioPage.tsx').then((m) => ({
    default: m.MotionStudioPage,
  }))
);
const PhotoLinkStudioPage = lazyWithRetry(() =>
  import('./pages/PhotoLinkStudio/PhotoLinkStudioPage.tsx').then((m) => ({
    default: m.PhotoLinkStudioPage,
  }))
);
const NotificationIntelligencePage = lazyWithRetry(() =>
  import('./pages/NotificationIntelligence/NotificationIntelligencePage.tsx').then((m) => ({
    default: m.NotificationIntelligencePage,
  }))
);
const NewsCardStudioPage = lazyWithRetry(() =>
  import('./pages/NewsCardStudio/NewsCardStudioPage.tsx').then((m) => ({
    default: m.NewsCardStudioPage,
  }))
);
const CaptionStudioPage = lazyWithRetry(() =>
  import('./pages/CaptionStudio/CaptionStudioPage.tsx').then((m) => ({
    default: m.CaptionStudioPage,
  }))
);
const EducationHubPage = lazyWithRetry(() =>
  import('./pages/EducationHub/EducationHubPage.tsx').then((m) => ({
    default: m.EducationHubPage,
  }))
);
const FaizaBooksPage = lazyWithRetry(() =>
  import('./pages/FaizaBooks/FaizaBooksPage.tsx').then((m) => ({
    default: m.FaizaBooksPage,
  }))
);
const TaskCenter = lazyWithRetry(() =>
  import('./pages/Tasks/TaskCenter.tsx').then((m) => ({ default: m.TaskCenter }))
);
const MemoryCenter = lazyWithRetry(() =>
  import('./pages/Memory/MemoryCenter.tsx').then((m) => ({ default: m.MemoryCenter }))
);
const PersonalityStudio = lazyWithRetry(() =>
  import('./pages/PersonalityStudio/PersonalityStudio.tsx').then((m) => ({
    default: m.PersonalityStudio,
  }))
);
const SettingsPage = lazyWithRetry(() =>
  import('./pages/Settings/SettingsPage.tsx').then((m) => ({ default: m.SettingsPage }))
);
const AdminPanel = lazyWithRetry(() =>
  import('./pages/Admin/AdminPanel.tsx').then((m) => ({ default: m.AdminPanel }))
);
const BillingDashboard = lazyWithRetry(() =>
  import('./pages/Billing/BillingDashboard.tsx').then((m) => ({ default: m.BillingDashboard }))
);
const UserPanelPage = lazyWithRetry(() =>
  import('./pages/UserPanel/UserPanelPage.tsx').then((m) => ({ default: m.UserPanelPage }))
);
const VoiceModeOverlay = lazyWithRetry(() =>
  import('./pages/Voice/VoiceModeOverlay.tsx').then((m) => ({ default: m.VoiceModeOverlay }))
);
const BrowserPage = lazyWithRetry(() =>
  import('./pages/Browser/BrowserPage.tsx').then((m) => ({ default: m.BrowserPage }))
);
const ScreenVisionPage = lazyWithRetry(() =>
  import('./pages/Vision/ScreenVisionPage.tsx').then((m) => ({ default: m.ScreenVisionPage }))
);
const DeviceControlPage = lazyWithRetry(() =>
  import('./pages/DeviceControl/DeviceControlPage.tsx').then((m) => ({
    default: m.DeviceControlPage,
  }))
);
const MobileControlCenter = lazyWithRetry(() =>
  import('./pages/DeviceControl/MobileControlCenter.tsx').then((m) => ({
    default: m.MobileControlCenter,
  }))
);
const CompanionPage = lazyWithRetry(() =>
  import('./pages/Companion/CompanionPage.tsx').then((m) => ({ default: m.CompanionPage }))
);
const IslamicGuidePage = lazyWithRetry(() =>
  import('./pages/Islamic/IslamicGuidePage.tsx').then((m) => ({ default: m.IslamicGuidePage }))
);
const BusinessBrainPage = lazyWithRetry(() =>
  import('./pages/Business/BusinessBrainPage.tsx').then((m) => ({ default: m.BusinessBrainPage }))
);
const ToolsCenterPage = lazyWithRetry(() =>
  import('./pages/Tools/ToolsCenterPage.tsx').then((m) => ({ default: m.ToolsCenterPage }))
);
const SavagePage = lazyWithRetry(() =>
  import('./pages/Savage/SavagePage.tsx').then((m) => ({ default: m.SavagePage }))
);
const NokiaGamesPage = lazyWithRetry(() =>
  import('./pages/NokiaGames/NokiaGamesPage.tsx').then((m) => ({ default: m.NokiaGamesPage }))
);
const AgentModePage = lazyWithRetry(() =>
  import('./pages/Agents/AgentModePage.tsx').then((m) => ({ default: m.AgentModePage }))
);
const AgenticModePage = lazyWithRetry(() =>
  import('./pages/Agentic/AgenticModePage.tsx').then((m) => ({ default: m.AgenticModePage }))
);
const RetroSmsStudioPage = lazyWithRetry(() =>
  import('./pages/RetroSms/RetroSmsStudioPage.tsx').then((m) => ({
    default: m.RetroSmsStudioPage,
  }))
);
const UltronModePage = lazyWithRetry(() =>
  import('./pages/Ultron/UltronModePage.tsx').then((m) => ({
    default: m.UltronModePage,
  }))
);
const DoctorModePage = lazyWithRetry(() =>
  import('./pages/Doctor/DoctorModePage.tsx').then((m) => ({
    default: m.DoctorModePage,
  }))
);
const ItachiResearchPage = lazyWithRetry(() =>
  import('./pages/Research/ItachiResearchPage.tsx').then((m) => ({
    default: m.ItachiResearchPage,
  }))
);
const SkydiveModePage = lazyWithRetry(() =>
  import('./pages/Skydive/SkydiveModePage.tsx').then((m) => ({
    default: m.SkydiveModePage,
  }))
);

const PageLoader: React.FC = () => (
  <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6 bg-[#F4F7FB] dark:bg-[#070911]">
    <div
      className="w-7 h-7 rounded-full border-2 animate-spin"
      style={{
        borderColor: 'var(--faiza-accent-soft)',
        borderTopColor: 'var(--faiza-accent)',
      }}
    />
    <span className="font-mono text-[11px] tracking-[0.16em] text-slate-500 dark:text-[#8E9BB2]">
      LOADING MODULE...
    </span>
  </div>
);

const FeaturePausedNotice: React.FC<{ title: string; onReturn: () => void }> = ({
  title,
  onReturn,
}) => (
  <div className="flex-1 flex items-center justify-center p-6 bg-white dark:bg-[#070911]">
    <div className="max-w-md w-full rounded-xl border border-amber-400/35 bg-slate-50 dark:bg-[#0C1220] p-6 space-y-3 text-center">
      <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#EAF0FA]">
        {title} Temporarily Paused
      </h2>
      <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
        This module is currently paused in Feature Management by the platform administrator.
      </p>
      <button
        type="button"
        onClick={onReturn}
        className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#17112A] border border-[#B78CFF]/40 text-[#EAF0FA] hover:border-[#77DDF7]"
      >
        Return to Assistant HUD
      </button>
    </div>
  </div>
);

const FaizaShell: React.FC = () => {
  const {
    firebaseUser,
    authLoading,
    authError,
    activePage,
    setActivePage,
    hudChatOpen,
    setHudChatOpen,
    userProfile,
    preferences,
    featureFlags,
    hapticTap,
    health,
    refreshHealth,
    jarvisState,
    accountBlocked,
    logout,
    screenShareStatus,
    pauseScreenShare,
    resumeScreenShare,
    stopScreenShare,
    captureAndAnalyzeScreen,
    isAnalyzingScreen,
    emergencyStopAll,
    callModeOpen,
    agentSession,
    stopDeviceAgent,
    confirmAgentAction,
    cancelAgentAction,
    selectAgentContact,
    retryAgentPermission,
    dismissAgentPanel,
    isBusinessModeActive,
    isSavageModeActive,
    isUltronModeActive,
    ultronSettings,
    updateUltronSettings,
    resetUltronSettings,
    ultronFullscreenOpen,
    setUltronFullscreenOpen,
    ultronSuccessActive,
    audioLevel,
    isStreaming,
    isSpeaking,
    chatError,
    continuousVoiceActive,
    liveUserTranscript,
    toggleContinuousVoice,
    stopGeneration,
    stopSpeaking,
    sendMessage,
    messages,
    appControlFeedback,
    pendingControlConfirm,
    confirmControlAction,
    cancelControlAction,
    dismissControlFeedback,
    executeAppControlCommand,
  } = useFaiza();
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1280 : false
  );
  const [insightOpen, setInsightOpen] = useState(false);
  const [browserOnline, setBrowserOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [retryingHealth, setRetryingHealth] = useState(false);
  const { keyboardOpen } = useMobileKeyboardViewport();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onOnline = () => setBrowserOnline(true);
    const onOffline = () => setBrowserOnline(false);
    const onOpenPermissionCenter = () => setActivePage('mobile-control');
    const onOpenAutoReply = () => setActivePage('mobile-control');
    const onOpenPhotoLinkStudio = () => setActivePage('photolink-studio');
    const onOpenNotificationIntelligence = () => setActivePage('notification-intelligence');
    const onOpenMotionStudio = () => setActivePage('motion-studio');
    const onOpenBooks = () => setActivePage('books');
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('faiza:open-permission-center', onOpenPermissionCenter);
    window.addEventListener('faiza:open-auto-reply', onOpenAutoReply);
    window.addEventListener('faiza:open-photolink-studio', onOpenPhotoLinkStudio);
    window.addEventListener('faiza:open-notification-intelligence', onOpenNotificationIntelligence);
    window.addEventListener('faiza:open-motion-studio', onOpenMotionStudio);
    window.addEventListener('faiza:open-books', onOpenBooks);

    // Honor direct bookstore routes & payment gateway return URLs
    const path = window.location.pathname.toLowerCase();
    const qs = new URLSearchParams(window.location.search);
    const pageParam = (qs.get('page') || '').toLowerCase();
    if (
      path.startsWith('/books') ||
      path.startsWith('/admin/books') ||
      pageParam === 'books' ||
      pageParam === 'books-library' ||
      pageParam === 'admin-books'
    ) {
      setActivePage('books');
    }

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('faiza:open-permission-center', onOpenPermissionCenter);
      window.removeEventListener('faiza:open-auto-reply', onOpenAutoReply);
      window.removeEventListener('faiza:open-photolink-studio', onOpenPhotoLinkStudio);
      window.removeEventListener('faiza:open-notification-intelligence', onOpenNotificationIntelligence);
      window.removeEventListener('faiza:open-motion-studio', onOpenMotionStudio);
      window.removeEventListener('faiza:open-books', onOpenBooks);
    };
  }, [setActivePage]);

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.innerWidth < 1440 &&
      (activePage === 'poster-studio' ||
        activePage === 'news-card-studio' ||
        activePage === 'motion-studio')
    ) {
      setSidebarOpen(false);
    }
  }, [activePage]);

  if (authLoading) {
    return <OpeningSplashScreen authError={authError} />;
  }

  if (!firebaseUser) {
    return <ActivationScreen />;
  }

  if (accountBlocked?.status === 'BANNED') {
    return (
      <div className="h-[var(--app-height,100%)] min-h-0 bg-[#070911] text-[#EAF0FA] flex items-center justify-center p-6 overflow-y-auto overscroll-contain">
        <div className="max-w-md w-full rounded-xl border border-rose-500/40 bg-[#0C1220] p-6 space-y-4">
          <h1 className="font-display text-xl font-semibold text-rose-300">Account Access Restricted</h1>
          <p className="text-sm text-[#CBD5EA] leading-relaxed">{accountBlocked.message}</p>
          <p className="text-xs text-[#8E9BB2]">
            If you believe this is an error, contact FAIZA support at faisal.sokal55@gmail.com.
          </p>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full py-2.5 rounded-lg border border-white/15 text-xs font-medium hover:border-[#77DDF7]"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const isAdminUser = Boolean(
    userProfile?.isAdmin ||
      firebaseUser?.email?.toLowerCase() === 'faisal.sokal55@gmail.com'
  );

  const activeUiDesign = preferences.uiDesign || 'sentinel';
  const isStandaloneHud =
    activePage === 'hud' &&
    (activeUiDesign === 'cinematic' || activeUiDesign === 'sentinel');

  const isConnectionIssue =
    !browserOnline ||
    jarvisState === 'OFFLINE' ||
    Boolean(health && health.database === 'ERROR');

  const mobileTabs = [
    {
      id: 'home',
      label: 'Home',
      icon: Home,
      active: activePage === 'hud' && !hudChatOpen,
      onClick: () => {
        hapticTap(8);
        setActivePage('hud');
        setHudChatOpen(false);
      },
    },
    {
      id: 'chat',
      label: 'Chat',
      icon: MessageSquare,
      active: activePage === 'hud' && hudChatOpen,
      onClick: () => {
        hapticTap(8);
        setActivePage('hud');
        setHudChatOpen(true);
      },
    },
    ...(featureFlags.companionBehaviors
      ? [
          {
            id: 'companion',
            label: 'Companion',
            icon: HeartHandshake,
            active: activePage === 'companion',
            onClick: () => {
              hapticTap(8);
              setActivePage('companion');
            },
          },
        ]
      : []),
    {
      id: 'tools',
      label: 'Tools',
      icon: Wrench,
      active: activePage === 'tools',
      onClick: () => {
        hapticTap(8);
        setActivePage('tools');
      },
    },
    {
      id: 'profile',
      label: 'Profile',
      icon: User,
      active:
        activePage === 'userpanel' ||
        activePage === 'settings' ||
        activePage === 'billing' ||
        activePage === 'admin',
      onClick: () => {
        hapticTap(8);
        setActivePage('userpanel');
      },
    },
  ];

  return (
    <div
      className={`h-[var(--app-height,100%)] min-h-0 w-full flex flex-col overflow-hidden overscroll-none bg-[#F4F7FB] dark:bg-[#070911] text-slate-900 dark:text-[#EAF0FA] ${
        isBusinessModeActive || activePage === 'business'
          ? 'ring-1 ring-inset ring-amber-400/20'
          : isSavageModeActive || activePage === 'savage'
            ? 'ring-1 ring-inset ring-fuchsia-500/25'
            : isUltronModeActive
              ? 'ring-1 ring-inset ring-red-500/35'
              : ''
      }`}
    >
      {isConnectionIssue && (
        <div className="shrink-0 z-40 px-3 sm:px-5 py-1.5 bg-amber-950/90 border-b border-amber-400/40 text-amber-100 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <WifiOff className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="truncate">
              {!browserOnline
                ? 'You appear to be offline. Waiting for internet connection...'
                : health?.database === 'ERROR'
                  ? 'Backend database health degraded. Some sync features may retry automatically.'
                  : 'FAIZA backend connection interrupted. Check your network and retry.'}
            </span>
          </div>
          <button
            type="button"
            disabled={retryingHealth}
            onClick={() => {
              setRetryingHealth(true);
              void refreshHealth().finally(() => setRetryingHealth(false));
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-400/20 hover:bg-amber-400/30 text-amber-100 font-medium shrink-0 disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${retryingHealth ? 'animate-spin' : ''}`} />
            <span>{retryingHealth ? 'Checking...' : 'Retry'}</span>
          </button>
        </div>
      )}

      {screenShareStatus !== 'OFF' && (
        <div className="shrink-0 z-40 px-3 sm:px-5 py-1.5 bg-emerald-950/95 border-b border-emerald-400/45 text-emerald-100 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full ${
                screenShareStatus === 'ACTIVE' ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
              }`}
            />
            <Monitor className="w-3.5 h-3.5 text-emerald-300" />
            <span className="font-mono font-semibold">
              SCREEN SHARING {screenShareStatus}
            </span>
            <button
              type="button"
              onClick={() => setActivePage('vision')}
              className="underline text-emerald-300 hover:text-white ml-1"
            >
              Open Inspector
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            {screenShareStatus === 'ACTIVE' && (
              <button
                type="button"
                disabled={isAnalyzingScreen}
                onClick={() => void captureAndAnalyzeScreen()}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/20 disabled:opacity-50"
              >
                <Camera className="w-3 h-3" />
                <span>{isAnalyzingScreen ? 'Analyzing...' : 'Analyze Now'}</span>
              </button>
            )}
            {screenShareStatus === 'ACTIVE' ? (
              <button
                type="button"
                onClick={() => void pauseScreenShare()}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-amber-500/20 text-amber-200 hover:bg-amber-500/30"
              >
                <Pause className="w-3 h-3" />
                <span>Pause</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void resumeScreenShare()}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30"
              >
                <Play className="w-3 h-3" />
                <span>Resume</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void stopScreenShare()}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-rose-500/25 text-rose-100 hover:bg-rose-500/40"
            >
              <Square className="w-3 h-3 fill-current" />
              <span>Stop Share</span>
            </button>
            <button
              type="button"
              onClick={() => void emergencyStopAll('Emergency Stop from Active Bar')}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-rose-600 text-white font-semibold hover:bg-rose-500"
            >
              <OctagonAlert className="w-3 h-3" />
              <span>Emergency Stop</span>
            </button>
          </div>
        </div>
      )}

      {!isStandaloneHud && (
        <Header
          onToggleSidebar={() => setSidebarOpen((v) => !v)}
          onToggleInsightPanel={() => setInsightOpen((v) => !v)}
          showInsightToggle={
            activePage === 'hud' &&
            activeUiDesign !== 'command' &&
            activeUiDesign !== 'sentinel'
          }
        />
      )}

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {!isStandaloneHud && (
          <Sidebar open={sidebarOpen} onCloseMobile={() => setSidebarOpen(false)} />
        )}

        <main className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          {activePage === 'hud' && <HudWorkspace showInsightPanel={insightOpen} />}
          <Suspense fallback={<PageLoader />}>
            {activePage === 'companion' &&
              (featureFlags.companionBehaviors ? (
                <CompanionPage />
              ) : (
                <FeaturePausedNotice
                  title="Companion Mode"
                  onReturn={() => setActivePage('hud')}
                />
              ))}
            {activePage === 'islamic' &&
              (featureFlags.islamicMode ? (
                <IslamicGuidePage />
              ) : (
                <FeaturePausedNotice
                  title="Islamic Guide"
                  onReturn={() => setActivePage('hud')}
                />
              ))}
            {activePage === 'business' &&
              (featureFlags.businessmanMode ? (
                <BusinessBrainPage />
              ) : (
                <FeaturePausedNotice
                  title="Business Brain"
                  onReturn={() => setActivePage('hud')}
                />
              ))}
            {activePage === 'savage' && <SavagePage />}
            {activePage === 'ultron' && <UltronModePage />}
            {activePage === 'doctor' && <DoctorModePage />}
            {activePage === 'research' && <ItachiResearchPage />}
            {activePage === 'skydive' && <SkydiveModePage />}
            {activePage === 'agents' && <AgentModePage />}
            {activePage === 'agentic' && <AgenticModePage />}
            {activePage === 'retro-sms' && <RetroSmsStudioPage />}
            {activePage === 'poster-studio' && <PosterStudioPage />}
            {activePage === 'news-card-studio' && <NewsCardStudioPage />}
            {activePage === 'caption-studio' && <CaptionStudioPage />}
            {activePage === 'ai-sir' && <EducationHubPage />}
            {activePage === 'books' && <FaizaBooksPage />}
            {activePage === 'logo-studio' && <LogoStudioPage />}
            {activePage === 'voice-studio' && <VoiceStudioPage />}
            {activePage === 'motion-studio' && <MotionStudioPage />}
            {activePage === 'photolink-studio' && <PhotoLinkStudioPage />}
            {activePage === 'notification-intelligence' && <NotificationIntelligencePage />}
            {activePage === 'nokia-games' && <NokiaGamesPage />}
            {activePage === 'tools' && <ToolsCenterPage />}
            {activePage === 'browser' && <BrowserPage />}
            {activePage === 'vision' &&
              (featureFlags.screenVision ? (
                <ScreenVisionPage />
              ) : (
                <FeaturePausedNotice
                  title="Screen Vision"
                  onReturn={() => setActivePage('hud')}
                />
              ))}
            {activePage === 'device' && <DeviceControlPage />}
            {activePage === 'mobile-control' && <MobileControlCenter />}
            {activePage === 'designlab' && <DesignLabPage />}
            {activePage === 'tasks' && <TaskCenter />}
            {activePage === 'memory' && <MemoryCenter />}
            {activePage === 'personality' && <PersonalityStudio />}
            {activePage === 'billing' && <BillingDashboard />}
            {activePage === 'userpanel' && <UserPanelPage />}
            {activePage === 'settings' && <SettingsPage />}
            {activePage === 'admin' && isAdminUser && <AdminPanel />}
          </Suspense>
        </main>
      </div>

      {/* Mobile Floating Bottom Navigation Bar (hidden automatically while virtual keyboard is open) */}
      <nav
        aria-label="Mobile Navigation"
        className={`${
          keyboardOpen ? 'hidden' : 'md:hidden grid'
        } shrink-0 border-t border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#0A0D16]/95 backdrop-blur-md px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] ${
          mobileTabs.length === 4 ? 'grid-cols-4' : 'grid-cols-5'
        } gap-1 z-30`}
      >
        {mobileTabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={tab.onClick}
              style={
                tab.active
                  ? {
                      backgroundColor: 'var(--faiza-accent-soft)',
                      borderColor: 'color-mix(in srgb, var(--faiza-accent) 45%, transparent)',
                      color: 'var(--faiza-accent-text)',
                    }
                  : undefined
              }
              className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-1 transition-colors border ${
                tab.active
                  ? 'font-semibold'
                  : 'text-slate-500 dark:text-[#A2A8BC] hover:text-slate-900 dark:hover:text-[#F4F6FF] border-transparent'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[11px] font-medium leading-none">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {!callModeOpen && agentSession && agentSession.state !== 'IDLE' && (
        <div
          className={`fixed ${
            keyboardOpen ? 'bottom-3' : 'bottom-[76px]'
          } md:bottom-5 inset-x-3 z-40 pointer-events-none`}
        >
          <div className="pointer-events-auto">
            <FaizaAutomationPanel
              session={agentSession}
              onStop={() => void stopDeviceAgent()}
              onDismiss={dismissAgentPanel}
              onConfirmSend={confirmAgentAction}
              onCancelConfirmation={cancelAgentAction}
              onSelectContact={selectAgentContact}
              onRetryPermission={retryAgentPermission}
            />
          </div>
        </div>
      )}

      <MediaPlayerDock />
      {featureFlags.floatingCompanion && <FaizaFloatingPet />}
      <FloatingSharinganIcon />
      <FloatingAutoReplyControl />
      <HandyDictationOverlay />
      <CommandPaletteModal />
      <QuickToolModals />
      {featureFlags.gmailIntegration && <GmailModal />}
      <PublicApisModal />
      <SessionHistoryDrawer />
      <DevicePermissionsOnboardingModal />
      <AppControlHud
        feedback={appControlFeedback}
        pendingConfirm={pendingControlConfirm}
        onDismiss={dismissControlFeedback}
        onConfirm={() => void confirmControlAction()}
        onCancelConfirm={cancelControlAction}
        onPickClarification={(cmdText) => void executeAppControlCommand(cmdText, { speakFeedback: false })}
      />
      {callModeOpen && (
        <Suspense fallback={null}>
          <VoiceModeOverlay />
        </Suspense>
      )}
      {ultronFullscreenOpen && (
        <UltronFullscreenModal
          open={ultronFullscreenOpen}
          onClose={() => setUltronFullscreenOpen(false)}
          jarvisState={jarvisState}
          audioLevel={audioLevel}
          isStreaming={isStreaming}
          isSpeaking={isSpeaking}
          hasError={Boolean(chatError)}
          successActive={ultronSuccessActive}
          continuousVoiceActive={continuousVoiceActive}
          liveUserTranscript={liveUserTranscript}
          latestReplyText={
            [...messages].reverse().find((m) => m.role === 'assistant')?.content || ''
          }
          errorText={chatError}
          animationIntensity={preferences.animationIntensity}
          settings={ultronSettings}
          onUpdateSettings={updateUltronSettings}
          onResetSettings={resetUltronSettings}
          onToggleMic={() => void toggleContinuousVoice()}
          onStopAll={() => {
            stopGeneration();
            stopSpeaking();
          }}
          onSendMessage={async (text) => {
            await sendMessage({ text });
          }}
        />
      )}
    </div>
  );
};

export default function App() {
  return (
    <FaizaProvider>
      <FaizaShell />
    </FaizaProvider>
  );
}

