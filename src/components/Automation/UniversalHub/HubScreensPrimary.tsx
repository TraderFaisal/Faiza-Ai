import React, { useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Languages,
  Layers,
  Pause,
  Play,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  Wand2,
} from 'lucide-react';
import { getAllMessagingAdapters } from '../../../services/autoReply/appAdapters.ts';
import { autoReplyOrchestrator, type AutoReplySnapshot } from '../../../services/autoReply/autoReplyOrchestrator.ts';
import type { AutomationQueueTask } from '../../../services/automation/AutomationQueue.ts';
import {
  DEFAULT_SIGNATURE_TEXT,
  type AutoReplyContactRule,
  type AutoReplyLanguage,
  type AutoReplyPersonality,
  type AutoReplyReplyLength,
} from '../../../types/autoReply.ts';

export type HubScreenId =
  | 'dashboard'
  | 'auto-reply'
  | 'compatibility'
  | 'contacts'
  | 'personality'
  | 'planner'
  | 'monitor'
  | 'history'
  | 'diagnostics'
  | 'permissions'
  | 'safety'
  | 'providers';

interface SharedProps {
  snap: AutoReplySnapshot;
  tasks: AutomationQueueTask[];
  onNavigate: (screen: HubScreenId) => void;
  onNotice: (msg: string, tone?: 'ok' | 'warn' | 'err') => void;
}

const CARD =
  'rounded-2xl border border-cyan-400/20 bg-[#0A1020]/75 backdrop-blur-md shadow-[0_0_24px_rgba(34,211,238,0.06)]';

