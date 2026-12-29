import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BellOff,
  BellRing,
  BookOpen,
  Brain,
  Briefcase,
  Check,
  Clapperboard,
  Command,
  Compass,
  Flame,
  Globe,
  HeartHandshake,
  LayoutTemplate,
  Link2,
  ListTodo,
  Mail,
  MessageSquare,
  MessageSquarePlus,
  MessageSquareText,
  Mic,
  Monitor,
  Moon,
  Network,
  Newspaper,
  OctagonAlert,
  Palette,
  PhoneCall,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Sparkles,
  Sun,
  Terminal,
  User,
  Wrench,
  X,
} from 'lucide-react';
import { FAIZA_THEME_COLORS, getThemeColorMeta } from '../../constants/themes.ts';
import { UI_DESIGN_OPTIONS } from './hudHelpers.ts';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { dispatchOpenHandyDictation } from '../../services/voice/handyDictation.ts';
import { parseAppControlCommand } from '../../services/appControl/commandParser.ts';
import type { AvatarVisualMode } from '../../types/faiza.ts';
import { NokiaPhoneIcon } from '../Nokia/NokiaPhoneIcon.tsx';

interface CommandItem {
  id: string;
  section:
    | 'Instant AI'
    | 'Conversations'
    | 'Navigation'
    | 'Avatar Visual'
    | 'Theme Colors'
    | 'HUD Architecture'
    | 'Quick Actions';
  label: string;
  subtitle: string;
  keywords: string;
  swatch?: [string, string];
  isActive?: boolean;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  run: () => void | Promise<void>;
}

