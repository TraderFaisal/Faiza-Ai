import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  CreditCard,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Lock,
  RefreshCw,
  Save,
  Search,
  Server,
  Shield,
  Trash2,
} from 'lucide-react';
import { apiClient } from '../../services/apiClient.ts';
import { booksClient } from '../../services/booksClient.ts';
import type {
  ApiKeyControlsSettings,
  RuntimeSecretCategory,
  RuntimeSecretItemView,
} from '../../types/faiza.ts';
import type { BookGatewayId, BookGatewayPublicConfig } from '../../types/books.ts';

interface AdminRuntimeSecretsPanelProps {
  onChanged?: () => void;
  onControlsSync?: (controls: ApiKeyControlsSettings) => void;
  onNotice?: (notice: { ok: boolean; text: string }) => void;
}

type CategoryFilter = 'all' | RuntimeSecretCategory;

const CATEGORY_TABS: Array<{ id: CategoryFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'ai_providers', label: 'AI Providers' },
  { id: 'voice_media', label: 'Voice & Media' },
  { id: 'market_data', label: 'Market Data' },
  { id: 'payments', label: 'Payments & Bookstore' },
  { id: 'core_security', label: 'Core Security' },
];

const SOURCE_LABELS: Record<
  RuntimeSecretItemView['effectiveSource'],
  { label: string; className: string }
