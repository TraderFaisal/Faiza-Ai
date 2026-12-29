import React, { useCallback, useEffect, useRef, useState } from 'react';
import { formatTime12h } from '../../utils/timeFormat.ts';
import {
  Bell,
  BellOff,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Command,
  LayoutGrid,
  Mail,
  Menu,
  PanelRight,
  PhoneCall,
  Shield,
  User,
} from 'lucide-react';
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

const HeaderClock: React.FC = React.memo(() => {
  const [visible, setVisible] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(min-width: 1536px)').matches
      : false
  );
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(min-width: 1536px)');
    const onChange = (e: MediaQueryListEvent) => setVisible(e.matches);
    setVisible(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (!visible) return;
    setNow(new Date());
    const timer = window.setInterval(() => {
      if (!document.hidden) setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [visible]);

  if (!visible) return null;
  return (
    <span className="hidden 2xl:inline font-mono text-xs text-slate-500 dark:text-[#8E9BB2] whitespace-nowrap tabular-nums">
      {formatTime12h(now, { includeZone: true })}
    </span>
  );
});
HeaderClock.displayName = 'HeaderClock';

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
  const [uiMenuOpen, setUiMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const desktopNavRef = useRef<HTMLElement | null>(null);
  const mobileNavRef = useRef<HTMLElement | null>(null);
  const moreWrapRef = useRef<HTMLDivElement | null>(null);
  const uiWrapRef = useRef<HTMLDivElement | null>(null);
  const desktopItemRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const mobileItemRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const isAdminUser = Boolean(
    userProfile?.isAdmin ||
      firebaseUser?.email?.toLowerCase() === 'faisal.sokal55@gmail.com'
  );

  const updateDesktopScrollHints = useCallback(() => {
    const el = desktopNavRef.current;
    if (!el) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateDesktopScrollHints();
    const el = desktopNavRef.current;
    if (!el) return;
    const ro = new ResizeObserver(updateDesktopScrollHints);
    ro.observe(el);
    window.addEventListener('resize', updateDesktopScrollHints);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateDesktopScrollHints);
    };
  }, [updateDesktopScrollHints, isAdminUser, preferences.savageModeEnabled]);

  useEffect(() => {
    const desktopBtn = desktopItemRefs.current[activePage];
    if (desktopBtn) {
      desktopBtn.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    }
    const mobileBtn = mobileItemRefs.current[activePage];
    if (mobileBtn) {
      mobileBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activePage]);

  useEffect(() => {
    if (!moreMenuOpen && !uiMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (moreMenuOpen && moreWrapRef.current && !moreWrapRef.current.contains(target)) {
        setMoreMenuOpen(false);
      }
      if (uiMenuOpen && uiWrapRef.current && !uiWrapRef.current.contains(target)) {
        setUiMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMoreMenuOpen(false);
        setUiMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKey);
    };
  }, [moreMenuOpen, uiMenuOpen]);

  const primaryNavItems: Array<{ id: AppPage; label: string }> = [
    { id: 'hud', label: 'HUD' },
    { id: 'companion', label: 'Companion' },
    ...(preferences.savageModeEnabled !== false ? [{ id: 'savage' as AppPage, label: 'Savage' }] : []),
    { id: 'islamic', label: 'Islamic' },
    { id: 'business', label: 'Business' },
    { id: 'poster-studio', label: 'Poster' },
    { id: 'news-card-studio', label: 'News Card' },
    { id: 'logo-studio', label: 'Logo Studio' },
    { id: 'browser', label: 'Browser' },
    { id: 'vision', label: 'Vision' },
    { id: 'tools', label: 'Tools' },
    { id: 'settings', label: 'Settings' },
  ];

  if (isAdminUser) {
    primaryNavItems.push({ id: 'admin', label: 'Admin' });
  }

  const secondaryNavItems: Array<{ id: AppPage; label: string; hint: string }> = [
    { id: 'agentic', label: 'Agentic Mode', hint: 'DeepSeek 25+ step autonomous agent' },
    { id: 'agents', label: 'Multi-Agent Mode', hint: '8-agent autonomous AI team' },
    { id: 'retro-sms', label: 'Retro SMS Studio', hint: 'Vintage Nokia Bengali SMS maker' },
    { id: 'poster-studio', label: 'Poster Studio', hint: 'Pro Bengali & Islamic poster editor' },
    { id: 'news-card-studio', label: 'News Card Studio', hint: 'Editorial Bengali news cards' },
    { id: 'logo-studio', label: 'Mascot Logo Studio', hint: 'AI esports & creator mascot logos' },
    { id: 'motion-studio', label: 'Motion Studio', hint: 'AI video editor, kinetic captions & export' },
    { id: 'photolink-studio', label: 'Invisible PhotoLink Studio', hint: 'Hide & decode URLs inside photos (PNG)' },
    { id: 'notification-intelligence', label: 'Notification Intelligence', hint: 'AI notification triage, summaries & replies' },
    { id: 'nokia-games', label: 'Nokia Retro Arcade', hint: '9 classic games on Nokia 3310 LCD' },
    { id: 'tasks', label: 'Tasks & Reminders', hint: 'Notes, to-dos & alerts' },
    { id: 'memory', label: 'Memory Vault', hint: 'Saved personal context' },
    { id: 'device', label: 'Device Control', hint: 'Android & screen bridges' },
    { id: 'mobile-control', label: 'Mobile Control Center', hint: 'App & automation center' },
    { id: 'personality', label: 'Persona Studio', hint: 'Tone, empathy & rules' },
    { id: 'designlab', label: 'Design Lab', hint: 'HUD themes & layouts' },
    { id: 'billing', label: 'Plans & License', hint: 'Subscription & keys' },
    { id: 'userpanel', label: 'User Panel', hint: 'BYOK & shortcuts' },
  ];

  const mobileStripItems: Array<{ id: AppPage; label: string }> = [
    { id: 'hud', label: 'HUD' },
    { id: 'companion', label: 'Companion' },
    ...(preferences.savageModeEnabled !== false ? [{ id: 'savage' as AppPage, label: 'Savage' }] : []),
    { id: 'islamic', label: 'Islamic' },
    { id: 'business', label: 'Business' },
    { id: 'poster-studio', label: 'Poster Studio' },
    { id: 'news-card-studio', label: 'News Card' },
    { id: 'logo-studio', label: 'Logo Studio' },
    { id: 'motion-studio', label: 'Motion Studio' },
    { id: 'photolink-studio', label: 'PhotoLink' },
    { id: 'notification-intelligence', label: 'Alerts AI' },
    { id: 'browser', label: 'Browser' },
    { id: 'vision', label: 'Vision' },
    { id: 'tools', label: 'Tools' },
    { id: 'agentic', label: 'Agentic' },
    { id: 'agents', label: 'Agents' },
    { id: 'tasks', label: 'Tasks' },
    { id: 'memory', label: 'Memory' },
    { id: 'device', label: 'Device' },
    { id: 'mobile-control', label: 'Mobile' },
    { id: 'retro-sms', label: 'Retro SMS' },
    { id: 'nokia-games', label: 'Arcade' },
    { id: 'designlab', label: 'Design Lab' },
    { id: 'billing', label: 'Plans' },
    { id: 'userpanel', label: 'Account' },
    { id: 'settings', label: 'Settings' },
    ...(isAdminUser ? [{ id: 'admin' as AppPage, label: 'Admin' }] : []),
  ];

  const isSecondaryActive = secondaryNavItems.some(
    (item) =>
      item.id === activePage && !primaryNavItems.some((primary) => primary.id === item.id)
  );

  const nudgeDesktopNav = (delta: number) => {
    desktopNavRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const renderAccentBar = (isBusinessAccent: boolean, isSavageAccent: boolean, compact = false) => (
    <span
      className={`absolute left-0 right-0 h-[2px] rounded-full ${compact ? 'bottom-0' : 'bottom-0'}`}
      style={{
        background: isBusinessAccent
          ? 'linear-gradient(90deg, #FBBF24, #10B981)'
          : isSavageAccent
            ? 'linear-gradient(90deg, #D946EF, #F43F5E)'
            : `linear-gradient(90deg, ${activeTheme.secondaryHex}, ${activeTheme.primaryHex})`,
      }}
    />
  );

  return (
    <header
      className={`shrink-0 w-full max-w-full border-b backdrop-blur-md z-30 ${
        isBusinessModeActive || activePage === 'business'
          ? 'border-amber-400/25 bg-[#07090E]/95'
          : isSavageModeActive || activePage === 'savage'
            ? 'border-fuchsia-500/30 bg-[#080410]/95'
            : 'border-slate-200 dark:border-white/10 bg-white/85 dark:bg-[#070810]/95'
      }`}
    >
      {/* Row 1: Primary Top Bar (fits cleanly from 320px phones to 4K monitors) */}
      <div className="h-14 px-2.5 sm:px-4 lg:px-5 flex items-center justify-between gap-1.5 sm:gap-3 min-w-0">
        {/* Zone 1: Brand + Drawer Trigger */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label="Toggle conversations menu"
            className="inline-flex items-center justify-center min-w-[36px] min-h-[36px] sm:min-w-[40px] sm:min-h-[40px] rounded-lg text-slate-600 dark:text-[#A2A8BC] hover:text-slate-900 dark:hover:text-[#F4F6FF] hover:bg-slate-100 dark:hover:bg-white/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--faiza-accent)]"
          >
            <Menu className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setActivePage('hud')}
            className="inline-flex items-center gap-1.5 sm:gap-2 font-display text-base sm:text-lg font-semibold tracking-[0.14em] sm:tracking-[0.2em] text-slate-900 dark:text-[#F4F6FF] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--faiza-accent)] rounded"
          >
            <img
              src="/assets/aistudio/file_00000000289c8211bafe6406d72f496c_bf21b3ee.jpg"
              alt="FAIZA AI"
              className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg object-cover border shadow-sm"
              style={{ borderColor: 'color-mix(in srgb, var(--faiza-accent) 45%, transparent)' }}
            />
            <span>FAIZA</span>
          </button>
        </div>

        {/* Zone 2: Scrollable & Swipeable Desktop/Tablet Navigation + Unclipped More Popover */}
        <div className="hidden md:flex flex-1 min-w-0 items-center gap-1 px-1">
          {canScrollLeft && (
            <button
              type="button"
              onClick={() => nudgeDesktopNav(-180)}
              aria-label="Scroll menu left"
              className="shrink-0 inline-flex items-center justify-center w-6 h-6 rounded-md text-slate-500 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          )}

          <nav
            ref={desktopNavRef}
            onScroll={updateDesktopScrollHints}
            aria-label="Primary Navigation"
            className="flex-1 min-w-0 flex items-center gap-3 lg:gap-4 overflow-x-auto overflow-y-hidden no-scrollbar scroll-smooth snap-x touch-pan-x overscroll-x-contain py-1"
            style={{ WebkitOverflowScrolling: 'touch' }}
          >
            {primaryNavItems.map((item) => {
              const active = activePage === item.id;
              const isBusinessAccent = item.id === 'business' && (active || isBusinessModeActive);
              const isSavageAccent = item.id === 'savage' && (active || isSavageModeActive);
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    desktopItemRefs.current[item.id] = el;
                  }}
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    setActivePage(item.id);
                  }}
                  className={`relative snap-start py-2 text-xs lg:text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B78CFF] rounded ${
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
                  {active && renderAccentBar(isBusinessAccent, isSavageAccent)}
                </button>
              );
            })}
          </nav>

          {canScrollRight && (
            <button
              type="button"
              onClick={() => nudgeDesktopNav(180)}
              aria-label="Scroll menu right"
              className="shrink-0 inline-flex items-center justify-center w-6 h-6 rounded-md text-slate-500 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}

          {/* More dropdown lives outside overflow-x-auto nav so it is never clipped */}
          <div ref={moreWrapRef} className="relative shrink-0 pl-1">
            <button
              type="button"
              onClick={() => {
                setUiMenuOpen(false);
                setMoreMenuOpen((v) => !v);
              }}
              className={`relative inline-flex items-center gap-1 py-2 px-1.5 text-xs lg:text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors rounded ${
                isSecondaryActive
                  ? 'text-slate-900 dark:text-[#EAF0FA]'
                  : 'text-slate-500 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-[#EAF0FA]'
              }`}
            >
              <span>More</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${moreMenuOpen ? 'rotate-180' : ''}`} />
              {isSecondaryActive && renderAccentBar(false, false)}
            </button>

            {moreMenuOpen && (
              <div className="absolute right-0 mt-2 w-60 max-h-[70dvh] overflow-y-auto overscroll-y-contain rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F1A] shadow-2xl p-1.5 z-50 space-y-0.5">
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
        </div>

        {/* Zone 3: Actions (compact on phones so 320px viewports never overflow) */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <HeaderClock />

          {entitlement && (
            <button
              type="button"
              onClick={() => setActivePage('billing')}
              style={{ color: 'var(--faiza-accent-text)' }}
              className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-[11px] font-mono hover:border-[var(--faiza-accent)] transition-colors whitespace-nowrap"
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
            className={`hidden sm:inline-flex md:hidden items-center justify-center w-9 h-9 rounded-lg border transition-colors ${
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
              className="hidden sm:inline-flex md:hidden items-center gap-1 px-2 py-1.5 rounded-lg border bg-white/80 dark:bg-[#0C1220] text-xs font-medium transition-colors"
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
            className={`relative inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-lg border transition-colors shrink-0 ${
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
            className="relative inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-lg border border-slate-200 dark:border-white/10 text-slate-500 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-[#EAF0FA] shrink-0"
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
            className={`hidden sm:inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors shrink-0 ${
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
              className="hidden xl:inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-[#EAF0FA] hover:bg-slate-100 dark:hover:bg-white/5 transition-colors shrink-0"
            >
              <PanelRight className="w-4 h-4" />
            </button>
          )}

          <div ref={uiWrapRef} className="relative hidden sm:block shrink-0">
            <button
              type="button"
              onClick={() => {
                setMoreMenuOpen(false);
                setUiMenuOpen((v) => !v);
              }}
              aria-label="Switch UI Layout"
              title="Switch HUD Interface Layout"
              className="inline-flex items-center gap-1.5 px-2.5 h-9 rounded-lg border border-slate-200 dark:border-white/10 text-xs text-slate-600 dark:text-[#CBD5EA] hover:border-[var(--faiza-accent)] transition-colors whitespace-nowrap shrink-0"
            >
              <LayoutGrid className="w-3.5 h-3.5" style={{ color: 'var(--faiza-accent-text)' }} />
              <span className="hidden lg:inline font-mono text-[11px]">UI</span>
            </button>
            {uiMenuOpen && (
              <div className="absolute right-0 mt-2 w-60 max-h-[70dvh] overflow-y-auto overscroll-y-contain rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B0F1A] shadow-2xl p-1.5 z-50 space-y-1">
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
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 h-9 rounded-lg border border-slate-200 dark:border-white/10 text-xs text-slate-600 dark:text-[#CBD5EA] hover:border-[var(--faiza-accent)] transition-colors whitespace-nowrap shrink-0"
          >
            <Command className="w-3.5 h-3.5" style={{ color: 'var(--faiza-accent-text)' }} />
            <span className="hidden xl:inline font-mono text-[11px]">Ctrl+K</span>
          </button>

          <button
            type="button"
            onClick={() => setCallModeOpen(true)}
            aria-label="Open Call Mode"
            title="Call Mode"
            style={{
              background: 'var(--faiza-accent-gradient)',
              color: activeTheme.contrastText,
              boxShadow: `0 4px 18px ${activeTheme.glowRgba}`,
            }}
            className="inline-flex items-center justify-center gap-1.5 w-8 h-8 sm:w-auto sm:h-9 sm:px-3.5 rounded-lg text-xs font-semibold hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2"
          >
            <PhoneCall className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Call Mode</span>
          </button>
        </div>
      </div>

      {/* Row 2: Mobile & Small-Tablet Scrollable / Swipeable Menu Strip */}
      <nav
        ref={mobileNavRef}
        aria-label="Mobile Navigation"
        className="md:hidden h-10 px-2.5 border-t border-slate-200/70 dark:border-white/10 flex items-center gap-1 overflow-x-auto overflow-y-hidden no-scrollbar scroll-smooth snap-x touch-pan-x overscroll-x-contain"
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        {mobileStripItems.map((item) => {
          const active = activePage === item.id;
          const isBusinessAccent = item.id === 'business' && (active || isBusinessModeActive);
          const isSavageAccent = item.id === 'savage' && (active || isSavageModeActive);
          return (
            <button
              key={item.id}
              ref={(el) => {
                mobileItemRefs.current[item.id] = el;
              }}
              type="button"
              onClick={() => setActivePage(item.id)}
              className={`relative snap-start h-full inline-flex items-center px-2.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? isBusinessAccent
                    ? 'text-amber-300'
                    : isSavageAccent
                      ? 'text-fuchsia-300'
                      : 'text-slate-900 dark:text-[#EAF0FA]'
                  : isBusinessAccent
                    ? 'text-amber-300/85'
                    : isSavageAccent
                      ? 'text-fuchsia-300/85'
                      : 'text-slate-500 dark:text-[#8E9BB2]'
              }`}
            >
              {item.label}
              {active && renderAccentBar(isBusinessAccent, isSavageAccent, true)}
            </button>
          );
        })}
      </nav>
    </header>
  );
};
