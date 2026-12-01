import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Save,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import { apiClient } from '../../services/apiClient.ts';
import type {
  ApiKeyControlsSettings,
  ApiKeyProvider,
  ManagedApiKeyInfo,
  MarketDataConfigSettings,
  MarketDataProviderStatus,
  TwelveDataInterval,
} from '../../types/faiza.ts';

interface AdminApiKeysTabProps {
  onChanged?: () => void;
}

const DEFAULT_CONTROLS: ApiKeyControlsSettings = {
  useEnvFallback: true,
  preferManagedKeysFirst: true,
  autoRotateOnQuota: true,
  allowUserBringOwnKey: true,
  maintenanceMode: false,
};

export const AdminApiKeysTab: React.FC<AdminApiKeysTabProps> = ({ onChanged }) => {
  const [keys, setKeys] = useState<ManagedApiKeyInfo[]>([]);
  const [controls, setControls] = useState<ApiKeyControlsSettings>(DEFAULT_CONTROLS);
  const [envStatus, setEnvStatus] = useState<{ configured: boolean; masked: string | null }>({
    configured: false,
    masked: null,
  });
  const [twelveDataEnvStatus, setTwelveDataEnvStatus] = useState<{
    configured: boolean;
    masked: string | null;
  }>({ configured: false, masked: null });
  const [marketStatus, setMarketStatus] = useState<MarketDataProviderStatus | null>(null);
  const [marketConfigDraft, setMarketConfigDraft] = useState<MarketDataConfigSettings | null>(null);
  const [savingMarketConfig, setSavingMarketConfig] = useState(false);
  const [loading, setLoading] = useState(true);
  const [savingControls, setSavingControls] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // Add key form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [provider, setProvider] = useState<ApiKeyProvider>('GEMINI');
  const [label, setLabel] = useState('');
  const [rawApiKey, setRawApiKey] = useState('');
  const [showRawKey, setShowRawKey] = useState(false);
  const [priority, setPriority] = useState('10');
  const [dailyQuotaLimit, setDailyQuotaLimit] = useState('');
  const [modelOverride, setModelOverride] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Per-row action state
  const [testingId, setTestingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Edit / Rotate modal state
  const [editingKey, setEditingKey] = useState<ManagedApiKeyInfo | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editProvider, setEditProvider] = useState<ApiKeyProvider>('GEMINI');
  const [editPriority, setEditPriority] = useState('10');
  const [editDailyLimit, setEditDailyLimit] = useState('');
  const [editModelOverride, setEditModelOverride] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editReplacementKey, setEditReplacementKey] = useState('');
  const [showEditKey, setShowEditKey] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [data, mdRes] = await Promise.all([
        apiClient.listAdminApiKeys(),
        apiClient.getAdminMarketDataConfig().catch(() => null),
      ]);
      setKeys(data.keys);
      setControls(data.controls);
      setEnvStatus(data.envStatus);
      if (data.twelveDataEnvStatus) {
        setTwelveDataEnvStatus(data.twelveDataEnvStatus);
      }
      if (mdRes?.status) {
        setMarketStatus(mdRes.status);
        setMarketConfigDraft(mdRes.status.config);
      }
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to load API keys.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSaveMarketConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!marketConfigDraft) return;
    setSavingMarketConfig(true);
    setNotice(null);
    try {
      const res = await apiClient.updateAdminMarketDataConfig({
        defaultSymbol: marketConfigDraft.defaultSymbol,
        defaultInterval: marketConfigDraft.defaultInterval,
        defaultOutputSize: marketConfigDraft.defaultOutputSize,
        cacheDurationSec: marketConfigDraft.cacheDurationSec,
        requestTimeoutMs: marketConfigDraft.requestTimeoutMs,
        retryCount: marketConfigDraft.retryCount,
        refreshIntervalSec: marketConfigDraft.refreshIntervalSec,
        maxRequestsPerMinute: marketConfigDraft.maxRequestsPerMinute,
      });
      setMarketStatus(res.status);
      setMarketConfigDraft(res.config);
      setNotice({ ok: true, text: 'Twelve Data market feed runtime configuration saved.' });
      onChanged?.();
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to save market data settings.',
      });
    } finally {
      setSavingMarketConfig(false);
    }
  };

  const handleToggleControl = async (key: keyof ApiKeyControlsSettings, nextValue: boolean) => {
    setSavingControls(true);
    setNotice(null);
    const optimistic = { ...controls, [key]: nextValue };
    setControls(optimistic);
    try {
      const updated = await apiClient.updateAdminApiKeyControls({ [key]: nextValue });
      setControls(updated);
      setNotice({ ok: true, text: 'Global API key runtime policy updated.' });
      onChanged?.();
    } catch (err) {
      setControls(controls);
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to update API key controls.',
      });
    } finally {
      setSavingControls(false);
    }
  };

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setNotice(null);
    try {
      const created = await apiClient.createAdminApiKey({
        provider,
        label: label.trim(),
        apiKey: rawApiKey.trim(),
        priority: Number(priority) || 10,
        dailyQuotaLimit: dailyQuotaLimit.trim() ? Number(dailyQuotaLimit) : null,
        modelOverride: modelOverride.trim() || null,
        notes: notes.trim(),
        isActive: true,
      });
      setLabel('');
      setRawApiKey('');
      setDailyQuotaLimit('');
      setModelOverride('');
      setNotes('');
      setShowRawKey(false);
      setShowAddForm(false);
      setNotice({
        ok: true,
        text: `Encrypted & stored "${created.label}" (${created.keyMasked}).`,
      });
      await load();
      onChanged?.();
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to add API key.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleTestKey = async (k: ManagedApiKeyInfo) => {
    setTestingId(k.id);
    setNotice(null);
    try {
      const res = await apiClient.testAdminApiKey(k.id);
      setNotice({
        ok: res.testResult.status === 'VALID',
        text: `${k.label}: ${res.testResult.status} (${res.testResult.latencyMs}ms) — ${res.testResult.message}`,
      });
      await load();
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to test API key.',
      });
    } finally {
      setTestingId(null);
    }
  };

  const handleToggleActive = async (k: ManagedApiKeyInfo) => {
    setBusyId(k.id);
    setNotice(null);
    try {
      await apiClient.updateAdminApiKey(k.id, { isActive: !k.isActive });
      setNotice({
        ok: true,
        text: `"${k.label}" is now ${!k.isActive ? 'ACTIVE' : 'PAUSED'}.`,
      });
      await load();
      onChanged?.();
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to toggle key status.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleResetUsage = async (k: ManagedApiKeyInfo) => {
    setBusyId(k.id);
    setNotice(null);
    try {
      await apiClient.resetAdminApiKeyUsage(k.id);
      setNotice({ ok: true, text: `Reset usage & error counters for "${k.label}".` });
      await load();
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to reset key counter.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteKey = async (k: ManagedApiKeyInfo) => {
    setBusyId(k.id);
    setNotice(null);
    try {
      await apiClient.deleteAdminApiKey(k.id);
      setConfirmDeleteId(null);
      setNotice({ ok: true, text: `Removed "${k.label}" from the key vault.` });
      await load();
      onChanged?.();
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to delete key.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const openEditModal = (k: ManagedApiKeyInfo) => {
    setEditingKey(k);
    setEditLabel(k.label);
    setEditProvider(k.provider);
    setEditPriority(String(k.priority));
    setEditDailyLimit(k.dailyQuotaLimit ? String(k.dailyQuotaLimit) : '');
    setEditModelOverride(k.modelOverride || '');
    setEditNotes(k.notes || '');
    setEditReplacementKey('');
    setShowEditKey(false);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingKey) return;
    setBusyId(editingKey.id);
    setNotice(null);
    try {
      await apiClient.updateAdminApiKey(editingKey.id, {
        label: editLabel.trim(),
        provider: editProvider,
        priority: Number(editPriority) || 10,
        dailyQuotaLimit: editDailyLimit.trim() ? Number(editDailyLimit) : null,
        modelOverride: editModelOverride.trim() || null,
        notes: editNotes.trim(),
        apiKey: editReplacementKey.trim() || undefined,
      });
      setEditingKey(null);
      setNotice({ ok: true, text: `Updated "${editLabel.trim()}".` });
      await load();
      onChanged?.();
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to update API key.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const activeGeminiCount = keys.filter((k) => k.provider === 'GEMINI' && k.isActive).length;

  return (
    <div className="space-y-6">
      {notice && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
            notice.ok
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-current/70 hover:text-current shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {controls.maintenanceMode && (
        <div className="p-4 rounded-xl border border-amber-500/50 bg-amber-500/10 flex items-center gap-3 text-xs text-amber-800 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-500 dark:text-amber-300 shrink-0" />
          <span>
            AI Maintenance Mode is currently ON. Chat, voice transcription, and voice synthesis requests are paused until you turn it off below.
          </span>
        </div>
      )}

      {/* Runtime Policy & .env Fallback Controls */}
      <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0C1220] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <Shield className="w-4 h-4 text-[#77DDF7]" />
            <div>
              <h2 className="text-sm font-semibold">API Key Routing &amp; Runtime Controls</h2>
              <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                All keys are AES-256-GCM encrypted on the server and never exposed to browsers.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <span className="text-slate-500 dark:text-[#8E9BB2]">
              Active Managed Gemini Keys:{' '}
              <strong className="text-[#77DDF7] tabular-nums">{activeGeminiCount}</strong>
            </span>
            <span className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070911]">
              .env GEMINI_API_KEY:{' '}
              <strong className={envStatus.configured ? 'text-emerald-400' : 'text-rose-400'}>
                {envStatus.configured ? envStatus.masked || 'SET' : 'NOT SET'}
              </strong>
            </span>
            <span className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070911]">
              .env TWELVE_DATA_API_KEY:{' '}
              <strong
                className={twelveDataEnvStatus.configured ? 'text-emerald-400' : 'text-amber-300'}
              >
                {twelveDataEnvStatus.configured ? twelveDataEnvStatus.masked || 'SET' : 'NOT SET'}
              </strong>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {(
            [
              {
                key: 'preferManagedKeysFirst',
                title: 'Prefer Admin Vault Keys First',
                desc: 'Use Admin-added keys sorted by priority before falling back to .env.',
              },
              {
                key: 'useEnvFallback',
                title: 'Allow .env Key Fallback',
                desc: 'Fall back to server environment GEMINI_API_KEY if vault keys are empty or fail.',
              },
              {
                key: 'autoRotateOnQuota',
                title: 'Auto-Failover on Quota / Error',
                desc: 'Automatically try the next active key when rate-limited (429) or rejected.',
              },
              {
                key: 'allowUserBringOwnKey',
                title: 'Allow User Personal Key (BYOK)',
                desc: 'Let users optionally save their own encrypted Gemini key in User Panel.',
              },
              {
                key: 'maintenanceMode',
                title: 'AI Maintenance Lock',
                desc: 'Temporarily pause all AI model calls across FAIZA without deleting keys.',
              },
            ] as Array<{ key: keyof ApiKeyControlsSettings; title: string; desc: string }>
          ).map((item) => {
            const enabled = controls[item.key];
            const isDanger = item.key === 'maintenanceMode' && enabled;
            return (
              <div
                key={item.key}
                className={`p-3.5 rounded-xl border flex items-start justify-between gap-3 ${
                  isDanger
                    ? 'border-amber-400/50 bg-amber-500/10'
                    : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#070911]'
                }`}
              >
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 dark:text-[#EAF0FA]">{item.title}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#8E9BB2] leading-snug">
                    {item.desc}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={savingControls}
                  onClick={() => void handleToggleControl(item.key, !enabled)}
                  className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-semibold border whitespace-nowrap shrink-0 transition-colors ${
                    isDanger
                      ? 'bg-amber-400 text-[#070911] border-amber-400'
                      : enabled
                        ? 'bg-[#77DDF7]/15 text-[#77DDF7] border-[#77DDF7]/45'
                        : 'bg-slate-200 dark:bg-[#111827] text-slate-500 dark:text-[#8E9BB2] border-transparent'
                  }`}
                >
                  {enabled ? 'ON' : 'OFF'}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Add Key Section */}
      <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0C1220] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <KeyRound className="w-4 h-4 text-[#B78CFF]" />
            <div>
              <h2 className="text-sm font-semibold">Managed API Key Vault</h2>
              <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                Lower priority numbers run first (e.g. Priority 1 before Priority 10).
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911] whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showAddForm ? 'Cancel' : 'Add API Key'}</span>
          </button>
        </div>

        {showAddForm && (
          <form
            onSubmit={handleCreateKey}
            className="p-4 rounded-xl bg-white dark:bg-[#070911] border border-[#77DDF7]/35 space-y-3 text-xs"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1">
                  Provider
                </label>
                <select
                  value={provider}
                  onChange={(e) => setProvider(e.target.value as ApiKeyProvider)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/15 font-mono"
                >
                  <option value="GEMINI">GEMINI (AI &amp; Voice)</option>
                  <option value="TWELVE_DATA">TWELVE_DATA (Market Data)</option>
                  <option value="YOUTUBE">YOUTUBE (Media API)</option>
                  <option value="CUSTOM">CUSTOM (External)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1">
                  Key Label *
                </label>
                <input
                  type="text"
                  required
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Primary Gemini Production"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/15"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1">
                  Priority (1 = Highest)
                </label>
                <input
                  type="number"
                  min={1}
                  max={999}
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/15 font-mono tabular-nums"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1">
                  Daily Request Cap (Optional)
                </label>
                <input
                  type="number"
                  min={1}
                  value={dailyQuotaLimit}
                  onChange={(e) => setDailyQuotaLimit(e.target.value)}
                  placeholder="Unlimited"
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/15 font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1">
                  Secret API Key *
                </label>
                <div className="relative">
                  <input
                    type={showRawKey ? 'text' : 'password'}
                    required
                    value={rawApiKey}
                    onChange={(e) => setRawApiKey(e.target.value)}
                    placeholder="AIzaSy..."
                    autoComplete="off"
                    className="w-full pl-3 pr-9 py-2 rounded-lg bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/15 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRawKey((v) => !v)}
                    aria-label={showRawKey ? 'Hide API key' : 'Show API key'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  >
                    {showRawKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1">
                    Model Override (Optional)
                  </label>
                  <input
                    type="text"
                    value={modelOverride}
                    onChange={(e) => setModelOverride(e.target.value)}
                    placeholder="e.g. gemini-3.5-flash"
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/15 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1">
                    Admin Notes
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Billing project / region"
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/15"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-white/15 text-slate-500 dark:text-[#8E9BB2]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911] disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{submitting ? 'Encrypting...' : 'Save Encrypted Key'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Keys Table */}
        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070911] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/10 text-slate-500 dark:text-[#8E9BB2] font-mono text-[11px]">
                <th className="py-3 px-4">Label / Key</th>
                <th className="py-3 px-3">Provider</th>
                <th className="py-3 px-3">Priority</th>
                <th className="py-3 px-3">Usage / Errors</th>
                <th className="py-3 px-3">Health</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-white/10">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center font-mono text-[#8E9BB2]">
                    Loading encrypted key vault...
                  </td>
                </tr>
              ) : keys.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500 dark:text-[#8E9BB2]">
                    No managed keys added yet. FAIZA is currently relying on the server .env key if configured.
                  </td>
                </tr>
              ) : (
                keys.map((k) => (
                  <tr key={k.id} className={!k.isActive ? 'opacity-65' : ''}>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900 dark:text-[#EAF0FA]">
                        {k.label}
                      </div>
                      <div className="font-mono text-[11px] text-[#77DDF7]">{k.keyMasked}</div>
                      {k.notes && (
                        <div className="text-[11px] text-slate-500 dark:text-[#8E9BB2] truncate max-w-[220px]">
                          {k.notes}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-3 font-mono text-[11px]">
                      <span className="text-[#B78CFF]">{k.provider}</span>
                      {k.modelOverride && (
                        <span className="block text-[10px] text-[#8E9BB2]">{k.modelOverride}</span>
                      )}
                    </td>

                    <td className="py-3 px-3 font-mono tabular-nums">
                      <span className="text-slate-900 dark:text-white">#{k.priority}</span>
                      <span
                        className={`block text-[10px] ${
                          k.isActive ? 'text-emerald-400' : 'text-slate-400'
                        }`}
                      >
                        {k.isActive ? 'ACTIVE' : 'PAUSED'}
                      </span>
                    </td>

                    <td className="py-3 px-3 font-mono tabular-nums text-[11px]">
                      <div>
                        Today: {k.requestsToday}
                        {k.dailyQuotaLimit ? ` / ${k.dailyQuotaLimit}` : ''}
                      </div>
                      <div className="text-[#8E9BB2]">
                        Total: {k.totalRequests} · Err:{' '}
                        <span className={k.errorCount > 0 ? 'text-rose-400' : ''}>
                          {k.errorCount}
                        </span>
                      </div>
                    </td>

                    <td className="py-3 px-3 font-mono text-[11px]">
                      <span
                        className={`inline-flex items-center gap-1 ${
                          k.lastTestStatus === 'VALID'
                            ? 'text-emerald-400'
                            : k.lastTestStatus === 'RATE_LIMITED'
                              ? 'text-amber-300'
                              : k.lastTestStatus === 'INVALID'
                                ? 'text-rose-400'
                                : 'text-[#8E9BB2]'
                        }`}
                      >
                        {k.lastTestStatus === 'VALID' && <CheckCircle2 className="w-3 h-3" />}
                        {k.lastTestStatus}
                      </span>
                      {k.lastError && (
                        <span
                          title={k.lastError}
                          className="block text-[10px] text-rose-300 max-w-[160px] truncate"
                        >
                          {k.lastError}
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                        <button
                          type="button"
                          disabled={testingId === k.id}
                          onClick={() => void handleTestKey(k)}
                          title="Run live verification against provider"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#77DDF7]/40 text-[11px] text-[#77DDF7] hover:bg-[#77DDF7]/10 whitespace-nowrap"
                        >
                          <Activity className="w-3 h-3" />
                          <span>{testingId === k.id ? 'Testing...' : 'Test'}</span>
                        </button>

                        <button
                          type="button"
                          disabled={busyId === k.id}
                          onClick={() => void handleToggleActive(k)}
                          title={k.isActive ? 'Pause key' : 'Activate key'}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-white/15 text-[11px] hover:border-[#B78CFF]/50 whitespace-nowrap"
                        >
                          {k.isActive ? (
                            <>
                              <Pause className="w-3 h-3" />
                              <span>Pause</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3 h-3 text-emerald-400" />
                              <span>Enable</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => openEditModal(k)}
                          title="Edit metadata or rotate key"
                          className="p-1.5 rounded border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]/50"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>

                        <button
                          type="button"
                          disabled={busyId === k.id}
                          onClick={() => void handleResetUsage(k)}
                          title="Reset request & error counters"
                          className="p-1.5 rounded border border-slate-200 dark:border-white/15 hover:border-[#B78CFF]/50"
                        >
                          <RotateCcw className="w-3 h-3" />
                        </button>

                        {confirmDeleteId === k.id ? (
                          <button
                            type="button"
                            disabled={busyId === k.id}
                            onClick={() => void handleDeleteKey(k)}
                            className="px-2 py-1 rounded bg-rose-500 text-white text-[11px] font-medium whitespace-nowrap"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(k.id)}
                            title="Delete key"
                            className="p-1.5 rounded border border-rose-500/30 text-rose-400 hover:bg-rose-500/10"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Twelve Data Market Data Runtime Configuration */}
      {marketConfigDraft && (
        <form
          onSubmit={handleSaveMarketConfig}
          className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0C1220] p-5 space-y-4 text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 pb-3">
            <div>
              <h2 className="text-sm font-semibold">Twelve Data Market Data Configuration</h2>
              <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                Server-side caching, timeout, retry, polling interval, and rate-limit guard for Twelve Data feeds.
              </p>
            </div>
            {marketStatus && (
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                <span className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070911]">
                  Source: <strong className="text-[#77DDF7]">{marketStatus.keySource}</strong>
                </span>
                <span className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070911]">
                  Cache Hits/Misses:{' '}
                  <strong className="text-[#B78CFF]">
                    {marketStatus.cache.hits}/{marketStatus.cache.misses}
                  </strong>
                </span>
                <span className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070911]">
                  Req/Min:{' '}
                  <strong>
                    {marketStatus.rateLimit.requestsLastMinute}/{marketStatus.rateLimit.maxRequestsPerMinute}
                  </strong>
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1">
                Default Symbol
              </label>
              <input
                type="text"
                value={marketConfigDraft.defaultSymbol}
                onChange={(e) =>
                  setMarketConfigDraft({ ...marketConfigDraft, defaultSymbol: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/15 font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1">
                Default Interval
              </label>
              <select
                value={marketConfigDraft.defaultInterval}
                onChange={(e) =>
                  setMarketConfigDraft({
                    ...marketConfigDraft,
                    defaultInterval: e.target.value as TwelveDataInterval,
                  })
                }
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/15 font-mono"
              >
                {(
                  [
                    '1min',
                    '5min',
                    '15min',
                    '30min',
                    '45min',
                    '1h',
                    '2h',
                    '4h',
                    '1day',
                    '1week',
                    '1month',
                  ] as TwelveDataInterval[]
                ).map((iv) => (
                  <option key={iv} value={iv}>
                    {iv}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1">
                Default Candle Count
              </label>
              <input
                type="number"
                min={25}
                max={2000}
                value={marketConfigDraft.defaultOutputSize}
                onChange={(e) =>
                  setMarketConfigDraft({
                    ...marketConfigDraft,
                    defaultOutputSize: Number(e.target.value) || 120,
                  })
                }
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/15 font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1">
                Cache TTL (sec)
              </label>
              <input
                type="number"
                min={5}
                max={3600}
                value={marketConfigDraft.cacheDurationSec}
                onChange={(e) =>
                  setMarketConfigDraft({
                    ...marketConfigDraft,
                    cacheDurationSec: Number(e.target.value) || 30,
                  })
                }
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/15 font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1">
                Timeout (ms)
              </label>
              <input
                type="number"
                min={3000}
                max={30000}
                step={500}
                value={marketConfigDraft.requestTimeoutMs}
                onChange={(e) =>
                  setMarketConfigDraft({
                    ...marketConfigDraft,
                    requestTimeoutMs: Number(e.target.value) || 12000,
                  })
                }
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/15 font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1">
                Retry Count
              </label>
              <input
                type="number"
                min={0}
                max={3}
                value={marketConfigDraft.retryCount}
                onChange={(e) =>
                  setMarketConfigDraft({
                    ...marketConfigDraft,
                    retryCount: Number(e.target.value) || 0,
                  })
                }
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/15 font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1">
                UI Refresh Interval (sec)
              </label>
              <input
                type="number"
                min={5}
                max={600}
                value={marketConfigDraft.refreshIntervalSec}
                onChange={(e) =>
                  setMarketConfigDraft({
                    ...marketConfigDraft,
                    refreshIntervalSec: Number(e.target.value) || 15,
                  })
                }
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/15 font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1">
                Rate Cap / Min
              </label>
              <input
                type="number"
                min={5}
                max={1000}
                value={marketConfigDraft.maxRequestsPerMinute}
                onChange={(e) =>
                  setMarketConfigDraft({
                    ...marketConfigDraft,
                    maxRequestsPerMinute: Number(e.target.value) || 40,
                  })
                }
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/15 font-mono"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingMarketConfig}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911] disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingMarketConfig ? 'Saving...' : 'Save Market Feed Config'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Edit / Rotate Modal */}
      {editingKey && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit API Key"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
        >
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-lg rounded-2xl bg-[#0C1220] border border-[#77DDF7]/35 p-5 space-y-4 text-xs text-[#EAF0FA]"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-sm font-semibold">Edit / Rotate API Key</h3>
                <p className="font-mono text-[11px] text-[#77DDF7]">{editingKey.keyMasked}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingKey(null)}
                className="p-1.5 rounded-lg text-[#8E9BB2] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-[#8E9BB2] mb-1">Label</label>
                <input
                  type="text"
                  required
                  value={editLabel}
                  onChange={(e) => setEditLabel(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#070911] border border-white/15"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#8E9BB2] mb-1">Provider</label>
                <select
                  value={editProvider}
                  onChange={(e) => setEditProvider(e.target.value as ApiKeyProvider)}
                  className="w-full px-3 py-2 rounded-lg bg-[#070911] border border-white/15 font-mono"
                >
                  <option value="GEMINI">GEMINI</option>
                  <option value="TWELVE_DATA">TWELVE_DATA</option>
                  <option value="YOUTUBE">YOUTUBE</option>
                  <option value="CUSTOM">CUSTOM</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-[#8E9BB2] mb-1">Priority</label>
                <input
                  type="number"
                  min={1}
                  max={999}
                  value={editPriority}
                  onChange={(e) => setEditPriority(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#070911] border border-white/15 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#8E9BB2] mb-1">Daily Request Cap</label>
                <input
                  type="number"
                  min={1}
                  value={editDailyLimit}
                  onChange={(e) => setEditDailyLimit(e.target.value)}
                  placeholder="Unlimited"
                  className="w-full px-3 py-2 rounded-lg bg-[#070911] border border-white/15 font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-[#8E9BB2] mb-1">
                Rotate Secret Key (leave blank to keep existing key)
              </label>
              <div className="relative">
                <input
                  type={showEditKey ? 'text' : 'password'}
                  value={editReplacementKey}
                  onChange={(e) => setEditReplacementKey(e.target.value)}
                  placeholder="Paste new key only if rotating..."
                  autoComplete="off"
                  className="w-full pl-3 pr-9 py-2 rounded-lg bg-[#070911] border border-white/15 font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowEditKey((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8E9BB2] hover:text-white"
                >
                  {showEditKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-[#8E9BB2] mb-1">Model Override</label>
                <input
                  type="text"
                  value={editModelOverride}
                  onChange={(e) => setEditModelOverride(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2 rounded-lg bg-[#070911] border border-white/15 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#8E9BB2] mb-1">Notes</label>
                <input
                  type="text"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#070911] border border-white/15"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingKey(null)}
                className="px-3.5 py-2 rounded-lg border border-white/15 text-[#8E9BB2]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === editingKey.id}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911]"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Changes</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
