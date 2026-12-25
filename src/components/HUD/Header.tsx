import React, { useEffect, useState } from 'react';
import { formatTime12h } from '../../utils/timeFormat.ts';
import { Bell, BellOff, Check, ChevronDown, Command, LayoutGrid, Mail, Menu, PanelRight, PhoneCall, Shield, User } from 'lucide-react';
import { getThemeColorMeta } from '../../constants/themes.ts';
import { UI_DESIGN_OPTIONS } from './hudHelpers.ts';
import { ThemeStudioPopover } from './ThemeStudioPopover.tsx';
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
    { id: 'agents', label: 'Multi-Agent Mode', hint: '8-agent autonomous AI team' },
    { id: 'retro-sms', label: 'Retro SMS Studio', hint: 'Vintage Nokia Bengali SMS maker' },
    { id: 'poster-studio', label: 'Poster Studio', hint: 'Pro Bengali & Islamic poster editor' },
    { id: 'nokia-games', label: 'Nokia Retro Arcade', hint: '9 classic games on Nokia 3310 LCD' },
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
          className="inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-lg text-slate-600 dark:text-[#A2A8BC] hover:text-slate-900 dark:hover:text-[#F4F6FF] hover:bg-slate-100 dark:hover:bg-white/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--faiza-accent)]"
        >
          <Menu className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            setActivePage('hud');
          }}
          className="inline-flex items-center gap-2 font-display text-lg font-semibold tracking-[0.2em] text-slate-900 dark:text-[#F4F6FF] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--faiza-accent)] rounded"
        >
          <img
            src="/assets/aistudio/file_00000000289c8211bafe6406d72f496c_bf21b3ee.jpg"
            alt="FAIZA AI"
            className="w-7 h-7 rounded-lg object-cover border shadow-sm"
            style={{ borderColor: 'color-mix(in srgb, var(--faiza-accent) 45%, transparent)' }}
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
                    style={
                      selected
                        ? {
                            backgroundColor: 'var(--faiza-accent-soft)',
                            borderColor: 'color-mix(in srgb, var(--faiza-accent) 45%, transparent)',
                          }
                        : undefined
                    }
                    className={`w-full text-left px-2.5 py-2 rounded-lg text-xs transition-colors flex items-center justify-between gap-2 border ${
                      selected
                        ? 'text-slate-900 dark:text-white font-medium'
                        : 'border-transparent text-slate-700 dark:text-[#CBD5EA] hover:bg-slate-100 dark:hover:bg-white/5'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-medium truncate">{item.label}</p>
                      <p className="text-[10px] opacity-65 truncate">{item.hint}</p>
                    </div>
                    {selected && (
                      <Check
                        className="w-3.5 h-3.5 shrink-0"
                        style={{ color: 'var(--faiza-accent-text)' }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </nav>

      {/* Zone 3: Clock, Quiet Toggle, Call Mode */}
      <div className="flex items-center gap-2.5 shrink-0">
        <span className="hidden xl:inline font-mono text-xs text-slate-500 dark:text-[#8E9BB2] whitespace-nowrap tabular-nums">
          {formatTime12h(now, { includeZone: true })}
        </span>

        {entitlement && (
          <button
            type="button"
            onClick={() => setActivePage('billing')}
            style={{ color: 'var(--faiza-accent-text)' }}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-[11px] font-mono hover:border-[var(--faiza-accent)] transition-colors"
          >
            <span>{entitlement.effectivePlanCode}</span>
            {unreadNotificationsCount > 0 && (
              <span style={{ color: 'var(--faiza-accent-2-text)' }}>
                ({unreadNotificationsCount})
              </span>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={() => setActivePage('userpanel')}
          aria-label="Open User Panel"
          title="My User Panel"
          style={
            activePage === 'userpanel'
              ? {
                  backgroundColor: 'var(--faiza-accent-soft)',
                  borderColor: 'var(--faiza-accent)',
                  color: 'var(--faiza-accent-text)',
                }
              : undefined
          }
          className={`md:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors ${
            activePage === 'userpanel'
              ? 'font-medium'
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
            style={
              activePage === 'admin'
                ? {
                    backgroundColor: 'var(--faiza-accent-soft)',
                    borderColor: 'var(--faiza-accent)',
                    color: 'var(--faiza-accent-text)',
                  }
                : {
                    borderColor: 'color-mix(in srgb, var(--faiza-accent) 40%, transparent)',
                    color: 'var(--faiza-accent-text)',
                  }
            }
            className="md:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border bg-white/80 dark:bg-[#0C1220] text-xs font-medium transition-colors"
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
              ? 'border-emerald-400/45 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:border-emerald-400'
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
            <span
              className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full font-mono text-[10px] font-bold flex items-center justify-center"
              style={{
                backgroundColor: activeTheme.primaryHex,
                color: activeTheme.contrastText,
              }}
            >
              {unreadNotificationsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => void updatePreferences({ quietMode: !preferences.quietMode })}
          aria-label={preferences.quietMode ? 'Disable Quiet Mode' : 'Enable Quiet Mode'}
          title={preferences.quietMode ? 'Quiet Mode Active' : 'Enable Quiet Mode'}
          style={
            preferences.quietMode
              ? {
                  backgroundColor: 'var(--faiza-accent-soft)',
                  borderColor: 'color-mix(in srgb, var(--faiza-accent) 50%, transparent)',
                  color: 'var(--faiza-accent-text)',
                }
              : undefined
          }
          className={`inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors ${
            preferences.quietMode
              ? ''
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
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-xs text-slate-600 dark:text-[#CBD5EA] hover:border-[var(--faiza-accent)] transition-colors whitespace-nowrap shrink-0"
          >
            <LayoutGrid className="w-3.5 h-3.5" style={{ color: 'var(--faiza-accent-text)' }} />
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
                  style={{ color: 'var(--faiza-accent-text)' }}
                  className="hover:underline"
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
                    style={
                      selected
                        ? {
                            backgroundColor: 'var(--faiza-accent-soft)',
                            borderColor: 'color-mix(in srgb, var(--faiza-accent) 45%, transparent)',
                          }
                        : undefined
                    }
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition-colors border ${
                      selected
                        ? 'text-slate-900 dark:text-white font-medium'
                        : 'border-transparent text-slate-700 dark:text-[#CBD5EA] hover:bg-slate-100 dark:hover:bg-white/5'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-medium truncate">{opt.name}</p>
                      <p className="text-[10px] opacity-65 truncate">{opt.tagline}</p>
                    </div>
                    {selected && (
                      <Check
                        className="w-3.5 h-3.5 shrink-0"
                        style={{ color: 'var(--faiza-accent-text)' }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <ThemeStudioPopover />

        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          aria-label="Open Command Launcher"
          title="Command Palette (Ctrl+K)"
          className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-xs text-slate-600 dark:text-[#CBD5EA] hover:border-[var(--faiza-accent)] transition-colors whitespace-nowrap shrink-0"
        >
          <Command className="w-3.5 h-3.5" style={{ color: 'var(--faiza-accent-text)' }} />
          <span className="hidden xl:inline font-mono text-[11px]">Ctrl+K</span>
        </button>

        <button
          type="button"
          onClick={() => setCallModeOpen(true)}
          style={{
            background: 'var(--faiza-accent-gradient)',
            color: activeTheme.contrastText,
            boxShadow: `0 4px 18px ${activeTheme.glowRgba}`,
          }}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2"
        >
          <PhoneCall className="w-3.5 h-3.5" />
          <span>Call Mode</span>
        </button>
      </div>
    </header>
  );
};
