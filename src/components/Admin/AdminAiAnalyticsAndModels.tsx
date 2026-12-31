import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BarChart3,
  Cpu,
  GitBranch,
  RefreshCw,
  Save,
  ShieldAlert,
} from 'lucide-react';
import { apiClient } from '../../services/apiClient.ts';
import type {
  AiAnalyticsDashboard,
  ApiFailoverLogItem,
  ManagedApiKeyInfo,
  ModelInfrastructureConfig,
} from '../../types/faiza.ts';

const TEXT_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite',
  'gemini-4-hydrogen',
];

const TTS_MODELS = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'];
const LIVE_MODELS = ['gemini-4-live', 'gemini-3.8-live'];
const TRANSCRIBE_MODELS = ['gemini-3.5-transcribe', 'gemini-3.5-flash-lite', 'gemini-3.5-flash'];

const ALL_CONFIGURABLE_MODELS = Array.from(
  new Set([...TEXT_MODELS, ...TTS_MODELS, ...LIVE_MODELS, ...TRANSCRIBE_MODELS])
);

type SubTab = 'analytics' | 'models' | 'failovers';

export const AdminAiAnalyticsAndModels: React.FC<{
  keys?: ManagedApiKeyInfo[];
  onChanged?: () => void;
}> = ({ keys = [], onChanged }) => {
  const [subTab, setSubTab] = useState<SubTab>('analytics');
  const [days, setDays] = useState<7 | 14 | 30>(7);
  const [keyFilter, setKeyFilter] = useState<string>('');
  const [analytics, setAnalytics] = useState<AiAnalyticsDashboard | null>(null);
  const [modelConfig, setModelConfig] = useState<ModelInfrastructureConfig | null>(null);
  const [failovers, setFailovers] = useState<ApiFailoverLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingModels, setSavingModels] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [analyticsRes, modelRes, failoverRes] = await Promise.all([
        apiClient.getAdminAiAnalytics(days, keyFilter || null),
        apiClient.getAdminModelConfig(),
        apiClient.listAdminFailoverLogs(60),
      ]);
      setAnalytics(analyticsRes);
      setModelConfig(modelRes.config);
      setFailovers(failoverRes.logs);
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to load AI analytics & model settings.',
      });
    } finally {
      setLoading(false);
    }
  }, [days, keyFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSaveModels = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modelConfig) return;
    setSavingModels(true);
    setNotice(null);
    try {
      const res = await apiClient.updateAdminModelConfig(modelConfig);
      setModelConfig(res.config);
      setNotice({ ok: true, text: 'AI model routing & fallback chain updated.' });
      onChanged?.();
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to update model configuration.',
      });
    } finally {
      setSavingModels(false);
    }
  };

  const moveFallbackModel = (index: number, delta: -1 | 1) => {
    if (!modelConfig) return;
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= modelConfig.fallbackChain.length) return;
    const next = [...modelConfig.fallbackChain];
    const [item] = next.splice(index, 1);
    next.splice(nextIdx, 0, item);
    setModelConfig({ ...modelConfig, fallbackChain: next });
  };

  const toggleDisabledModel = (model: string) => {
    if (!modelConfig) return;
    const set = new Set(modelConfig.disabledModels || []);
    if (set.has(model)) set.delete(model);
    else set.add(model);
    setModelConfig({ ...modelConfig, disabledModels: Array.from(set) });
  };

  const maxDailyTotal = Math.max(
    1,
    ...(analytics?.dailyUsage.map((d) => d.total) || [1])
  );
  const maxDailyLatency = Math.max(
    100,
    ...(analytics?.dailyUsage.map((d) => d.avgLatencyMs) || [100])
  );

  return (
    <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0C1220] p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 pb-3">
        <div className="flex items-center gap-2.5">
          <BarChart3 className="w-4 h-4 text-[#77DDF7]" />
          <div>
            <h2 className="text-sm font-semibold">AI Usage Analytics, Model Manager &amp; Failover Audit</h2>
            <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
              Real-time Gemini call telemetry, latency trends, failover history, and live model selection.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070911] p-0.5 text-xs">
            {(
              [
                { id: 'analytics', label: 'Usage Analytics', icon: BarChart3 },
                { id: 'models', label: 'Model Manager', icon: Cpu },
                { id: 'failovers', label: `Failover Logs (${failovers.length})`, icon: GitBranch },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = subTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSubTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-colors ${
                    active
                      ? 'bg-[#17112A] text-[#77DDF7] font-medium'
                      : 'text-slate-500 dark:text-[#8E9BB2] hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-xs hover:border-[#77DDF7]/60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`p-3 rounded-lg border text-xs ${
            notice.ok
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
          }`}
        >
          {notice.text}
        </div>
      )}

      {subTab === 'analytics' && (
        <div className="space-y-5">
          {/* Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="inline-flex items-center gap-1.5">
              {([7, 14, 30] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDays(d)}
                  className={`px-3 py-1.5 rounded-lg border font-mono ${
                    days === d
                      ? 'border-[#77DDF7]/60 bg-[#77DDF7]/15 text-[#77DDF7]'
                      : 'border-white/10 bg-[#070911] text-[#8E9BB2]'
                  }`}
                >
                  {d}d
                </button>
              ))}
            </div>

            <select
              value={keyFilter}
              onChange={(e) => setKeyFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/15 font-mono text-xs"
            >
              <option value="">All Keys &amp; Sources</option>
              {keys
                .filter((k) => k.provider === 'GEMINI')
                .map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.label} ({k.keyMasked})
                  </option>
                ))}
            </select>
          </div>

          {analytics && (
            <>
              {/* KPI Summary Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10">
                  <p className="text-[11px] text-[#8E9BB2]">Total Requests ({days}d)</p>
                  <p className="mt-1 text-xl font-mono font-semibold tabular-nums">
                    {analytics.summary.totalRequests}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10">
                  <p className="text-[11px] text-[#8E9BB2]">Success Rate</p>
                  <p
                    className={`mt-1 text-xl font-mono font-semibold tabular-nums ${
                      analytics.summary.successRatePct >= 95
                        ? 'text-emerald-400'
                        : analytics.summary.successRatePct >= 80
                          ? 'text-amber-300'
                          : 'text-rose-400'
                    }`}
                  >
                    {analytics.summary.successRatePct}%
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10">
                  <p className="text-[11px] text-[#8E9BB2]">Avg Response Latency</p>
                  <p className="mt-1 text-xl font-mono font-semibold tabular-nums text-[#77DDF7]">
                    {analytics.summary.avgLatencyMs} ms
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10">
                  <p className="text-[11px] text-[#8E9BB2]">Key Failovers ({days}d)</p>
                  <p className="mt-1 text-xl font-mono font-semibold tabular-nums text-[#B78CFF]">
                    {analytics.summary.failoverEventsCount}
                  </p>
                </div>
              </div>

              {/* Daily Request Volume & Latency Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold">Daily Requests (Success vs Error)</span>
                    <span className="font-mono text-[10px] text-[#8E9BB2]">
                      <span className="text-[#77DDF7]">■ OK</span> ·{' '}
                      <span className="text-rose-400">■ ERR</span>
                    </span>
                  </div>
                  <svg viewBox="0 0 360 120" className="w-full h-32 overflow-visible">
                    {analytics.dailyUsage.map((day, idx) => {
                      const count = Math.max(1, analytics.dailyUsage.length);
                      const slotW = 360 / count;
                      const barW = Math.max(6, Math.min(22, slotW * 0.62));
                      const x = idx * slotW + (slotW - barW) / 2;
                      const okH = (day.success / maxDailyTotal) * 92;
                      const errH = (day.error / maxDailyTotal) * 92;
                      const yErr = 98 - errH;
                      const yOk = yErr - okH;
                      return (
                        <g key={day.date}>
                          <title>{`${day.date}: ${day.success} OK, ${day.error} ERR (${day.avgLatencyMs}ms)`}</title>
                          {okH > 0 && (
                            <rect
                              x={x}
                              y={yOk}
                              width={barW}
                              height={okH}
                              rx={2}
                              fill="#77DDF7"
                              fillOpacity={0.85}
                            />
                          )}
                          {errH > 0 && (
                            <rect
                              x={x}
                              y={yErr}
                              width={barW}
                              height={errH}
                              rx={2}
                              fill="#FB7185"
                              fillOpacity={0.9}
                            />
                          )}
                          {(count <= 14 || idx % 3 === 0) && (
                            <text
                              x={x + barW / 2}
                              y={114}
                              textAnchor="middle"
                              fontSize="8"
                              fill="#8E9BB2"
                            >
                              {day.date.slice(5)}
                            </text>
                          )}
                        </g>
                      );
                    })}
                  </svg>
                </div>

                <div className="p-4 rounded-xl bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold">Average Latency Trend (ms)</span>
                    <span className="font-mono text-[10px] text-[#B78CFF]">
                      Peak {maxDailyLatency}ms
                    </span>
                  </div>
                  <svg viewBox="0 0 360 120" className="w-full h-32 overflow-visible">
                    {(() => {
                      const items = analytics.dailyUsage;
                      if (items.length === 0) return null;
                      const pts = items.map((d, i) => {
                        const x =
                          items.length === 1 ? 180 : 12 + (i / (items.length - 1)) * 336;
                        const y = 96 - (d.avgLatencyMs / maxDailyLatency) * 84;
                        return { x, y, d };
                      });
                      const path = pts
                        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
                        .join(' ');
                      return (
                        <>
                          <path
                            d={path}
                            fill="none"
                            stroke="#B78CFF"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          {pts.map((p) => (
                            <g key={p.d.date}>
                              <title>{`${p.d.date}: ${p.d.avgLatencyMs}ms`}</title>
                              <circle cx={p.x} cy={p.y} r={3} fill="#77DDF7" />
                            </g>
                          ))}
                        </>
                      );
                    })()}
                  </svg>
                </div>
              </div>

              {/* Per-Key Quota & Health + Model Breakdown */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 space-y-3">
                  <h3 className="font-semibold flex items-center gap-2">
                    <Activity className="w-3.5 h-3.5 text-[#77DDF7]" />
                    <span>API Key Health &amp; Quota Utilization</span>
                  </h3>
                  {analytics.keyBreakdown.length === 0 ? (
                    <p className="text-[#8E9BB2]">No key usage recorded in this window.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {analytics.keyBreakdown.map((kb, idx) => {
                        const pct = kb.dailyQuotaLimit
                          ? Math.min(100, Math.round((kb.requestsToday / kb.dailyQuotaLimit) * 100))
                          : null;
                        return (
                          <div
                            key={`${kb.keyId || 'env'}-${idx}`}
                            className="p-2.5 rounded-lg border border-white/10 bg-[#0C1220] space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium truncate">{kb.keyLabel}</span>
                              <span className="font-mono text-[10px] text-[#77DDF7]">
                                {kb.healthStatus} · {kb.avgLatencyMs}ms
                              </span>
                            </div>
                            <div className="flex items-center justify-between font-mono text-[11px] text-[#8E9BB2]">
                              <span>
                                Req: {kb.totalRequests} · OK: {kb.successCount} · Err: {kb.errorCount}
                              </span>
                              <span>
                                Today: {kb.requestsToday}
                                {kb.dailyQuotaLimit ? `/${kb.dailyQuotaLimit}` : ''}
                              </span>
                            </div>
                            {pct !== null && (
                              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    pct >= 90 ? 'bg-rose-400' : pct >= 70 ? 'bg-amber-300' : 'bg-[#77DDF7]'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="p-4 rounded-xl bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 space-y-3">
                  <h3 className="font-semibold">Model Usage Breakdown</h3>
                  {analytics.modelBreakdown.length === 0 ? (
                    <p className="text-[#8E9BB2]">No model usage recorded in this window.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left font-mono text-[11px]">
                        <thead>
                          <tr className="border-b border-white/10 text-[#8E9BB2]">
                            <th className="py-1.5 pr-2">Model</th>
                            <th className="py-1.5 px-2">Req</th>
                            <th className="py-1.5 px-2">Err</th>
                            <th className="py-1.5 pl-2 text-right">Latency</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/10">
                          {analytics.modelBreakdown.map((m) => (
                            <tr key={m.model}>
                              <td className="py-1.5 pr-2 text-[#EAF0FA]">{m.model}</td>
                              <td className="py-1.5 px-2">{m.total}</td>
                              <td className={`py-1.5 px-2 ${m.error > 0 ? 'text-rose-400' : ''}`}>
                                {m.error}
                              </td>
                              <td className="py-1.5 pl-2 text-right text-[#77DDF7]">
                                {m.avgLatencyMs}ms
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {analytics.recentErrors.length > 0 && (
                    <div className="pt-2 border-t border-white/10 space-y-1.5">
                      <p className="font-semibold text-rose-300 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Recent Errors
                      </p>
                      <div className="space-y-1 max-h-36 overflow-y-auto font-mono text-[10px]">
                        {analytics.recentErrors.slice(0, 6).map((err) => (
                          <div key={err.id} className="p-2 rounded bg-rose-500/10 border border-rose-500/20">
                            <div className="flex justify-between text-rose-300">
                              <span>{err.endpoint}</span>
                              <span>{new Date(err.createdAt).toLocaleTimeString()}</span>
                            </div>
                            <p className="text-[#CBD5EA] truncate">{err.errorMessage}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {subTab === 'models' && modelConfig && (
        <form onSubmit={handleSaveModels} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] text-[#8E9BB2] mb-1">Default Chat Model</label>
              <select
                value={modelConfig.defaultChatModel}
                onChange={(e) =>
                  setModelConfig({ ...modelConfig, defaultChatModel: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#070911] border border-white/15 font-mono"
              >
                {TEXT_MODELS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#8E9BB2] mb-1">Fast Tier Model</label>
              <select
                value={modelConfig.fastModel}
                onChange={(e) => setModelConfig({ ...modelConfig, fastModel: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#070911] border border-white/15 font-mono"
              >
                {TEXT_MODELS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#8E9BB2] mb-1">Smart / Conversation Model</label>
              <select
                value={modelConfig.conversationModel}
                onChange={(e) =>
                  setModelConfig({ ...modelConfig, conversationModel: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#070911] border border-white/15 font-mono"
              >
                {TEXT_MODELS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#8E9BB2] mb-1">Deep Reasoning Model</label>
              <select
                value={modelConfig.deepModel}
                onChange={(e) => setModelConfig({ ...modelConfig, deepModel: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#070911] border border-white/15 font-mono"
              >
                {TEXT_MODELS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-[#8E9BB2] mb-1">TTS Primary Model</label>
              <select
                value={modelConfig.ttsModel}
                onChange={(e) => setModelConfig({ ...modelConfig, ttsModel: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#070911] border border-white/15 font-mono"
              >
                {TTS_MODELS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#8E9BB2] mb-1">TTS Fallback Model</label>
              <select
                value={modelConfig.ttsFallbackModel}
                onChange={(e) =>
                  setModelConfig({ ...modelConfig, ttsFallbackModel: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#070911] border border-white/15 font-mono"
              >
                {TTS_MODELS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#8E9BB2] mb-1">Live Voice Primary</label>
              <select
                value={modelConfig.liveVoiceModel}
                onChange={(e) =>
                  setModelConfig({ ...modelConfig, liveVoiceModel: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#070911] border border-white/15 font-mono"
              >
                {LIVE_MODELS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#8E9BB2] mb-1">Transcribe Model</label>
              <select
                value={modelConfig.transcribeModel}
                onChange={(e) =>
                  setModelConfig({ ...modelConfig, transcribeModel: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#070911] border border-white/15 font-mono"
              >
                {TRANSCRIBE_MODELS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-white dark:bg-[#070911] border border-white/10 space-y-2.5">
              <p className="font-semibold">Ordered Fallback Chain</p>
              <p className="text-[11px] text-[#8E9BB2]">
                When the selected chat model hits a quota or transient failure, FAIZA steps down in this order.
              </p>
              <div className="space-y-1.5">
                {modelConfig.fallbackChain.map((m, idx) => (
                  <div
                    key={m}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#0C1220] border border-white/10 font-mono"
                  >
                    <span>
                      {idx + 1}. {m}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveFallbackModel(idx, -1)}
                        className="p-1 rounded border border-white/10 disabled:opacity-35"
                        title="Move up"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === modelConfig.fallbackChain.length - 1}
                        onClick={() => moveFallbackModel(idx, 1)}
                        className="p-1 rounded border border-white/10 disabled:opacity-35"
                        title="Move down"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-[#070911] border border-white/10 space-y-2.5">
              <p className="font-semibold flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-300" />
                <span>Disabled Models</span>
              </p>
              <p className="text-[11px] text-[#8E9BB2]">
                Checked models are blocked from automated routing &amp; fallback selection.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-[11px]">
                {ALL_CONFIGURABLE_MODELS.map((m) => {
                  const isDisabled = modelConfig.disabledModels.includes(m);
                  return (
                    <label
                      key={m}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer ${
                        isDisabled
                          ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                          : 'border-white/10 bg-[#0C1220] text-[#CBD5EA]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isDisabled}
                        onChange={() => toggleDisabledModel(m)}
                      />
                      <span className="truncate">{m}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingModels}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911] disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingModels ? 'Saving...' : 'Save Model Infrastructure'}</span>
            </button>
          </div>
        </form>
      )}

      {subTab === 'failovers' && (
        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070911] overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-white/10 text-[#8E9BB2] text-[11px]">
                <th className="py-2.5 px-3">Time</th>
                <th className="py-2.5 px-3">From Key → To Key</th>
                <th className="py-2.5 px-3">Model / Endpoint</th>
                <th className="py-2.5 px-3">HTTP / Latency</th>
                <th className="py-2.5 px-3">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 text-[11px]">
              {failovers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-[#8E9BB2]">
                    No API failover events recorded yet.
                  </td>
                </tr>
              ) : (
                failovers.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 px-3 whitespace-nowrap text-[#8E9BB2]">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="text-rose-300">{log.fromKeyLabel || 'Primary'}</span>
                      <span className="mx-1.5 text-[#8E9BB2]">→</span>
                      <span className="text-emerald-300">{log.toKeyLabel || 'Fallback'}</span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="text-[#77DDF7]">{log.model}</span>
                      <span className="block text-[10px] text-[#8E9BB2]">{log.endpoint}</span>
                    </td>
                    <td className="py-2.5 px-3 tabular-nums">
                      {log.httpStatus ? `HTTP ${log.httpStatus}` : 'NET'} · {log.latencyMs}ms
                    </td>
                    <td className="py-2.5 px-3 max-w-xs truncate text-[#CBD5EA]" title={log.reason}>
                      {log.reason}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