export const AutomationDashboardScreen: React.FC<SharedProps> = ({
  snap,
  tasks,
  onNavigate,
  onNotice,
}) => {
  const { rules, history, quota, nativeStatus } = snap;
  const stats = useMemo(() => {
    let replied = 0;
    let pending = 0;
    let failed = 0;
    let ignored = 0;
    for (const h of history) {
      if (h.dismissed) continue;
      if (h.status === 'replied') replied += 1;
      else if (h.status === 'pending') pending += 1;
      else if (h.status === 'failed') failed += 1;
      else ignored += 1;
    }
    return { replied, pending, failed, ignored };
  }, [history]);

  const activeTasks = tasks.filter(
    (t) =>
      t.state === 'RUNNING' ||
      t.state === 'PLANNING' ||
      t.state === 'VERIFYING' ||
      t.state === 'RECOVERING'
  ).length;
  const queuedTasks = tasks.filter((t) => t.state === 'QUEUED').length;

  const pipelineStages = [
    'Notification',
    'App ID',
    'Sender',
    'Duplicate Guard',
    'Rules',
    'Context',
    'AI Draft',
    'Safety Check',
    'Approval',
    'RemoteInput',
    'Verify',
    'Log',
  ];

  const handleTogglePause = async () => {
    if (rules.globalAutomationPaused) {
      await autoReplyOrchestrator.resumeAutomation();
      onNotice('Global automation resumed.', 'ok');
    } else {
      await autoReplyOrchestrator.pauseAutomation();
      onNotice('Global automation paused safely.', 'warn');
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Replies Sent', value: stats.replied, accent: 'text-emerald-300', sub: 'Verified dispatches' },
          { label: 'Awaiting Approval', value: stats.pending, accent: 'text-cyan-300', sub: 'Safe draft queue' },
          { label: 'Active / Queued Tasks', value: `${activeTasks} / ${queuedTasks}`, accent: 'text-violet-300', sub: `Max ${rules.maxTaskSteps} steps` },
          { label: 'Blocked / Failed', value: `${stats.ignored} / ${stats.failed}`, accent: 'text-amber-300', sub: 'OTP, loops & errors' },
        ].map((kpi) => (
          <div key={kpi.label} className={`${CARD} p-4`}>
            <p className="text-[11px] text-slate-400">{kpi.label}</p>
            <p className={`text-2xl font-bold font-mono mt-1 ${kpi.accent}`}>{kpi.value}</p>
            <p className="text-[10px] text-slate-500 mt-1">{kpi.sub}</p>
          </div>
        ))}
      </div>

      {/* Live Auto-Reply Pipeline Overview */}
      <div className={`${CARD} p-4 space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-cyan-200">
            <Activity className="w-4 h-4 text-cyan-400" />
            <span>Universal Auto Reply Pipeline (12-Stage Deterministic Flow)</span>
          </div>
          <span className="text-[10px] font-mono text-slate-400">
            {nativeStatus?.notificationListenerConnected ? 'Listener Connected' : 'Web / Standby Mode'}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {pipelineStages.map((stage, idx) => (
            <React.Fragment key={stage}>
              <span className="px-2 py-1 rounded-md text-[10px] font-mono border border-cyan-400/25 bg-cyan-500/10 text-cyan-100">
                {stage}
              </span>
              {idx < pipelineStages.length - 1 && (
                <span className="text-violet-400/70 text-[10px]">→</span>
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Control Strip & Quick Launch */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className={`${CARD} p-4 space-y-3`}>
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-cyan-400" />
              <span>Engine Controls</span>
            </h3>
            <span className="text-[10px] font-mono text-violet-300">
              {rules.masterKillSwitch
                ? 'KILL SWITCH ON'
                : rules.globalAutomationPaused
                  ? 'PAUSED'
                  : rules.masterEnabled
                    ? 'ACTIVE'
                    : 'STANDBY'}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleTogglePause()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-violet-400/40 bg-violet-500/15 text-violet-200 hover:bg-violet-500/25"
            >
              {rules.globalAutomationPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              <span>{rules.globalAutomationPaused ? 'Resume Automation' : 'Global Pause'}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('auto-reply')}
              className="px-3 py-2 rounded-lg text-xs font-semibold border border-cyan-400/40 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25"
            >
              Open Auto Reply Center
            </button>
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="px-3 py-2 rounded-lg text-xs font-semibold border border-white/15 bg-white/5 text-slate-200 hover:border-cyan-400/40"
            >
              Plan New Task
            </button>
          </div>
          <p className="text-[11px] text-slate-400">
            Language mode:{' '}
            <span className="text-cyan-300 font-medium">
              {rules.autoMatchLanguage ? 'Auto-detect (Bangla / Banglish / English)' : rules.language}
            </span>{' '}
            · Signature:{' '}
            <span className="text-violet-300 font-medium">
              {rules.signatureEnabled ? `ON (${rules.signatureText})` : 'OFF (default)'}
            </span>
          </p>
        </div>

        <div className={`${CARD} p-4 space-y-3`}>
          <h3 className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-violet-400" />
            <span>AI Provider &amp; Safety Snapshot</span>
          </h3>
          <p className="text-xs text-slate-300">{quota.summary}</p>
          <div className="flex flex-wrap gap-2 text-[11px]">
            <span className="px-2 py-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 text-emerald-300">
              OTP / Auth Guard: {rules.ignoreOtpAndSecurity ? 'ON' : 'OFF'}
            </span>
            <span className="px-2 py-1 rounded-md border border-cyan-500/30 bg-cyan-500/10 text-cyan-300">
              Manual Approval: {rules.manualApprovalMode ? 'ON' : 'OFF'}
            </span>
            <span className="px-2 py-1 rounded-md border border-violet-500/30 bg-violet-500/10 text-violet-300">
              Consent: {rules.consentAccepted ? 'Granted' : 'Required'}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate('safety')}
              className="px-3 py-1.5 rounded-lg text-[11px] font-semibold border border-amber-400/40 bg-amber-500/10 text-amber-200"
            >
              Safety Center
            </button>
            <button
              type="button"
              onClick={() => onNavigate('providers')}
              className="px-3 py-1.5 rounded-lg text-[11px] font-semibold border border-cyan-400/35 bg-cyan-500/10 text-cyan-200"
            >
              Provider Status
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const AppCompatibilityScreen: React.FC<SharedProps> = ({ snap, onNotice }) => {
  const adapters = useMemo(() => getAllMessagingAdapters(), []);
  const [inspecting, setInspecting] = useState(false);
  const { rules, detectedCapabilities } = snap;

  const handleInspect = async () => {
    setInspecting(true);
    try {
      const res = await autoReplyOrchestrator.inspectActiveNotificationCapabilities();
      onNotice(
        res.notificationAccess
          ? `Inspected ${res.apps.length} active notification app(s).`
          : res.note || 'Enable Notification Access on Android to inspect live RemoteInput capabilities.',
        res.notificationAccess ? 'ok' : 'warn'
      );
    } finally {
      setInspecting(false);
    }
  };

  const toggleApp = async (appId: string) => {
    const enabledSet = new Set(rules.enabledAppIds);
    if (enabledSet.has(appId)) enabledSet.delete(appId);
    else enabledSet.add(appId);
    await autoReplyOrchestrator.updateRules({ enabledAppIds: Array.from(enabledSet) });
    onNotice(`Updated auto-reply toggle for ${appId}.`, 'ok');
  };

  return (
    <div className="space-y-4">
      <div className={`${CARD} p-4 flex flex-wrap items-center justify-between gap-3`}>
        <div>
          <h3 className="text-sm font-semibold text-cyan-200 flex items-center gap-2">
            <Layers className="w-4 h-4 text-cyan-400" />
            <span>App Compatibility Center &amp; Modular Adapters</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Official RemoteInput only. Detection-only apps (IMO, TikTok) never fake automatic inline sending.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleInspect()}
          disabled={inspecting}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-cyan-400/40 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${inspecting ? 'animate-spin' : ''}`} />
          <span>Inspect Live Notifications</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {adapters.map((adapter) => {
          const isEnabled = rules.enabledAppIds.includes(adapter.id);
          const ov = rules.perAppSettings?.[adapter.id] || {};
          const liveMatch = detectedCapabilities?.apps.find((a) =>
            adapter.packages.some((p) => p.toLowerCase() === a.packageName.toLowerCase())
          );

          return (
            <div key={adapter.id} className={`${CARD} p-4 space-y-2.5`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-xs font-semibold text-slate-100">{adapter.name}</h4>
                  <p className="text-[10px] font-mono text-slate-500">
                    {adapter.packages.length > 0 ? adapter.packages.join(', ') : 'Dynamic unlisted apps'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void toggleApp(adapter.id)}
                  className={`px-2.5 py-1 rounded-md text-[10px] font-semibold border ${
                    isEnabled
                      ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                      : 'border-white/15 bg-white/5 text-slate-400'
                  }`}
                >
                  {isEnabled ? 'Enabled' : 'Disabled'}
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                <span
                  className={`px-2 py-0.5 rounded border ${
                    adapter.reliableAutoSend
                      ? 'border-cyan-400/40 bg-cyan-500/10 text-cyan-200'
                      : 'border-amber-400/40 bg-amber-500/10 text-amber-200'
                  }`}
                >
                  {adapter.capability.mechanismLabel}
                </span>
                {liveMatch && (
                  <span className="px-2 py-0.5 rounded border border-emerald-400/40 bg-emerald-500/10 text-emerald-200">
                    Live: {liveMatch.hasRemoteInput ? 'RemoteInput Ready' : 'No Reply Action'}
                  </span>
                )}
              </div>

              <p className="text-[11px] text-slate-400">{adapter.adapterNotes}</p>
              <p className="text-[10px] text-violet-300/90">Fallback: {adapter.manualFallbackHint}</p>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10 text-[11px]">
                <label className="space-y-1">
                  <span className="text-slate-400">Cooldown (s)</span>
                  <input
                    type="number"
                    min={5}
                    max={3600}
                    value={ov.cooldownSeconds ?? rules.cooldownSeconds}
                    onChange={(e) =>
                      void autoReplyOrchestrator.setAppOverride(adapter.id, {
                        cooldownSeconds: Number(e.target.value) || rules.cooldownSeconds,
                      })
                    }
                    className="w-full px-2 py-1 rounded bg-[#050914] border border-white/15 text-slate-100"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-400">Max replies / chat</span>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={ov.maxRepliesPerConversation ?? rules.maxRepliesPerConversation}
                    onChange={(e) =>
                      void autoReplyOrchestrator.setAppOverride(adapter.id, {
                        maxRepliesPerConversation: Number(e.target.value) || rules.maxRepliesPerConversation,
                      })
                    }
                    className="w-full px-2 py-1 rounded bg-[#050914] border border-white/15 text-slate-100"
                  />
                </label>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const ContactRulesScreen: React.FC<SharedProps> = ({ snap, onNotice }) => {
  const { rules } = snap;
  const adapters = useMemo(() => getAllMessagingAdapters(), []);
  const [contactName, setContactName] = useState('');
  const [appId, setAppId] = useState('all');
  const [mode, setMode] = useState<'allow' | 'block'>('allow');
  const [preferredLanguage, setPreferredLanguage] = useState<AutoReplyLanguage | ''>('');
  const [preferredPersonality, setPreferredPersonality] = useState<AutoReplyPersonality | ''>('');
  const [customReply, setCustomReply] = useState('');
  const [knownInput, setKnownInput] = useState('');

  const addRule = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = contactName.trim();
    if (!clean) return;
    const rule: AutoReplyContactRule = {
      id: `cr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      contactName: clean,
      appId,
      mode,
      preferredLanguage: preferredLanguage || undefined,
      preferredPersonality: preferredPersonality || undefined,
      customReply: customReply.trim() || undefined,
    };
    await autoReplyOrchestrator.updateRules({
      contactRules: [rule, ...rules.contactRules],
    });
    setContactName('');
    setCustomReply('');
    onNotice(`Saved contact rule for "${clean}".`, 'ok');
  };

  const removeRule = async (id: string) => {
    await autoReplyOrchestrator.updateRules({
      contactRules: rules.contactRules.filter((r) => r.id !== id),
    });
  };

  const addKnown = async () => {
    const clean = knownInput.trim();
    if (!clean) return;
    await autoReplyOrchestrator.updateRules({
      knownContacts: Array.from(new Set([...rules.knownContacts, clean])),
    });
    setKnownInput('');
    onNotice(`Added "${clean}" to allowlist.`, 'ok');
  };

  return (
    <div className="space-y-4">
      <form onSubmit={(e) => void addRule(e)} className={`${CARD} p-4 space-y-3`}>
        <h3 className="text-sm font-semibold text-cyan-200 flex items-center gap-2">
          <Users className="w-4 h-4 text-cyan-400" />
          <span>Contact Rules Manager</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          <input
            type="text"
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            placeholder="Exact contact name..."
            className="px-3 py-2 rounded-lg bg-[#050914] border border-white/15 text-slate-100"
          />
          <select
            value={appId}
            onChange={(e) => setAppId(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#050914] border border-white/15 text-slate-100"
          >
            <option value="all">All Apps</option>
            {adapters.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value === 'block' ? 'block' : 'allow')}
            className="px-3 py-2 rounded-lg bg-[#050914] border border-white/15 text-slate-100"
          >
            <option value="allow">Allow Auto-Reply</option>
            <option value="block">Block Contact</option>
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          <select
            value={preferredLanguage}
            onChange={(e) => setPreferredLanguage(e.target.value as AutoReplyLanguage | '')}
            className="px-3 py-2 rounded-lg bg-[#050914] border border-white/15 text-slate-100"
          >
            <option value="">Default / Auto language</option>
            <option value="bangla">Bangla (বাংলা)</option>
            <option value="banglish">Banglish</option>
            <option value="english">English</option>
          </select>
          <select
            value={preferredPersonality}
            onChange={(e) => setPreferredPersonality(e.target.value as AutoReplyPersonality | '')}
            className="px-3 py-2 rounded-lg bg-[#050914] border border-white/15 text-slate-100"
          >
            <option value="">Default personality</option>
            <option value="normal">Normal</option>
            <option value="friendly">Friendly</option>
            <option value="professional">Professional</option>
            <option value="business_assistant">Business Assistant</option>
            <option value="girlfriend">Sweet Companion</option>
          </select>
          <input
            type="text"
            value={customReply}
            onChange={(e) => setCustomReply(e.target.value)}
            placeholder="Optional custom reply..."
            className="px-3 py-2 rounded-lg bg-[#050914] border border-white/15 text-slate-100"
          />
        </div>

        <button
          type="submit"
          disabled={!contactName.trim()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-cyan-400 to-violet-500 text-[#060913] disabled:opacity-45"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Contact Rule</span>
        </button>
      </form>

      <div className={`${CARD} p-4 space-y-2.5`}>
        <h4 className="text-xs font-semibold text-slate-200">Configured Rules ({rules.contactRules.length})</h4>
        {rules.contactRules.length === 0 ? (
          <p className="text-xs text-slate-500">No per-contact overrides added yet.</p>
        ) : (
          <div className="space-y-2">
            {rules.contactRules.map((cr) => (
              <div
                key={cr.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-white/10 bg-[#050914]/70 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-slate-100 truncate">
                    {cr.contactName}{' '}
                    <span className={cr.mode === 'block' ? 'text-rose-400' : 'text-emerald-400'}>
                      ({cr.mode})
                    </span>
                  </p>
                  <p className="text-[10px] text-slate-400 truncate">
                    App: {cr.appId}
                    {cr.preferredLanguage ? ` · ${cr.preferredLanguage}` : ''}
                    {cr.preferredPersonality ? ` · ${cr.preferredPersonality}` : ''}
                    {cr.customReply ? ` · Custom: "${cr.customReply}"` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void removeRule(cr.id)}
                  className="p-1.5 rounded text-slate-400 hover:text-rose-400"
                  aria-label="Remove contact rule"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className={`${CARD} p-4 space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
            <UserCheck className="w-4 h-4 text-violet-400" />
            <span>Known Contacts Allowlist</span>
          </div>
          <label className="inline-flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={rules.ignoreUnknownContacts}
              onChange={(e) =>
                void autoReplyOrchestrator.updateRules({ ignoreUnknownContacts: e.target.checked })
              }
            />
            <span>Ignore unknown contacts</span>
          </label>
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={knownInput}
            onChange={(e) => setKnownInput(e.target.value)}
            placeholder="Add trusted contact name..."
            className="flex-1 px-3 py-2 rounded-lg text-xs bg-[#050914] border border-white/15 text-slate-100"
          />
          <button
            type="button"
            onClick={() => void addKnown()}
            className="px-3 py-2 rounded-lg text-xs font-semibold border border-cyan-400/40 bg-cyan-500/15 text-cyan-200"
          >
            Add
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {rules.knownContacts.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() =>
                void autoReplyOrchestrator.updateRules({
                  knownContacts: rules.knownContacts.filter((c) => c !== name),
                })
              }
              className="px-2 py-1 rounded text-[11px] border border-white/15 bg-white/5 text-slate-200 hover:border-rose-400/50"
            >
              {name} ×
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export const AiPersonalityScreen: React.FC<SharedProps> = ({ snap, onNotice }) => {
  const { rules } = snap;
  const [sampleMsg, setSampleMsg] = useState('Vai kemon achen? Ajke meeting koytay?');
  const [previewOut, setPreviewOut] = useState<string | null>(null);
  const [previewMeta, setPreviewMeta] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const runPreview = async () => {
    if (!sampleMsg.trim() || busy) return;
    setBusy(true);
    try {
      const res = await autoReplyOrchestrator.previewReply({
        appId: 'whatsapp',
        sender: 'Preview Contact',
        messageText: sampleMsg.trim(),
      });
      if (res.ok && res.replyText) {
        setPreviewOut(res.replyText);
        setPreviewMeta(
          `Detected: ${res.detectedLanguage || rules.language} · Provider: ${res.provider || 'AI'} · Safety: ${res.safetyClassification?.level || 'safe'}`
        );
      } else {
        setPreviewOut(null);
        setPreviewMeta(res.reason || 'Could not generate preview.');
        onNotice(res.reason || 'Preview failed.', 'warn');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className={`${CARD} p-4 space-y-4`}>
        <h3 className="text-sm font-semibold text-cyan-200 flex items-center gap-2">
          <Languages className="w-4 h-4 text-cyan-400" />
          <span>AI Reply Intelligence, Language &amp; Signature</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-slate-400">Fallback Language</span>
            <select
              value={rules.language}
              onChange={(e) =>
                void autoReplyOrchestrator.updateRules({ language: e.target.value as AutoReplyLanguage })
              }
              className="w-full px-3 py-2 rounded-lg bg-[#050914] border border-white/15 text-slate-100"
            >
              <option value="banglish">Banglish</option>
              <option value="bangla">Bangla (বাংলা)</option>
              <option value="english">English</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Reply Personality</span>
            <select
              value={rules.personality}
              onChange={(e) =>
                void autoReplyOrchestrator.updateRules({
                  personality: e.target.value as AutoReplyPersonality,
                })
              }
              className="w-full px-3 py-2 rounded-lg bg-[#050914] border border-white/15 text-slate-100"
            >
              <option value="normal">Normal (Neutral &amp; Polite)</option>
              <option value="friendly">Friendly</option>
              <option value="professional">Professional</option>
              <option value="business_assistant">Business Assistant</option>
              <option value="girlfriend">Sweet Companion</option>
              {rules.allowSavageMode && <option value="savage">Savage (Opt-in)</option>}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-slate-400">Reply Length</span>
            <select
              value={rules.replyLength}
              onChange={(e) =>
                void autoReplyOrchestrator.updateRules({
                  replyLength: e.target.value as AutoReplyReplyLength,
                })
              }
              className="w-full px-3 py-2 rounded-lg bg-[#050914] border border-white/15 text-slate-100"
            >
              <option value="short">Short (1 sentence)</option>
              <option value="medium">Medium (1–2 sentences)</option>
              <option value="detailed">Detailed (2–4 sentences)</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <label className="flex items-center gap-2 p-2.5 rounded-lg border border-white/10 bg-[#050914]/60 cursor-pointer">
            <input
              type="checkbox"
              checked={rules.autoMatchLanguage}
              onChange={(e) =>
                void autoReplyOrchestrator.updateRules({ autoMatchLanguage: e.target.checked })
              }
            />
            <span>Auto-detect &amp; match Bangla / Banglish / English</span>
          </label>
          <label className="flex items-center gap-2 p-2.5 rounded-lg border border-white/10 bg-[#050914]/60 cursor-pointer">
            <input
              type="checkbox"
              checked={rules.preserveActiveFaizaPersonality}
              onChange={(e) =>
                void autoReplyOrchestrator.updateRules({
                  preserveActiveFaizaPersonality: e.target.checked,
                })
              }
            />
            <span>Preserve active FAIZA personality tone</span>
          </label>
        </div>

        {/* Custom Signature (Default OFF) */}
        <div className="p-3 rounded-xl border border-violet-400/25 bg-violet-500/5 space-y-2">
          <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
            <span className="font-semibold text-violet-200">Custom Reply Signature (Default: OFF)</span>
            <input
              type="checkbox"
              checked={rules.signatureEnabled}
              onChange={(e) =>
                void autoReplyOrchestrator.updateRules({ signatureEnabled: e.target.checked })
              }
            />
          </label>
          <input
            type="text"
            value={rules.signatureText}
            onChange={(e) => void autoReplyOrchestrator.updateRules({ signatureText: e.target.value })}
            placeholder={DEFAULT_SIGNATURE_TEXT}
            className="w-full px-3 py-2 rounded-lg text-xs bg-[#050914] border border-white/15 text-slate-100"
          />
          <p className="text-[10px] text-slate-400">
            Default: <span className="text-violet-300">{DEFAULT_SIGNATURE_TEXT}</span>. Appended idempotently only when enabled.
          </p>
        </div>

        {/* Separate Working Hours & Quiet Hours */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-xl border border-white/10 bg-[#050914]/60 space-y-2">
            <label className="flex items-center justify-between font-semibold text-cyan-200">
              <span>Working Hours (UTC+6)</span>
              <input
                type="checkbox"
                checked={rules.workingHours.enabled}
                onChange={(e) =>
                  void autoReplyOrchestrator.updateRules({
                    workingHours: { ...rules.workingHours, enabled: e.target.checked },
                  })
                }
              />
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                max={23}
                value={rules.workingHours.startHour}
                onChange={(e) =>
                  void autoReplyOrchestrator.updateRules({
                    workingHours: { ...rules.workingHours, startHour: Number(e.target.value) || 0 },
                  })
                }
                className="w-16 px-2 py-1 rounded bg-[#0A1020] border border-white/15"
              />
              <span>to</span>
              <input
                type="number"
                min={0}
                max={23}
                value={rules.workingHours.endHour}
                onChange={(e) =>
                  void autoReplyOrchestrator.updateRules({
                    workingHours: { ...rules.workingHours, endHour: Number(e.target.value) || 0 },
                  })
                }
                className="w-16 px-2 py-1 rounded bg-[#0A1020] border border-white/15"
              />
              <span className="text-[10px] text-slate-500">hrs</span>
            </div>
          </div>

          <div className="p-3 rounded-xl border border-white/10 bg-[#050914]/60 space-y-2">
            <label className="flex items-center justify-between font-semibold text-violet-200">
              <span>Quiet Hours (Suppress Replies)</span>
              <input
                type="checkbox"
                checked={rules.quietHours.enabled}
                onChange={(e) =>
                  void autoReplyOrchestrator.updateRules({
                    quietHours: { ...rules.quietHours, enabled: e.target.checked },
                  })
                }
              />
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                max={23}
                value={rules.quietHours.startHour}
                onChange={(e) =>
                  void autoReplyOrchestrator.updateRules({
                    quietHours: { ...rules.quietHours, startHour: Number(e.target.value) || 0 },
                  })
                }
                className="w-16 px-2 py-1 rounded bg-[#0A1020] border border-white/15"
              />
              <span>to</span>
              <input
                type="number"
                min={0}
                max={23}
                value={rules.quietHours.endHour}
                onChange={(e) =>
                  void autoReplyOrchestrator.updateRules({
                    quietHours: { ...rules.quietHours, endHour: Number(e.target.value) || 0 },
                  })
                }
                className="w-16 px-2 py-1 rounded bg-[#0A1020] border border-white/15"
              />
              <span className="text-[10px] text-slate-500">hrs</span>
            </div>
          </div>
        </div>

        <label className="block space-y-1 text-xs">
          <span className="text-slate-400">Custom Prompt Instructions</span>
          <textarea
            rows={2}
            value={rules.customPersonalityPrompt}
            onChange={(e) =>
              void autoReplyOrchestrator.updateRules({ customPersonalityPrompt: e.target.value })
            }
            placeholder="e.g., Speak warmly, avoid making promises about exact delivery times..."
            className="w-full px-3 py-2 rounded-lg bg-[#050914] border border-white/15 text-slate-100"
          />
        </label>
      </div>

      {/* Live AI Preview */}
      <div className={`${CARD} p-4 space-y-3`}>
        <h4 className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
          <Wand2 className="w-4 h-4 text-violet-400" />
          <span>Live Smart Reply Preview (Real Backend)</span>
        </h4>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={sampleMsg}
            onChange={(e) => setSampleMsg(e.target.value)}
            className="flex-1 px-3 py-2 rounded-lg text-xs bg-[#050914] border border-white/15 text-slate-100"
          />
          <button
            type="button"
            disabled={busy || !sampleMsg.trim()}
            onClick={() => void runPreview()}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-cyan-400 to-violet-500 text-[#060913] disabled:opacity-45"
          >
            {busy ? 'Generating...' : 'Generate Preview'}
          </button>
        </div>
        {previewOut && (
          <div className="p-3 rounded-lg border border-emerald-400/35 bg-emerald-500/10 text-xs text-emerald-100 whitespace-pre-wrap">
            <div className="flex items-center gap-1.5 text-[10px] text-emerald-300 mb-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{previewMeta}</span>
            </div>
            {previewOut}
          </div>
        )}
        {!previewOut && previewMeta && (
          <div className="p-2.5 rounded-lg border border-amber-400/35 bg-amber-500/10 text-[11px] text-amber-200 flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
            <span>{previewMeta}</span>
          </div>
        )}
      </div>
    </div>
  );
};
