import React, { useState } from 'react';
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
import { DesignLabPage } from './pages/DesignLab/DesignLabPage.tsx';
import { TaskCenter } from './pages/Tasks/TaskCenter.tsx';
import { MemoryCenter } from './pages/Memory/MemoryCenter.tsx';
import { PersonalityStudio } from './pages/PersonalityStudio/PersonalityStudio.tsx';
import { SettingsPage } from './pages/Settings/SettingsPage.tsx';
import { AdminPanel } from './pages/Admin/AdminPanel.tsx';
import { BillingDashboard } from './pages/Billing/BillingDashboard.tsx';
import { UserPanelPage } from './pages/UserPanel/UserPanelPage.tsx';
import { VoiceModeOverlay } from './pages/Voice/VoiceModeOverlay.tsx';
import { BrowserPage } from './pages/Browser/BrowserPage.tsx';
import { ScreenVisionPage } from './pages/Vision/ScreenVisionPage.tsx';
import { DeviceControlPage } from './pages/DeviceControl/DeviceControlPage.tsx';
import { MobileControlCenter } from './pages/DeviceControl/MobileControlCenter.tsx';
import { CompanionPage } from './pages/Companion/CompanionPage.tsx';
import { IslamicGuidePage } from './pages/Islamic/IslamicGuidePage.tsx';
import { BusinessBrainPage } from './pages/Business/BusinessBrainPage.tsx';
import { ToolsCenterPage } from './pages/Tools/ToolsCenterPage.tsx';
import { FaizaCore } from './components/AIOrb/FaizaCore.tsx';
import { FaizaAutomationPanel } from './components/Automation/FaizaAutomationPanel.tsx';
import { FaizaFloatingPet } from './components/FloatingCompanion/FaizaFloatingPet.tsx';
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
  Square,
  User,
  Wrench,
} from 'lucide-react';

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
  } = useFaiza();
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1280 : false
  );
  const [insightOpen, setInsightOpen] = useState(false);
  const { keyboardOpen } = useMobileKeyboardViewport();

  if (authLoading) {
    return (
      <div className="min-h-dvh h-[var(--app-height,100dvh)] bg-[#070911] text-[#EAF0FA] flex flex-col items-center justify-center gap-4 overflow-y-auto overscroll-contain">
        <FaizaCore state="ANALYZING" size="md" />
        <p className="font-mono text-xs tracking-[0.2em] text-[#77DDF7]">
          INITIALIZING FAIZA CORE...
        </p>
        {authError && <p className="text-xs text-rose-400">{authError}</p>}
      </div>
    );
  }

  if (!firebaseUser) {
    return <ActivationScreen />;
  }

  if (accountBlocked?.status === 'BANNED') {
    return (
      <div className="min-h-dvh h-[var(--app-height,100dvh)] bg-[#070911] text-[#EAF0FA] flex items-center justify-center p-6 overflow-y-auto overscroll-contain">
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

  return (
    <div
      className={`h-[var(--app-height,100dvh)] w-full flex flex-col overflow-hidden overscroll-none bg-white dark:bg-[#070911] text-slate-900 dark:text-[#EAF0FA] ${
        isBusinessModeActive || activePage === 'business' ? 'ring-1 ring-inset ring-amber-400/20' : ''
      }`}
    >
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
          {activePage === 'companion' && <CompanionPage />}
          {activePage === 'islamic' && <IslamicGuidePage />}
          {activePage === 'business' && <BusinessBrainPage />}
          {activePage === 'tools' && <ToolsCenterPage />}
          {activePage === 'browser' && <BrowserPage />}
          {activePage === 'vision' && <ScreenVisionPage />}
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
        </main>
      </div>

      {/* Mobile Floating 5-Tab Bottom Navigation Bar (hidden automatically while virtual keyboard is open) */}
      <nav
        aria-label="Mobile Navigation"
        className={`${
          keyboardOpen ? 'hidden' : 'md:hidden grid'
        } shrink-0 border-t border-white/10 bg-[#0A0D16]/95 backdrop-blur-md px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] grid-cols-5 gap-1 z-30`}
      >
        {(
          [
            {
              id: 'home',
              label: 'Home',
              icon: Home,
              active: activePage === 'hud' && !hudChatOpen,
              onClick: () => {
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
                setActivePage('hud');
                setHudChatOpen(true);
              },
            },
            {
              id: 'companion',
              label: 'Companion',
              icon: HeartHandshake,
              active: activePage === 'companion',
              onClick: () => setActivePage('companion'),
            },
            {
              id: 'tools',
              label: 'Tools',
              icon: Wrench,
              active: activePage === 'tools',
              onClick: () => setActivePage('tools'),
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
              onClick: () => setActivePage('userpanel'),
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={tab.onClick}
              className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-1 transition-colors ${
                tab.active
                  ? 'bg-[#101421] text-[#67DFFF] border border-[#67DFFF]/35'
                  : 'text-[#A2A8BC] hover:text-[#F4F6FF] border border-transparent'
              }`}
            >
              <Icon className={`w-4 h-4 ${tab.active ? 'text-[#67DFFF]' : ''}`} />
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
      <FaizaFloatingPet />
      <CommandPaletteModal />
      <QuickToolModals />
      <GmailModal />
      <PublicApisModal />
      <SessionHistoryDrawer />
      <VoiceModeOverlay />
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
