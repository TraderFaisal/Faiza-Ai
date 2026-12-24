import React, { useEffect, useMemo, useRef, useState } from 'react';
import { formatDate12h, formatTime12h } from '../../utils/timeFormat.ts';
import {
  Activity,
  Bookmark,
  Calendar,
  Compass,
  HardDrive,
  Keyboard,
  Link2,
  Mail,
  Mic,
  MicOff,
  Play,
  RotateCw,
  Search,
  Settings,
  Square,
  Trash2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  getResearchThemePalette,
  type ItachiResearchSettings,
  type ResearchDepth,
  type ResearchErrorPayload,
  type ResearchFollowUpMessage,
  type ResearchReport,
  type ResearchThemeId,
  type SavedResearchReportSummary,
} from '../../types/research.ts';
import { CharacterBackgroundLayer } from './CharacterBackgroundLayer.tsx';
import { SharinganCore } from './SharinganCore.tsx';
import { ResearchWindow } from './ResearchWindow.tsx';
import { CharacterAppearanceSettings } from './CharacterAppearanceSettings.tsx';

export interface HudLiveTelemetry {
  coreConnected: boolean;
  micActive: boolean;
  isSpeaking: boolean;
  audioLevel: number;
  liveTranscript: string;
  gmailConnected: boolean;
  conversationsCount: number;
  memoriesCount: number;
  pendingTasksCount: number;
  nextTaskTitle: string | null;
  voiceLabel: string;
}

interface ItachiSharinganHUDProps {
  settings: ItachiResearchSettings;
  userKey?: string | null;
  characterImageUrl: string | null;
  report: ResearchReport | null;
  isResearching: boolean;
  researchDepth?: ResearchDepth;
  researchError: string | null;
  researchErrorDetail?: ResearchErrorPayload | null;
  lastAttemptedTopic?: string | null;
  pausedTopic?: string | null;
  savedReports: SavedResearchReportSummary[];
  followUps: ResearchFollowUpMessage[];
  followUpLoading: boolean;
  followUpError: string | null;
  telemetry: HudLiveTelemetry;
  onChangeDepth?: (depth: ResearchDepth) => void;
  onRunResearch: (topic: string) => void;
  onStopResearch?: () => void;
  onResumeResearch?: () => void;
  onRetryResearch?: () => void;
  onRefreshResearch?: () => void;
  onClearReport: () => void;
  onSaveReport: (report: ResearchReport) => void;
  onOpenSavedReport: (summary: SavedResearchReportSummary) => void;
  onDeleteSavedReport: (id: string) => void;
  onAskFollowUp: (question: string) => void;
  onSpeakText: (text: string) => void;
  onStopSpeaking: () => void;
  onToggleMic: () => void;
  onOpenAccountTarget?: (target: 'gmail' | 'browser' | 'settings' | 'tools') => void;
  onChangeSettings: (patch: Partial<ItachiResearchSettings>) => void;
  onSaveSettings: () => Promise<void> | void;
  onCharacterChanged: (nextUrl: string | null, fileName: string | null) => void;
  onBackHome?: () => void;
}

const EXAMPLE_TOPICS = ['NVIDIA', 'RTX 5080', 'Mr. Bean', 'Itachi Uchiha'];
const THEME_CYCLE: ResearchThemeId[] = ['itachi_sharingan', 'itachi_gold', 'classic'];

function useLiveClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const timeStr = formatTime12h(now, { includeZone: true });
  const dateStr = formatDate12h(now, { weekday: 'long' });
  const shortDate = formatDate12h(now, { weekday: 'short' });
  return { timeStr, dateStr, shortDate };
}

function useBrowserSystemStats() {
  const [storageRatio, setStorageRatio] = useState<number>(0);
  const [storageFreeLabel, setStorageFreeLabel] = useState<string>('—');
  const [heapPct, setHeapPct] = useState<number>(36);

  const threads =
    typeof navigator !== 'undefined' && typeof navigator.hardwareConcurrency === 'number'
      ? navigator.hardwareConcurrency
      : 4;

  const deviceMemGb =
    typeof navigator !== 'undefined' && 'deviceMemory' in navigator
      ? Number((navigator as Navigator & { deviceMemory?: number }).deviceMemory) || null
      : null;

  useEffect(() => {
    let active = true;
    const est = typeof navigator !== 'undefined' ? navigator.storage?.estimate : undefined;
    if (est) {
      est
        .call(navigator.storage)
        .then((res) => {
          if (!active) return;
          const quota = res.quota || 0;
          const usage = res.usage || 0;
          if (quota > 0) {
            setStorageRatio(Math.min(100, Math.max(4, Math.round((usage / quota) * 100))));
            const freeGb = (quota - usage) / (1024 * 1024 * 1024);
            setStorageFreeLabel(freeGb >= 1 ? `${freeGb.toFixed(0)} GB free` : `${Math.round((quota - usage) / (1024 * 1024))} MB free`);
          }
        })
        .catch(() => {});
    }

    const perf = typeof performance !== 'undefined' ? (performance as Performance & { memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number } }) : null;
    if (perf?.memory && perf.memory.jsHeapSizeLimit > 0) {
      setHeapPct(
        Math.min(95, Math.max(8, Math.round((perf.memory.usedJSHeapSize / perf.memory.jsHeapSizeLimit) * 100)))
      );
    }

    return () => {
      active = false;
    };
  }, []);

  return { threads, deviceMemGb, storageRatio, storageFreeLabel, heapPct };
}

interface ChamferPanelProps {
  title: string;
  meta?: string;
  palette: ReturnType<typeof getResearchThemePalette>;
  onClose?: () => void;
  children: React.ReactNode;
  className?: string;
}

