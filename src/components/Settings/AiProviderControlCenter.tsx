import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Cpu,
  Eye,
  GripVertical,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Wrench,
  Zap,
} from 'lucide-react';
import { auth } from '../../lib/firebase.ts';
import { resolveApiUrl } from '../../utils/nativeRuntime.ts';
import { extractHttpErrorDetail, fetchWithRetry, safeParseJsonResponse } from '../../utils/safeJson.ts';
import type {
  OrchestratorConfig,
  OrchestratorStatusPayload,
  ProviderHealthSnapshot,
  ProviderTestResult,
  RoutingStrategy,
} from '../../types/aiOrchestrator.ts';

async function orchestratorFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await auth.currentUser?.getIdToken().catch(() => null);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init?.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetchWithRetry(resolveApiUrl(`/api/ai-orchestrator${path}`), {
    ...init,
    headers,
  });
  if (!res.ok) {
    const detail = await extractHttpErrorDetail(res, `AI Orchestrator (${path})`);
    throw new Error(detail.message);
  }
  return safeParseJsonResponse<T>(res, `AI Orchestrator (${path})`);
}

const STRATEGY_OPTIONS: Array<{ id: RoutingStrategy; label: string; desc: string }> = [
  { id: 'health_priority', label: 'Health + Priority', desc: 'Favors healthy providers in your priority order' },
  { id: 'priority', label: 'Strict Priority', desc: 'Always tries your exact drag-and-drop sequence' },
  { id: 'smart_capability', label: 'Smart Capability', desc: 'Balances vision, tools, reasoning & reliability' },
  { id: 'lowest_latency', label: 'Lowest Latency', desc: 'Routes to the fastest responding healthy provider' },
  { id: 'cost_aware', label: 'Cost-Aware', desc: 'Prefers free & low-cost healthy providers first' },
];

function getStatusStyles(status: ProviderHealthSnapshot['status']): string {
  switch (status) {
    case 'HEALTHY':
      return 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300';
    case 'DEGRADED':
      return 'border-amber-500/40 bg-amber-500/10 text-amber-300';
    case 'RATE_LIMITED':
    case 'COOLDOWN':
      return 'border-orange-500/40 bg-orange-500/10 text-orange-300';
    case 'AUTH_ERROR':
    case 'NO_BALANCE':
      return 'border-rose-500/40 bg-rose-500/10 text-rose-300';
    case 'DISABLED':
      return 'border-slate-600/50 bg-slate-800/50 text-slate-400';
    default:
      return 'border-white/10 bg-white/5 text-slate-400';
  }
}