export const CommandPaletteModal: React.FC = () => {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    setActivePage,
    activePage,
    setHudChatOpen,
    preferences,
    updatePreferences,
    avatarMode,
    setAvatarMode,
    conversations,
    selectConversation,
    sendMessage,
    searchInBrowser,
    userProfile,
    firebaseUser,
    setCallModeOpen,
    createNewConversation,
    openGmailHub,
    openPublicApisHub,
    setHudToolModal,
    emergencyStopAll,
    isBusinessModeActive,
    activateBusinessMode,
    deactivateBusinessMode,
    isSavageModeActive,
    activateSavageMode,
    deactivateSavageMode,
    openNokiaGames,
    openNokiaSection,
    executeAppControlCommand,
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

    const trimmedQuery = query.trim();
    const parsedControl = trimmedQuery
      ? parseAppControlCommand(trimmedQuery, {
          currentPage: activePage,
          currentSettingsTab: null,
          lastActiveFeatureId: null,
          lastActiveSettingId: null,
          history: [],
          historyIndex: -1,
        })
      : null;
    const instantCommands: CommandItem[] = trimmedQuery
      ? [
          ...(parsedControl?.matched && parsedControl.intent !== 'unknown'
            ? [
                {
                  id: 'instant-app-control',
                  section: 'Instant AI' as const,
                  label: `Run Command: ${parsedControl.responseText || trimmedQuery}`,
                  subtitle: `Universal App Control · ${parsedControl.intent.replace(/_/g, ' ').toUpperCase()}`,
                  keywords: `${trimmedQuery} command navigate setting`,
                  icon: Command,
                  run: closeAndRun(async () => {
                    await executeAppControlCommand(trimmedQuery, { speakFeedback: false });
                  }),
                },
              ]
            : []),
          {
            id: 'instant-ask',
            section: 'Instant AI',
            label: `Ask FAIZA: "${trimmedQuery}"`,
            subtitle: 'Send directly to FAIZA Assistant',
            keywords: trimmedQuery,
            icon: Sparkles,
            run: closeAndRun(async () => {
              setActivePage('hud');
              setHudChatOpen(true);
              await sendMessage({ text: trimmedQuery });
            }),
          },
          {
            id: 'instant-web',
            section: 'Instant AI',
            label: `Search Web: "${trimmedQuery}"`,
            subtitle: 'Open in FAIZA Inbuilt AI Browser',
            keywords: trimmedQuery,
            icon: Globe,
            run: closeAndRun(async () => {
              setActivePage('browser');
              await searchInBrowser(trimmedQuery);
            }),
          },
        ]
      : [];

    const conversationCommands: CommandItem[] = conversations.slice(0, 12).map((conv) => ({
      id: `conv-${conv.id}`,
      section: 'Conversations',
      label: conv.title || 'Untitled conversation',
      subtitle: new Date(conv.updatedAt).toLocaleDateString([], {
        month: 'short',
        day: 'numeric',
      }),
      keywords: `chat thread conversation ${conv.title}`,
      icon: MessageSquare,
      run: closeAndRun(async () => {
        await selectConversation(conv.id);
        setActivePage('hud');
        setHudChatOpen(true);
      }),
    }));

    const navCommands: CommandItem[] = [
      {
        id: 'nav-hud',
        section: 'Navigation',
        label: 'FAIZA Home HUD',
        subtitle: 'Hologram stage, voice dock & daily overview',
        keywords: 'home hud avatar voice',
        isActive: activePage === 'hud',
        icon: Command,
        run: closeAndRun(() => {
          setActivePage('hud');
          setHudChatOpen(false);
        }),
      },
      {
        id: 'nav-companion',
        section: 'Navigation',
        label: 'Companion Mode',
        subtitle: '8 personalities, mood check-ins & companion chat',
        keywords: 'companion friend chat mood personality',
        isActive: activePage === 'companion',
        icon: HeartHandshake,
        run: closeAndRun(() => setActivePage('companion')),
      },
      ...(preferences.savageModeEnabled !== false
        ? [
            {
              id: 'nav-savage',
              section: 'Navigation' as const,
              label: 'FAIZA Savage Mode',
              subtitle: 'No Mercy. Only Smart Roasts, 9 expressions & voice roast studio',
              keywords: 'savage roast mode fire comedy comeback queen expressions',
              isActive: activePage === 'savage',
              icon: Flame,
              run: closeAndRun(() => setActivePage('savage')),
            },
          ]
        : []),
      {
        id: 'nav-islamic',
        section: 'Navigation',
        label: 'FAIZA Islamic Guide',
        subtitle: 'Quran, Sahih Hadith, Duas, Salah & respectful Fiqh guidance',
        keywords: 'islamic quran hadith dua salah ramadan zakat guide',
        isActive: activePage === 'islamic',
        icon: BookOpen,
        run: closeAndRun(() => setActivePage('islamic')),
      },
      {
        id: 'nav-business',
        section: 'Navigation',
        label: 'FAIZA Business Brain & Hub',
        subtitle: 'CEO strategy, profit/ROI/break-even calculators & Businessman avatar',
        keywords: 'business brain ceo profit roi margin breakeven finance startup marketing',
        isActive: activePage === 'business',
        icon: Briefcase,
        run: closeAndRun(() => setActivePage('business')),
      },
      {
        id: 'nav-agents',
        section: 'Navigation',
        label: 'FAIZA Multi-Agent Mode',
        subtitle: '8-agent autonomous team with parallel DAG execution & verification',
        keywords: 'multi agent team orchestrator master planner research developer qa security analyst writer',
        isActive: activePage === 'agents',
        icon: Network,
        run: closeAndRun(() => setActivePage('agents')),
      },
      {
        id: 'nav-retro-sms',
        section: 'Navigation',
        label: 'FAIZA Retro SMS Studio',
        subtitle: 'Vintage curved orange Nokia Bengali SMS wallpaper editor',
        keywords: 'retro sms nokia orange bengali vintage wallpaper studio tukutuku',
        isActive: activePage === 'retro-sms',
        icon: MessageSquareText,
        run: closeAndRun(() => setActivePage('retro-sms')),
      },
      {
        id: 'nav-poster-studio',
        section: 'Navigation',
        label: 'FAIZA Poster Studio',
        subtitle: '108+ editable Bengali, Islamic & motivational poster templates',
        keywords: 'poster studio bangla islamic hadith quote motivational design editor cutout highlight export',
        isActive: activePage === 'poster-studio',
        icon: Palette,
        run: closeAndRun(() => setActivePage('poster-studio')),
      },
      {
        id: 'nav-news-card-studio',
        section: 'Navigation',
        label: 'News Card Studio Pro',
        subtitle: 'Editorial Bengali news cards across 7 categories with reference layouts',
        keywords: 'news card studio breaking news bangla editorial headline press card journalism',
        isActive: activePage === 'news-card-studio',
        icon: Newspaper,
        run: closeAndRun(() => setActivePage('news-card-studio')),
      },
      {
        id: 'nav-logo-studio',
        section: 'Navigation',
        label: 'FAIZA Mascot Logo Studio',
        subtitle: 'Original AI esports, anime & creator mascot logos with exact text overlay',
        keywords: 'logo studio mascot esports anime gaming avatar creator emblem cyberpunk logo maker',
        isActive: activePage === 'logo-studio',
        icon: Palette,
        run: closeAndRun(() => setActivePage('logo-studio')),
      },
      {
        id: 'nav-photolink-studio',
        section: 'Navigation',
        label: 'Invisible PhotoLink Studio',
        subtitle: 'Embed, decode & verify hidden URLs inside photos locally (lossless PNG)',
        keywords: 'photolink invisible link ripplink ripple signal steganography hide url decode photo reader png',
        isActive: activePage === 'photolink-studio',
        icon: Link2,
        run: closeAndRun(() => setActivePage('photolink-studio')),
      },
      {
        id: 'nav-notification-intelligence',
        section: 'Navigation',
        label: 'Notification Intelligence',
        subtitle: 'AI notification triage, smart replies, summaries & rule automation',
        keywords: 'notifications intelligence alerts smart reply summary whatsapp rules triage privacy otp',
        isActive: activePage === 'notification-intelligence',
        icon: BellRing,
        run: closeAndRun(() => setActivePage('notification-intelligence')),
      },
      {
        id: 'nav-motion-studio',
        section: 'Navigation',
        label: 'Motion Studio',
        subtitle: 'AI video editor with viral kinetic captions, motion graphics & MP4 export',
        keywords: 'motion studio video editor capcut alight captions reels tiktok shorts export ffmpeg',
        isActive: activePage === 'motion-studio',
        icon: Clapperboard,
        run: closeAndRun(() => setActivePage('motion-studio')),
      },
      {
        id: 'nav-nokia-games',
        section: 'Navigation',
        label: 'Nokia Retro Arcade',
        subtitle: 'Nokia 3310 hub with 9 classic arcade, puzzle, racing & sports games',
        keywords:
          'nokia retro arcade games snake space impact bounce tetris racing soccer pong brick breaker memory match 3310',
        isActive: activePage === 'nokia-games',
        icon: NokiaPhoneIcon,
        run: closeAndRun(() => openNokiaGames(null)),
      },
      {
        id: 'nav-arcade-companion',
        section: 'Navigation',
        label: 'Arcade · FAIZA Gaming Companion',
        subtitle: 'Live AI voice commentary, game tips & score strategy coach',
        keywords: 'gaming companion ai commentary tips coach nokia',
        icon: Sparkles,
        run: closeAndRun(() => openNokiaSection('companion')),
      },
      {
        id: 'nav-arcade-leaderboard',
        section: 'Navigation',
        label: 'Arcade · Global Leaderboard',
        subtitle: 'Weekly, Monthly & All-Time Top 100 player rankings',
        keywords: 'leaderboard global ranking weekly monthly top 100 scores nokia',
        icon: Palette,
        run: closeAndRun(() => openNokiaSection('leaderboard')),
      },
      {
        id: 'nav-arcade-multiplayer',
        section: 'Navigation',
        label: 'Arcade · Multiplayer Arena',
        subtitle: 'Real-time 1v1 Pong, Soccer, Snake & Car Racing over WebSockets',
        keywords: 'multiplayer online pvp rooms matchmaking ping pong soccer snake racing',
        icon: Shield,
        run: closeAndRun(() => openNokiaSection('multiplayer')),
      },
      {
        id: 'nav-arcade-achievements',
        section: 'Navigation',
        label: 'Arcade · Achievements Showcase',
        subtitle: '24 unlockable badges with XP, FAIZA Coins & achievement points',
        keywords: 'achievements badges trophies points rewards nokia',
        icon: ShieldCheck,
        run: closeAndRun(() => openNokiaSection('achievements')),
      },
      {
        id: 'nav-arcade-daily',
        section: 'Navigation',
        label: 'Arcade · Daily Challenges',
        subtitle: 'Rotating UTC+6 missions, daily streak & coin bonuses',
        keywords: 'daily challenges missions streak rewards coins xp',
        icon: Flame,
        run: closeAndRun(() => openNokiaSection('daily')),
      },
      {
        id: 'nav-arcade-profile',
        section: 'Navigation',
        label: 'Arcade · Unified Gaming Profile',
        subtitle: 'Player level, XP bar, rank, FAIZA Coins & win rate',
        keywords: 'gaming profile stats level xp coins rank',
        icon: User,
        run: closeAndRun(() => openNokiaSection('profile')),
      },
      {
        id: 'nav-tools',
        section: 'Navigation',
        label: 'Smart Tools Command Center',
        subtitle: 'All intelligence, productivity, vision, system & web tools',
        keywords: 'tools command center capabilities',
        isActive: activePage === 'tools',
        icon: Wrench,
        run: closeAndRun(() => setActivePage('tools')),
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
        subtitle: 'Switch 5 HUD architectures & 10 UI color themes',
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
        subtitle: 'Voice, companion, appearance, AI routing & system rules',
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

    const avatarCommands: CommandItem[] = (
      [
        { id: 'human_hologram', label: 'Arabian Genie Hologram', sub: 'Anime Genie volumetric projection' },
        { id: 'girlfriend', label: 'Cute Girlfriend Avatar', sub: 'Transparent rose avatar with 13 emotions' },
        { id: 'ai_mask', label: 'AI Mask Hologram', sub: 'Cybernetic visor stage' },
        { id: 'anime_hologram', label: 'Anime Rig Hologram', sub: 'Expressive animated avatar' },
        { id: 'ai_orb', label: 'AI Core Orb', sub: 'Luminous neural sphere' },
        { id: 'islamic', label: 'Islamic Edition Avatar', sub: 'FAIZA Islamic hologram & companion mode' },
        { id: 'businessman', label: 'Businessman CEO Avatar', sub: 'FAIZA Business Brain & executive mode' },
        ...(preferences.savageModeEnabled !== false
          ? [{ id: 'savage' as AvatarVisualMode, label: 'Savage Mode Avatar', sub: 'Cyberpunk Roast Queen hologram' }]
          : []),
      ] as Array<{ id: AvatarVisualMode; label: string; sub: string }>
    ).map((av) => ({
      id: `avatar-${av.id}`,
      section: 'Avatar Visual',
      label: `Visual: ${av.label}`,
      subtitle: av.sub,
      keywords: `avatar hologram mask orb anime genie arabian girlfriend rose cute islamic businessman ceo business ${av.label}`,
      isActive: avatarMode === av.id,
      icon: Sparkles,
      run: () => setAvatarMode(av.id),
    }));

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
      isActive: (preferences.uiDesign || 'sentinel') === opt.id,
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
        run: closeAndRun(async () => {
          await createNewConversation();
          setHudChatOpen(true);
        }),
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
        id: 'act-play-snake',
        section: 'Quick Actions',
        label: 'Play Nokia Snake Xenzia',
        subtitle: 'Launch Snake Xenzia directly on the 3310 LCD',
        keywords: 'play snake nokia retro game',
        icon: NokiaPhoneIcon,
        run: closeAndRun(() => openNokiaGames('snake')),
      },
      {
        id: 'act-play-space',
        section: 'Quick Actions',
        label: 'Play Nokia Space Impact',
        subtitle: 'Launch classic 2D pixel shooter on Nokia 3310',
        keywords: 'play space impact nokia shooter game',
        icon: NokiaPhoneIcon,
        run: closeAndRun(() => openNokiaGames('space-impact')),
      },
      {
        id: 'act-play-bounce',
        section: 'Quick Actions',
        label: 'Play Nokia Bounce',
        subtitle: 'Launch retro platform ball arcade on Nokia 3310',
        keywords: 'play bounce nokia platform game',
        icon: NokiaPhoneIcon,
        run: closeAndRun(() => openNokiaGames('bounce')),
      },
      {
        id: 'act-play-tetris',
        section: 'Quick Actions',
        label: 'Play Nokia Tetris Classic',
        subtitle: 'Launch classic falling block puzzle on Nokia 3310',
        keywords: 'play tetris classic nokia puzzle game',
        icon: NokiaPhoneIcon,
        run: closeAndRun(() => openNokiaGames('tetris')),
      },
      {
        id: 'act-play-racing',
        section: 'Quick Actions',
        label: 'Play Nokia Retro Car Racing',
        subtitle: 'Dodge traffic and hit nitro on the 4-lane LCD highway',
        keywords: 'play car racing nokia retro speed highway',
        icon: NokiaPhoneIcon,
        run: closeAndRun(() => openNokiaGames('car-racing')),
      },
      {
        id: 'act-play-soccer',
        section: 'Quick Actions',
        label: 'Play Nokia Pixel Soccer',
        subtitle: 'Top-down 2v2 football match on Nokia 3310 LCD',
        keywords: 'play pixel soccer football nokia sports game',
        icon: NokiaPhoneIcon,
        run: closeAndRun(() => openNokiaGames('pixel-soccer')),
      },
      {
        id: 'act-play-pong',
        section: 'Quick Actions',
        label: 'Play Nokia Pocket Ping Pong',
        subtitle: 'Solo vs AI or local 2-player paddle rally',
        keywords: 'play pocket ping pong table tennis nokia game',
        icon: NokiaPhoneIcon,
        run: closeAndRun(() => openNokiaGames('ping-pong')),
      },
      {
        id: 'act-play-bricks',
        section: 'Quick Actions',
        label: 'Play Nokia Brick Breaker',
        subtitle: 'Smash armored bricks and catch power-ups',
        keywords: 'play brick breaker arkanoid nokia arcade game',
        icon: NokiaPhoneIcon,
        run: closeAndRun(() => openNokiaGames('brick-breaker')),
      },
      {
        id: 'act-play-memory',
        section: 'Quick Actions',
        label: 'Play Nokia Memory Match',
        subtitle: 'Flip and match pixel icon pairs on the LCD grid',
        keywords: 'play memory match card puzzle nokia game',
        icon: NokiaPhoneIcon,
        run: closeAndRun(() => openNokiaGames('memory-match')),
      },
      {
        id: 'act-tools-drawer',
        section: 'Quick Actions',
        label: 'Open Quick Tools Drawer',
        subtitle: 'YouTube media, calculator & quick reminders',
        keywords: 'tools youtube calculator reminder',
        icon: Wrench,
        run: closeAndRun(() => setHudToolModal('tools')),
      },
      {
        id: 'act-quick-dictation',
        section: 'Quick Actions',
        label: 'Open Quick Dictation (Handy Mode)',
        subtitle: 'Shortcut dictation with Hold/Toggle mode, auto-insert & copy',
        keywords: 'dictation handy voice speech to text stt push to talk shortcut alt space',
        icon: Mic,
        run: closeAndRun(() => dispatchOpenHandyDictation({ openPanel: true })),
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
        id: 'act-business-mood',
        section: 'Quick Actions',
        label: isBusinessModeActive ? 'Deactivate Business Mood' : 'Activate Business Mood',
        subtitle: isBusinessModeActive
          ? 'Return to previous avatar & conversational mode'
          : 'Switch to CEO Business Brain & Businessman avatar',
        keywords: 'business mood ceo brain businessman finance activate exit',
        icon: Briefcase,
        run: closeAndRun(() => {
          if (isBusinessModeActive) {
            deactivateBusinessMode();
          } else {
            activateBusinessMode({ switchAvatar: true });
          }
        }),
      },
      ...(preferences.savageModeEnabled !== false
        ? [
            {
              id: 'act-savage-mood',
              section: 'Quick Actions' as const,
              label: isSavageModeActive ? 'Deactivate Savage Mode' : 'Activate Savage Mode',
              subtitle: isSavageModeActive
                ? 'Exit Savage Mode & restore previous personality'
                : 'No Mercy. Only Smart Roasts — activate Savage character & persona',
              keywords: 'savage roast fire mood activate exit comeback',
              icon: Flame,
              run: closeAndRun(() => {
                if (isSavageModeActive) {
                  deactivateSavageMode();
                } else {
                  activateSavageMode({ switchAvatar: true });
                }
              }),
            },
          ]
        : []),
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

    return [
      ...instantCommands,
      ...navCommands,
      ...avatarCommands,
      ...conversationCommands,
      ...actionCommands,
      ...designCommands,
      ...themeCommands,
    ];
  }, [
    activateBusinessMode,
    activateSavageMode,
    activePage,
    avatarMode,
    conversations,
    createNewConversation,
    deactivateBusinessMode,
    deactivateSavageMode,
    emergencyStopAll,
    firebaseUser?.email,
    isAdminUser,
    isBusinessModeActive,
    isSavageModeActive,
    openGmailHub,
    openNokiaGames,
    openNokiaSection,
    openPublicApisHub,
    preferences.accentColor,
    preferences.quietMode,
    preferences.savageModeEnabled,
    preferences.theme,
    preferences.uiDesign,
    query,
    searchInBrowser,
    selectConversation,
    sendMessage,
    setActivePage,
    setAvatarMode,
    setCallModeOpen,
    setCommandPaletteOpen,
    setHudChatOpen,
    setHudToolModal,
    updatePreferences,
    executeAppControlCommand,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.section === 'Instant AI' ||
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
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-start justify-center p-3 sm:p-4 pt-10 sm:pt-20"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0A0D16] shadow-2xl overflow-hidden flex flex-col max-h-[84dvh]"
        style={{ boxShadow: `0 24px 60px rgba(0,0,0,0.6), 0 0 32px ${activeTheme.softRgba}` }}
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-white/10">
          <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--faiza-accent-text)' }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask FAIZA, search chats, switch hologram, or run commands..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-[#F4F6FF] placeholder:text-slate-400 dark:placeholder:text-[#6F768C] focus:outline-none"
          />
          <span className="hidden sm:inline font-mono text-[11px] text-slate-400 dark:text-[#6F768C]">
            ESC
          </span>
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(false)}
            aria-label="Close command palette"
            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Instant Theme Swatch Strip */}
        <div className="px-4 py-2.5 border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070810] flex items-center justify-between gap-3">
          <span className="text-[11px] font-medium text-slate-500 dark:text-[#A2A8BC] whitespace-nowrap">
            Theme: <strong className="text-slate-900 dark:text-[#F4F6FF]">{activeTheme.name}</strong>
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
                      ? 'scale-110 border-slate-900 dark:border-white ring-2 ring-offset-2 ring-offset-slate-50 dark:ring-offset-[#070810]'
                      : 'border-black/15 dark:border-white/25 hover:scale-105'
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
            <div className="py-12 text-center text-sm text-slate-500 dark:text-[#A2A8BC]">
              No matching commands or chats for &ldquo;{query}&rdquo;.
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
                  className={`w-full min-h-[46px] px-3 py-2 rounded-xl flex items-center justify-between gap-3 text-left transition-colors ${
                    isFocused
                      ? 'bg-slate-100 dark:bg-[#101421] text-slate-900 dark:text-[#F4F6FF] border'
                      : 'text-slate-700 dark:text-[#A2A8BC] hover:bg-slate-50 dark:hover:bg-white/5 border border-transparent'
                  }`}
                  style={isFocused ? { borderColor: 'var(--faiza-accent)' } : undefined}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {item.swatch ? (
                      <span
                        className="w-7 h-7 rounded-lg border border-black/15 dark:border-white/20 shrink-0"
                        style={{
                          background: `linear-gradient(135deg, ${item.swatch[0]}, ${item.swatch[1]})`,
                        }}
                      />
                    ) : (
                      <span className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-[#101421] border border-slate-200 dark:border-white/10 flex items-center justify-center shrink-0">
                        <Icon className="w-3.5 h-3.5" style={{ color: 'var(--faiza-accent-text)' }} />
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-medium truncate text-slate-900 dark:text-[#F4F6FF]">
                        {item.label}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-[#6F768C] truncate">
                        {item.section} · {item.subtitle}
                      </p>
                    </div>
                  </div>
                  {item.isActive && (
                    <span
                      className="inline-flex items-center gap-1 text-[11px] font-mono shrink-0"
                      style={{ color: 'var(--faiza-accent-text)' }}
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
