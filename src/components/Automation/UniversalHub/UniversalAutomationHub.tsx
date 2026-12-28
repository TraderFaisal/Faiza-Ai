import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bot,
  Cpu,
  History,
  Languages,
  Layers,
  LayoutDashboard,
  ListTodo,
  OctagonAlert,
  Pause,
  Play,
  Search,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Users,
  X,
} from 'lucide-react';
import { useFaiza } from '../../../contexts/FaizaContext.tsx';
import { UniversalAutoReplyDashboard } from '../../AutoReply/UniversalAutoReplyDashboard.tsx';
import { UniversalPermissionCenter } from '../../Permissions/UniversalPermissionCenter.tsx';
import { PermissionStatus } from '../PermissionStatus.tsx';
import {
  autoReplyOrchestrator,
  type AutoReplySnapshot,
} from '../../../services/autoReply/autoReplyOrchestrator.ts';
import {
  automationQueue,
  type AutomationQueueTask,
} from '../../../services/automation/AutomationQueue.ts';
import { ConfirmDialog } from './HubPrimitives.tsx';
import {
  AiPersonalityScreen,
  AppCompatibilityScreen,
  AutomationDashboardScreen,
  ContactRulesScreen,
  type HubScreenId,
} from './HubScreensPrimary.tsx';
import {
  ActiveTaskMonitorScreen,
  AiProviderStatusScreen,
  AutomationHistoryScreen,
  ExecutionDiagnosticsScreen,
  SafetyCenterScreen,
  TaskPlannerScreen,
} from './HubScreensOps.tsx';

const HUB_SCREENS: Array<{
  id: HubScreenId;
  label: string;
  keywords: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Command Center', keywords: 'master toggle kpi success rate overview', icon: LayoutDashboard },
  { id: 'auto-reply', label: 'Auto Reply', keywords: 'universal reply notification wizard consent', icon: Bot },
  { id: 'compatibility', label: 'App Compatibility', keywords: 'whatsapp telegram messenger instagram tiktok imo installed strategy', icon: Layers },
  { id: 'contacts', label: 'Contact Rules', keywords: 'allowlist blocklist delay cooldown avatar instructions', icon: Users },
  { id: 'personality', label: 'Reply & AI Mode', keywords: 'bangla banglish english tone signature quiet hours context window', icon: Languages },
  { id: 'planner', label: 'Task Planner', keywords: 'steps 25 retries timeout priority queue self-healing screenshot', icon: ListTodo },
  { id: 'monitor', label: 'Task Monitor', keywords: 'running queued pause cancel verify', icon: Activity },
  { id: 'history', label: 'History', keywords: 'logs replies sent failed pending ignored', icon: History },
  { id: 'diagnostics', label: 'Diagnostics', keywords: 'test automation listener accessibility remoteinput error codes', icon: Terminal },
  { id: 'permissions', label: 'Permissions', keywords: 'notification access accessibility battery foreground', icon: ShieldCheck },
  { id: 'safety', label: 'Safety Center', keywords: 'kill switch otp banking encryption retention delete history', icon: ShieldAlert },
  { id: 'providers', label: 'AI Providers', keywords: 'gemini deepseek groq openrouter fallback chain usage', icon: Cpu },
];

