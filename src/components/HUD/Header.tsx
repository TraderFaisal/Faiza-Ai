import React, { useEffect, useState } from 'react';
import { Bell, BellOff, Mail, Menu, PanelRight, PhoneCall, Shield, User } from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import type { AppPage } from '../../types/faiza.ts';

interface HeaderProps {
  onToggleSidebar: () => void;
  onToggleInsightPanel?: () => void;
  showInsightToggle?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  onToggleSidebar,
  onToggleInsightPanel,
  showInsightToggle = false,
}) => {
  const {
    firebaseUser,
    activePage,
    setActivePage,
    setCallModeOpen,
    userProfile,
    entitlement,
    unreadNotificationsCount,
    preferences,
    updatePreferences,
    openGmailHub,
    gmailConnected,
  } = useFaiza();
  const [now, setNow] = useState(() => new Date());

  const isAdminUser = Boolean(
    userProfile?.isAdmin ||
      firebaseUser?.email?.toLowerCase() === 'faisal.sokal55@gmail.com'
  );

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const navItems: Array<{ id: AppPage; label: string }> = [
    { id: 'hud', label: 'HUD' },
    { id: 'browser', label: 'Browser' },
    { id: 'vision', label: 'Vision' },
    { id: 'device', label: 'Control' },
    { id: 'designlab', label: 'Design' },
    { id: 'tasks', label: 'Tasks' },
    { id: 'memory', label: 'Memory' },
    { id: 'personality', label: 'Persona' },
    { id: 'billing', label: 'Plans' },
    { id: 'userpanel', label: 'Panel' },
    { id: 'settings', label: 'Settings' },
  ];

  if (isAdminUser) {
    navItems.push({ id: 'admin', label: 'Admin' });
  }

  return (
    <header className="h-14 shrink-0 border-b border-slate-200 dark:border-white/10 bg-white/85 dark:bg-[#070911]/90 backdrop-blur-md px-3 sm:px-5 flex items-center justify-between gap-3 sm:gap-5 z-30">
      {/* Zone 1: Brand + Drawer Trigger */}
      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label="Toggle conversations menu"
          className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-600 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-[#EAF0FA] hover:bg-slate-100 dark:hover:bg-white/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#77DDF7]"
        >
          <Menu className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            setActivePage('hud');
          }}
          className="font-display text-lg font-semibold tracking-[0.2em] text-slate-900 dark:text-[#EAF0FA] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B78CFF] rounded"
        >
          FAIZA
        </button>
      </div>

      {/* Zone 2: Clean Single-Line Navigation Links */}
      <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-3 lg:gap-4 overflow-x-auto no-scrollbar">
        {navItems.map((item) => {
          const active = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActivePage(item.id)}
              className={`relative py-1 text-xs lg:text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B78CFF] rounded ${
                active
                  ? 'text-slate-900 dark:text-[#EAF0FA]'
                  : 'text-slate-500 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-[#EAF0FA]'
              }`}
            >
              {item.label}
              {active && (
                <span className="absolute left-0 right-0 -bottom-[17px] h-[2px] bg-gradient-to-r from-[#77DDF7] via-[#B78CFF] to-[#F0A8D5]" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Clock, Quiet Toggle, Call Mode */}
      <div className="flex items-center gap-2.5 shrink-0">
        <span className="hidden xl:inline font-mono text-xs text-slate-500 dark:text-[#8E9BB2] whitespace-nowrap">
          {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </span>

        {entitlement && (
          <button
            type="button"
            onClick={() => setActivePage('billing')}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/10 text-[11px] font-mono text-[#77DDF7] hover:border-[#77DDF7]/50"
          >
            <span>{entitlement.effectivePlanCode}</span>
            {unreadNotificationsCount > 0 && (
              <span className="text-[#B78CFF]">({unreadNotificationsCount})</span>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={() => setActivePage('userpanel')}
          aria-label="Open User Panel"
          title="My User Panel"
          className={`md:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors ${
            activePage === 'userpanel'
              ? 'border-[#B78CFF] bg-[#17112A] text-[#EAF0FA]'
              : 'border-slate-200 dark:border-white/10 text-slate-500 dark:text-[#8E9BB2]'
          }`}
        >
          <User className="w-4 h-4" />
        </button>

        {isAdminUser && (
          <button
            type="button"
            onClick={() => setActivePage('admin')}
            aria-label="Open Admin Panel"
            title="Admin Panel"
            className={`md:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
              activePage === 'admin'
                ? 'border-[#B78CFF] bg-[#17112A] text-[#EAF0FA]'
                : 'border-[#77DDF7]/35 bg-[#0C1220] text-[#77DDF7]'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Admin</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => openGmailHub('compose')}
          aria-label="Open Gmail Assistant"
          title={gmailConnected ? 'Gmail Connected — Compose or Read Mail' : 'Open Gmail Assistant'}
          className={`relative inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors ${
            gmailConnected
              ? 'border-emerald-400/45 bg-emerald-500/10 text-emerald-400 hover:border-emerald-400'
              : 'border-slate-200 dark:border-white/10 text-slate-500 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-[#EAF0FA]'
          }`}
        >
          <Mail className="w-4 h-4" />
          {gmailConnected && (
            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActivePage('billing')}
          aria-label="License notifications"
          title="Notifications & License"
          className="relative inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-white/10 text-slate-500 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-[#EAF0FA]"
        >
          <Bell className="w-4 h-4" />
          {unreadNotificationsCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#B78CFF] text-[#070911] font-mono text-[10px] font-bold flex items-center justify-center">
              {unreadNotificationsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => void updatePreferences({ quietMode: !preferences.quietMode })}
          aria-label={preferences.quietMode ? 'Disable Quiet Mode' : 'Enable Quiet Mode'}
          title={preferences.quietMode ? 'Quiet Mode Active' : 'Enable Quiet Mode'}
          className={`inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors ${
            preferences.quietMode
              ? 'border-[#B78CFF]/50 bg-[#17112A] text-[#B78CFF]'
              : 'border-slate-200 dark:border-white/10 text-slate-500 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-[#EAF0FA]'
          }`}
        >
          <BellOff className="w-4 h-4" />
        </button>

        {showInsightToggle && onToggleInsightPanel && (
          <button
            type="button"
            onClick={onToggleInsightPanel}
            aria-label="Toggle system insight panel"
            className="hidden xl:inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-[#EAF0FA] hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
          >
            <PanelRight className="w-4 h-4" />
          </button>
        )}

        <button
          type="button"
          onClick={() => setCallModeOpen(true)}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#17112A] text-[#EAF0FA] border border-[#77DDF7]/45 hover:border-[#77DDF7] hover:bg-[#1E1736] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#77DDF7]"
        >
          <PhoneCall className="w-3.5 h-3.5 text-[#77DDF7]" />
          <span>Call Mode</span>
        </button>
      </div>
    </header>
  );
};
