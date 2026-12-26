import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Brain,
  CheckCircle2,
  Flame,
  Key,
  RefreshCw,
  ShieldCheck,
  Volume2,
} from 'lucide-react';
import {
  SAVAGE_INTENSITY_LEVELS,
  SAVAGE_ROAST_STYLES,
  SAVAGE_VOICE_PERSONALITIES,
} from '../../constants/savageConfig.ts';
import { apiClient } from '../../services/apiClient.ts';
import type {
  SavageAnalyticsSnapshot,
  SavageEngineAdminConfig,
  SavageRoastIntensity,
  SavageRoastStyle,
  SavageVoicePersonality,
} from '../../types/faiza.ts';

interface AdminSavageEngineTabProps {
  onChanged?: () => void;
  onNavigateAiSettings?: () => void;
}

export const AdminSavageEngineTab: React.FC<AdminSavageEngineTabProps> = ({
  onChanged,
  onNavigateAiSettings,
}) => {
  const [config, setConfig] = useState<SavageEngineAdminConfig | null>(null);
  const [analytics, setAnalytics] = useState<SavageAnalyticsSnapshot | null>(null);
  const [rangeDays, setRangeDays] = useState<7 | 14 | 30>(7);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.getAdminSavageEngine(rangeDays);
      setConfig(res.config);
      setAnalytics(res.analytics);
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to load Savage Engine settings.',
      });
    } finally {
      setLoading(false);
    }
  }, [rangeDays]);

  useEffect(() => {
    void load();
  }, [load]);

  const applyPatch = async (patch: Partial<SavageEngineAdminConfig>, successMsg: string) => {
    if (!config) return;
    const prev = config;
    const optimistic = { ...config, ...patch };
    setSaving(true);
    setNotice(null);
    setConfig(optimistic);
    try {
      const res = await apiClient.updateAdminSavageEngine(patch);
      setConfig(res.config);
      setNotice({ ok: true, text: successMsg });
      onChanged?.();
    } catch (err) {
      setConfig(prev);
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to update Savage Engine settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  const toggleStyleAvailability = (styleId: SavageRoastStyle) => {
    if (!config || styleId === 'Auto') return;
    const exists = config.availableStyles.includes(styleId);
    if (exists && config.availableStyles.length <= 1) {
      setNotice({
        ok: false,
        text: 'At least one roast style must remain enabled.',
      });
      return;
    }
    const nextStyles = exists
      ? config.availableStyles.filter((s) => s !== styleId)
      : [...config.availableStyles, styleId];
    void applyPatch(
      { availableStyles: nextStyles },
      `${styleId} ${exists ? 'disabled' : 'enabled'} across Savage clients.`
    );
  };

  const selectableStyles = SAVAGE_ROAST_STYLES.filter((s) => s.id !== 'Auto');

  return (
    <div className="space-y-5 text-xs">
      {/* Header Bar */}
      <div className="rounded-xl border border-white/10 bg-[#0C1220] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Flame className="w-4 h-4 text-rose-400" />
          <div>
            <h2 className="text-sm font-semibold text-[#EAF0FA]">
              Savage Roast Engine V2 Control &amp; Telemetry
            </h2>
            <p className="text-xs text-[#8E9BB2]">
              Configure global availability, default roast intensity, style permissions, voice tone, comedy memory, and serious-context safety guardrails.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={rangeDays}
            onChange={(e) => setRangeDays(Number(e.target.value) as 7 | 14 | 30)}
            className="px-2.5 py-1.5 rounded-lg bg-[#070911] border border-white/15 text-xs text-[#EAF0FA]"
          >
            <option value={7}>Last 7 Days</option>
            <option value={14}>Last 14 Days</option>
            <option value={30}>Last 30 Days</option>
          </select>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 hover:border-[#77DDF7]/60 text-[#EAF0FA]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`p-3 rounded-lg border flex items-center gap-2 ${
            notice.ok
              ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice.text}</span>
        </div>
      )}

      {/* Real Usage Analytics KPIs */}
      {analytics && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-4 rounded-xl border border-white/10 bg-[#0C1220]">
            <p className="text-[#8E9BB2]">Savage Turns ({analytics.rangeDays}d)</p>
            <p className="mt-1 text-2xl font-mono font-semibold tabular-nums text-[#EAF0FA]">
              {analytics.totalSavageRequests}
            </p>
            <p className="mt-1 text-[11px] font-mono text-emerald-300 tabular-nums">
              {analytics.successCount} ok · {analytics.errorCount} err
            </p>
          </div>
          <div className="p-4 rounded-xl border border-white/10 bg-[#0C1220]">
            <p className="text-[#8E9BB2]">Avg Roast Latency</p>
            <p className="mt-1 text-2xl font-mono font-semibold tabular-nums text-[#77DDF7]">
              {analytics.avgLatencyMs} ms
            </p>
            <p className="mt-1 text-[11px] font-mono text-[#8E9BB2]">Live server telemetry</p>
          </div>
          <div className="p-4 rounded-xl border border-white/10 bg-[#0C1220]">
            <p className="text-[#8E9BB2]">Active Savage Users</p>
            <p className="mt-1 text-2xl font-mono font-semibold tabular-nums text-[#B78CFF]">
              {analytics.activeSavageUsersCount}
            </p>
            <p className="mt-1 text-[11px] font-mono text-[#8E9BB2]">Users with Savage ON</p>
          </div>
          <div className="p-4 rounded-xl border border-white/10 bg-[#0C1220]">
            <p className="text-[#8E9BB2]">Comedy Memories</p>
            <p className="mt-1 text-2xl font-mono font-semibold tabular-nums text-rose-300">
              {analytics.comedyMemoriesStored}
            </p>
            <p className="mt-1 text-[11px] font-mono text-[#8E9BB2]">Safe callback items</p>
          </div>
        </div>
      )}

      {/* Core Engine Toggles & Defaults */}
      {config && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-5 rounded-xl border border-white/10 bg-[#0C1220] space-y-4">
            <h3 className="text-sm font-semibold text-[#EAF0FA]">Engine &amp; Safety Toggles</h3>

            {[
              {
                key: 'enabled' as const,
                title: 'Enable Savage Roast Engine V2',
                desc: 'Master kill-switch synced with Feature Management for all web and Android sessions.',
                icon: Flame,
                value: config.enabled,
                msg: (v: boolean) => `Savage Engine globally turned ${v ? 'ON' : 'OFF'}.`,
              },
              {
                key: 'comedyMemoryEnabled' as const,
                title: 'Conversational Comedy Memory',
                desc: 'Allow harmless running jokes and roast callbacks across sessions.',
                icon: Brain,
                value: config.comedyMemoryEnabled,
                msg: (v: boolean) => `Global Comedy Memory ${v ? 'enabled' : 'disabled'}.`,
              },
              {
                key: 'autoSeriousProtection' as const,
                title: 'Auto Serious-Context Protection',
                desc: 'Automatically disable roasting on emergencies, grief, distress, or sacred religious topics.',
                icon: ShieldCheck,
                value: config.autoSeriousProtection,
                msg: (v: boolean) =>
                  `Automatic serious-context protection ${v ? 'enabled' : 'set to relaxed'}.`,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.key}
                  className="p-3.5 rounded-lg border border-white/10 bg-[#070911] flex items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        item.value ? 'text-fuchsia-400' : 'text-[#8E9BB2]'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="font-semibold text-[#EAF0FA]">{item.title}</p>
                      <p className="text-[11px] text-[#8E9BB2] mt-0.5">{item.desc}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      void applyPatch({ [item.key]: !item.value }, item.msg(!item.value))
                    }
                    className={`min-h-[36px] px-3 py-1 rounded-lg font-mono font-semibold border shrink-0 transition-colors ${
                      item.value
                        ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                        : 'border-white/15 bg-white/5 text-[#8E9BB2]'
                    }`}
                  >
                    {item.value ? 'ON' : 'OFF'}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="p-5 rounded-xl border border-white/10 bg-[#0C1220] space-y-4">
            <h3 className="text-sm font-semibold text-[#EAF0FA]">Default Roast &amp; Voice Parameters</h3>

            <div className="space-y-1.5">
              <label className="block text-[#8E9BB2]">
                Default Roast Intelligence Level (Recommended: Level 4 — Elite Roast)
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                {SAVAGE_INTENSITY_LEVELS.map((lvl) => {
                  const selected = config.defaultIntensity === lvl.level;
                  return (
                    <button
                      key={lvl.level}
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        void applyPatch(
                          { defaultIntensity: lvl.level as SavageRoastIntensity },
                          `Default Savage intensity set to Level ${lvl.level} (${lvl.label}).`
                        )
                      }
                      className={`min-h-[46px] px-1.5 py-1.5 rounded-lg border text-center transition-colors ${
                        selected
                          ? 'border-fuchsia-400 bg-fuchsia-600/25 text-white'
                          : 'border-white/10 bg-[#070911] text-[#8E9BB2] hover:text-white'
                      }`}
                    >
                      <div className="font-mono font-semibold">Lv.{lvl.level}</div>
                      <div className="text-[10px] truncate">{lvl.label}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-[#8E9BB2]">
                <Volume2 className="w-3.5 h-3.5 text-[#77DDF7]" />
                <span>Default Savage Voice Personality</span>
              </label>
              <select
                value={config.defaultVoicePersonality}
                disabled={saving}
                onChange={(e) =>
                  void applyPatch(
                    { defaultVoicePersonality: e.target.value as SavageVoicePersonality },
                    `Default Savage voice personality updated to ${e.target.value}.`
                  )
                }
                className="w-full px-3 py-2.5 rounded-lg bg-[#070911] border border-white/15 text-[#EAF0FA]"
              >
                {SAVAGE_VOICE_PERSONALITIES.map((vp) => (
                  <option key={vp.id} value={vp.id}>
                    {vp.label} — {vp.tagline}
                  </option>
                ))}
              </select>
            </div>

            {onNavigateAiSettings && (
              <div className="p-3.5 rounded-lg border border-white/10 bg-[#070911] flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-[#EAF0FA]">
                    AI Provider, Key Pool &amp; Model Infrastructure
                  </p>
                  <p className="text-[11px] text-[#8E9BB2]">
                    Manage Gemini server-side keys, failover priority &amp; model routing safely.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onNavigateAiSettings}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#77DDF7]/45 bg-[#77DDF7]/10 text-[#77DDF7] font-medium hover:bg-[#77DDF7]/20"
                >
                  <Key className="w-3.5 h-3.5" />
                  <span>Open API Keys &amp; AI</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Available 15 Roast Styles Matrix */}
      {config && (
        <div className="p-5 rounded-xl border border-white/10 bg-[#0C1220] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#EAF0FA]">
                Available Roast Styles ({config.availableStyles.length}/{selectableStyles.length} Active)
              </h3>
              <p className="text-[11px] text-[#8E9BB2]">
                Toggle which of the 15 comedy styles users and Auto-Selection may activate.
              </p>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                void applyPatch(
                  { availableStyles: selectableStyles.map((s) => s.id) },
                  'All 15 Roast Styles enabled.'
                )
              }
              className="px-3 py-1.5 rounded-lg border border-white/15 bg-[#070911] text-[11px] font-mono text-[#EAF0FA] hover:border-fuchsia-400/50"
            >
              Enable All 15
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {selectableStyles.map((styleOpt) => {
              const active = config.availableStyles.includes(styleOpt.id);
              return (
                <button
                  key={styleOpt.id}
                  type="button"
                  disabled={saving}
                  onClick={() => toggleStyleAvailability(styleOpt.id)}
                  className={`p-3 rounded-lg border text-left flex items-start justify-between gap-2 transition-colors ${
                    active
                      ? 'border-fuchsia-400/50 bg-[#140924] text-[#EAF0FA]'
                      : 'border-white/10 bg-[#070911] text-[#8E9BB2]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{styleOpt.label}</p>
                    <p className="text-[11px] opacity-75 line-clamp-1">{styleOpt.hint}</p>
                  </div>
                  <span
                    className={`font-mono text-[10px] px-2 py-0.5 rounded border shrink-0 ${
                      active
                        ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
                        : 'border-white/10 bg-white/5 text-[#8E9BB2]'
                    }`}
                  >
                    {active ? 'ON' : 'OFF'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Breakdown & Recent Errors */}
      {analytics && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-5 rounded-xl border border-white/10 bg-[#0C1220] space-y-3">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#B78CFF]" />
              <h3 className="text-sm font-semibold text-[#EAF0FA]">User Style Preferences</h3>
            </div>
            {analytics.styleBreakdown.length === 0 ? (
              <p className="text-[#8E9BB2]">No user preference rows recorded yet.</p>
            ) : (
              <div className="divide-y divide-white/10 font-mono">
                {analytics.styleBreakdown.map((item) => (
                  <div key={item.style} className="py-2 flex items-center justify-between">
                    <span className="text-[#EAF0FA]">{item.style}</span>
                    <span className="text-[#B78CFF] tabular-nums">{item.count} users</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-5 rounded-xl border border-white/10 bg-[#0C1220] space-y-3">
            <h3 className="text-sm font-semibold text-[#EAF0FA]">Recent Savage Engine Errors</h3>
            {analytics.recentErrors.length === 0 ? (
              <p className="text-emerald-300 font-mono">Zero Savage errors in the selected window.</p>
            ) : (
              <div className="space-y-2 font-mono">
                {analytics.recentErrors.map((err) => (
                  <div
                    key={err.id}
                    className="p-3 rounded-lg bg-[#070911] border border-rose-500/25 space-y-1"
                  >
                    <div className="flex items-center justify-between text-rose-300">
                      <span>{err.model}</span>
                      <span>{new Date(err.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="text-[#8E9BB2] break-words">
                      {err.errorMessage || 'Unknown error'}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