export const UniversalAutomationHub: React.FC<{ initialScreen?: HubScreenId }> = ({
  initialScreen = 'dashboard',
}) => {
  const { emergencyStopAll } = useFaiza();
  const [screen, setScreen] = useState<HubScreenId>(initialScreen);
  const [snap, setSnap] = useState<AutoReplySnapshot>(() => autoReplyOrchestrator.getSnapshot());
  const [tasks, setTasks] = useState<AutomationQueueTask[]>(() => automationQueue.getTasks());
  const [notice, setNotice] = useState<{ msg: string; tone: 'ok' | 'warn' | 'err' } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmKillOpen, setConfirmKillOpen] = useState(false);

  useEffect(() => {
    const unsubAuto = autoReplyOrchestrator.subscribe(setSnap);
    const unsubQueue = automationQueue.subscribe(setTasks);
    void automationQueue.hydrateFromBackend();
    return () => {
      unsubAuto();
      unsubQueue();
    };
  }, []);

  useEffect(() => {
    setScreen(initialScreen);
  }, [initialScreen]);

  const showNotice = (msg: string, tone: 'ok' | 'warn' | 'err' = 'ok') => {
    setNotice({ msg, tone });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.msg === msg ? null : prev));
    }, 4500);
  };

  const filteredNav = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return HUB_SCREENS;
    return HUB_SCREENS.filter(
      (s) => s.label.toLowerCase().includes(q) || s.keywords.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const statusLabel = snap.rules.masterKillSwitch
    ? 'KILL SWITCH'
    : snap.rules.globalAutomationPaused
      ? 'PAUSED'
      : snap.rules.masterEnabled
        ? 'ACTIVE'
        : 'STANDBY';

  const statusTone = snap.rules.masterKillSwitch
    ? 'border-rose-400/50 bg-rose-500/20 text-rose-200'
    : snap.rules.globalAutomationPaused
      ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
      : snap.rules.masterEnabled
        ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
        : 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200';

  return (
    <div className="space-y-4">
      {/* Glassmorphic Status Header */}
      <div className="rounded-2xl border border-cyan-400/30 bg-gradient-to-r from-[#071024]/90 via-[#0C1329]/90 to-[#140E2A]/90 backdrop-blur-md p-4 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`px-2 py-0.5 rounded border text-[10px] font-mono font-semibold ${statusTone}`}>
                {statusLabel}
              </span>
              <span className="px-2 py-0.5 rounded border border-violet-400/35 bg-violet-500/10 text-[10px] font-mono text-violet-200">
                MODE: {snap.rules.autoReplyMode}
              </span>
              <h2 className="text-sm sm:text-base font-semibold bg-gradient-to-r from-cyan-300 to-violet-300 bg-clip-text text-transparent">
                FAIZA Advanced Automation 4.0
              </h2>
            </div>
            <p className="text-[11px] text-slate-400">
              Auto Reply: {snap.rules.masterEnabled ? 'ON' : 'OFF'} · App Automation:{' '}
              {snap.rules.masterAppAutomationEnabled ? 'ON' : 'OFF'} · Max {snap.rules.taskSettings.maxSteps} steps ·
              Primary AI: {snap.rules.providerSettings.primaryProvider} → {snap.rules.providerSettings.secondaryProvider}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                if (snap.rules.globalAutomationPaused) {
                  await autoReplyOrchestrator.resumeAutomation();
                  showNotice('Global automation resumed.', 'ok');
                } else {
                  await autoReplyOrchestrator.pauseAutomation();
                  showNotice('Global automation paused.', 'warn');
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-violet-400/40 bg-violet-500/15 text-violet-200 hover:bg-violet-500/25 min-h-[36px]"
            >
              {snap.rules.globalAutomationPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              <span>{snap.rules.globalAutomationPaused ? 'Resume' : 'Pause All'}</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmKillOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 text-white hover:bg-rose-500 min-h-[36px]"
            >
              <OctagonAlert className="w-3.5 h-3.5" />
              <span>Kill Switch</span>
            </button>
          </div>
        </div>

        {/* Searchable Settings Bar */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search automation settings (e.g., WhatsApp, DeepSeek, OTP, quiet hours, steps, signature)..."
            className="w-full pl-9 pr-8 py-2 rounded-xl text-xs bg-[#050914]/90 border border-white/10 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/50"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div
          className={`px-3.5 py-2 rounded-xl border text-xs ${
            notice.tone === 'err'
              ? 'border-rose-400/40 bg-rose-500/15 text-rose-100'
              : notice.tone === 'warn'
                ? 'border-amber-400/40 bg-amber-500/15 text-amber-100'
                : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-100'
          }`}
        >
          {notice.msg}
        </div>
      )}

      {/* 12-Screen Navigation Strip */}
      <div className="flex overflow-x-auto gap-1.5 pb-1">
        {filteredNav.length === 0 ? (
          <p className="text-xs text-slate-400 px-2 py-1">No settings sections match "{searchQuery}".</p>
        ) : (
          filteredNav.map((item) => {
            const Icon = item.icon;
            const active = screen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setScreen(item.id)}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-semibold border transition-colors min-h-[36px] ${
                  active
                    ? 'border-cyan-400/60 bg-gradient-to-r from-cyan-500/20 to-violet-500/20 text-cyan-100 shadow-[0_0_12px_rgba(34,211,238,0.2)]'
                    : 'border-white/10 bg-[#0A1020]/70 text-slate-400 hover:text-slate-100 hover:border-cyan-400/35'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })
        )}
      </div>

      {/* Active Screen Content */}
      {screen === 'dashboard' && (
        <AutomationDashboardScreen snap={snap} tasks={tasks} onNavigate={setScreen} onNotice={showNotice} />
      )}
      {screen === 'auto-reply' && <UniversalAutoReplyDashboard />}
      {screen === 'compatibility' && (
        <AppCompatibilityScreen snap={snap} tasks={tasks} onNavigate={setScreen} onNotice={showNotice} />
      )}
      {screen === 'contacts' && (
        <ContactRulesScreen snap={snap} tasks={tasks} onNavigate={setScreen} onNotice={showNotice} />
      )}
      {screen === 'personality' && (
        <AiPersonalityScreen snap={snap} tasks={tasks} onNavigate={setScreen} onNotice={showNotice} />
      )}
      {screen === 'planner' && (
        <TaskPlannerScreen snap={snap} tasks={tasks} onNavigate={setScreen} onNotice={showNotice} />
      )}
      {screen === 'monitor' && (
        <ActiveTaskMonitorScreen snap={snap} tasks={tasks} onNavigate={setScreen} onNotice={showNotice} />
      )}
      {screen === 'history' && (
        <AutomationHistoryScreen snap={snap} tasks={tasks} onNavigate={setScreen} onNotice={showNotice} />
      )}
      {screen === 'diagnostics' && (
        <ExecutionDiagnosticsScreen snap={snap} tasks={tasks} onNavigate={setScreen} onNotice={showNotice} />
      )}
      {screen === 'permissions' && (
        <div className="space-y-6">
          <UniversalPermissionCenter />
          <div className="pt-5 border-t border-white/10">
            <PermissionStatus />
          </div>
        </div>
      )}
      {screen === 'safety' && (
        <SafetyCenterScreen snap={snap} tasks={tasks} onNavigate={setScreen} onNotice={showNotice} />
      )}
      {screen === 'providers' && (
        <AiProviderStatusScreen snap={snap} tasks={tasks} onNavigate={setScreen} onNotice={showNotice} />
      )}

      <ConfirmDialog
        open={confirmKillOpen}
        title="Engage Emergency Kill Switch?"
        message="This will immediately stop Universal Auto Reply, pause all queued automation tasks, and cancel any active device commands. You can safely release the Kill Switch later in the Safety Center."
        confirmLabel="Engage Kill Switch"
        tone="danger"
        onCancel={() => setConfirmKillOpen(false)}
        onConfirm={async () => {
          setConfirmKillOpen(false);
          await autoReplyOrchestrator.triggerKillSwitch();
          void emergencyStopAll('Emergency Stop from Universal Automation Hub 4.0');
          showNotice('Emergency Kill Switch engaged across all bridges.', 'err');
        }}
      />
    </div>
  );
};
