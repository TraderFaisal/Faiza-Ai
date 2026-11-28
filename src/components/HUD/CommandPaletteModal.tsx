import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BellOff,
  Brain,
  Check,
  Command,
  Compass,
  Globe,
  LayoutTemplate,
  ListTodo,
  Mail,
  MessageSquarePlus,
  Monitor,
  Moon,
  OctagonAlert,
  Palette,
  PhoneCall,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Sun,
  Terminal,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { FAIZA_THEME_COLORS, getThemeColorMeta } from '../../constants/themes.ts';
import { UI_DESIGN_OPTIONS } from './hudHelpers.ts';
import { useFaiza } from '../../contexts/FaizaContext.tsx';

interface CommandItem {
  id: string;
  section: 'Navigation' | 'Theme Colors' | 'HUD Architecture' | 'Quick Actions';
  label: string;
  subtitle: string;
  keywords: string;
  swatch?: [string, string];
  isActive?: boolean;
  icon: React.ComponentType<{ className?: string }>;
  run: () => void | Promise<void>;
}

export const CommandPaletteModal: React.FC = () => {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    setActivePage,
    activePage,
    preferences,
    updatePreferences,
    userProfile,
    firebaseUser,
    setCallModeOpen,
    createNewConversation,
    openGmailHub,
    openPublicApisHub,
    setHudToolModal,
    emergencyStopAll,
  } = useFaiza();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const isAdminUser = Boolean(
    userProfile?.isAdmin ||
      firebaseUser?.email?.toLowerCase() === 'faisal.sokal55@gmail.com'
  );

  const activeTheme = getThemeColorMeta(preferences.accentColor);

  useEffect(() => {
    if (commandPaletteOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [commandPaletteOpen]);

  const items = useMemo<CommandItem[]>(() => {
    const closeAndRun = (fn: () => void | Promise<void>) => async () => {
      setCommandPaletteOpen(false);
      await fn();
    };

    const navCommands: CommandItem[] = [
      {
        id: 'nav-hud',
        section: 'Navigation',
        label: 'FAIZA Main HUD',
        subtitle: 'Companion stage, voice dock & conversation',
        keywords: 'home hud companion voice avatar',
        isActive: activePage === 'hud',
        icon: Command,
        run: closeAndRun(() => setActivePage('hud')),
      },
      {
        id: 'nav-browser',
        section: 'Navigation',
        label: 'Inbuilt AI Browser',
        subtitle: 'Multi-tab reader, web search & page summarizer',
        keywords: 'browser web search tabs url',
        isActive: activePage === 'browser',
        icon: Compass,
        run: closeAndRun(() => setActivePage('browser')),
      },
      {
        id: 'nav-vision',
        section: 'Navigation',
        label: 'Screen Vision & OCR',
        subtitle: 'Share screen & inspect visible apps with AI',
        keywords: 'screen share vision ocr capture',
        isActive: activePage === 'vision',
        icon: Monitor,
        run: closeAndRun(() => setActivePage('vision')),
      },
      {
        id: 'nav-device',
        section: 'Navigation',
        label: 'Device Control & Permissions',
        subtitle: 'Automation permissions & companion agent bridge',
        keywords: 'device control automation permissions',
        isActive: activePage === 'device',
        icon: Shield,
        run: closeAndRun(() => setActivePage('device')),
      },
      {
        id: 'nav-designlab',
        section: 'Navigation',
        label: 'Design & 10-Color Theme Studio',
        subtitle: 'Switch 4 HUD architectures & 10 UI color themes',
        keywords: 'design lab ui themes colors layout',
        isActive: activePage === 'designlab',
        icon: LayoutTemplate,
        run: closeAndRun(() => setActivePage('designlab')),
      },
      {
        id: 'nav-tasks',
        section: 'Navigation',
        label: 'Tasks, Notes & Reminders',
        subtitle: 'Manage daily priorities and reminders',
        keywords: 'tasks todo notes reminders',
        isActive: activePage === 'tasks',
        icon: ListTodo,
        run: closeAndRun(() => setActivePage('tasks')),
      },
      {
        id: 'nav-memory',
        section: 'Navigation',
        label: 'Memory Vault',
        subtitle: 'Inspect saved long-term memories & projects',
        keywords: 'memory vault context projects',
        isActive: activePage === 'memory',
        icon: Brain,
        run: closeAndRun(() => setActivePage('memory')),
      },
      {
        id: 'nav-personality',
        section: 'Navigation',
        label: 'Personality & Emotion Studio',
        subtitle: 'Tune warmth, humor, language & emotional depth',
        keywords: 'personality emotion voice tone warmth',
        isActive: activePage === 'personality',
        icon: Palette,
        run: closeAndRun(() => setActivePage('personality')),
      },
      {
        id: 'nav-billing',
        section: 'Navigation',
        label: 'Plans, Redeem & Billing',
        subtitle: 'Subscription tiers, licenses & payment details',
        keywords: 'plans billing payment redeem license',
        isActive: activePage === 'billing',
        icon: ShieldCheck,
        run: closeAndRun(() => setActivePage('billing')),
      },
      {
        id: 'nav-userpanel',
        section: 'Navigation',
        label: 'My User Panel',
        subtitle: 'Usage analytics, custom shortcuts & personal key',
        keywords: 'user panel shortcuts analytics api key',
        isActive: activePage === 'userpanel',
        icon: User,
        run: closeAndRun(() => setActivePage('userpanel')),
      },
      {
        id: 'nav-settings',
        section: 'Navigation',
        label: 'Settings & Preferences',
        subtitle: 'Voice, appearance, AI routing & system rules',
        keywords: 'settings preferences voice theme',
        isActive: activePage === 'settings',
        icon: Settings,
        run: closeAndRun(() => setActivePage('settings')),
      },
      ...(isAdminUser
        ? [
            {
              id: 'nav-admin',
              section: 'Navigation' as const,
              label: 'Admin Panel',
              subtitle: 'Manage API keys, users, payments & redeem codes',
              keywords: 'admin panel keys redeem payments users',
              isActive: activePage === 'admin',
              icon: Terminal,
              run: closeAndRun(() => setActivePage('admin')),
            },
          ]
        : []),
    ];

    const themeCommands: CommandItem[] = FAIZA_THEME_COLORS.map((themeItem) => ({
      id: `theme-${themeItem.id}`,
      section: 'Theme Colors',
      label: `Theme: ${themeItem.name}`,
      subtitle: themeItem.tagline,
      keywords: `theme color palette ${themeItem.id} ${themeItem.name} ${themeItem.tagline}`,
      swatch: [themeItem.primaryHex, themeItem.secondaryHex],
      isActive: preferences.accentColor === themeItem.id,
      icon: Palette,
      run: async () => {
        await updatePreferences({ accentColor: themeItem.id });
      },
    }));

    const designCommands: CommandItem[] = UI_DESIGN_OPTIONS.map((opt) => ({
      id: `hud-${opt.id}`,
      section: 'HUD Architecture',
      label: `HUD: ${opt.name}`,
      subtitle: `${opt.optionLabel} · ${opt.tagline}`,
      keywords: `hud layout architecture ${opt.id} ${opt.name} ${opt.tagline}`,
      isActive: (preferences.uiDesign || 'cinematic') === opt.id,
      icon: LayoutTemplate,
      run: closeAndRun(async () => {
        await updatePreferences({ uiDesign: opt.id });
        setActivePage('hud');
      }),
    }));

    const actionCommands: CommandItem[] = [
      {
        id: 'act-new-chat',
        section: 'Quick Actions',
        label: 'New Conversation',
        subtitle: 'Start a fresh thread with FAIZA',
        keywords: 'new chat conversation reset',
        icon: MessageSquarePlus,
        run: closeAndRun(() => createNewConversation()),
      },
      {
        id: 'act-voice-call',
        section: 'Quick Actions',
        label: 'Start Live Voice Call',
        subtitle: 'Open fullscreen hands-free voice session',
        keywords: 'voice call speak talk microphone',
        icon: PhoneCall,
        run: closeAndRun(() => setCallModeOpen(true)),
      },
      {
        id: 'act-gmail',
        section: 'Quick Actions',
        label: 'Open Gmail Assistant',
        subtitle: 'Compose, read or manage emails with AI',
        keywords: 'gmail email compose inbox mail',
        icon: Mail,
        run: closeAndRun(() => openGmailHub('compose')),
      },
      {
        id: 'act-apis',
        section: 'Quick Actions',
        label: 'Explore Public APIs',
        subtitle: 'Browse, test & integrate public APIs',
        keywords: 'public apis explorer test endpoints',
        icon: Globe,
        run: closeAndRun(() => openPublicApisHub()),
      },
      {
        id: 'act-tools',
        section: 'Quick Actions',
        label: 'Open Quick Tools Drawer',
        subtitle: 'YouTube media, calculator & quick reminders',
        keywords: 'tools youtube calculator reminder',
        icon: Wrench,
        run: closeAndRun(() => setHudToolModal('tools')),
      },
      {
        id: 'act-dark-light',
        section: 'Quick Actions',
        label: preferences.theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        subtitle: 'Toggle light and dark canvas brightness',
        keywords: 'dark light mode theme brightness',
        icon: preferences.theme === 'dark' ? Sun : Moon,
        run: () => updatePreferences({ theme: preferences.theme === 'dark' ? 'light' : 'dark' }),
      },
      {
        id: 'act-quiet',
        section: 'Quick Actions',
        label: preferences.quietMode ? 'Disable Quiet Mode' : 'Enable Quiet Mode',
        subtitle: 'Mute or unmute automatic spoken replies',
        keywords: 'quiet mute audio speech',
        icon: BellOff,
        run: () => updatePreferences({ quietMode: !preferences.quietMode }),
      },
      {
        id: 'act-estop',
        section: 'Quick Actions',
        label: 'Emergency Stop Automation',
        subtitle: 'Halt screen share and running device tasks immediately',
        keywords: 'emergency stop kill automation screen',
        icon: OctagonAlert,
        run: closeAndRun(() => emergencyStopAll('Triggered from Command Palette')),
      },
    ];

    return [...themeCommands, ...navCommands, ...designCommands, ...actionCommands];
  }, [
    activePage,
    createNewConversation,
    emergencyStopAll,
    firebaseUser?.email,
    isAdminUser,
    openGmailHub,
    openPublicApisHub,
    preferences.accentColor,
    preferences.quietMode,
    preferences.theme,
    preferences.uiDesign,
    setActivePage,
    setCallModeOpen,
    setCommandPaletteOpen,
    setHudToolModal,
    updatePreferences,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.section.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!commandPaletteOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setCommandPaletteOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0
      );
    } else if (e.key === 'Enter' && filtered[selectedIndex]) {
      e.preventDefault();
      void filtered[selectedIndex].run();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="FAIZA Command & Theme Launcher"
      onClick={() => setCommandPaletteOpen(false)}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start justify-center p-4 pt-12 sm:pt-20"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0B1020] shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
        style={{ boxShadow: `0 24px 60px rgba(0,0,0,0.55), 0 0 32px ${activeTheme.softRgba}` }}
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-white/10">
          <Search className="w-4 h-4 shrink-0" style={{ color: activeTheme.primaryHex }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages, 10 UI theme colors, HUD designs, or actions..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-[#EAF0FA] placeholder:text-slate-400 dark:placeholder:text-[#6C7A96] focus:outline-none"
          />
          <span className="hidden sm:inline font-mono text-[11px] text-slate-400 dark:text-[#6C7A96]">
            ESC
          </span>
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(false)}
            aria-label="Close command palette"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Instant 10-Theme Swatch Strip */}
        <div className="px-4 py-2.5 border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070B16] flex items-center justify-between gap-3">
          <span className="text-[11px] font-medium text-slate-500 dark:text-[#8E9BB2] whitespace-nowrap">
            Theme: <strong className="text-slate-900 dark:text-white">{activeTheme.name}</strong>
          </span>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            {FAIZA_THEME_COLORS.map((t) => {
              const selected = preferences.accentColor === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  title={`${t.name} — ${t.tagline}`}
                  aria-label={`Switch theme to ${t.name}`}
                  onClick={() => void updatePreferences({ accentColor: t.id })}
                  className={`w-6 h-6 rounded-full shrink-0 border transition-transform ${
                    selected
                      ? 'scale-110 border-white ring-2 ring-offset-2 ring-offset-[#070B16]'
                      : 'border-white/25 hover:scale-105'
                  }`}
                  style={{
                    background: `linear-gradient(135deg, ${t.primaryHex}, ${t.secondaryHex})`,
                    boxShadow: selected ? `0 0 12px ${t.glowRgba}` : undefined,
                  }}
                />
              );
            })}
          </div>
        </div>

        {/* Command List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500 dark:text-[#8E9BB2]">
              No matching commands or themes for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const isFocused = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => void item.run()}
                  className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 text-left transition-colors ${
                    isFocused
                      ? 'bg-slate-100 dark:bg-white/10 text-slate-900 dark:text-white'
                      : 'text-slate-700 dark:text-[#CBD5EA] hover:bg-slate-50 dark:hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {item.swatch ? (
                      <span
                        className="w-7 h-7 rounded-lg border border-white/20 shrink-0"
                        style={{
                          background: `linear-gradient(135deg, ${item.swatch[0]}, ${item.swatch[1]})`,
                        }}
                      />
                    ) : (
                      <span className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 flex items-center justify-center shrink-0">
                        <Icon className="w-3.5 h-3.5" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-medium truncate">{item.label}</p>
                      <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2] truncate">
                        {item.section} · {item.subtitle}
                      </p>
                    </div>
                  </div>
                  {item.isActive && (
                    <span
                      className="inline-flex items-center gap-1 text-[11px] font-mono shrink-0"
                      style={{ color: activeTheme.primaryHex }}
                    >
                      <Check className="w-3.5 h-3.5" />
                      Active
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
