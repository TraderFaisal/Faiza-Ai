import React, { useState } from 'react';
import { FaizaProvider, useFaiza } from './contexts/FaizaContext.tsx';
import { Header } from './components/HUD/Header.tsx';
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
import { FaizaCore } from './components/AIOrb/FaizaCore.tsx';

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

  const isPhotoCinematicHud =
    activePage === 'hud' && (preferences.uiDesign || 'cinematic') === 'cinematic';

  return (
    <div className="h-dvh w-full flex flex-col overflow-hidden bg-white dark:bg-[#070911] text-slate-900 dark:text-[#EAF0FA]">
      {!isPhotoCinematicHud && (
        <Header
          onToggleSidebar={() => setSidebarOpen((v) => !v)}
          onToggleInsightPanel={() => setInsightOpen((v) => !v)}
          showInsightToggle={activePage === 'hud' && preferences.uiDesign !== 'command'}
        />
      )}

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {!isPhotoCinematicHud && (
          <Sidebar open={sidebarOpen} onCloseMobile={() => setSidebarOpen(false)} />
        )}

        <main className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          {activePage === 'hud' && <HudWorkspace showInsightPanel={insightOpen} />}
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
        className="md:hidden shrink-0 border-t border-white/10 bg-[#070B17]/95 backdrop-blur-md px-1 py-1.5 flex items-center justify-around text-[11px] font-medium text-[#8E9BB2]"
      >
        <button
          type="button"
          onClick={() => {
            setActivePage('hud');
            setHudChatOpen(false);
          }}
          className={`px-2 py-1.5 rounded-lg transition-colors ${
            activePage === 'hud' ? 'text-[#B78CFF] bg-[#B78CFF]/15' : ''
          }`}
        >
          Home
        </button>
        <button
          type="button"
          onClick={() => {
            setActivePage('hud');
            setHudChatOpen(true);
          }}
          className="px-2 py-1.5 rounded-lg transition-colors hover:text-[#77DDF7]"
        >
          Chat
        </button>
        <button
          type="button"
          onClick={() => setCallModeOpen(true)}
          className="px-2 py-1.5 rounded-lg transition-colors text-[#77DDF7]"
        >
          Voice
        </button>
        <button
          type="button"
          onClick={() => {
            setMemoryCategoryFilter('ALL');
            setActivePage('memory');
          }}
          className={`px-2 py-1.5 rounded-lg transition-colors ${
            activePage === 'memory' ? 'text-[#B78CFF] bg-[#B78CFF]/15' : ''
          }`}
        >
          Memory
        </button>
        <button
          type="button"
          onClick={() => setHudToolModal('tools')}
          className="px-2 py-1.5 rounded-lg transition-colors hover:text-[#77DDF7]"
        >
          Tools
        </button>
        <button
          type="button"
          onClick={() => setActivePage('tasks')}
          className={`px-2 py-1.5 rounded-lg transition-colors ${
            activePage === 'tasks' ? 'text-[#B78CFF] bg-[#B78CFF]/15' : ''
          }`}
        >
          Tasks
        </button>
        <button
          type="button"
          onClick={() => setActivePage('billing')}
          className={`px-2 py-1.5 rounded-lg transition-colors ${
            activePage === 'billing' ? 'text-[#B78CFF] bg-[#B78CFF]/15' : ''
          }`}
        >
          Plans
        </button>
        <button
          type="button"
          onClick={() => setActivePage('settings')}
          className={`px-2 py-1.5 rounded-lg transition-colors ${
            activePage === 'settings' ? 'text-[#B78CFF] bg-[#B78CFF]/15' : ''
          }`}
        >
          Settings
        </button>
        {isAdminUser && (
          <button
            type="button"
            onClick={() => setActivePage('admin')}
            className={`px-2 py-1.5 rounded-lg transition-colors ${
              activePage === 'admin' ? 'text-[#77DDF7] bg-[#77DDF7]/15 font-semibold' : 'text-[#77DDF7]'
            }`}
          >
            Admin
          </button>
        )}
      </nav>

      <MediaPlayerDock />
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