const ChamferPanel: React.FC<ChamferPanelProps> = ({
  title,
  meta,
  palette,
  onClose,
  children,
  className = '',
}) => (
  <div
    className={`itachi-glow-panel ${className}`}
    style={{ '--hud-glow': palette.accentGlow } as React.CSSProperties}
  >
    <div
      className="itachi-chamfer p-[1.2px] h-full"
      style={{
        background: `linear-gradient(145deg, ${palette.accent} 0%, rgba(255,255,255,0.34) 38%, ${palette.coreIris} 82%, ${palette.accent} 100%)`,
      }}
    >
      <div
        className="itachi-chamfer h-full px-3.5 py-3 backdrop-blur-xl flex flex-col gap-2"
        style={{
          background: `linear-gradient(170deg, rgba(${palette.panelBg}, 0.92) 0%, rgba(9, 2, 4, 0.88) 100%)`,
        }}
      >
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b" style={{ borderColor: 'rgba(255,255,255,0.12)' }}>
        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-white/90 truncate">
          {title}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          {meta && (
            <span className="font-mono text-[10px] text-white/60 whitespace-nowrap">{meta}</span>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={`Hide ${title}`}
              className="text-white/55 hover:text-white transition-colors"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>
      {children}
      </div>
    </div>
  </div>
);

const SegmentedBar: React.FC<{ valuePct: number; accent: string; segments?: number }> = ({
  valuePct,
  accent,
  segments = 24,
}) => {
  const filled = Math.round((Math.min(100, Math.max(0, valuePct)) / 100) * segments);
  return (
    <div className="flex items-center gap-[2px] h-2 w-full">
      {Array.from({ length: segments }).map((_, i) => (
        <span
          key={i}
          className="flex-1 h-full"
          style={{
            backgroundColor: i < filled ? accent : 'rgba(255,255,255,0.1)',
            opacity: i < filled ? 0.55 + (i / segments) * 0.45 : 1,
          }}
        />
      ))}
    </div>
  );
};

export const ItachiSharinganHUD: React.FC<ItachiSharinganHUDProps> = ({
  settings,
  userKey,
  characterImageUrl,
  report,
  isResearching,
  researchDepth = 'standard',
  researchError,
  researchErrorDetail,
  lastAttemptedTopic,
  pausedTopic,
  savedReports,
  followUps,
  followUpLoading,
  followUpError,
  telemetry,
  onChangeDepth,
  onRunResearch,
  onStopResearch,
  onResumeResearch,
  onRetryResearch,
  onRefreshResearch,
  onClearReport,
  onSaveReport,
  onOpenSavedReport,
  onDeleteSavedReport,
  onAskFollowUp,
  onSpeakText,
  onStopSpeaking,
  onToggleMic,
  onOpenAccountTarget,
  onChangeSettings,
  onSaveSettings,
  onCharacterChanged,
  onBackHome,
}) => {
  const palette = getResearchThemePalette(settings.uiTheme);
  const { timeStr, dateStr, shortDate } = useLiveClock();
  const sys = useBrowserSystemStats();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [queryInput, setQueryInput] = useState('');
  const [minimized, setMinimized] = useState(false);
  const [drawerMode, setDrawerMode] = useState<'none' | 'appearance' | 'saved'>('none');
  const [typeModalOpen, setTypeModalOpen] = useState(false);

  const [panels, setPanels] = useState({
    voice: true,
    cores: true,
    system: true,
    today: true,
    storage: true,
    accounts: true,
  });

  const isSaved = Boolean(report && savedReports.some((r) => r.id === report.id));

  const storageBars = useMemo(
    () => [
      { label: 'RSV', title: 'Saved', value: `${savedReports.length}`, pct: Math.min(100, Math.max(14, savedReports.length * 10)), tone: 'accent' as const },
      { label: 'CHT', title: 'Chats', value: `${telemetry.conversationsCount}`, pct: Math.min(100, Math.max(18, telemetry.conversationsCount * 6)), tone: 'gold' as const },
      { label: 'TSK', title: 'Tasks', value: `${telemetry.pendingTasksCount}`, pct: Math.min(100, Math.max(14, telemetry.pendingTasksCount * 14)), tone: 'accent' as const },
      { label: 'MEM', title: 'Memory', value: `${telemetry.memoriesCount}`, pct: Math.min(100, Math.max(16, telemetry.memoriesCount * 8)), tone: 'accent' as const },
      { label: 'WEB', title: 'Quota', value: `${sys.storageRatio}%`, pct: Math.max(12, sys.storageRatio), tone: 'accent' as const },
      { label: 'RAM', title: 'Heap', value: `${sys.heapPct}%`, pct: Math.max(14, sys.heapPct), tone: 'gold' as const },
    ],
    [savedReports.length, telemetry.conversationsCount, telemetry.pendingTasksCount, telemetry.memoriesCount, sys.storageRatio, sys.heapPct]
  );

  const accounts = useMemo(
    () => [
      { id: 'gmail', label: 'Gmail', status: telemetry.gmailConnected ? 'Connected' : 'Not set up', ok: telemetry.gmailConnected, target: 'gmail' as const },
      { id: 'calendar', label: 'Calendar', status: telemetry.gmailConnected ? 'Linked' : 'Not set up', ok: telemetry.gmailConnected, target: 'settings' as const },
      { id: 'drive', label: 'Drive', status: telemetry.gmailConnected ? 'Linked' : 'Not set up', ok: telemetry.gmailConnected, target: 'settings' as const },
      { id: 'sheets', label: 'Sheets', status: telemetry.gmailConnected ? 'Linked' : 'Not set up', ok: telemetry.gmailConnected, target: 'settings' as const },
      { id: 'browser', label: 'Browser', status: 'Ready', ok: true, target: 'browser' as const },
      { id: 'youtube', label: 'YouTube', status: 'Ready', ok: true, target: 'tools' as const },
      { id: 'voice', label: 'Voice', status: telemetry.voiceLabel, ok: true, target: 'settings' as const },
    ],
    [telemetry.gmailConnected, telemetry.voiceLabel]
  );

  const connectedAccountsCount = accounts.filter((a) => a.ok).length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = queryInput.trim();
    if (!q || isResearching) return;
    setMinimized(false);
    setDrawerMode('none');
    setTypeModalOpen(false);
    onRunResearch(q);
  };

  const handleSelectTopic = (topic: string) => {
    setQueryInput(topic);
    setMinimized(false);
    setDrawerMode('none');
    setTypeModalOpen(false);
    onRunResearch(topic);
  };

  const handleCycleTheme = () => {
    const idx = THEME_CYCLE.indexOf(settings.uiTheme);
    const next = THEME_CYCLE[(idx + 1) % THEME_CYCLE.length];
    onChangeSettings({ uiTheme: next });
  };

  const togglePanelGroup = (group: 'today' | 'system' | 'storage' | 'accounts') => {
    setPanels((prev) => {
      if (group === 'system') {
        const next = !(prev.cores && prev.system);
        return { ...prev, cores: next, system: next };
      }
      return { ...prev, [group]: !prev[group] };
    });
  };

  return (
    <div
      className="relative flex-1 min-h-0 w-full overflow-hidden flex flex-col select-none"
      style={
        {
          backgroundColor: palette.canvasBg,
          color: palette.textPrimary,
          '--hud-glow': palette.accentGlow,
        } as React.CSSProperties
      }
    >
      {/* LAYER 1: Full-Viewport Bevelled Crimson Frame (Screenshot 1) */}
      {settings.hudEffectsEnabled && (
        <div className="pointer-events-none absolute inset-0 z-0" aria-hidden="true">
          <div
            className="absolute inset-0"
            style={{
              background: `radial-gradient(circle at 50% 50%, ${palette.accentGlow} 0%, rgba(12,2,4,0.6) 44%, ${palette.canvasBg} 85%)`,
              opacity: 0.72,
            }}
          />
          <div
            className="absolute inset-0 opacity-[0.06]"
            style={{
              backgroundImage: `linear-gradient(${palette.accent} 1px, transparent 1px), linear-gradient(90deg, ${palette.accent} 1px, transparent 1px)`,
              backgroundSize: '42px 42px',
            }}
          />
          {/* Perimeter glowing border lines */}
          <div className="absolute inset-1.5 sm:inset-2.5 border pointer-events-none" style={{ borderColor: palette.border }}>
            {/* Top glow strip */}
            <div
              className="absolute top-0 left-1/2 -translate-x-1/2 w-1/3 h-[2px]"
              style={{ background: `linear-gradient(90deg, transparent, ${palette.accent}, transparent)`, boxShadow: `0 0 12px ${palette.accent}` }}
            />
            {/* Bottom glow strip */}
            <div
              className="absolute bottom-0 left-1/2 -translate-x-1/2 w-1/2 h-[2px]"
              style={{ background: `linear-gradient(90deg, transparent, ${palette.accent}, transparent)`, boxShadow: `0 0 12px ${palette.accent}` }}
            />
            {/* Bright corner accents */}
            <span className="absolute -top-[2px] -left-[2px] w-10 h-10 border-t-[3px] border-l-[3px]" style={{ borderColor: palette.accent, boxShadow: `-4px -4px 14px ${palette.accentGlow}` }} />
            <span className="absolute -top-[2px] -right-[2px] w-10 h-10 border-t-[3px] border-r-[3px]" style={{ borderColor: palette.accent, boxShadow: `4px -4px 14px ${palette.accentGlow}` }} />
            <span className="absolute -bottom-[2px] -left-[2px] w-10 h-10 border-b-[3px] border-l-[3px]" style={{ borderColor: palette.accent, boxShadow: `-4px 4px 14px ${palette.accentGlow}` }} />
            <span className="absolute -bottom-[2px] -right-[2px] w-10 h-10 border-b-[3px] border-r-[3px]" style={{ borderColor: palette.accent, boxShadow: `4px 4px 14px ${palette.accentGlow}` }} />
          </div>
          {/* Engraved top label positioned cleanly on the top frame line */}
          <div className="hidden sm:flex justify-center absolute top-0.5 inset-x-0">
            <span
              className="px-4 font-mono text-[10px] font-semibold tracking-[0.28em] text-white/90 itachi-text-glow"
              style={{ backgroundColor: palette.canvasBg }}
            >
              FAIZA · ITACHI
            </span>
          </div>
          {/* Subtle compositor-only ambient crimson embers */}
          {!settings.reducedMotion && (
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
              {[
                { left: '8%', bottom: '18%', dx: '12px', dur: '7.5s', delay: '0s', size: 3 },
                { left: '19%', bottom: '28%', dx: '-10px', dur: '9s', delay: '1.2s', size: 2 },
                { left: '32%', bottom: '14%', dx: '16px', dur: '8.2s', delay: '2.4s', size: 3 },
                { left: '48%', bottom: '22%', dx: '-14px', dur: '10s', delay: '0.7s', size: 2 },
                { left: '63%', bottom: '16%', dx: '10px', dur: '7.8s', delay: '1.9s', size: 3 },
                { left: '76%', bottom: '30%', dx: '-12px', dur: '8.8s', delay: '0.4s', size: 2 },
                { left: '88%', bottom: '20%', dx: '-16px', dur: '9.4s', delay: '2.8s', size: 3 },
                { left: '93%', bottom: '36%', dx: '-8px', dur: '7.2s', delay: '1.5s', size: 2 },
              ].map((pt, idx) => (
                <span
                  key={idx}
                  className="animate-sharingan-particle absolute rounded-full"
                  style={
                    {
                      left: pt.left,
                      bottom: pt.bottom,
                      width: `${pt.size}px`,
                      height: `${pt.size}px`,
                      backgroundColor: palette.accent,
                      boxShadow: `0 0 8px ${palette.accent}`,
                      '--sp-dx': pt.dx,
                      '--sp-dur': pt.dur,
                      '--sp-delay': pt.delay,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* LAYER 2: Private User-Uploaded Transparent Character Background */}
      <CharacterBackgroundLayer
        imageUrl={characterImageUrl}
        config={settings}
        className="absolute inset-0 z-10"
      />

      {/* LAYER 3: Centerpiece Sharingan Core (Screenshot 1 main dashboard view) */}
      {!report && !isResearching && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <SharinganCore
            theme={settings.uiTheme}
            active={telemetry.micActive || telemetry.isSpeaking}
            size="xl"
            animationIntensity={settings.animationIntensity}
            reducedMotion={settings.reducedMotion}
            showCrosshairFrame={settings.hudEffectsEnabled}
            audioLevel={telemetry.audioLevel}
          />
        </div>
      )}

      {/* LAYER 4: Main HUD Content */}
      <div className="relative z-30 flex-1 min-h-0 flex flex-col px-3 sm:px-6 pt-3 sm:pt-4 pb-[max(5.5rem,env(safe-area-inset-bottom))] faiza-mobile-scroll">
        {/* Top 3-Part Strip: Microphone open · Live Digital Clock Box · Core connected (Screenshot 1) */}
        <header className="shrink-0 flex items-start justify-between gap-2 sm:gap-4 mb-3 sm:mb-4 pt-1 sm:pt-2">
          <div className="itachi-glow-sm shrink-0">
            <button
              type="button"
              onClick={onToggleMic}
              className="itachi-chamfer-sm p-[1px] block"
              style={{ background: `linear-gradient(135deg, ${telemetry.micActive ? palette.accent : palette.border}, rgba(255,255,255,0.28))` }}
            >
              <span
                className="itachi-chamfer-sm inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 text-[11px] font-medium backdrop-blur-md whitespace-nowrap"
                style={{
                  backgroundColor: `rgba(${palette.panelBg}, 0.92)`,
                  color: telemetry.micActive ? '#FFFFFF' : 'rgba(255,255,255,0.85)',
                }}
              >
                {telemetry.micActive ? (
                  <Mic className="w-3.5 h-3.5" style={{ color: palette.accent }} />
                ) : (
                  <MicOff className="w-3.5 h-3.5 text-white/65" />
                )}
                <span className="hidden sm:inline">{telemetry.micActive ? 'Microphone open' : 'Mic muted'}</span>
              </span>
            </button>
          </div>

          {/* Center Live Clock Box */}
          <div className="itachi-glow-panel mx-auto">
            <div
              className="itachi-chamfer-sm p-[1.2px]"
              style={{
                background: `linear-gradient(160deg, ${palette.accent}, rgba(255,255,255,0.36), ${palette.coreIris})`,
              }}
            >
              <div
                className="itachi-chamfer-sm px-4 sm:px-9 py-1.5 sm:py-2 text-center backdrop-blur-xl"
                style={{ backgroundColor: `rgba(${palette.panelBg}, 0.92)` }}
              >
                <p className="font-display text-lg sm:text-3xl font-semibold tracking-tight text-white leading-none tabular-nums itachi-text-glow">
                  {timeStr}
                </p>
                <p className="mt-1 text-[10px] sm:text-xs text-white/75 whitespace-nowrap">
                  {dateStr}
                </p>
              </div>
            </div>
          </div>

          {/* Right Live Connection Pill */}
          <div className="itachi-glow-sm shrink-0">
            <div
              className="itachi-chamfer-sm p-[1px]"
              style={{ background: `linear-gradient(135deg, rgba(255,255,255,0.28), ${palette.border})` }}
            >
              <span
                className="itachi-chamfer-sm inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 text-[11px] font-medium backdrop-blur-md whitespace-nowrap"
                style={{ backgroundColor: `rgba(${palette.panelBg}, 0.92)`, color: 'rgba(255,255,255,0.9)' }}
              >
                {telemetry.coreConnected ? (
                  <Wifi className="w-3.5 h-3.5" style={{ color: palette.accent }} />
                ) : (
                  <WifiOff className="w-3.5 h-3.5 text-amber-300" />
                )}
                <span className="hidden sm:inline">{telemetry.coreConnected ? 'Core connected' : 'Offline'}</span>
              </span>
            </div>
          </div>
        </header>

        {/* ACTIVE RESEARCH LOADING STATE */}
        {isResearching && (
          <div className="my-auto max-w-md mx-auto w-full itachi-chamfer p-[1.2px] animate-sharingan-enter" style={{ background: palette.accent }}>
            <div className="itachi-chamfer p-6 text-center backdrop-blur-xl space-y-4" style={{ backgroundColor: `rgba(${palette.panelBg}, 0.94)` }}>
              <div className="flex justify-center">
                <SharinganCore
                  theme={settings.uiTheme}
                  active
                  size="sm"
                  animationIntensity={settings.animationIntensity}
                  reducedMotion={settings.reducedMotion}
                />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-white">
                  Researching “{lastAttemptedTopic || 'topic'}”...
                </p>
                <p className="text-xs text-white/65">
                  Retrieving live web sources, public-license imagery, and {researchDepth} AI synthesis.
                </p>
              </div>
              <div className="flex items-center justify-center gap-4 text-[11px] text-white/55 font-mono">
                <span className={!settings.reducedMotion ? 'animate-sharingan-ray' : ''}>Sources</span>
                <span aria-hidden="true">·</span>
                <span className={!settings.reducedMotion ? 'animate-sharingan-ray' : ''}>Images</span>
                <span aria-hidden="true">·</span>
                <span className={!settings.reducedMotion ? 'animate-sharingan-ray' : ''}>Synthesis</span>
              </div>
              {onStopResearch && (
                <button
                  type="button"
                  onClick={onStopResearch}
                  className="itachi-chamfer-sm inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium border border-rose-400/50 bg-rose-500/20 hover:bg-rose-500/35 text-rose-100 transition-colors"
                >
                  <Square className="w-3 h-3 fill-current" />
                  <span>Stop Research</span>
                </button>
              )}
            </div>
          </div>
        )}

        {!isResearching && report && (
          <div className={minimized ? 'mt-auto w-full' : 'my-auto w-full pb-4'}>
            <ResearchWindow
              report={report}
              theme={settings.uiTheme}
              panelOpacity={settings.researchPanelOpacity}
              minimized={minimized}
              isSaved={isSaved}
              isSpeaking={telemetry.isSpeaking}
              animationIntensity={settings.animationIntensity}
              reducedMotion={settings.reducedMotion}
              audioLevel={telemetry.audioLevel}
              liveTranscript={telemetry.liveTranscript}
              followUps={followUps}
              followUpLoading={followUpLoading}
              followUpError={followUpError}
              onToggleMinimize={() => setMinimized((v) => !v)}
              onClose={() => {
                setMinimized(false);
                onClearReport();
              }}
              onSaveReport={onSaveReport}
              onSelectRelatedTopic={handleSelectTopic}
              onAskFollowUp={onAskFollowUp}
              onSpeakReport={onSpeakText}
              onStopSpeaking={onStopSpeaking}
              onNewResearch={() => {
                setMinimized(false);
                onClearReport();
                setTypeModalOpen(true);
              }}
              onRefreshResearch={onRefreshResearch}
              onOpenHistory={() => setDrawerMode('saved')}
            />
          </div>
        )}

        {/* MAIN DASHBOARD 3-COLUMN HUD STATE (Screenshot 1) */}
        {!isResearching && !report && (
          <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[270px_1fr_270px] xl:grid-cols-[296px_1fr_296px] gap-3 sm:gap-4 items-stretch lg:items-start">
            {/* LEFT COLUMN: 3 Chamfered Panels */}
            <div className="order-2 lg:order-1 grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-col gap-3">
              {panels.voice && (
                <ChamferPanel
                  title="Voice Assistant"
                  palette={palette}
                  onClose={() => setPanels((p) => ({ ...p, voice: false }))}
                >
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={onToggleMic}
                      aria-label={telemetry.micActive ? 'Stop listening' : 'Start listening'}
                      className="w-10 h-10 rounded-full flex items-center justify-center border shrink-0 transition-transform hover:scale-105"
                      style={{
                        borderColor: palette.accent,
                        backgroundColor: telemetry.micActive ? palette.accentSoft : 'rgba(0,0,0,0.45)',
                        boxShadow: telemetry.micActive ? `0 0 18px ${palette.accentGlow}` : undefined,
                      }}
                    >
                      <Mic className="w-4 h-4" style={{ color: palette.accent }} />
                    </button>
                    <div className="flex-1 min-w-0 flex items-center gap-[3px] h-5">
                      {Array.from({ length: 18 }).map((_, i) => {
                        const base = 22 + ((i * 19) % 58);
                        const hPct = telemetry.micActive || telemetry.isSpeaking ? Math.min(100, base + Math.round(telemetry.audioLevel * 45)) : 16;
                        return (
                          <span
                            key={i}
                            className={`flex-1 rounded-full ${telemetry.micActive || telemetry.isSpeaking ? 'animate-sharingan-eq' : ''}`}
                            style={{
                              height: `${hPct}%`,
                              backgroundColor: telemetry.micActive || telemetry.isSpeaking ? palette.accent : 'rgba(255,255,255,0.2)',
                              '--eq-dur': `${0.8 + (i % 5) * 0.16}s`,
                            } as React.CSSProperties}
                          />
                        );
                      })}
                    </div>
                  </div>
                  <div className="pt-0.5">
                    <p className="text-xs font-semibold text-white">
                      {telemetry.isSpeaking
                        ? 'Speaking'
                        : telemetry.micActive
                          ? 'Listening...'
                          : 'Ready'}
                    </p>
                    <p className="text-[11px] text-white/55 truncate">
                      {telemetry.liveTranscript || 'Say "Faiza, research NVIDIA" or tap Type'}
                    </p>
                  </div>
                </ChamferPanel>
              )}

              {panels.cores && (
                <ChamferPanel
                  title="Processor Cores"
                  meta={`${sys.threads} threads`}
                  palette={palette}
                  onClose={() => setPanels((p) => ({ ...p, cores: false }))}
                >
                  <div className="relative h-24 overflow-hidden flex items-end justify-center pt-4">
                    <div className="itachi-iso-grid absolute inset-x-4 bottom-0 h-16 opacity-60 pointer-events-none" />
                    <div className="relative z-10 flex items-end justify-center gap-1.5 pb-2">
                      {Array.from({ length: Math.min(8, Math.max(4, sys.threads)) }).map((_, i) => {
                        const heightPx = 14 + Math.round(((Math.sin(i * 1.15) + 1) * 14) + (telemetry.micActive ? telemetry.audioLevel * 18 : 0));
                        return (
                          <div
                            key={i}
                            className="w-3.5 sm:w-4 transition-all duration-300 border"
                            style={{
                              height: `${heightPx}px`,
                              borderColor: 'rgba(255,255,255,0.6)',
                              background: `linear-gradient(180deg, ${palette.accent} 0%, rgba(120,10,20,0.45) 100%)`,
                              boxShadow: `0 0 10px ${palette.accentGlow}`,
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>
                  <p className="text-[10px] text-white/50">Browser threads &amp; live audio activity</p>
                </ChamferPanel>
              )}

              {panels.system && (
                <ChamferPanel
                  title="System Status"
                  palette={palette}
                  onClose={() => setPanels((p) => ({ ...p, system: false }))}
                >
                  <div className="space-y-2.5 text-[11px]">
                    <div className="space-y-1">
                      <div className="flex justify-between text-white/80">
                        <span>Threads</span>
                        <span className="font-mono">{sys.threads} cores</span>
                      </div>
                      <SegmentedBar valuePct={Math.min(100, sys.threads * 8)} accent={palette.accent} />
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-white/80">
                        <span>Memory</span>
                        <span className="font-mono">{sys.deviceMemGb ? `${sys.deviceMemGb} GB` : `${sys.heapPct}% heap`}</span>
                      </div>
                      <SegmentedBar valuePct={sys.heapPct} accent={palette.accent} />
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-white/80">
                        <span>Browser Storage</span>
                        <span className="font-mono">{sys.storageFreeLabel}</span>
                      </div>
                      <SegmentedBar valuePct={Math.max(8, sys.storageRatio)} accent={palette.accent} />
                    </div>
                    <div className="flex items-center justify-between pt-0.5 text-[10px] text-white/60 font-mono">
                      <span>Saved: {savedReports.length}</span>
                      <span>{telemetry.coreConnected ? 'Online' : 'Offline'}</span>
                    </div>
                  </div>
                </ChamferPanel>
              )}
            </div>

            {/* CENTER COLUMN: Clear zone showcasing Sharingan Core + compact quick-research bar */}
            <div className="order-1 lg:order-2 flex flex-col items-center justify-between min-h-[260px] lg:min-h-[430px] py-2">
              <div className="h-4" />
              <div className="w-full max-w-md mt-auto space-y-2.5 text-center">
                {researchError && (
                  <div className="itachi-chamfer-sm text-left text-xs text-rose-100 bg-rose-950/75 border border-rose-500/50 px-3 py-2.5 space-y-2 backdrop-blur-md">
                    <div className="flex items-start justify-between gap-2">
                      <p className="leading-snug">{researchError}</p>
                      {onRetryResearch && lastAttemptedTopic && (
                        <button
                          type="button"
                          onClick={onRetryResearch}
                          className="shrink-0 inline-flex items-center gap-1 px-2 py-1 text-[10.5px] font-medium border border-rose-400/50 bg-rose-500/20 hover:bg-rose-500/35 text-rose-50 transition-colors"
                        >
                          <RotateCw className="w-3 h-3" />
                          Retry
                        </button>
                      )}
                    </div>
                    {(researchErrorDetail?.searchStatus || researchErrorDetail?.aiStatus) && (
                      <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                        {researchErrorDetail.searchStatus && (
                          <span className="px-1.5 py-0.5 border border-white/15 bg-black/40 text-white/80">
                            Search: {researchErrorDetail.searchStatus}
                          </span>
                        )}
                        {researchErrorDetail.aiStatus && (
                          <span className="px-1.5 py-0.5 border border-white/15 bg-black/40 text-white/80">
                            AI: {researchErrorDetail.aiStatus}
                          </span>
                        )}
                      </div>
                    )}
                    {researchErrorDetail?.exhaustedProviders &&
                      researchErrorDetail.exhaustedProviders.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1 text-[10px]">
                          <span className="text-rose-200/75 font-mono uppercase tracking-[0.06em]">
                            Limit hit:
                          </span>
                          {researchErrorDetail.exhaustedProviders.map((prov) => (
                            <span
                              key={prov}
                              className="px-1.5 py-0.5 border border-rose-400/40 bg-rose-500/15 text-rose-100"
                            >
                              {prov}
                            </span>
                          ))}
                        </div>
                      )}
                  </div>
                )}
                {pausedTopic && !researchError && (
                  <div className="itachi-chamfer-sm flex items-center justify-between gap-2 text-left text-xs text-white/90 bg-black/75 border px-3 py-2 backdrop-blur-md" style={{ borderColor: palette.border }}>
                    <span className="truncate">
                      Paused research for <strong>{pausedTopic}</strong>.
                    </span>
                    {onResumeResearch && (
                      <button
                        type="button"
                        onClick={onResumeResearch}
                        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border text-white hover:bg-white/10 transition-colors"
                        style={{ borderColor: palette.accent, backgroundColor: palette.accentSoft }}
                      >
                        <Play className="w-3 h-3 fill-current" />
                        Resume
                      </button>
                    )}
                  </div>
                )}
                <form onSubmit={handleSubmit} className="flex items-center gap-1.5 backdrop-blur-md">
                  <div className="relative flex-1 min-w-0 itachi-chamfer-sm p-[1px]" style={{ background: palette.border }}>
                    <div className="itachi-chamfer-sm flex items-center bg-black/70 px-3 py-2">
                      <Search className="w-3.5 h-3.5 shrink-0 mr-2" style={{ color: palette.accent }} />
                      <input
                        ref={inputRef}
                        type="text"
                        value={queryInput}
                        onChange={(e) => setQueryInput(e.target.value)}
                        placeholder="Research topic (e.g. RTX 5080, NVIDIA)..."
                        className="w-full bg-transparent text-xs text-white placeholder:text-white/45 focus:outline-none"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={!queryInput.trim()}
                    className="itachi-chamfer-sm px-3.5 py-2 text-xs font-semibold text-white border disabled:opacity-40 whitespace-nowrap shrink-0"
                    style={{ borderColor: palette.accent, backgroundColor: palette.accent }}
                  >
                    Research
                  </button>
                </form>
                {onChangeDepth && (
                  <div className="flex items-center justify-center gap-1" role="group" aria-label="Research depth">
                    {(['quick', 'standard', 'deep'] as ResearchDepth[]).map((d) => {
                      const active = researchDepth === d;
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() => onChangeDepth(d)}
                          className="px-2.5 py-1 text-[11px] font-medium border capitalize transition-colors"
                          style={{
                            borderColor: active ? palette.accent : 'rgba(255,255,255,0.14)',
                            backgroundColor: active ? palette.accentSoft : 'rgba(0,0,0,0.45)',
                            color: active ? '#FFFFFF' : 'rgba(255,255,255,0.65)',
                          }}
                        >
                          {d}
                        </button>
                      );
                    })}
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {EXAMPLE_TOPICS.map((topic) => (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => handleSelectTopic(topic)}
                      className="itachi-chamfer-sm px-2.5 py-1 text-[10.5px] border text-white/80 hover:text-white hover:bg-white/10 transition-colors"
                      style={{ borderColor: 'rgba(255,255,255,0.16)', backgroundColor: 'rgba(0,0,0,0.48)' }}
                    >
                      {topic}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: 3 Chamfered Panels */}
            <div className="order-3 grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-col gap-3">
              {panels.today && (
                <ChamferPanel
                  title="Today"
                  meta={shortDate}
                  palette={palette}
                  onClose={() => setPanels((p) => ({ ...p, today: false }))}
                >
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-mono uppercase tracking-[0.08em]" style={{ color: palette.accent }}>
                      now
                    </p>
                    <p className="text-sm font-semibold text-white leading-snug">
                      {telemetry.nextTaskTitle
                        ? telemetry.nextTaskTitle
                        : savedReports.length > 0
                          ? `${savedReports.length} research dossier${savedReports.length === 1 ? '' : 's'} saved.`
                          : 'Ready for live web research.'}
                    </p>
                    <p className="text-[11px] text-white/55">
                      {telemetry.pendingTasksCount > 0
                        ? `${telemetry.pendingTasksCount} pending task${telemetry.pendingTasksCount === 1 ? '' : 's'} in Task Center.`
                        : 'Try asking: "Faiza, research RTX 5080."'}
                    </p>
                  </div>
                </ChamferPanel>
              )}

              {panels.storage && (
                <ChamferPanel
                  title="Storage"
                  meta={sys.storageFreeLabel}
                  palette={palette}
                  onClose={() => setPanels((p) => ({ ...p, storage: false }))}
                >
                  <div className="grid grid-cols-6 gap-1.5 pt-2 pb-1 items-end h-28">
                    {storageBars.map((bar) => {
                      const barColor = bar.tone === 'gold' ? '#F59E0B' : palette.accent;
                      return (
                        <div key={bar.label} className="flex flex-col items-center gap-1 h-full justify-end" title={`${bar.title}: ${bar.value}`}>
                          <div className="relative w-full max-w-[26px] h-16 border border-white/25 bg-black/35 flex items-end overflow-hidden">
                            <div
                              className="w-full transition-all duration-500"
                              style={{
                                height: `${bar.pct}%`,
                                background: `linear-gradient(180deg, ${barColor} 0%, rgba(15,4,7,0.85) 100%)`,
                                boxShadow: `0 0 12px ${bar.tone === 'gold' ? 'rgba(245,158,11,0.45)' : palette.accentGlow}`,
                              }}
                            />
                            <span className="pointer-events-none absolute top-0 inset-x-0 h-[2px] bg-white/45" />
                          </div>
                          <span className="font-mono text-[9.5px] font-semibold text-white/90">{bar.label}</span>
                          <span className="font-mono text-[8.5px] text-white/50 truncate max-w-full">{bar.value}</span>
                        </div>
                      );
                    })}
                  </div>
                </ChamferPanel>
              )}

              {panels.accounts && (
                <ChamferPanel
                  title="Accounts"
                  meta={`${connectedAccountsCount} of ${accounts.length} ready`}
                  palette={palette}
                  onClose={() => setPanels((p) => ({ ...p, accounts: false }))}
                >
                  <div className="grid grid-cols-2 gap-2">
                    {accounts.map((acc) => (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => onOpenAccountTarget?.(acc.target)}
                        className="flex items-center gap-2 text-left rounded px-1.5 py-1 hover:bg-white/10 transition-colors min-w-0"
                      >
                        <span
                          className="w-5 h-5 rounded-full flex items-center justify-center border shrink-0"
                          style={{
                            borderColor: acc.ok ? palette.accent : 'rgba(255,255,255,0.2)',
                            backgroundColor: acc.ok ? palette.accentSoft : 'transparent',
                          }}
                        >
                          {acc.id === 'gmail' ? (
                            <Mail className="w-2.5 h-2.5" style={{ color: acc.ok ? palette.accent : 'rgba(255,255,255,0.45)' }} />
                          ) : acc.id === 'browser' ? (
                            <Compass className="w-2.5 h-2.5" style={{ color: palette.accent }} />
                          ) : (
                            <Link2 className="w-2.5 h-2.5" style={{ color: acc.ok ? palette.accent : 'rgba(255,255,255,0.45)' }} />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="text-[10.5px] font-medium text-white truncate leading-tight">{acc.label}</p>
                          <p className="text-[9px] text-white/50 truncate leading-tight">{acc.status}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                </ChamferPanel>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Quick Type Command Modal (when clicking Type on dock) */}
      {typeModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setTypeModalOpen(false)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="itachi-chamfer w-full max-w-lg p-[1px]"
            style={{ background: palette.accent, boxShadow: `0 0 36px ${palette.accentGlow}` }}
          >
            <div className="itachi-chamfer p-4 sm:p-5 space-y-3" style={{ backgroundColor: `rgba(${palette.panelBg}, 0.96)` }}>
              <div className="flex items-center justify-between">
                <p className="font-mono text-xs uppercase tracking-[0.14em]" style={{ color: palette.accent }}>
                  Run Research Query
                </p>
                <button type="button" onClick={() => setTypeModalOpen(false)} className="text-white/60 hover:text-white">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <input
                type="text"
                autoFocus
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                placeholder="Example: NVIDIA, RTX 5080, Mr. Bean, Itachi Uchiha..."
                className="w-full px-3.5 py-2.5 text-sm bg-black/60 border text-white placeholder:text-white/40 focus:outline-none"
                style={{ borderColor: palette.border }}
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTypeModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-white/75 border border-white/15 hover:bg-white/10"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!queryInput.trim() || isResearching}
                  className="px-4 py-1.5 text-xs font-semibold text-white border disabled:opacity-40"
                  style={{ borderColor: palette.accent, backgroundColor: palette.accent }}
                >
                  Research Now
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Appearance or Saved Reports Side Drawer */}
      {drawerMode !== 'none' && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex justify-end"
          onClick={() => setDrawerMode('none')}
        >
          <aside
            className="w-full max-w-md h-full border-l flex flex-col overflow-hidden"
            style={{
              backgroundColor: `rgba(${palette.panelBg}, 0.96)`,
              borderColor: palette.border,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 px-4 py-3.5 border-b flex items-center justify-between gap-2" style={{ borderColor: palette.border }}>
              <h2 className="text-sm font-semibold text-white">
                {drawerMode === 'appearance' ? 'Itachi Research Appearance' : 'Saved Reports'}
              </h2>
              <button
                type="button"
                onClick={() => setDrawerMode('none')}
                aria-label="Close panel"
                className="p-1.5 text-white/75 hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {drawerMode === 'appearance' ? (
                <CharacterAppearanceSettings
                  settings={settings}
                  userKey={userKey}
                  characterImageUrl={characterImageUrl}
                  onChange={onChangeSettings}
                  onSave={onSaveSettings}
                  onCharacterChanged={onCharacterChanged}
                  compact
                />
              ) : savedReports.length === 0 ? (
                <p className="text-xs text-white/60 py-10 text-center">
                  No saved research reports yet. Open any research result and click Save.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {savedReports.map((item) => (
                    <div
                      key={item.id}
                      className="itachi-chamfer-sm border p-3 flex items-start justify-between gap-2"
                      style={{ borderColor: palette.border, backgroundColor: palette.surfaceBg }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onOpenSavedReport(item);
                          setMinimized(false);
                          setDrawerMode('none');
                        }}
                        className="text-left flex-1 min-w-0"
                      >
                        <p className="text-[10px] font-mono uppercase tracking-[0.08em]" style={{ color: palette.accent }}>
                          {item.category} · {item.sourceCount} sources
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-white truncate">{item.topic}</p>
                        <p className="mt-1 text-xs text-white/65 line-clamp-2">{item.summary}</p>
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${item.topic}`}
                        onClick={() => onDeleteSavedReport(item.id)}
                        className="p-1.5 text-white/55 hover:text-rose-300 hover:bg-rose-500/15 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* LAYER 5: Bottom Chamfered Navigation Dock (Screenshot 1 exact structure) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-2 sm:bottom-3 z-40 px-2 flex justify-center">
        <div
          className="pointer-events-auto itachi-glow-strong max-w-full"
          style={{ '--hud-glow': palette.accentGlow } as React.CSSProperties}
        >
          <div
            className="itachi-chamfer-dock p-[1.2px] max-w-full"
            style={{
              background: `linear-gradient(90deg, ${palette.accent}, rgba(255,255,255,0.4), ${palette.accent})`,
            }}
          >
            <nav
              aria-label="Itachi HUD dock"
              className="itachi-chamfer-dock flex items-center gap-0.5 sm:gap-1 px-2 sm:px-3 py-1.5 backdrop-blur-xl overflow-x-auto no-scrollbar"
              style={{ backgroundColor: `rgba(${palette.panelBg}, 0.94)` }}
            >
              <DockButton icon={Mic} label="Talk" active={telemetry.micActive} accent={palette.accent} onClick={onToggleMic} />
              <DockButton
                icon={Keyboard}
                label="Type"
                active={typeModalOpen}
                accent={palette.accent}
                onClick={() => {
                  if (!report && inputRef.current) {
                    inputRef.current.focus();
                  } else {
                    setTypeModalOpen(true);
                  }
                }}
              />
              <DockButton icon={Calendar} label="Today" active={panels.today} accent={palette.accent} onClick={() => togglePanelGroup('today')} />
              <DockButton icon={Activity} label="System" active={panels.cores && panels.system} accent={palette.accent} onClick={() => togglePanelGroup('system')} />
              <DockButton icon={HardDrive} label="Storage" active={panels.storage} accent={palette.accent} onClick={() => togglePanelGroup('storage')} />
              <DockButton icon={Link2} label="Accounts" active={panels.accounts} accent={palette.accent} onClick={() => togglePanelGroup('accounts')} />
              <DockButton icon={Bookmark} label="Saved" active={drawerMode === 'saved'} accent={palette.accent} onClick={() => setDrawerMode(drawerMode === 'saved' ? 'none' : 'saved')} />
              <DockButton icon={Search} label="Sharingan" active={false} accent={palette.accent} onClick={handleCycleTheme} />
              <DockButton icon={Settings} label="Controls" active={drawerMode === 'appearance'} accent={palette.accent} onClick={() => setDrawerMode(drawerMode === 'appearance' ? 'none' : 'appearance')} />
              {onBackHome && (
                <DockButton icon={X} label="Close" active={false} accent={palette.accent} onClick={onBackHome} />
              )}
            </nav>
          </div>
        </div>
      </div>
    </div>
  );
};

interface DockButtonProps {
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  label: string;
  active: boolean;
  accent: string;
  onClick: () => void;
}

const DockButton: React.FC<DockButtonProps> = ({ icon: Icon, label, active, accent, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="flex flex-col items-center justify-center gap-0.5 px-2 sm:px-2.5 py-1 rounded-md min-w-[46px] sm:min-w-[54px] transition-colors hover:bg-white/10 shrink-0"
  >
    <span
      className="w-6 h-6 rounded-full flex items-center justify-center border"
      style={{
        borderColor: active ? accent : 'rgba(255,255,255,0.28)',
        backgroundColor: active ? 'rgba(239,68,68,0.18)' : 'rgba(0,0,0,0.4)',
      }}
    >
      <Icon className="w-3 h-3" style={{ color: active ? accent : 'rgba(255,255,255,0.85)' }} />
    </span>
    <span className="text-[9.5px] font-medium whitespace-nowrap" style={{ color: active ? '#FFFFFF' : 'rgba(255,255,255,0.72)' }}>
      {label}
    </span>
  </button>
);
