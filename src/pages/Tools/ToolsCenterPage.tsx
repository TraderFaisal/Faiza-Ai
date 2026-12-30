import React, { useMemo, useState } from 'react';
import {
  AudioLines,
  BookOpen,
  Brain,
  Briefcase,
  Calculator,
  Camera,
  CandlestickChart,
  CheckSquare,
  CloudSun,
  Compass,
  Cpu,
  FileText,
  Globe,
  HardDrive,
  HeartHandshake,
  Loader2,
  Mail,
  Mic,
  Monitor,
  Play,
  Quote,
  Search,
  Shield,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { apiClient } from '../../services/apiClient.ts';
import { dispatchOpenHandyDictation } from '../../services/voice/handyDictation.ts';
import { NokiaPhoneIcon } from '../../components/Nokia/NokiaPhoneIcon.tsx';

type ToolCategory =
  | 'ALL'
  | 'INTELLIGENCE'
  | 'PRODUCTIVITY'
  | 'VISION'
  | 'SYSTEM'
  | 'WEB'
  | 'CREATION';

interface CommandToolItem {
  id: string;
  category: Exclude<ToolCategory, 'ALL'>;
  name: string;
  description: string;
  statusLabel: string;
  statusTone: 'cyan' | 'violet' | 'muted' | 'warn';
  actionLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  onExecute: () => Promise<void> | void;
}

const CATEGORY_TABS: Array<{ id: ToolCategory; label: string }> = [
  { id: 'ALL', label: 'All Tools' },
  { id: 'INTELLIGENCE', label: 'Intelligence' },
  { id: 'PRODUCTIVITY', label: 'Productivity' },
  { id: 'VISION', label: 'Vision' },
  { id: 'SYSTEM', label: 'System' },
  { id: 'WEB', label: 'Web' },
  { id: 'CREATION', label: 'Creation' },
];

export const ToolsCenterPage: React.FC = () => {
  const {
    health,
    memories,
    assistantItems,
    gmailConnected,
    screenShareStatus,
    deviceConnections,
    browserTabs,
    setActivePage,
    setHudChatOpen,
    setHudToolModal,
    setCallModeOpen,
    openGmailHub,
    openPublicApisHub,
    openSettingsTab,
    sendMessage,
    searchInBrowser,
    startScreenShare,
    startCameraVision,
    setScreenVisionMode,
  } = useFaiza();

  const [category, setCategory] = useState<ToolCategory>('ALL');
  const [searchText, setSearchText] = useState('');
  const [quickWebQuery, setQuickWebQuery] = useState('');
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [toolError, setToolError] = useState<string | null>(null);
  const [toolNotice, setToolNotice] = useState<string | null>(null);

  const pendingTasksCount = assistantItems.filter((i) => !i.completed).length;
  const onlineAgents = deviceConnections.filter((d) => d.status === 'ONLINE').length;

  const runTool = async (id: string, action: () => Promise<void> | void) => {
    setToolError(null);
    setToolNotice(null);
    setLoadingId(id);
    try {
      await action();
    } catch (err) {
      setToolError(err instanceof Error ? err.message : 'Unable to run that tool right now.');
    } finally {
      setLoadingId(null);
    }
  };

  const tools = useMemo<CommandToolItem[]>(
    () => [
      {
        id: 'intel-briefing',
        category: 'INTELLIGENCE',
        name: 'Daily Intelligent Briefing',
        description: 'Synthesize your active reminders, goals, and recent threads into a focused plan.',
        statusLabel: health?.geminiApi === 'CONNECTED' ? 'Ready' : 'Offline',
        statusTone: health?.geminiApi === 'CONNECTED' ? 'cyan' : 'warn',
        actionLabel: 'Generate Briefing',
        icon: Sparkles,
        onExecute: async () => {
          setActivePage('hud');
          setHudChatOpen(true);
          await sendMessage({
            text: 'Give me a concise, practical daily briefing based on my active tasks, memories, and current priorities.',
          });
        },
      },
      {
        id: 'intel-memory',
        category: 'INTELLIGENCE',
        name: 'Memory Vault & Knowledge',
        description: 'Inspect, search, edit, or clean long-term personal facts FAIZA remembers.',
        statusLabel: `${memories.length} Saved`,
        statusTone: 'violet',
        actionLabel: 'Open Memory',
        icon: Brain,
        onExecute: () => setActivePage('memory'),
      },
      {
        id: 'intel-companion',
        category: 'INTELLIGENCE',
        name: 'FAIZA Companion Studio',
        description: 'Switch between 8 companion personalities, mood check-ins, and voice calls.',
        statusLabel: '8 Modes',
        statusTone: 'violet',
        actionLabel: 'Open Companion',
        icon: HeartHandshake,
        onExecute: () => setActivePage('companion'),
      },
      {
        id: 'intel-islamic',
        category: 'INTELLIGENCE',
        name: 'FAIZA Islamic Guide',
        description: 'Authentic Quran, Sahih Hadith, Duas, Salah & respectful Fiqh learning in Bengali & English.',
        statusLabel: '4 Madhhabs',
        statusTone: 'cyan',
        actionLabel: 'Open Guide',
        icon: BookOpen,
        onExecute: () => setActivePage('islamic'),
      },
      {
        id: 'intel-business',
        category: 'INTELLIGENCE',
        name: 'FAIZA Business Brain & Calculators',
        description: 'CEO strategy, margin/ROI/break-even calculators, expense tracking, and Businessman mode.',
        statusLabel: 'Executive',
        statusTone: 'cyan',
        actionLabel: 'Open Business Hub',
        icon: Briefcase,
        onExecute: () => setActivePage('business'),
      },
      {
        id: 'intel-voice',
        category: 'INTELLIGENCE',
        name: 'Hands-Free Live Voice Call',
        description: 'Real-time spoken conversation with barge-in interruption and captions.',
        statusLabel: health?.voiceEngine || 'Ready',
        statusTone: 'cyan',
        actionLabel: 'Start Voice Call',
        icon: AudioLines,
        onExecute: () => setCallModeOpen(true),
      },
      {
        id: 'intel-quick-dictation',
        category: 'INTELLIGENCE',
        name: 'Quick Dictation (Handy Mode)',
        description:
          'Press Alt+Space (or Hold to Talk on mobile) to transcribe Bangla, Banglish, or English and auto-insert or copy to clipboard.',
        statusLabel: 'Hold / Toggle',
        statusTone: 'cyan',
        actionLabel: 'Open Dictation Studio',
        icon: Mic,
        onExecute: () => dispatchOpenHandyDictation({ openPanel: true }),
      },
      {
        id: 'prod-tasks',
        category: 'PRODUCTIVITY',
        name: 'Tasks, Notes & Reminders',
        description: 'Track deadlines, reminders, and quick personal notes saved to PostgreSQL.',
        statusLabel: `${pendingTasksCount} Pending`,
        statusTone: pendingTasksCount > 0 ? 'cyan' : 'muted',
        actionLabel: 'Manage Tasks',
        icon: CheckSquare,
        onExecute: () => setActivePage('tasks'),
      },
      {
        id: 'prod-gmail',
        category: 'PRODUCTIVITY',
        name: 'Gmail Assistant',
        description: 'Read inbox threads and draft emails with explicit user confirmation before send.',
        statusLabel: gmailConnected ? 'Connected' : 'Sign-in Needed',
        statusTone: gmailConnected ? 'cyan' : 'muted',
        actionLabel: gmailConnected ? 'Open Inbox' : 'Connect Gmail',
        icon: Mail,
        onExecute: () => openGmailHub('inbox'),
      },
      {
        id: 'prod-reminder',
        category: 'PRODUCTIVITY',
        name: 'Quick Reminder & Timer',
        description: 'Set an instant reminder or timed follow-up without leaving your flow.',
        statusLabel: 'Instant',
        statusTone: 'violet',
        actionLabel: 'Add Reminder',
        icon: Wrench,
        onExecute: () => setHudToolModal('reminder'),
      },
      {
        id: 'prod-calc',
        category: 'PRODUCTIVITY',
        name: 'Precision Calculator',
        description: 'Evaluate expressions, unit math, percentages, and quick estimates.',
        statusLabel: 'Local Tool',
        statusTone: 'muted',
        actionLabel: 'Open Calculator',
        icon: Calculator,
        onExecute: () => setHudToolModal('calculator'),
      },
      {
        id: 'vision-screen',
        category: 'VISION',
        name: 'Live Screen Vision',
        description: 'Share your screen or Android display so FAIZA can read errors and UI context.',
        statusLabel: screenShareStatus === 'OFF' ? 'Standby' : screenShareStatus,
        statusTone: screenShareStatus === 'ACTIVE' ? 'cyan' : 'muted',
        actionLabel: screenShareStatus === 'ACTIVE' ? 'Open Inspector' : 'Start Screen Vision',
        icon: Monitor,
        onExecute: async () => {
          setActivePage('vision');
          if (screenShareStatus === 'OFF') {
            const ok = await startScreenShare();
            if (!ok) {
              setToolNotice(
                'Direct screen share is unavailable or cancelled — upload a screenshot or use Camera Vision inside Screen Vision.'
              );
            }
          }
        },
      },
      {
        id: 'vision-camera',
        category: 'VISION',
        name: 'Camera & Image Inspector',
        description: 'Analyze photos, handwritten notes, whiteboards, or live camera frames.',
        statusLabel: 'On Demand',
        statusTone: 'violet',
        actionLabel: 'Open Camera Vision',
        icon: Camera,
        onExecute: async () => {
          setActivePage('vision');
          await startCameraVision();
        },
      },
      {
        id: 'vision-trading-chart',
        category: 'VISION',
        name: 'Trading Chart Analyst',
        description: 'Structured EMA 7/21, price action, support/resistance, and CALL/PUT/NO SIGNAL chart analysis.',
        statusLabel: 'Price Action',
        statusTone: 'cyan',
        actionLabel: 'Open Chart Analyst',
        icon: CandlestickChart,
        onExecute: () => {
          setScreenVisionMode('chart');
          setActivePage('vision');
        },
      },
      {
        id: 'sys-device',
        category: 'SYSTEM',
        name: 'Device Control & Permissions',
        description: 'Inspect permission policies, Android bridge, paired agents, and audit logs.',
        statusLabel: onlineAgents > 0 ? `${onlineAgents} Agent Online` : 'Web Sandbox',
        statusTone: onlineAgents > 0 ? 'cyan' : 'muted',
        actionLabel: 'Open Control',
        icon: Shield,
        onExecute: () => setActivePage('device'),
      },
      {
        id: 'sys-models',
        category: 'SYSTEM',
        name: 'AI Model & Routing Studio',
        description: 'Select Fast, Smart, Deep Think, and custom Gemini routing preferences.',
        statusLabel: 'Active',
        statusTone: 'cyan',
        actionLabel: 'Configure Models',
        icon: Cpu,
        onExecute: () => openSettingsTab('AI_MODEL'),
      },
      {
        id: 'sys-export',
        category: 'SYSTEM',
        name: 'Personal Data Archive',
        description: 'Export all conversations, memories, and preferences as portable JSON.',
        statusLabel: 'Ready',
        statusTone: 'muted',
        actionLabel: 'Export JSON',
        icon: HardDrive,
        onExecute: async () => {
          const data = await apiClient.exportAllData();
          const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `faiza-export-${new Date().toISOString().slice(0, 10)}.json`;
          a.click();
          URL.revokeObjectURL(url);
          setToolNotice('Personal archive downloaded cleanly.');
        },
      },
      {
        id: 'web-browser',
        category: 'WEB',
        name: 'Inbuilt AI Browser',
        description: 'Search the web, read clutter-free pages, and summarize articles with citations.',
        statusLabel: `${browserTabs.length} Open Tab${browserTabs.length === 1 ? '' : 's'}`,
        statusTone: 'cyan',
        actionLabel: 'Open Browser',
        icon: Compass,
        onExecute: () => setActivePage('browser'),
      },
      {
        id: 'web-apis',
        category: 'WEB',
        name: 'Public APIs Explorer',
        description: 'Discover, test live endpoints, and generate server-safe API integration code.',
        statusLabel: 'Live Catalog',
        statusTone: 'violet',
        actionLabel: 'Explore APIs',
        icon: Globe,
        onExecute: () => openPublicApisHub(),
      },
      {
        id: 'web-weather',
        category: 'WEB',
        name: 'Live Local Weather Check',
        description: 'Pull live temperature, humidity, wind, and conditions via Open-Meteo.',
        statusLabel: 'Live Feed',
        statusTone: 'cyan',
        actionLabel: 'Check Weather',
        icon: CloudSun,
        onExecute: async () => {
          const w = await apiClient.getQuickWeather({ city: 'Dhaka' });
          setToolNotice(
            `${w.location}: ${w.temperatureC.toFixed(1)}°C (${w.condition}), feels like ${w.feelsLikeC.toFixed(1)}°C, humidity ${w.humidity}%.`
          );
        },
      },
      {
        id: 'create-draft',
        category: 'CREATION',
        name: 'Brainstorm & Draft Studio',
        description: 'Co-write specs, essays, study guides, or code outlines directly in chat.',
        statusLabel: 'AI Studio',
        statusTone: 'violet',
        actionLabel: 'Start Creating',
        icon: FileText,
        onExecute: async () => {
          setActivePage('hud');
          setHudChatOpen(true);
          await sendMessage({
            text: 'Help me create something today — ask me whether I want to write, design an idea, or build a project.',
          });
        },
      },
      {
        id: 'create-caption-studio',
        category: 'CREATION',
        name: 'Caption Writer Studio',
        description:
          '2,565+ curated Bangla, English & Banglish captions across 15 categories with AI Writer and one-click Poster & News Studio handoff.',
        statusLabel: '2,565+ Ready',
        statusTone: 'cyan',
        actionLabel: 'Open Captions',
        icon: Quote,
        onExecute: () => setActivePage('caption-studio'),
      },
      {
        id: 'create-youtube',
        category: 'CREATION',
        name: 'YouTube & Focus Media Dock',
        description: 'Search YouTube tracks, focus music, or tutorials inside FAIZA’s player dock.',
        statusLabel: 'Media Ready',
        statusTone: 'cyan',
        actionLabel: 'Open Media',
        icon: Play,
        onExecute: () => setHudToolModal('youtube'),
      },
      {
        id: 'create-nokia-games',
        category: 'CREATION',
        name: 'Nokia Retro Arcade',
        description:
          'Play 9 Nokia 3310 LCD classics: Snake Xenzia, Space Impact, Bounce, Tetris, Car Racing, Pixel Soccer, Ping Pong, Brick Breaker & Memory Match.',
        statusLabel: '9 Classics',
        statusTone: 'cyan',
        actionLabel: 'Open Arcade',
        icon: NokiaPhoneIcon,
        onExecute: () => setActivePage('nokia-games'),
      },
    ],
    [
      browserTabs.length,
      gmailConnected,
      health?.geminiApi,
      health?.voiceEngine,
      memories.length,
      onlineAgents,
      openGmailHub,
      openPublicApisHub,
      openSettingsTab,
      pendingTasksCount,
      screenShareStatus,
      sendMessage,
      setActivePage,
      setCallModeOpen,
      setHudChatOpen,
      setHudToolModal,
      setScreenVisionMode,
      startCameraVision,
      startScreenShare,
    ]
  );

  const visibleTools = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return tools.filter((t) => {
      if (category !== 'ALL' && t.category !== category) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
      );
    });
  }, [category, searchText, tools]);

  const handleQuickWebSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickWebQuery.trim();
    if (!q) return;
    setActivePage('browser');
    await searchInBrowser(q);
  };

  return (
    <div className="flex-1 min-h-0 faiza-mobile-scroll bg-[#070810] text-[#F4F6FF] p-3.5 sm:p-6 lg:p-8 pb-[max(6rem,env(safe-area-inset-bottom))]">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="font-mono text-[11px] tracking-[0.2em] text-[#67DFFF] uppercase">
              FAIZA SMART COMMAND CENTER
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold mt-1">
              Tools &amp; Capabilities
            </h1>
            <p className="text-sm text-[#A2A8BC] mt-1">
              Launch real assistant tools across intelligence, productivity, vision, system, web, and creation.
            </p>
          </div>

          <form
            onSubmit={(e) => void handleQuickWebSearch(e)}
            className="w-full md:w-80 flex items-center gap-2 rounded-xl border border-white/15 bg-[#0A0D16] px-3 py-1.5 focus-within:border-[#67DFFF]"
          >
            <Globe className="w-4 h-4 text-[#67DFFF] shrink-0" />
            <input
              type="text"
              value={quickWebQuery}
              onChange={(e) => setQuickWebQuery(e.target.value)}
              placeholder="Search web via FAIZA Browser..."
              className="flex-1 bg-transparent text-sm text-[#F4F6FF] placeholder:text-[#6F768C] focus:outline-none min-w-0 min-h-[36px]"
            />
            <button
              type="submit"
              className="min-h-[36px] px-3 rounded-lg bg-[#67DFFF] text-[#070810] text-xs font-semibold shrink-0"
            >
              Go
            </button>
          </form>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {CATEGORY_TABS.map((tab) => {
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategory(tab.id)}
                  className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap border transition-colors ${
                    active
                      ? 'border-[#67DFFF]/60 bg-[#101421] text-[#F4F6FF]'
                      : 'border-white/10 bg-[#0A0D16] text-[#A2A8BC] hover:text-[#F4F6FF]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64 shrink-0">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#6F768C]" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Filter tools..."
              className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-xl border border-white/10 bg-[#0A0D16] text-xs text-[#F4F6FF] placeholder:text-[#6F768C] focus:outline-none focus:border-[#9870FF]"
            />
          </div>
        </div>

        {toolError && (
          <div className="p-3.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-xs text-rose-300 flex items-center justify-between gap-3">
            <span>{toolError}</span>
            <button type="button" onClick={() => setToolError(null)} className="underline shrink-0">
              Dismiss
            </button>
          </div>
        )}

        {toolNotice && (
          <div className="p-3.5 rounded-xl border border-[#67DFFF]/40 bg-[#67DFFF]/10 text-xs text-[#67DFFF] flex items-center justify-between gap-3">
            <span>{toolNotice}</span>
            <button type="button" onClick={() => setToolNotice(null)} className="underline shrink-0">
              Dismiss
            </button>
          </div>
        )}

        {/* Tool Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleTools.map((tool) => {
            const Icon = tool.icon;
            const isLoading = loadingId === tool.id;
            const statusColor =
              tool.statusTone === 'cyan'
                ? 'text-[#67DFFF]'
                : tool.statusTone === 'violet'
                  ? 'text-[#C4A5FF]'
                  : tool.statusTone === 'warn'
                    ? 'text-rose-400'
                    : 'text-[#6F768C]';

            return (
              <div
                key={tool.id}
                className="rounded-2xl border border-white/10 bg-[#0A0D16] hover:border-[#67DFFF]/35 transition-colors p-4 sm:p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="w-10 h-10 rounded-xl border border-white/10 bg-[#101421] flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5 text-[#67DFFF]" />
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-[10px] tracking-[0.14em] text-[#6F768C]">
                        {tool.category}
                      </p>
                      <p className={`font-mono text-[11px] font-medium mt-0.5 ${statusColor}`}>
                        {tool.statusLabel}
                      </p>
                    </div>
                  </div>

                  <div>
                    <h2 className="font-display text-base font-semibold text-[#F4F6FF]">
                      {tool.name}
                    </h2>
                    <p className="text-xs sm:text-[13px] text-[#A2A8BC] leading-relaxed mt-1">
                      {tool.description}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={Boolean(loadingId)}
                  onClick={() => void runTool(tool.id, tool.onExecute)}
                  className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-white/15 bg-[#101421] hover:border-[#67DFFF]/65 text-xs font-medium text-[#F4F6FF] disabled:opacity-50 transition-colors"
                >
                  {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#67DFFF]" />}
                  <span>{isLoading ? 'Running...' : tool.actionLabel}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
