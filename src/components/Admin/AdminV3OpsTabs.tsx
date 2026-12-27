import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  CalendarClock,
  CheckCircle2,
  Cpu,
  Database,
  Megaphone,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  Sliders,
  Trash2,
  X,
} from 'lucide-react';
import { apiClient } from '../../services/apiClient.ts';
import type {
  FeatureFlagsConfig,
  SubscriptionPlan,
  SystemAnnouncementRecord,
  SystemMonitoringSnapshot,
} from '../../types/faiza.ts';

// ---------------- FEATURE FLAGS TAB ----------------
const FEATURE_ITEMS: Array<{
  key: keyof FeatureFlagsConfig;
  title: string;
  desc: string;
}> = [
  {
    key: 'voiceAssistant',
    title: 'Voice Assistant & Neural TTS',
    desc: 'Enable speech synthesis, voice playback, and live voice duplex conversations.',
  },
  {
    key: 'floatingCompanion',
    title: 'Floating Companion Overlay',
    desc: 'Allow the interactive floating FAIZA companion pet / quick overlay widget.',
  },
  {
    key: 'proactiveIntelligence',
    title: 'Proactive Intelligence & Check-Ins',
    desc: 'Generate ambient reminders, follow-ups, and proactive call prompts.',
  },
  {
    key: 'businessmanMode',
    title: 'Businessman & Strategy Mode',
    desc: 'Enable dedicated business analytics, financial modeling, and startup advisory workspace.',
  },
  {
    key: 'islamicMode',
    title: 'Islamic Companion Mode',
    desc: 'Enable dedicated Islamic guidance, madhhab context, and transliteration workspace.',
  },
  {
    key: 'savageEngine',
    title: 'Elite Savage Roast Engine V2',
    desc: 'Enable context-aware Savage Mode, 15 comedy styles, voice attitude & comeback triggers.',
  },
  {
    key: 'tradingVision',
    title: 'Trading Vision Intelligence',
    desc: 'Enable candlestick structure analysis, Twelve Data market feed, and strategy validation.',
  },
  {
    key: 'screenVision',
    title: 'Screen Vision Capture',
    desc: 'Allow browser/screen capture vision analysis sessions.',
  },
  {
    key: 'gmailIntegration',
    title: 'Gmail OAuth Integration',
    desc: 'Enable Gmail inbox reading, drafting, and email composition commands.',
  },
  {
    key: 'companionBehaviors',
    title: 'Companion Personality & Memory',
    desc: 'Allow custom companion personality traits and long-term user memory recall.',
  },
];

