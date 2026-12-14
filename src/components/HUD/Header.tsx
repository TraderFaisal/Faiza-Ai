import React, { useEffect, useState } from 'react';
import { Bell, BellOff, Check, ChevronDown, Command, LayoutGrid, Mail, Menu, PanelRight, PhoneCall, Shield, User } from 'lucide-react';
import { getThemeColorMeta } from '../../constants/themes.ts';
import { UI_DESIGN_OPTIONS } from './hudHelpers.ts';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import type { AppPage, UiDesignId } from '../../types/faiza.ts';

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
    setCommandPaletteOpen,
    isBusinessModeActive,
    isSavageModeActive,
  } = useFaiza();
  const activeTheme = getThemeColorMeta(preferences.accentColor);
  const [now, setNow] = useState(() => new Date());
  const [uiMenuOpen, setUiMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);

  const isAdminUser = Boolean(
    userProfile?.isAdmin ||
      firebaseUser?.email?.toLowerCase() === 'faisal.sokal55@gmail.com'
  );

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const primaryNavItems: Array<{ id: AppPage; label: string }> = [
    { id: 'hud', label: 'HUD' },
    { id: 'companion', label: 'Companion' },
    ...(preferences.savageModeEnabled !== false ? [{ id: 'savage' as AppPage, label: 'Savage' }] : []),
    { id: 'islamic', label: 'Islamic' },
    { id: 'business', label: 'Business' },
    { id: 'browser', label: 'Browser' },
    { id: 'vision', label: 'Vision' },
    { id: 'tools', label: 'Tools' },
    { id: 'settings', label: 'Settings' },
  ];

  if (isAdminUser) {
    primaryNavItems.push({ id: 'admin', label: 'Admin' });
  }

  const secondaryNavItems: Array<{ id: AppPage; label: string; hint: string }> = [
    { id: 'tasks', label: 'Tasks & Reminders', hint: 'Notes, to-dos & alerts' },
    { id: 'memory', label: 'Memory Vault', hint: 'Saved personal context' },
    { id: 'device', label: 'Device Control', hint: 'Android & screen bridges' },
    { id: 'personality', label: 'Persona Studio', hint: 'Tone, empathy & rules' },
    { id: 'designlab', label: 'Design Lab', hint: 'HUD themes & layouts' },
    { id: 'billing', label: 'Plans & License', hint: 'Subscription & keys' },
    { id: 'userpanel', label: 'User Panel', hint: 'BYOK & shortcuts' },
  ];

  const isSecondaryActive = secondaryNavItems.some((item) => item.id === activePage);

  return (
    <header
      className={`h-14 shrink-0 border-b backdrop-blur-md px-3 sm:px-5 flex items-center justify-between gap-2 sm:gap-4 z-30 ${
        isBusinessModeActive || activePage === 'business'
          ? 'border-amber-400/25 bg-[#07090E]/95'
          : isSavageModeActive || activePage === 'savage'
            ? 'border-fuchsia-500/30 bg-[#080410]/95'
            : 'border-slate-200 dark:border-white/10 bg-white/85 dark:bg-[#070810]/95'
      }`}
    >
      {/* Zone 1: Brand + Drawer Trigger */}
      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label="Toggle conversations menu"
          className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-lg text-slate-600 dark:text-[#A2A8BC] hover:text-slate-900 dark:hover:text-[#F4F6FF] hover:bg-slate-100 dark:hover:bg-white/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#67DFFF]"
        >
          <Menu className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            setActivePage('hud');
          }}
          className="inline-flex items-center gap-2 font-display text-lg font-semibold tracking-[0.2em] text-slate-900 dark:text-[#F4F6FF] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9870FF] rounded"
        >
          <img
            src="/assets/aistudio/file_00000000289c8211bafe6406d72f496c_bf21b3ee.png"
            alt="FAIZA AI"
            className="w-7 h-7 rounded-lg object-cover border border-[#B78CFF]/40 shadow-sm"
          />
          <span>FAIZA</span>
        </button>
      </div>

      {/* Zone 2: Clean Single-Line Navigation Links + More Popover */}
      <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-3.5 lg:gap-5">
        {primaryNavItems.map((item) => {
          const active = activePage === item.id;
          const isBusinessAccent = item.id === 'business' && (active || isBusinessModeActive);
          const isSavageAccent = item.id === 'savage' && (active || isSavageModeActive);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMoreMenuOpen(false);
                setActivePage(item.id);
              }}
              className={`relative py-1 text-xs lg:text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B78CFF] rounded ${
                active
                  ? isBusinessAccent
                    ? 'text-amber-300'
                    : isSavageAccent
                      ? 'text-fuchsia-300'
                      : 'text-slate-900 dark:text-[#EAF0FA]'
                  : isBusinessAccent
                    ? 'text-amber-300/90 hover:text-amber-200'
                    : isSavageAccent
                      ? 'text-fuchsia-300/90 hover:text-rose-200'
                      : 'text-slate-500 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-[#EAF0FA]'
              }`}
            >
              {item.label}
              {active && (
                <span
                  className="absolute left-0 right-0 -bottom-[17px] h-[2px]"
                  style={{
                    background: isBusinessAccent
                      ? 'linear-gradient(90deg, #FBBF24, #10B981)'
                      : isSavageAccent
                        ? 'linear-gradient(90deg, #D946EF, #F43F5E)'
                        : `linear-gradient(90deg, ${activeTheme.secondaryHex}, ${activeTheme.primaryHex})`,
                  }}
                />
              )}
            </button>
          );
        })}

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setUiMenuOpen(false);
              setMoreMenuOpen((v) => !v);
            }}
            className={`relative inline-flex items-center gap-1 py-1 text-xs lg:text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors rounded ${
              isSecondaryActive
                ? 'text-slate-900 dark:text-[#EAF0FA]'
                : 'text-slate-500 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-[#EAF0FA]'
            }`}
          >
            <span>More</span>
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${moreMenuOpen ? 'rotate-180' : ''}`} />
            {isSecondaryActive && (
              <span
                className="absolute left-0 right-0 -bottom-[17px] h-[2px]"
                style={{
                  background: `linear-gradient(90deg, ${activeTheme.secondaryHex}, ${activeTheme.primaryHex})`,
                }}
              />
            )}
          </button>

          {moreMenuOpen && (
            <div className="absolute left-0 mt-3 w-56 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F1A] shadow-2xl p-1.5 z-50 space-y-0.5">
              {secondaryNavItems.map((item) => {
                const selected = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      setActivePage(item.id);
                    }}
                    className={`w-full text-left px-2.5 py-2 rounded-lg text-xs transition-colors flex items-center justify-between gap-2 ${
                      selected
                        ? 'bg-[#17112A] text-white border border-[#77DDF7]/40'
                        : 'text-slate-700 dark:text-[#CBD5EA] hover:bg-slate-100 dark:hover:bg-white/5'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-medium truncate">{item.label}</p>
                      <p className="text-[10px] opacity-65 truncate">{item.hint}</p>
                    </div>
                    {selected && <Check className="w-3.5 h-3.5 text-[#77DDF7] shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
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

        <div className="relative">
          <button
            type="button"
            onClick={() => setUiMenuOpen((v) => !v)}
            aria-label="Switch UI Layout"
            title="Switch HUD Interface Layout"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-xs text-slate-600 dark:text-[#CBD5EA] hover:border-slate-300 dark:hover:border-white/25 transition-colors whitespace-nowrap shrink-0"
          >
            <LayoutGrid className="w-3.5 h-3.5" style={{ color: activeTheme.primaryHex }} />
            <span className="hidden lg:inline font-mono text-[11px]">UI</span>
          </button>
          {uiMenuOpen && (
            <div className="absolute right-0 mt-2 w-60 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F1A] shadow-2xl p-1.5 z-50 space-y-1">
              <div className="px-2.5 py-1 text-[10px] font-mono tracking-wider text-slate-400 dark:text-[#8E9BB2] flex items-center justify-between">
                <span>CHOOSE UI LAYOUT</span>
                <button
                  type="button"
                  onClick={() => {
                    setUiMenuOpen(false);
                    setActivePage('designlab');
                  }}
                  className="text-[#77DDF7] hover:underline"
                >
                  Design Lab
                </button>
              </div>
              {UI_DESIGN_OPTIONS.map((opt) => {
                const selected = (preferences.uiDesign || 'sentinel') === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setUiMenuOpen(false);
                      void updatePreferences({ uiDesign: opt.id as UiDesignId });
                      setActivePage('hud');
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition-colors ${
                      selected
                        ? 'bg-[#17112A] text-white border border-[#77DDF7]/40'
                        : 'text-slate-700 dark:text-[#CBD5EA] hover:bg-slate-100 dark:hover:bg-white/5'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-medium truncate">{opt.name}</p>
                      <p className="text-[10px] opacity-65 truncate">{opt.tagline}</p>
                    </div>
                    {selected && <Check className="w-3.5 h-3.5 text-[#77DDF7] shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          aria-label="Open Command & Theme Launcher"
          title="Command & 10-Theme Switcher (Ctrl+K)"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-xs text-slate-600 dark:text-[#CBD5EA] hover:border-slate-300 dark:hover:border-white/25 transition-colors whitespace-nowrap shrink-0"
        >
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{
              background: `linear-gradient(135deg, ${activeTheme.primaryHex}, ${activeTheme.secondaryHex})`,
            }}
          />
          <Command className="w-3.5 h-3.5 hidden sm:inline" />
          <span className="hidden xl:inline font-mono text-[11px]">Ctrl+K</span>
        </button>

        <button
          type="button"
          onClick={() => setCallModeOpen(true)}
          style={{ borderColor: `${activeTheme.primaryHex}66` }}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#17112A] text-[#EAF0FA] border hover:bg-[#1E1736] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2"
        >
          <PhoneCall className="w-3.5 h-3.5" style={{ color: activeTheme.primaryHex }} />
          <span>Call Mode</span>
        </button>
      </div>
    </header>
  );
};
