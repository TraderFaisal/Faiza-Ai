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
import { FaizaCore } from './components/AIOrb/FaizaCore.tsx';
import { Camera, Monitor, OctagonAlert, Pause, Play, Square } from 'lucide-react';

const FaizaShell: React.FC = () => {
  const {
    firebaseUser,
    authLoading,
    authError,
    activePage,
    setActivePage,
    setHudChatOpen,
    setHudToolModal,
    setCallModeOpen,
    setMemoryCategoryFilter,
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
  } = useFaiza();
  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1280 : false
  );
  const [insightOpen, setInsightOpen] = useState(false);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#070911] text-[#EAF0FA] flex flex-col items-center justify-center gap-4">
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
      <div className="min-h-screen bg-[#070911] text-[#EAF0FA] flex items-center justify-center p-6">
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
    <div className="h-dvh w-full flex flex-col overflow-hidden bg-white dark:bg-[#070911] text-slate-900 dark:text-[#EAF0FA]">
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
          {activePage === 'browser' && <BrowserPage />}
          {activePage === 'vision' && <ScreenVisionPage />}
          {activePage === 'device' && <DeviceControlPage />}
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

      {/* Mobile Compact Page Switcher Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden shrink-0 border-t border-white/10 bg-[#070B17]/95 backdrop-blur-md px-1.5 py-1.5 flex items-center gap-1 overflow-x-auto text-[11px] font-medium text-[#8E9BB2]"
      >
        <button
          type="button"
          onClick={() => {
            setActivePage('hud');
            setHudChatOpen(false);
          }}
          className={`px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
            activePage === 'hud' ? 'text-[#B78CFF] bg-[#B78CFF]/15' : ''
          }`}
        >
          Home
        </button>
        <button
          type="button"
          onClick={() => setActivePage('browser')}
          className={`px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
            activePage === 'browser' ? 'text-[#77DDF7] bg-[#77DDF7]/15' : ''
          }`}
        >
          Browser
        </button>
        <button
          type="button"
          onClick={() => setActivePage('vision')}
          className={`px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
            activePage === 'vision' ? 'text-[#77DDF7] bg-[#77DDF7]/15' : ''
          }`}
        >
          Vision
        </button>
        <button
          type="button"
          onClick={() => setActivePage('device')}
          className={`px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
            activePage === 'device' ? 'text-[#B78CFF] bg-[#B78CFF]/15' : ''
          }`}
        >
          Control
        </button>
        <button
          type="button"
          onClick={() => {
            setActivePage('hud');
            setHudChatOpen(true);
          }}
          className="px-2.5 py-1.5 rounded-lg transition-colors hover:text-[#77DDF7] whitespace-nowrap shrink-0"
        >
          Chat
        </button>
        <button
          type="button"
          onClick={() => setCallModeOpen(true)}
          className="px-2.5 py-1.5 rounded-lg transition-colors text-[#77DDF7] whitespace-nowrap shrink-0"
        >
          Voice
        </button>
        <button
          type="button"
          onClick={() => {
            setMemoryCategoryFilter('ALL');
            setActivePage('memory');
          }}
          className={`px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
            activePage === 'memory' ? 'text-[#B78CFF] bg-[#B78CFF]/15' : ''
          }`}
        >
          Memory
        </button>
        <button
          type="button"
          onClick={() => setHudToolModal('tools')}
          className="px-2.5 py-1.5 rounded-lg transition-colors hover:text-[#77DDF7] whitespace-nowrap shrink-0"
        >
          Tools
        </button>
        <button
          type="button"
          onClick={() => setActivePage('tasks')}
          className={`px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
            activePage === 'tasks' ? 'text-[#B78CFF] bg-[#B78CFF]/15' : ''
          }`}
        >
          Tasks
        </button>
        <button
          type="button"
          onClick={() => setActivePage('billing')}
          className={`px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
            activePage === 'billing' ? 'text-[#B78CFF] bg-[#B78CFF]/15' : ''
          }`}
        >
          Plans
        </button>
        <button
          type="button"
          onClick={() => setActivePage('settings')}
          className={`px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
            activePage === 'settings' ? 'text-[#B78CFF] bg-[#B78CFF]/15' : ''
          }`}
        >
          Settings
        </button>
        {isAdminUser && (
          <button
            type="button"
            onClick={() => setActivePage('admin')}
            className={`px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              activePage === 'admin' ? 'text-[#77DDF7] bg-[#77DDF7]/15 font-semibold' : 'text-[#77DDF7]'
            }`}
          >
            Admin
          </button>
        )}
      </nav>

      <MediaPlayerDock />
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