export const AdminFeaturesTab: React.FC<{ onChanged?: () => void }> = ({ onChanged }) => {
  const [flags, setFlags] = useState<FeatureFlagsConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.getAdminFeatureFlags();
      setFlags(res.flags);
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to load feature flags.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleToggle = async (key: keyof FeatureFlagsConfig) => {
    if (!flags) return;
    const nextValue = !flags[key];
    const prev = flags;
    setSavingKey(key);
    setNotice(null);
    setFlags({ ...flags, [key]: nextValue });
    try {
      const res = await apiClient.updateAdminFeatureFlags({ [key]: nextValue });
      setFlags(res.flags);
      setNotice({ ok: true, text: `Feature "${key}" turned ${nextValue ? 'ON' : 'OFF'}.` });
      onChanged?.();
    } catch (err) {
      setFlags(prev);
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to update feature flag.',
      });
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0C1220] p-4">
        <div className="flex items-center gap-2.5">
          <Sliders className="w-4 h-4 text-[#77DDF7]" />
          <div>
            <h2 className="text-sm font-semibold">Platform Feature Management</h2>
            <p className="text-xs text-[#8E9BB2]">
              Dynamically enable or pause major FAIZA subsystems across web and Android clients.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 text-xs hover:border-[#77DDF7]/60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {notice && (
        <div
          className={`p-3 rounded-lg border text-xs ${
            notice.ok
              ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          }`}
        >
          {notice.text}
        </div>
      )}

      {flags && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {FEATURE_ITEMS.map((item) => {
            const enabled = flags[item.key];
            return (
              <div
                key={item.key}
                className="p-4 rounded-xl border border-white/10 bg-[#0C1220] flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-[#EAF0FA]">{item.title}</p>
                  <p className="mt-1 text-[11px] text-[#8E9BB2] leading-snug">{item.desc}</p>
                </div>
                <button
                  type="button"
                  disabled={savingKey === item.key}
                  onClick={() => void handleToggle(item.key)}
                  className={`px-3 py-1 rounded-lg font-mono text-[11px] font-semibold border whitespace-nowrap shrink-0 transition-colors ${
                    enabled
                      ? 'bg-[#77DDF7]/15 text-[#77DDF7] border-[#77DDF7]/45'
                      : 'bg-[#070911] text-[#8E9BB2] border-white/10'
                  }`}
                >
                  {enabled ? 'ENABLED' : 'PAUSED'}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ---------------- SYSTEM MONITORING TAB ----------------
export const AdminMonitoringTab: React.FC = () => {
  const [snapshot, setSnapshot] = useState<SystemMonitoringSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.getAdminMonitoring();
      setSnapshot(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load monitoring metrics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) {
        void load();
      }
    }, 15000);
    const onVisibilityChange = () => {
      if (!document.hidden) {
        void load();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [autoRefresh, load]);

  const formatUptime = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${h}h ${m}m ${s}s`;
  };

  return (
    <div className="space-y-5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0C1220] p-4">
        <div className="flex items-center gap-2.5">
          <Activity className="w-4 h-4 text-[#77DDF7]" />
          <div>
            <h2 className="text-sm font-semibold">Live System Health &amp; Resource Monitor</h2>
            <p className="text-xs text-[#8E9BB2]">
              Backend API, PostgreSQL latency, Gemini key pool status, memory, and CPU load.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-[11px] text-[#8E9BB2]">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
            />
            Auto-refresh (15s)
          </label>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 hover:border-[#77DDF7]/60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-200">
          {error}
        </div>
      )}

      {snapshot && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl border border-white/10 bg-[#0C1220] space-y-1">
              <p className="text-[#8E9BB2]">Backend API</p>
              <p className="font-mono text-base font-semibold text-emerald-400">
                {snapshot.services.backendApi.status} · v{snapshot.services.backendApi.version}
              </p>
              <p className="font-mono text-[11px] text-[#8E9BB2]">
                Uptime: {formatUptime(snapshot.uptimeSeconds)}
              </p>
            </div>

            <div className="p-4 rounded-xl border border-white/10 bg-[#0C1220] space-y-1">
              <p className="text-[#8E9BB2] flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-[#77DDF7]" />
                <span>PostgreSQL</span>
              </p>
              <p
                className={`font-mono text-base font-semibold ${
                  snapshot.services.postgresDb.status === 'CONNECTED'
                    ? 'text-emerald-400'
                    : 'text-rose-400'
                }`}
              >
                {snapshot.services.postgresDb.status}
              </p>
              <p className="font-mono text-[11px] text-[#77DDF7]">
                Ping Latency: {snapshot.services.postgresDb.latencyMs} ms
              </p>
            </div>

            <div className="p-4 rounded-xl border border-white/10 bg-[#0C1220] space-y-1">
              <p className="text-[#8E9BB2]">Gemini Key Pool</p>
              <p
                className={`font-mono text-base font-semibold ${
                  snapshot.services.geminiPool.status === 'READY'
                    ? 'text-emerald-400'
                    : snapshot.services.geminiPool.status === 'DEGRADED'
                      ? 'text-amber-300'
                      : 'text-rose-400'
                }`}
              >
                {snapshot.services.geminiPool.status}
              </p>
              <p className="font-mono text-[11px] text-[#8E9BB2]">
                OK: {snapshot.services.geminiPool.healthyKeys} · Cooldown:{' '}
                {snapshot.services.geminiPool.cooldownKeys} · Inv:{' '}
                {snapshot.services.geminiPool.invalidKeys}
              </p>
            </div>

            <div className="p-4 rounded-xl border border-white/10 bg-[#0C1220] space-y-1">
              <p className="text-[#8E9BB2] flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-[#B78CFF]" />
                <span>Process &amp; Host Load</span>
              </p>
              <p className="font-mono text-base font-semibold text-[#77DDF7]">
                RSS {snapshot.resources.rssMb} MB
              </p>
              <p className="font-mono text-[11px] text-[#8E9BB2]">
                Heap {snapshot.resources.heapUsedMb}/{snapshot.resources.heapTotalMb} MB · Load{' '}
                {snapshot.resources.loadAvg1m}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-white/10 bg-[#0C1220] space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">Memory &amp; Environment Telemetry</h3>
                <span className="font-mono text-[11px] text-[#8E9BB2]">
                  Firebase Auth: {snapshot.services.firebaseAuth.status}
                </span>
              </div>
              <div className="space-y-2 font-mono text-[11px]">
                <div>
                  <div className="flex justify-between mb-1">
                    <span>Node Heap Usage</span>
                    <span>
                      {snapshot.resources.heapUsedMb} / {snapshot.resources.heapTotalMb} MB
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-[#77DDF7]"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(
                            (snapshot.resources.heapUsedMb /
                              Math.max(1, snapshot.resources.heapTotalMb)) *
                              100
                          )
                        )}%`,
                      }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between mb-1">
                    <span>System RAM Used</span>
                    <span>
                      {snapshot.resources.systemTotalMb - snapshot.resources.systemFreeMb} /{' '}
                      {snapshot.resources.systemTotalMb} MB
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-[#B78CFF]"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.round(
                            ((snapshot.resources.systemTotalMb - snapshot.resources.systemFreeMb) /
                              Math.max(1, snapshot.resources.systemTotalMb)) *
                              100
                          )
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-white/10 bg-[#0C1220] space-y-2.5">
              <h3 className="font-semibold">Recent Errors &amp; Failovers</h3>
              {snapshot.recentErrors.length === 0 && snapshot.recentFailovers.length === 0 ? (
                <p className="text-[#8E9BB2] flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  All subsystems running cleanly with zero recent incidents.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-48 overflow-y-auto font-mono text-[11px]">
                  {snapshot.recentFailovers.slice(0, 5).map((f) => (
                    <div key={f.id} className="p-2 rounded bg-[#070911] border border-amber-400/25">
                      <span className="text-amber-300">
                        Failover {f.fromKeyLabel || '?'} → {f.toKeyLabel || '?'}
                      </span>{' '}
                      <span className="text-[#8E9BB2]">({f.model})</span>
                      <p className="text-[10px] text-[#CBD5EA] truncate">{f.reason}</p>
                    </div>
                  ))}
                  {snapshot.recentErrors.slice(0, 5).map((e) => (
                    <div key={e.id} className="p-2 rounded bg-[#070911] border border-rose-500/25">
                      <span className="text-rose-300">{e.endpoint}</span> · {e.model}
                      <p className="text-[10px] text-[#CBD5EA] truncate">{e.errorMessage}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

// ---------------- SYSTEM ANNOUNCEMENTS LIFECYCLE TAB ----------------
export const AdminAnnouncementsTab: React.FC<{ plans: SubscriptionPlan[] }> = ({ plans }) => {
  const [items, setItems] = useState<SystemAnnouncementRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState<'ANNOUNCEMENT' | 'SYSTEM' | 'SECURITY' | 'PLAN'>(
    'ANNOUNCEMENT'
  );
  const [scope, setScope] = useState<'ALL' | 'PLAN'>('ALL');
  const [targetPlanCode, setTargetPlanCode] = useState('PRO');
  const [scheduledAt, setScheduledAt] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.listAdminAnnouncements();
      setItems(res.announcements);
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to load announcements.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setMessage('');
    setCategory('ANNOUNCEMENT');
    setScope('ALL');
    setScheduledAt('');
  };

  const handleSave = async (publishNow: boolean) => {
    if (!title.trim() || !message.trim()) return;
    setSaving(true);
    setNotice(null);
    try {
      if (editingId) {
        const updated = await apiClient.updateAdminAnnouncement(editingId, {
          title: title.trim(),
          message: message.trim(),
          category,
          scope,
          targetPlanCode: scope === 'PLAN' ? targetPlanCode : null,
          scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : null,
          status: scheduledAt ? 'SCHEDULED' : 'DRAFT',
        });
        if (publishNow) {
          await apiClient.publishAdminAnnouncement(updated.announcement.id);
        }
        setNotice({
          ok: true,
          text: publishNow ? 'Announcement updated & published.' : 'Announcement updated.',
        });
      } else {
        await apiClient.createAdminAnnouncement({
          title: title.trim(),
          message: message.trim(),
          category,
          scope,
          targetPlanCode: scope === 'PLAN' ? targetPlanCode : null,
          scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : null,
          publishNow,
        });
        setNotice({
          ok: true,
          text: publishNow
            ? 'Announcement published to target users.'
            : scheduledAt
              ? 'Announcement scheduled.'
              : 'Draft announcement saved.',
        });
      }
      resetForm();
      await load();
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to save announcement.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 text-xs">
      <div className="p-5 rounded-xl bg-[#0C1220] border border-white/10 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-[#B78CFF]" />
            <h2 className="text-sm font-semibold">
              {editingId ? 'Edit System Announcement' : 'Broadcasts & Scheduled Announcements'}
            </h2>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 text-[#8E9BB2] hover:text-white"
            >
              <X className="w-3.5 h-3.5" /> Cancel Edit
            </button>
          )}
        </div>

        {notice && (
          <div
            className={`p-3 rounded-lg border ${
              notice.ok
                ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
            }`}
          >
            {notice.text}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[#8E9BB2] mb-1">Scope</label>
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value as 'ALL' | 'PLAN')}
              className="w-full px-3 py-2 rounded-lg bg-[#070911] border border-white/15"
            >
              <option value="ALL">All Users</option>
              <option value="PLAN">Specific Plan</option>
            </select>
          </div>
          {scope === 'PLAN' && (
            <div>
              <label className="block text-[#8E9BB2] mb-1">Target Plan</label>
              <select
                value={targetPlanCode}
                onChange={(e) => setTargetPlanCode(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#070911] border border-white/15"
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.code}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-[#8E9BB2] mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as typeof category)}
              className="w-full px-3 py-2 rounded-lg bg-[#070911] border border-white/15"
            >
              <option value="ANNOUNCEMENT">ANNOUNCEMENT</option>
              <option value="SYSTEM">SYSTEM</option>
              <option value="SECURITY">SECURITY</option>
              <option value="PLAN">PLAN</option>
            </select>
          </div>
          <div>
            <label className="block text-[#8E9BB2] mb-1">Schedule Time (Optional)</label>
            <input
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#070911] border border-white/15 font-mono"
            />
          </div>
        </div>

        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Announcement headline..."
          className="w-full px-3 py-2 rounded-lg bg-[#070911] border border-white/15"
        />

        <textarea
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Announcement body message..."
          className="w-full px-3 py-2 rounded-lg bg-[#070911] border border-white/15"
        />

        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            disabled={saving || !title.trim() || !message.trim()}
            onClick={() => void handleSave(false)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/15 hover:border-[#77DDF7]/50 disabled:opacity-45"
          >
            <CalendarClock className="w-3.5 h-3.5" />
            <span>{scheduledAt ? 'Save Schedule' : 'Save Draft'}</span>
          </button>
          <button
            type="button"
            disabled={saving || !title.trim() || !message.trim()}
            onClick={() => void handleSave(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911] disabled:opacity-45"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Publish Now</span>
          </button>
        </div>
      </div>

      {/* Announcements List */}
      <div className="rounded-xl border border-white/10 bg-[#0C1220] divide-y divide-white/10">
        {loading ? (
          <div className="p-6 text-center text-[#8E9BB2]">Loading announcements...</div>
        ) : items.length === 0 ? (
          <div className="p-6 text-center text-[#8E9BB2]">No scheduled or draft announcements yet.</div>
        ) : (
          items.map((ann) => (
            <div key={ann.id} className="p-4 flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded font-mono text-[10px] ${
                      ann.status === 'PUBLISHED'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : ann.status === 'SCHEDULED'
                          ? 'bg-[#77DDF7]/15 text-[#77DDF7]'
                          : ann.status === 'ARCHIVED'
                            ? 'bg-white/10 text-[#8E9BB2]'
                            : 'bg-[#B78CFF]/15 text-[#B78CFF]'
                    }`}
                  >
                    {ann.status}
                  </span>
                  <span className="font-mono text-[10px] text-[#8E9BB2]">
                    {ann.category} · {ann.scope === 'PLAN' ? `Plan ${ann.targetPlanCode}` : 'ALL USERS'}
                  </span>
                  {ann.scheduledAt && ann.status === 'SCHEDULED' && (
                    <span className="font-mono text-[10px] text-[#77DDF7]">
                      Scheduled: {new Date(ann.scheduledAt).toLocaleString()}
                    </span>
                  )}
                </div>
                <p className="font-semibold text-[#EAF0FA]">{ann.title}</p>
                <p className="text-[#CBD5EA] whitespace-pre-wrap">{ann.message}</p>
              </div>

              <div className="flex items-center gap-1.5">
                {ann.status !== 'PUBLISHED' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await apiClient.publishAdminAnnouncement(ann.id);
                      await load();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#17112A] border border-[#77DDF7]/45 text-[#77DDF7] text-[11px]"
                  >
                    <Send className="w-3 h-3" />
                    Publish
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(ann.id);
                    setTitle(ann.title);
                    setMessage(ann.message);
                    setCategory(ann.category);
                    setScope(ann.scope);
                    if (ann.targetPlanCode) setTargetPlanCode(ann.targetPlanCode);
                    setScheduledAt(
                      ann.scheduledAt
                        ? new Date(ann.scheduledAt).toISOString().slice(0, 16)
                        : ''
                    );
                  }}
                  className="p-1.5 rounded-lg border border-white/15 hover:border-[#77DDF7]/50"
                  title="Edit"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                {ann.status !== 'ARCHIVED' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await apiClient.updateAdminAnnouncement(ann.id, { status: 'ARCHIVED' });
                      await load();
                    }}
                    className="px-2 py-1.5 rounded-lg border border-white/15 text-[11px] text-[#8E9BB2]"
                  >
                    Archive
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    await apiClient.deleteAdminAnnouncement(ann.id);
                    await load();
                  }}
                  className="p-1.5 rounded-lg border border-rose-500/30 text-rose-400 hover:bg-rose-500/10"
                  title="Delete"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