export const AiProviderControlCenter: React.FC = () => {
  const [data, setData] = useState<OrchestratorStatusPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testingAll, setTestingAll] = useState(false);
  const [testResults, setTestResults] = useState<Record<string, ProviderTestResult>>({});
  const [message, setMessage] = useState<{ text: string; isError?: boolean } | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [showAddCustom, setShowAddCustom] = useState(false);

  // Custom provider draft form
  const [customLabel, setCustomLabel] = useState('');
  const [customBaseUrl, setCustomBaseUrl] = useState('');
  const [customModel, setCustomModel] = useState('');
  const [customApiKey, setCustomApiKey] = useState('');
  const [customVision, setCustomVision] = useState(false);
  const [customTools, setCustomTools] = useState(true);
  const [customReasoning, setCustomReasoning] = useState(false);

  const flash = useCallback((text: string, isError = false) => {
    setMessage({ text, isError });
    window.setTimeout(() => {
      setMessage((curr) => (curr?.text === text ? null : curr));
    }, 4500);
  }, []);

  const loadStatus = useCallback(async () => {
    try {
      const payload = await orchestratorFetch<OrchestratorStatusPayload>('/status');
      setData(payload);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Could not load AI Provider Control Center.', true);
    } finally {
      setLoading(false);
    }
  }, [flash]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const updateConfig = async (patch: Partial<OrchestratorConfig>, notice = 'Configuration saved.') => {
    setSaving(true);
    try {
      const updated = await orchestratorFetch<OrchestratorStatusPayload>('/config', {
        method: 'PUT',
        body: JSON.stringify(patch),
      });
      setData(updated);
      flash(notice);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Admin access required to modify AI orchestration settings.', true);
    } finally {
      setSaving(false);
    }
  };

  const movePriority = (providerId: string, direction: 'up' | 'down') => {
    if (!data) return;
    const list = [...data.providers.map((p) => p.providerId)];
    const idx = list.indexOf(providerId);
    if (idx === -1) return;
    const nextIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (nextIdx < 0 || nextIdx >= list.length) return;
    [list[idx], list[nextIdx]] = [list[nextIdx], list[idx]];
    void updateConfig(
      {
        providerPriority: list,
        primaryProvider: list[0],
        fallbackProvider: list[1] || list[0],
      },
      'Updated provider failover order.'
    );
  };

  const handleDropPriority = (targetId: string) => {
    if (!data || !dragId || dragId === targetId) {
      setDragId(null);
      return;
    }
    const list = [...data.providers.map((p) => p.providerId)];
    const fromIdx = list.indexOf(dragId);
    const toIdx = list.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) {
      setDragId(null);
      return;
    }
    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);
    setDragId(null);
    void updateConfig(
      {
        providerPriority: list,
        primaryProvider: list[0],
        fallbackProvider: list[1] || list[0],
      },
      'Saved new drag-and-drop failover priority.'
    );
  };

  const handleToggleProvider = async (providerId: string, enabled: boolean) => {
    try {
      const updated = await orchestratorFetch<OrchestratorStatusPayload>(
        `/providers/${encodeURIComponent(providerId)}/toggle`,
        { method: 'POST', body: JSON.stringify({ enabled }) }
      );
      setData(updated);
      flash(`${enabled ? 'Enabled' : 'Disabled'} ${providerId}.`);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Admin access required.', true);
    }
  };

  const handleResetHealth = async (providerId: string) => {
    try {
      const updated = await orchestratorFetch<OrchestratorStatusPayload>(
        `/providers/${encodeURIComponent(providerId)}/reset-health`,
        { method: 'POST' }
      );
      setData(updated);
      flash(`Reset circuit breaker & cooldown for ${providerId}.`);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Failed to reset provider health.', true);
    }
  };

  const handleTestSingle = async (providerId: string) => {
    setTestingId(providerId);
    try {
      const res = await orchestratorFetch<{ result: ProviderTestResult; status: OrchestratorStatusPayload }>(
        `/providers/${encodeURIComponent(providerId)}/test`,
        { method: 'POST' }
      );
      setTestResults((prev) => ({ ...prev, [providerId]: res.result }));
      setData(res.status);
      flash(`${res.result.label}: ${res.result.message}`, res.result.status !== 'VALID');
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Provider test failed.', true);
    } finally {
      setTestingId(null);
    }
  };

  const handleTestAll = async () => {
    setTestingAll(true);
    try {
      const res = await orchestratorFetch<{ results: ProviderTestResult[]; status: OrchestratorStatusPayload }>(
        '/test-all',
        { method: 'POST' }
      );
      const map: Record<string, ProviderTestResult> = {};
      for (const r of res.results) map[r.providerId] = r;
      setTestResults(map);
      setData(res.status);
      const validCount = res.results.filter((r) => r.status === 'VALID').length;
      flash(`Tested ${res.results.length} configured provider(s): ${validCount} healthy.`);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Test All failed.', true);
    } finally {
      setTestingAll(false);
    }
  };

  const handleAddCustomProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await orchestratorFetch<{ status: OrchestratorStatusPayload }>('/custom-providers', {
        method: 'POST',
        body: JSON.stringify({
          label: customLabel,
          baseUrl: customBaseUrl,
          defaultModel: customModel,
          apiKey: customApiKey,
          capabilities: {
            text: true,
            streaming: true,
            vision: customVision,
            tools: customTools,
            reasoning: customReasoning,
            jsonMode: true,
            maxContextTokens: 128000,
            costTier: 'low',
          },
        }),
      });
      setData(res.status);
      setShowAddCustom(false);
      setCustomLabel('');
      setCustomBaseUrl('');
      setCustomModel('');
      setCustomApiKey('');
      flash('Custom OpenAI-compatible provider added (API key encrypted server-side).');
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Could not add custom provider.', true);
    }
  };

  const handleDeleteCustomProvider = async (providerId: string) => {
    try {
      const res = await orchestratorFetch<{ status: OrchestratorStatusPayload }>(
        `/custom-providers/${encodeURIComponent(providerId)}`,
        { method: 'DELETE' }
      );
      setData(res.status);
      flash('Removed custom provider.');
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Could not remove custom provider.', true);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-white/10 bg-[#0B0F1A]/80 p-6 flex items-center gap-3 text-xs text-slate-300">
        <Loader2 className="w-4 h-4 animate-spin text-violet-400" />
        Loading Universal AI Provider Control Center...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-5 text-xs text-rose-200 flex items-center justify-between">
        <span>Sign in to inspect AI provider orchestration and failover health.</span>
        <button
          type="button"
          onClick={() => void loadStatus()}
          className="px-3 py-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  const { config, providers, failoverLogs, summary } = data;

  return (
    <div className="space-y-5 rounded-2xl border border-violet-500/25 bg-[#090D18]/90 p-4 sm:p-5 backdrop-blur-xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-cyan-400" />
            <h3 className="text-sm sm:text-base font-bold text-white tracking-tight">
              Universal AI Orchestration & Auto-Failover Center
            </h3>
          </div>
          <p className="text-xs text-slate-400">
            Zero single-point failure across Gemini, DeepSeek, FreeModel, OpenRouter, OpenAI, Claude, Grok, Groq, Together, Cerebras & Custom APIs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadStatus()}
            className="h-8 px-2.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-xs text-slate-200 flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          <button
            type="button"
            onClick={() => void handleTestAll()}
            disabled={testingAll}
            className="h-8 px-3 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/30 border border-cyan-500/40 text-xs font-semibold text-cyan-200 flex items-center gap-1.5 disabled:opacity-50"
          >
            {testingAll ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
            Test All Providers
          </button>
          <button
            type="button"
            onClick={() => setShowAddCustom((v) => !v)}
            className="h-8 px-3 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> Custom API
          </button>
        </div>
      </div>

      {message && (
        <div
          className={`px-3 py-2 rounded-lg text-xs border ${
            message.isError
              ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
              : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Summary Telemetry Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {[
          { label: 'Configured', value: `${summary.configuredProviders}/${summary.totalProviders}`, color: 'text-white' },
          { label: 'Healthy', value: String(summary.healthyProviders), color: 'text-emerald-300' },
          { label: 'Open Circuits', value: String(summary.openCircuits), color: summary.openCircuits > 0 ? 'text-rose-300' : 'text-slate-300' },
          { label: 'Avg Latency', value: summary.avgLatencyMs > 0 ? `${summary.avgLatencyMs}ms` : '—', color: 'text-cyan-300' },
          { label: 'Requests', value: String(summary.totalRequests), color: 'text-violet-300' },
          { label: 'Failovers', value: String(summary.totalFailovers), color: summary.totalFailovers > 0 ? 'text-amber-300' : 'text-slate-300' },
        ].map((stat) => (
          <div key={stat.label} className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">{stat.label}</div>
            <div className={`text-sm font-bold tabular-nums mt-0.5 ${stat.color}`}>{stat.value}</div>
          </div>
        ))}
      </div>

      {/* Add Custom OpenAI-Compatible Provider Drawer */}
      {showAddCustom && (
        <form
          onSubmit={handleAddCustomProvider}
          className="rounded-xl border border-violet-500/40 bg-[#0E1322] p-4 space-y-3"
        >
          <div className="text-xs font-semibold text-white">Add Custom OpenAI-Compatible Provider</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              required
              value={customLabel}
              onChange={(e) => setCustomLabel(e.target.value)}
              placeholder="Provider Name (e.g. My Gateway)"
              className="h-9 px-3 rounded-lg bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-violet-500"
            />
            <input
              type="url"
              required
              value={customBaseUrl}
              onChange={(e) => setCustomBaseUrl(e.target.value)}
              placeholder="HTTPS Base URL (e.g. https://api.example.com/v1)"
              className="h-9 px-3 rounded-lg bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-violet-500"
            />
            <input
              type="text"
              required
              value={customModel}
              onChange={(e) => setCustomModel(e.target.value)}
              placeholder="Default Model ID (e.g. deepseek-v3)"
              className="h-9 px-3 rounded-lg bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-violet-500"
            />
            <input
              type="password"
              value={customApiKey}
              onChange={(e) => setCustomApiKey(e.target.value)}
              placeholder="Server-side API Key (encrypted at rest)"
              autoComplete="new-password"
              className="h-9 px-3 rounded-lg bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-violet-500"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap gap-3 text-xs text-slate-300">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={customVision} onChange={(e) => setCustomVision(e.target.checked)} className="accent-violet-500" />
                Vision
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={customTools} onChange={(e) => setCustomTools(e.target.checked)} className="accent-violet-500" />
                Tool Calling
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={customReasoning} onChange={(e) => setCustomReasoning(e.target.checked)} className="accent-violet-500" />
                Reasoning
              </label>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowAddCustom(false)}
                className="h-8 px-3 rounded-lg border border-white/15 text-xs text-slate-300 hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-8 px-4 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white"
              >
                Save Provider
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Global Orchestration Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-3.5">
        <div className="space-y-3">
          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-xs font-medium text-white cursor-pointer">
              <input
                type="checkbox"
                checked={config.autoFailoverEnabled}
                onChange={(e) => void updateConfig({ autoFailoverEnabled: e.target.checked }, 'Updated auto-failover toggle.')}
                className="accent-cyan-500 w-4 h-4"
              />
              Master Auto-Failover
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={config.autoModelSelection}
                onChange={(e) => void updateConfig({ autoModelSelection: e.target.checked }, 'Updated auto model selection.')}
                className="accent-violet-500 w-4 h-4"
              />
              Auto Model Selection
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1 text-[11px] text-slate-400">
              <span>Primary Provider</span>
              <select
                value={config.primaryProvider}
                onChange={(e) => {
                  const chosen = e.target.value;
                  const rest = providers.map((p) => p.providerId).filter((id) => id !== chosen);
                  void updateConfig({ primaryProvider: chosen, providerPriority: [chosen, ...rest] });
                }}
                className="w-full h-8 px-2 rounded-lg bg-[#121726] border border-white/15 text-xs text-white"
              >
                {providers.map((p) => (
                  <option key={p.providerId} value={p.providerId}>{p.label}</option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-[11px] text-slate-400">
              <span>Routing Strategy</span>
              <select
                value={config.routingStrategy}
                onChange={(e) => void updateConfig({ routingStrategy: e.target.value as RoutingStrategy })}
                className="w-full h-8 px-2 rounded-lg bg-[#121726] border border-white/15 text-xs text-white"
              >
                {STRATEGY_OPTIONS.map((o) => (
                  <option key={o.id} value={o.id}>{o.label}</option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 items-end">
          <label className="space-y-1 text-[11px] text-slate-400">
            <span>Max Retries</span>
            <input
              type="number"
              min={0}
              max={3}
              value={config.maxRetriesPerModel}
              onChange={(e) => void updateConfig({ maxRetriesPerModel: Number(e.target.value) })}
              className="w-full h-8 px-2 rounded-lg bg-[#121726] border border-white/15 text-xs text-white tabular-nums"
            />
          </label>
          <label className="space-y-1 text-[11px] text-slate-400">
            <span>Attempt Cap</span>
            <input
              type="number"
              min={1}
              max={16}
              value={config.maxProviderAttempts}
              onChange={(e) => void updateConfig({ maxProviderAttempts: Number(e.target.value) })}
              className="w-full h-8 px-2 rounded-lg bg-[#121726] border border-white/15 text-xs text-white tabular-nums"
            />
          </label>
          <label className="space-y-1 text-[11px] text-slate-400">
            <span>Timeout (ms)</span>
            <input
              type="number"
              min={3000}
              max={90000}
              step={1000}
              value={config.timeoutMs}
              onChange={(e) => void updateConfig({ timeoutMs: Number(e.target.value) })}
              className="w-full h-8 px-2 rounded-lg bg-[#121726] border border-white/15 text-xs text-white tabular-nums"
            />
          </label>
          <label className="space-y-1 text-[11px] text-slate-400">
            <span>Cooldown (s)</span>
            <input
              type="number"
              min={10}
              max={1800}
              value={config.cooldownSeconds}
              onChange={(e) => void updateConfig({ cooldownSeconds: Number(e.target.value) })}
              className="w-full h-8 px-2 rounded-lg bg-[#121726] border border-white/15 text-xs text-white tabular-nums"
            />
          </label>
        </div>
      </div>

      {/* Drag-and-Drop Provider Priority & Live Health Dashboard */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Provider Priority Order & Live Health {saving && <span className="text-cyan-400 ml-1">(saving...)</span>}
          </h4>
          <span className="text-[11px] text-slate-500">Drag rows or use arrows to reorder</span>
        </div>

        <div className="space-y-2">
          {providers.map((p, idx) => {
            const testRes = testResults[p.providerId];
            return (
              <div
                key={p.providerId}
                draggable
                onDragStart={() => setDragId(p.providerId)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDropPriority(p.providerId)}
                className={`rounded-xl border p-3 transition-all flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                  dragId === p.providerId
                    ? 'border-cyan-400 bg-cyan-500/10'
                    : 'border-white/10 bg-[#0D1220] hover:border-white/20'
                }`}
              >
                <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                  <div className="flex items-center gap-1 shrink-0 mt-0.5 sm:mt-0">
                    <GripVertical className="w-4 h-4 text-slate-500 cursor-grab" />
                    <span className="w-5 text-center text-[11px] font-bold text-slate-400 tabular-nums">
                      #{idx + 1}
                    </span>
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-white">{p.label}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${getStatusStyles(p.status)}`}>
                        {p.status}
                      </span>
                      {p.circuitState !== 'CLOSED' && (
                        <span className="text-[10px] font-mono text-amber-300">
                          Circuit: {p.circuitState} {p.cooldownRemainingSec > 0 ? `(${p.cooldownRemainingSec}s)` : ''}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-400">
                      <span className="font-mono text-slate-300">{p.defaultModel}</span>
                      <span>·</span>
                      <span>{p.configured ? `Source: ${p.keySource}` : 'Key missing'}</span>
                      <span>·</span>
                      <span className="tabular-nums">Latency: {p.avgLatencyMs > 0 ? `${p.avgLatencyMs}ms` : '—'}</span>
                      <span>·</span>
                      <span className="tabular-nums">Err: {Math.round(p.errorRate * 100)}%</span>
                      <span>·</span>
                      <span className="uppercase">{p.capabilities.costTier} cost</span>
                      {p.capabilities.vision && (
                        <span className="flex items-center gap-0.5 text-cyan-300"><Eye className="w-3 h-3" /> Vision</span>
                      )}
                      {p.capabilities.tools && (
                        <span className="flex items-center gap-0.5 text-violet-300"><Wrench className="w-3 h-3" /> Tools</span>
                      )}
                      {p.capabilities.reasoning && (
                        <span className="flex items-center gap-0.5 text-amber-300"><Cpu className="w-3 h-3" /> Reason</span>
                      )}
                    </div>

                    {(p.lastError || testRes) && (
                      <div className="text-[10px] text-slate-400 flex items-center gap-1.5">
                        {testRes?.status === 'VALID' ? (
                          <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />
                        )}
                        <span className="truncate max-w-md">
                          {testRes ? testRes.message : p.lastError}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => movePriority(p.providerId, 'up')}
                    disabled={idx === 0}
                    title="Move Up"
                    className="h-7 w-7 rounded border border-white/10 bg-white/5 hover:bg-white/10 disabled:opacity-30 flex items-center justify-center text-slate-300"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => movePriority(p.providerId, 'down')}
                    disabled={idx === providers.length - 1}
                    title="Move Down"
                    className="h-7 w-7 rounded border border-white/10 bg-white/5 hover:bg-white/10 disabled:opacity-30 flex items-center justify-center text-slate-300"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleTestSingle(p.providerId)}
                    disabled={testingId === p.providerId}
                    className="h-7 px-2.5 rounded border border-cyan-500/30 bg-cyan-500/10 hover:bg-cyan-500/20 text-[11px] font-medium text-cyan-200 flex items-center gap-1 disabled:opacity-50"
                  >
                    {testingId === p.providerId ? <Loader2 className="w-3 h-3 animate-spin" /> : <Activity className="w-3 h-3" />}
                    Test
                  </button>
                  {(p.circuitState !== 'CLOSED' || p.authStatus !== 'OK') && p.configured && (
                    <button
                      type="button"
                      onClick={() => void handleResetHealth(p.providerId)}
                      title="Reset Circuit Breaker"
                      className="h-7 px-2 rounded border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-[11px] text-amber-200 flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" /> Reset
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleToggleProvider(p.providerId, !p.enabled)}
                    className={`h-7 px-2.5 rounded border text-[11px] font-medium ${
                      p.enabled
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                        : 'border-white/10 bg-white/5 text-slate-400'
                    }`}
                  >
                    {p.enabled ? 'On' : 'Off'}
                  </button>
                  {!p.isBuiltIn && (
                    <button
                      type="button"
                      onClick={() => void handleDeleteCustomProvider(p.providerId)}
                      title="Delete Custom Provider"
                      className="h-7 w-7 rounded border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Failover Event Logs */}
      <div className="space-y-2 border-t border-white/10 pt-3">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Live Failover Event Logs
          </h4>
          <span className="text-[11px] text-slate-500">{failoverLogs.length} recent events</span>
        </div>

        {failoverLogs.length === 0 ? (
          <div className="rounded-xl border border-white/5 bg-white/[0.02] px-3 py-4 text-center text-xs text-slate-500">
            No failover events recorded yet — your primary provider is handling traffic smoothly.
          </div>
        ) : (
          <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
            {failoverLogs.map((ev) => (
              <div
                key={ev.id}
                className="rounded-lg border border-white/10 bg-black/30 px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px]"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={ev.recovered ? 'text-emerald-300 font-semibold' : 'text-rose-300 font-semibold'}>
                    {ev.recovered ? 'RECOVERED' : 'EXHAUSTED'}
                  </span>
                  <span className="text-slate-300 font-mono">{ev.fromProvider}</span>
                  <span className="text-slate-500">→</span>
                  <span className="text-cyan-300 font-mono">{ev.toProvider || 'none'}</span>
                  <span className="px-1.5 py-0.5 rounded bg-white/5 text-amber-300 text-[10px]">
                    {ev.errorCategory}{ev.httpStatus ? ` ${ev.httpStatus}` : ''}
                  </span>
                  <span className="text-slate-400">({ev.module})</span>
                </div>
                <span className="text-[10px] text-slate-500 tabular-nums shrink-0">
                  {ev.latencyMs}ms · {new Date(ev.timestamp).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
