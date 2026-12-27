import React, { useEffect, useState } from 'react';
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
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Users,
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

const HUB_SCREENS: Array<{ id: HubScreenId; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'auto-reply', label: 'Auto Reply', icon: Bot },
  { id: 'compatibility', label: 'App Compatibility', icon: Layers },
  { id: 'contacts', label: 'Contact Rules', icon: Users },
  { id: 'personality', label: 'AI Personality', icon: Languages },
  { id: 'planner', label: 'Task Planner', icon: ListTodo },
  { id: 'monitor', label: 'Task Monitor', icon: Activity },
  { id: 'history', label: 'History', icon: History },
  { id: 'diagnostics', label: 'Diagnostics', icon: Terminal },
  { id: 'permissions', label: 'Permissions', icon: ShieldCheck },
  { id: 'safety', label: 'Safety Center', icon: ShieldAlert },
  { id: 'providers', label: 'AI Providers', icon: Cpu },
];

export const UniversalAutomationHub: React.FC<{ initialScreen?: HubScreenId }> = ({
  initialScreen = 'dashboard',
}) => {
  const { emergencyStopAll } = useFaiza();
  const [screen, setScreen] = useState<HubScreenId>(initialScreen);
  const [snap, setSnap] = useState<AutoReplySnapshot>(() => autoReplyOrchestrator.getSnapshot());
  const [tasks, setTasks] = useState<AutomationQueueTask[]>(() => automationQueue.getTasks());
  const [notice, setNotice] = useState<{ msg: string; tone: 'ok' | 'warn' | 'err' } | null>(null);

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
      <div className="rounded-2xl border border-cyan-400/30 bg-gradient-to-r from-[#071024]/90 via-[#0C1329]/90 to-[#140E2A]/90 backdrop-blur-md p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`px-2 py-0.5 rounded border text-[10px] font-mono font-semibold ${statusTone}`}>
              {statusLabel}
            </span>
            <h2 className="text-sm sm:text-base font-semibold bg-gradient-to-r from-cyan-300 to-violet-300 bg-clip-text text-transparent">
              FAIZA Universal Automation Hub
            </h2>
          </div>
          <p className="text-[11px] text-slate-400">
            12-screen enterprise control plane · Max {snap.rules.maxTaskSteps} steps · Official RemoteInput &amp; Safety Classifier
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
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-violet-400/40 bg-violet-500/15 text-violet-200 hover:bg-violet-500/25"
          >
            {snap.rules.globalAutomationPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            <span>{snap.rules.globalAutomationPaused ? 'Resume' : 'Pause'}</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              await autoReplyOrchestrator.triggerKillSwitch();
              void emergencyStopAll('Emergency Stop from Universal Automation Hub');
              showNotice('Kill Switch & Emergency Stop engaged.', 'err');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 text-white hover:bg-rose-500"
          >
            <OctagonAlert className="w-3.5 h-3.5" />
            <span>Kill Switch</span>
          </button>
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
        {HUB_SCREENS.map((item) => {
          const Icon = item.icon;
          const active = screen === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setScreen(item.id)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors ${
                active
                  ? 'border-cyan-400/60 bg-gradient-to-r from-cyan-500/20 to-violet-500/20 text-cyan-100 shadow-[0_0_12px_rgba(34,211,238,0.2)]'
                  : 'border-white/10 bg-[#0A1020]/70 text-slate-400 hover:text-slate-100 hover:border-cyan-400/35'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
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
    </div>
  );
};