> = {
  managed_vault: {
    label: 'MANAGED POOL',
    className:
      'bg-cyan-500/10 text-cyan-700 dark:text-[#77DDF7] border-cyan-500/30',
  },
  admin_secret: {
    label: 'ADMIN SECRET',
    className:
      'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  },
  env: {
    label: 'SERVER .ENV',
    className:
      'bg-violet-500/10 text-violet-700 dark:text-[#B78CFF] border-violet-500/30',
  },
  unset: {
    label: 'UNSET',
    className:
      'bg-slate-200/70 dark:bg-white/5 text-slate-600 dark:text-[#8E9BB2] border-slate-300 dark:border-white/10',
  },
  disabled: {
    label: 'OFF',
    className:
      'bg-slate-200/70 dark:bg-white/5 text-slate-500 dark:text-[#8E9BB2] border-slate-300 dark:border-white/10',
  },
};

interface ItemDraft {
  secretValue: string;
  plainValue: string;
  baseUrl: string;
  defaultModel: string;
}

interface GatewayDraft {
  isEnabled: boolean;
  mode: 'sandbox' | 'production';
  displayLabel: string;
  merchantNumber: string;
  instructions: string;
  credentials: Record<string, string>;
}

const GATEWAY_CREDENTIAL_FIELDS: Record<
  BookGatewayId,
  Array<{ key: string; label: string; isSecret?: boolean; placeholder?: string }>
> = {
  manual: [],
  sslcommerz: [
    { key: 'storeId', label: 'Store ID', placeholder: 'your_store_id' },
    { key: 'storePassword', label: 'Store Password', isSecret: true, placeholder: 'Enter store password' },
  ],
  bkash: [
    { key: 'appKey', label: 'App Key', isSecret: true, placeholder: 'bKash App Key' },
    { key: 'appSecret', label: 'App Secret', isSecret: true, placeholder: 'bKash App Secret' },
    { key: 'username', label: 'Username', placeholder: 'Merchant username' },
    { key: 'password', label: 'Password', isSecret: true, placeholder: 'Merchant password' },
  ],
  nagad: [
    { key: 'merchantId', label: 'Merchant ID', placeholder: 'Nagad Merchant ID' },
    { key: 'publicKey', label: 'Public Key', isSecret: true, placeholder: 'Nagad Public Key' },
    { key: 'privateKey', label: 'Private Key', isSecret: true, placeholder: 'Nagad Private Key' },
  ],
  rocket: [],
};

export const AdminRuntimeSecretsPanel: React.FC<AdminRuntimeSecretsPanelProps> = ({
  onChanged,
  onControlsSync,
  onNotice,
}) => {
  const [items, setItems] = useState<RuntimeSecretItemView[]>([]);
  const [drafts, setDrafts] = useState<Record<string, ItemDraft>>({});
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<
    Record<string, { ok: boolean; text: string }>
  >({});
  const [inlineNotice, setInlineNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // Bookstore Payment Gateways quick config
  const [gateways, setGateways] = useState<BookGatewayPublicConfig[]>([]);
  const [gatewayDrafts, setGatewayDrafts] = useState<Record<string, GatewayDraft>>({});
  const [savingGateway, setSavingGateway] = useState<string | null>(null);

  const pushNotice = useCallback(
    (n: { ok: boolean; text: string }) => {
      setInlineNotice(n);
      onNotice?.(n);
    },
    [onNotice]
  );

  const syncDraftsFromItems = useCallback((list: RuntimeSecretItemView[]) => {
    setDrafts((prev) => {
      const next: Record<string, ItemDraft> = {};
      for (const item of list) {
        const existing = prev[item.id];
        next[item.id] = {
          secretValue: existing?.secretValue || '',
          plainValue: item.plainValue ?? '',
          baseUrl: item.baseUrl ?? '',
          defaultModel: item.defaultModel ?? '',
        };
      }
      return next;
    });
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [secretsRes, gatewaysRes] = await Promise.all([
        apiClient.listAdminRuntimeSecrets(),
        booksClient.adminGetGateways().catch(() => null),
      ]);
      setItems(secretsRes.items);
      syncDraftsFromItems(secretsRes.items);
      onControlsSync?.(secretsRes.controls);

      if (gatewaysRes?.gateways) {
        setGateways(gatewaysRes.gateways);
        const gwMap: Record<string, GatewayDraft> = {};
        for (const gw of gatewaysRes.gateways) {
          gwMap[gw.gateway] = {
            isEnabled: gw.isEnabled,
            mode: gw.mode,
            displayLabel: gw.displayLabel,
            merchantNumber: gw.merchantNumber,
            instructions: gw.instructions,
            credentials: {},
          };
        }
        setGatewayDrafts(gwMap);
      }
    } catch (err) {
      pushNotice({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to load runtime secrets vault.',
      });
    } finally {
      setLoading(false);
    }
  }, [onControlsSync, pushNotice, syncDraftsFromItems]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const counts = useMemo(() => {
    let active = 0;
    let configured = 0;
    let unset = 0;
    for (const item of items) {
      if (item.enabled) active += 1;
      if (
        item.hasVaultValue ||
        item.hasEnvValue ||
        item.managedKeysCount > 0 ||
        Boolean(item.plainValue)
      ) {
        configured += 1;
      } else {
        unset += 1;
      }
    }
    return { active, configured, unset };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.envVarName.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [category, items, query]);

  const updateDraft = (id: string, patch: Partial<ItemDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [id]: {
        secretValue: prev[id]?.secretValue ?? '',
        plainValue: prev[id]?.plainValue ?? '',
        baseUrl: prev[id]?.baseUrl ?? '',
        defaultModel: prev[id]?.defaultModel ?? '',
        ...patch,
      },
    }));
  };

  const handleToggleItem = async (item: RuntimeSecretItemView) => {
    setBusyId(item.id);
    setInlineNotice(null);
    try {
      const res = await apiClient.updateAdminRuntimeSecret(item.id, {
        enabled: !item.enabled,
      });
      setItems((prev) => prev.map((it) => (it.id === item.id ? res.item : it)));
      onControlsSync?.(res.controls);
      pushNotice({
        ok: true,
        text: `${res.item.label} turned ${res.item.enabled ? 'ON' : 'OFF'}.`,
      });
      onChanged?.();
    } catch (err) {
      pushNotice({
        ok: false,
        text: err instanceof Error ? err.message : `Failed to update ${item.label}.`,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveItem = async (item: RuntimeSecretItemView) => {
    const draft = drafts[item.id] || {
      secretValue: '',
      plainValue: '',
      baseUrl: '',
      defaultModel: '',
    };

    const patch: Parameters<typeof apiClient.updateAdminRuntimeSecret>[1] = {};
    if (item.isSecret) {
      if (draft.secretValue.trim()) {
        patch.secretValue = draft.secretValue.trim();
      }
    } else {
      patch.plainValue = draft.plainValue;
    }

    if (item.supportsBaseUrl) {
      patch.baseUrl = draft.baseUrl.trim() ? draft.baseUrl.trim() : null;
    }
    if (item.supportsDefaultModel) {
      patch.defaultModel = draft.defaultModel.trim() ? draft.defaultModel.trim() : null;
    }

    setBusyId(item.id);
    setInlineNotice(null);
    try {
      const res = await apiClient.updateAdminRuntimeSecret(item.id, patch);
      setItems((prev) => prev.map((it) => (it.id === item.id ? res.item : it)));
      setDrafts((prev) => ({
        ...prev,
        [item.id]: {
          secretValue: '',
          plainValue: res.item.plainValue ?? '',
          baseUrl: res.item.baseUrl ?? '',
          defaultModel: res.item.defaultModel ?? '',
        },
      }));
      onControlsSync?.(res.controls);
      pushNotice({
        ok: true,
        text: `Saved ${res.item.label} configuration securely.`,
      });
      onChanged?.();
    } catch (err) {
      pushNotice({
        ok: false,
        text: err instanceof Error ? err.message : `Failed to save ${item.label}.`,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleClearVaultSecret = async (item: RuntimeSecretItemView) => {
    setBusyId(item.id);
    setInlineNotice(null);
    try {
      const res = await apiClient.updateAdminRuntimeSecret(item.id, {
        clearSecret: true,
      });
      setItems((prev) => prev.map((it) => (it.id === item.id ? res.item : it)));
      updateDraft(item.id, { secretValue: '' });
      onControlsSync?.(res.controls);
      pushNotice({
        ok: true,
        text: `Cleared admin vault secret for ${item.label}.`,
      });
      onChanged?.();
    } catch (err) {
      pushNotice({
        ok: false,
        text: err instanceof Error ? err.message : `Failed to clear ${item.label}.`,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleTestLive = async (item: RuntimeSecretItemView) => {
    const draftSecret = drafts[item.id]?.secretValue?.trim();
    setTestingId(item.id);
    try {
      const res = await apiClient.testAdminRuntimeSecret(
        item.id,
        draftSecret || undefined
      );
      const ok = res.status === 'VALID';
      setTestResults((prev) => ({
        ...prev,
        [item.id]: {
          ok,
          text: `${res.status} (${res.latencyMs}ms) - ${res.message}`,
        },
      }));
    } catch (err) {
      setTestResults((prev) => ({
        ...prev,
        [item.id]: {
          ok: false,
          text: err instanceof Error ? err.message : 'Verification failed.',
        },
      }));
    } finally {
      setTestingId(null);
    }
  };

  const handleSaveGateway = async (gw: BookGatewayPublicConfig) => {
    const draft = gatewayDrafts[gw.gateway];
    if (!draft) return;
    setSavingGateway(gw.gateway);
    setInlineNotice(null);
    try {
      const credsToSend: Record<string, string> = {};
      for (const [k, v] of Object.entries(draft.credentials)) {
        if (v.trim()) credsToSend[k] = v.trim();
      }
      const res = await booksClient.adminSaveGateway(gw.gateway, {
        isEnabled: draft.isEnabled,
        mode: draft.mode,
        displayLabel: draft.displayLabel.trim() || gw.displayLabel,
        merchantNumber: draft.merchantNumber.trim(),
        instructions: draft.instructions.trim(),
        ...(Object.keys(credsToSend).length > 0 ? { credentials: credsToSend } : {}),
      });
      setGateways((prev) =>
        prev.map((g) => (g.gateway === gw.gateway ? res.gateway : g))
      );
      setGatewayDrafts((prev) => ({
        ...prev,
        [gw.gateway]: {
          isEnabled: res.gateway.isEnabled,
          mode: res.gateway.mode,
          displayLabel: res.gateway.displayLabel,
          merchantNumber: res.gateway.merchantNumber,
          instructions: res.gateway.instructions,
          credentials: {},
        },
      }));
      pushNotice({
        ok: true,
        text: `Updated ${res.gateway.displayLabel} payment gateway settings.`,
      });
      onChanged?.();
    } catch (err) {
      pushNotice({
        ok: false,
        text: err instanceof Error ? err.message : `Failed to update ${gw.displayLabel}.`,
      });
    } finally {
      setSavingGateway(null);
    }
  };

  const showBookGateways =
    gateways.length > 0 && (category === 'all' || category === 'payments');

  return (
    <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0C1220] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 pb-3">
        <div className="flex items-center gap-2.5">
          <Server className="w-4 h-4 text-[#77DDF7]" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-[#EAF0FA]">
              Unified API, Secrets &amp; Integrations Control Center
            </h2>
            <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
              Activate or configure any AI provider, voice STT service, market feed, Stripe, or core security secret directly from Admin Panel. Stored AES-256-GCM encrypted in database.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <span className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070911]">
            Active:{' '}
            <strong className="text-emerald-600 dark:text-emerald-400 tabular-nums">
              {counts.active}
            </strong>
          </span>
          <span className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070911]">
            Configured:{' '}
            <strong className="text-cyan-700 dark:text-[#77DDF7] tabular-nums">
              {counts.configured}
            </strong>
          </span>
          <span className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070911]">
            Unset:{' '}
            <strong className="text-slate-600 dark:text-[#8E9BB2] tabular-nums">
              {counts.unset}
            </strong>
          </span>
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadAll()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#070911] text-slate-700 dark:text-[#EAF0FA] hover:border-[#77DDF7]/50 disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {inlineNotice && !onNotice && (
        <div
          className={`p-3 rounded-lg border text-xs ${
            inlineNotice.ok
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200'
          }`}
        >
          {inlineNotice.text}
        </div>
      )}

      {/* Category Filter Tabs + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORY_TABS.map((tab) => {
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  active
                    ? 'bg-[#77DDF7]/15 text-cyan-800 dark:text-[#77DDF7] border-[#77DDF7]/45'
                    : 'bg-white dark:bg-[#070911] text-slate-600 dark:text-[#8E9BB2] border-slate-200 dark:border-white/10 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64 text-xs">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by provider or env var..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/15 text-slate-900 dark:text-[#EAF0FA]"
          />
        </div>
      </div>

      {/* Items Grid */}
      {loading && items.length === 0 ? (
        <div className="py-10 text-center text-xs font-mono text-slate-500 dark:text-[#8E9BB2]">
          Loading encrypted runtime configuration vault...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
          {filteredItems.map((item) => {
            const draft = drafts[item.id] || {
              secretValue: '',
              plainValue: item.plainValue ?? '',
              baseUrl: item.baseUrl ?? '',
              defaultModel: item.defaultModel ?? '',
            };
            const sourceMeta = SOURCE_LABELS[item.effectiveSource];
            const revealed = Boolean(revealedIds[item.id]);
            const isBusy = busyId === item.id;
            const isTesting = testingId === item.id;
            const testMsg = testResults[item.id];

            return (
              <div
                key={item.id}
                className={`p-4 rounded-xl border space-y-3 bg-white dark:bg-[#070911] ${
                  item.enabled
                    ? 'border-slate-200 dark:border-white/10'
                    : 'border-slate-200/80 dark:border-white/5 opacity-80'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900 dark:text-[#EAF0FA]">
                        {item.label}
                      </span>
                      <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 font-mono text-[10px] text-slate-600 dark:text-[#8E9BB2]">
                        {item.envVarName}
                      </code>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-[#8E9BB2] leading-snug">
                      {item.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`px-2 py-0.5 rounded border font-mono text-[10px] font-semibold whitespace-nowrap ${sourceMeta.className}`}
                    >
                      {sourceMeta.label}
                    </span>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggleItem(item)}
                      className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-semibold border transition-colors ${
                        item.enabled
                          ? 'bg-[#77DDF7]/15 text-cyan-800 dark:text-[#77DDF7] border-[#77DDF7]/45'
                          : 'bg-slate-200 dark:bg-[#111827] text-slate-500 dark:text-[#8E9BB2] border-transparent'
                      }`}
                    >
                      {item.enabled ? 'ON' : 'OFF'}
                    </button>
                  </div>
                </div>

                {/* Masked Status Row */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2]">
                  {item.isSecret ? (
                    <>
                      <span>
                        Admin Vault:{' '}
                        <strong
                          className={
                            item.hasVaultValue
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-400 dark:text-[#8E9BB2]'
                          }
                        >
                          {item.hasVaultValue ? item.vaultMasked || 'SET' : 'Not set'}
                        </strong>
                      </span>
                      <span>
                        Server .env:{' '}
                        <strong
                          className={
                            item.hasEnvValue
                              ? 'text-violet-700 dark:text-[#B78CFF]'
                              : 'text-slate-400 dark:text-[#8E9BB2]'
                          }
                        >
                          {item.hasEnvValue ? item.envMasked || 'SET' : 'Unset'}
                        </strong>
                      </span>
                    </>
                  ) : (
                    <span>
                      Server .env:{' '}
                      <strong className="text-slate-700 dark:text-[#EAF0FA]">
                        {item.envMasked || 'Unset'}
                      </strong>
                    </span>
                  )}
                  {item.managedKeysCount > 0 && (
                    <span className="text-cyan-700 dark:text-[#77DDF7]">
                      Pool keys: {item.managedKeysCount}
                    </span>
                  )}
                </div>

                {item.lockedNotice && (
                  <div className="flex items-center gap-1.5 text-[11px] text-amber-700 dark:text-amber-300">
                    <Lock className="w-3 h-3 shrink-0" />
                    <span>{item.lockedNotice}</span>
                  </div>
                )}

                {/* Input Fields */}
                <div className="space-y-2">
                  <div>
                    <label className="block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1">
                      {item.isSecret ? 'Admin Secret / API Key (leave blank to keep stored)' : 'Configuration Value'}
                    </label>
                    {item.isSecret ? (
                      <div className="relative">
                        <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type={revealed ? 'text' : 'password'}
                          value={draft.secretValue}
                          onChange={(e) =>
                            updateDraft(item.id, { secretValue: e.target.value })
                          }
                          placeholder={
                            item.hasVaultValue
                              ? `Stored (${item.vaultMasked}) - paste new value to rotate`
                              : item.valuePlaceholder || 'Enter secret value...'
                          }
                          autoComplete="off"
                          className="w-full pl-8 pr-8 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/15 font-mono text-slate-900 dark:text-[#EAF0FA]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedIds((prev) => ({
                              ...prev,
                              [item.id]: !prev[item.id],
                            }))
                          }
                          aria-label={revealed ? 'Hide value' : 'Show value'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                        >
                          {revealed ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    ) : (
                      <div className="relative">
                        <Globe className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={draft.plainValue}
                          onChange={(e) =>
                            updateDraft(item.id, { plainValue: e.target.value })
                          }
                          placeholder={item.valuePlaceholder || 'Enter value...'}
                          className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/15 font-mono text-slate-900 dark:text-[#EAF0FA]"
                        />
                      </div>
                    )}
                  </div>

                  {(item.supportsBaseUrl || item.supportsDefaultModel) && (
                    <div
                      className={`grid gap-2 ${
                        item.supportsBaseUrl && item.supportsDefaultModel
                          ? 'grid-cols-1 sm:grid-cols-2'
                          : 'grid-cols-1'
                      }`}
                    >
                      {item.supportsBaseUrl && (
                        <div>
                          <label className="block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1">
                            HTTPS Base URL
                          </label>
                          <input
                            type="text"
                            value={draft.baseUrl}
                            onChange={(e) =>
                              updateDraft(item.id, { baseUrl: e.target.value })
                            }
                            placeholder={
                              item.baseUrlPlaceholder ||
                              item.defaultBaseUrl ||
                              'https://...'
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/15 font-mono text-slate-900 dark:text-[#EAF0FA]"
                          />
                        </div>
                      )}

                      {item.supportsDefaultModel && (
                        <div>
                          <label className="block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1">
                            Default Model
                          </label>
                          <input
                            type="text"
                            value={draft.defaultModel}
                            onChange={(e) =>
                              updateDraft(item.id, { defaultModel: e.target.value })
                            }
                            placeholder={item.recommendedModel || 'Optional model ID'}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/15 font-mono text-slate-900 dark:text-[#EAF0FA]"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Action Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleSaveItem(item)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911] disabled:opacity-50"
                    >
                      <Save className="w-3 h-3" />
                      <span>{isBusy ? 'Saving...' : 'Save'}</span>
                    </button>

                    {item.canTestLive && (
                      <button
                        type="button"
                        disabled={isTesting}
                        onClick={() => void handleTestLive(item)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#77DDF7]/45 text-cyan-800 dark:text-[#77DDF7] hover:bg-[#77DDF7]/10 disabled:opacity-50"
                      >
                        <Activity className="w-3 h-3" />
                        <span>{isTesting ? 'Testing...' : 'Test Live'}</span>
                      </button>
                    )}

                    {item.isSecret && item.hasVaultValue && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleClearVaultSecret(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-500/35 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 disabled:opacity-50"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Clear Vault</span>
                      </button>
                    )}
                  </div>

                  {item.updatedAt && (
                    <span className="text-[10px] font-mono text-slate-400 dark:text-[#8E9BB2] tabular-nums">
                      Updated {new Date(item.updatedAt).toLocaleDateString()}
                    </span>
                  )}
                </div>

                {testMsg && (
                  <div
                    className={`p-2 rounded-lg border text-[11px] font-mono flex items-center gap-1.5 ${
                      testMsg.ok
                        ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {testMsg.ok ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Shield className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="truncate">{testMsg.text}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* FAIZA BOOKS Payment Gateways Quick Config */}
      {showBookGateways && (
        <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#B78CFF]" />
              <div>
                <h3 className="text-xs font-semibold text-slate-900 dark:text-[#EAF0FA]">
                  FAIZA BOOKS Payment Gateways (Bangladesh &amp; Manual)
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2]">
                  Manage bKash, Nagad, Rocket, SSLCommerz, and Manual transfer credentials encrypted on the server.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
            {gateways.map((gw) => {
              const draft = gatewayDrafts[gw.gateway];
              if (!draft) return null;
              const credFields = GATEWAY_CREDENTIAL_FIELDS[gw.gateway] || [];
              const isSavingGw = savingGateway === gw.gateway;

              return (
                <div
                  key={gw.gateway}
                  className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#070911] space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-slate-900 dark:text-[#EAF0FA]">
                        {gw.displayLabel}
                      </span>
                      <span className="ml-2 font-mono text-[10px] uppercase text-slate-500 dark:text-[#8E9BB2]">
                        {gw.gateway}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={draft.mode}
                        onChange={(e) =>
                          setGatewayDrafts((prev) => ({
                            ...prev,
                            [gw.gateway]: {
                              ...draft,
                              mode: e.target.value === 'production' ? 'production' : 'sandbox',
                            },
                          }))
                        }
                        className="px-2 py-1 rounded-lg bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/15 font-mono text-[11px]"
                      >
                        <option value="sandbox">sandbox</option>
                        <option value="production">production</option>
                      </select>

                      <button
                        type="button"
                        onClick={() =>
                          setGatewayDrafts((prev) => ({
                            ...prev,
                            [gw.gateway]: { ...draft, isEnabled: !draft.isEnabled },
                          }))
                        }
                        className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-semibold border ${
                          draft.isEnabled
                            ? 'bg-[#77DDF7]/15 text-cyan-800 dark:text-[#77DDF7] border-[#77DDF7]/45'
                            : 'bg-slate-200 dark:bg-[#111827] text-slate-500 dark:text-[#8E9BB2] border-transparent'
                        }`}
                      >
                        {draft.isEnabled ? 'ON' : 'OFF'}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1">
                        Display Label
                      </label>
                      <input
                        type="text"
                        value={draft.displayLabel}
                        onChange={(e) =>
                          setGatewayDrafts((prev) => ({
                            ...prev,
                            [gw.gateway]: { ...draft, displayLabel: e.target.value },
                          }))
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/15"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1">
                        Merchant / Payment Number
                      </label>
                      <input
                        type="text"
                        value={draft.merchantNumber}
                        onChange={(e) =>
                          setGatewayDrafts((prev) => ({
                            ...prev,
                            [gw.gateway]: { ...draft, merchantNumber: e.target.value },
                          }))
                        }
                        placeholder="01XXXXXXXXX"
                        className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/15 font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1">
                      Checkout Instructions
                    </label>
                    <input
                      type="text"
                      value={draft.instructions}
                      onChange={(e) =>
                        setGatewayDrafts((prev) => ({
                          ...prev,
                          [gw.gateway]: { ...draft, instructions: e.target.value },
                        }))
                      }
                      placeholder="Send money and submit Transaction ID..."
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/15"
                    />
                  </div>

                  {credFields.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {credFields.map((field) => {
                        const alreadySet = gw.configuredKeys.includes(field.key);
                        return (
                          <div key={field.key}>
                            <label className="block text-[11px] text-slate-500 dark:text-[#8E9BB2] mb-1">
                              {field.label}{' '}
                              {alreadySet && (
                                <span className="text-emerald-600 dark:text-emerald-400 font-mono">
                                  (configured)
                                </span>
                              )}
                            </label>
                            <input
                              type={field.isSecret ? 'password' : 'text'}
                              value={draft.credentials[field.key] || ''}
                              onChange={(e) =>
                                setGatewayDrafts((prev) => ({
                                  ...prev,
                                  [gw.gateway]: {
                                    ...draft,
                                    credentials: {
                                      ...draft.credentials,
                                      [field.key]: e.target.value,
                                    },
                                  },
                                }))
                              }
                              placeholder={
                                alreadySet
                                  ? 'Leave blank to keep stored'
                                  : field.placeholder || ''
                              }
                              autoComplete="off"
                              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/15 font-mono"
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2]">
                      Status:{' '}
                      <strong
                        className={
                          gw.credentialsConfigured
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-300'
                        }
                      >
                        {gw.credentialsConfigured ? 'CONFIGURED' : 'NEEDS SETUP'}
                      </strong>
                    </span>
                    <button
                      type="button"
                      disabled={isSavingGw}
                      onClick={() => void handleSaveGateway(gw)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911] disabled:opacity-50"
                    >
                      <Save className="w-3 h-3" />
                      <span>{isSavingGw ? 'Saving...' : 'Save Gateway'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
