import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  Loader2,
  PlugZap,
  Save,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  DEFAULT_ULTRON_GEMINI_MODEL,
  DEFAULT_ULTRON_GROQ_MODEL,
  ULTRON_ORB_PALETTES,
  type UltronConcreteProviderId,
  type UltronFallbackProviderId,
  type UltronKeyStatusEntry,
  type UltronModeConfig,
  type UltronOrbColorPreset,
  type UltronProviderHealth,
  type UltronProviderTestResult,
  type UltronSecretProviderId,
  type UltronToolPermissions,
  type UltronVisualStyle,
} from '../../types/ultron.ts';

interface UltronEngineSettingsPanelProps {
  config: UltronModeConfig;
  providers: UltronProviderHealth[];
  keyStatuses: UltronKeyStatusEntry[];
  saving: boolean;
  onSaveConfig: (patch: Partial<UltronModeConfig>) => Promise<void>;
  onSaveKey: (provider: UltronSecretProviderId, apiKey: string) => Promise<void>;
  onTestConnection: (params: {
    provider: UltronConcreteProviderId;
    model?: string;
    apiKey?: string;
  }) => Promise<UltronProviderTestResult>;
}

const GROQ_MODELS = [
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
  'meta-llama/llama-4-scout-17b-16e-instruct',
  'qwen/qwen3-32b',
  'mixtral-8x7b-32768',
];

const GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite',
  'gemini-4-hydrogen',
  'gemini-helium',
];

const OPENROUTER_MODELS = [
  'meta-llama/llama-3.3-70b-instruct:free',
  'google/gemini-2.5-flash',
  'deepseek/deepseek-chat-v3-0324:free',
];

const OLLAMA_MODELS = ['llama3.2', 'qwen2.5:7b', 'deepseek-r1:8b', 'gemma3:4b'];

const PROVIDER_LABELS: Record<UltronConcreteProviderId, string> = {
  groq: 'Groq API',
  gemini: 'Google Gemini API',
  openrouter: 'OpenRouter (Optional)',
  ollama: 'Ollama (Optional)',
};

const TOOL_PERMISSION_ITEMS: Array<{
  key: keyof UltronToolPermissions;
  label: string;
  desc: string;
}> = [
  { key: 'webSearch', label: 'Web Search', desc: 'Allow grounded web lookups' },
  { key: 'browserAccess', label: 'Browser Access', desc: 'Allow SSRF-guarded HTTPS page reading' },
  { key: 'visionAccess', label: 'Vision Access', desc: 'Allow attached screenshot analysis' },
  { key: 'memoryAccess', label: 'Memory Access', desc: 'Read existing FAIZA memories' },
  { key: 'fileAnalysis', label: 'File & Code Analysis', desc: 'Inspect pasted code/logs for issues' },
  { key: 'calculator', label: 'Precision Calculator', desc: 'Evaluate safe math expressions' },
  {
    key: 'deviceActions',
    label: 'Device Actions (Confirmed)',
    desc: 'Permitted client actions only (no shell commands)',
  },
];

function formatSourceLabel(entry?: UltronKeyStatusEntry): string {
  if (!entry || !entry.configured) return 'Not configured';
  if (entry.source === 'user_encrypted') return `Saved (${entry.preview || 'encrypted'})`;
  if (entry.source === 'server_env') return `Server env (${entry.preview || 'active'})`;
  if (entry.source === 'managed_key') return 'FAIZA server key pool active';
  return 'Configured';
}

export const UltronEngineSettingsPanel: React.FC<UltronEngineSettingsPanelProps> = ({
  config,
  providers,
  keyStatuses,
  saving,
  onSaveConfig,
  onSaveKey,
  onTestConnection,
}) => {
  const [primaryProvider, setPrimaryProvider] = useState<UltronConcreteProviderId>(
    config.primaryProvider
  );
  const [fallbackProvider, setFallbackProvider] = useState<UltronFallbackProviderId>(
    config.fallbackProvider
  );
  const [groqModel, setGroqModel] = useState<string>(
    config.groqModel || DEFAULT_ULTRON_GROQ_MODEL
  );
  const [geminiModel, setGeminiModel] = useState<string>(
    config.geminiModel || DEFAULT_ULTRON_GEMINI_MODEL
  );
  const [otherModel, setOtherModel] = useState<string>(config.model || OPENROUTER_MODELS[0]);

  const [keyDrafts, setKeyDrafts] = useState<Record<UltronSecretProviderId, string>>({
    groq: '',
    gemini: '',
    openrouter: '',
    ollama: '',
  });
  const [keyBusy, setKeyBusy] = useState<UltronSecretProviderId | null>(null);
  const [testingProvider, setTestingProvider] = useState<UltronConcreteProviderId | null>(null);
  const [testResults, setTestResults] = useState<
    Partial<Record<UltronConcreteProviderId, UltronProviderTestResult>>
  >({});
  const [keyNotice, setKeyNotice] = useState<string | null>(null);

  useEffect(() => {
    setPrimaryProvider(config.primaryProvider);
    setFallbackProvider(config.fallbackProvider);
    setGroqModel(config.groqModel || DEFAULT_ULTRON_GROQ_MODEL);
    setGeminiModel(config.geminiModel || DEFAULT_ULTRON_GEMINI_MODEL);
    if (config.primaryProvider === 'openrouter' || config.primaryProvider === 'ollama') {
      setOtherModel(config.model);
    }
  }, [
    config.primaryProvider,
    config.fallbackProvider,
    config.groqModel,
    config.geminiModel,
    config.model,
  ]);

  const isDirty =
    primaryProvider !== config.primaryProvider ||
    fallbackProvider !== config.fallbackProvider ||
    groqModel !== (config.groqModel || DEFAULT_ULTRON_GROQ_MODEL) ||
    geminiModel !== (config.geminiModel || DEFAULT_ULTRON_GEMINI_MODEL) ||
    ((primaryProvider === 'openrouter' || primaryProvider === 'ollama') &&
      otherModel !== config.model);

  const handlePrimaryChange = (nextPrimary: UltronConcreteProviderId) => {
    setPrimaryProvider(nextPrimary);
    if (fallbackProvider === nextPrimary) {
      setFallbackProvider(nextPrimary === 'groq' ? 'gemini' : 'groq');
    }
    if (nextPrimary === 'openrouter' && !OPENROUTER_MODELS.includes(otherModel)) {
      setOtherModel(OPENROUTER_MODELS[0]);
    } else if (nextPrimary === 'ollama' && !OLLAMA_MODELS.includes(otherModel)) {
      setOtherModel(OLLAMA_MODELS[0]);
    }
  };

  const handleSaveRoutingConfig = async () => {
    const resolvedModel =
      primaryProvider === 'groq'
        ? groqModel
        : primaryProvider === 'gemini'
          ? geminiModel
          : otherModel;
    await onSaveConfig({
      provider: primaryProvider,
      primaryProvider,
      fallbackProvider: fallbackProvider === primaryProvider ? 'none' : fallbackProvider,
      groqModel,
      geminiModel,
      model: resolvedModel,
    });
  };

  const handleKeySubmit = async (provider: UltronSecretProviderId, clear = false) => {
    setKeyBusy(provider);
    setKeyNotice(null);
    try {
      await onSaveKey(provider, clear ? '' : keyDrafts[provider].trim());
      setKeyDrafts((prev) => ({ ...prev, [provider]: '' }));
      setTestResults((prev) => {
        const next = { ...prev };
        delete next[provider];
        return next;
      });
      setKeyNotice(
        clear
          ? `${PROVIDER_LABELS[provider]} credential cleared from the server vault.`
          : `${PROVIDER_LABELS[provider]} credential encrypted and saved on the server.`
      );
    } catch (err) {
      setKeyNotice(err instanceof Error ? err.message : 'Failed to update credential.');
    } finally {
      setKeyBusy(null);
    }
  };

  const getModelForProvider = (provider: UltronConcreteProviderId): string => {
    if (provider === 'groq') return groqModel;
    if (provider === 'gemini') return geminiModel;
    if (provider === 'openrouter') {
      return primaryProvider === 'openrouter' ? otherModel : OPENROUTER_MODELS[0];
    }
    return primaryProvider === 'ollama' ? otherModel : OLLAMA_MODELS[0];
  };

  const handleTest = async (provider: UltronConcreteProviderId) => {
    setTestingProvider(provider);
    setKeyNotice(null);
    try {
      const draftKey = keyDrafts[provider].trim();
      const result = await onTestConnection({
        provider,
        model: getModelForProvider(provider),
        ...(draftKey ? { apiKey: draftKey } : {}),
      });
      setTestResults((prev) => ({ ...prev, [provider]: result }));
    } catch (err) {
      setTestResults((prev) => ({
        ...prev,
        [provider]: {
          ok: false,
          provider,
          model: getModelForProvider(provider),
          latencyMs: 0,
          testedSource: 'none',
          message: err instanceof Error ? err.message : 'Connection test failed.',
        },
      }));
    } finally {
      setTestingProvider(null);
    }
  };

  const renderTestBadge = (provider: UltronConcreteProviderId) => {
    const res = testResults[provider];
    if (!res) return null;
    return (
      <div
        className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-[11px] leading-snug ${
          res.ok
            ? 'border-emerald-500/35 bg-emerald-950/20 text-emerald-200'
            : 'border-rose-500/40 bg-rose-950/25 text-rose-200'
        }`}
      >
        {res.ok ? (
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-300" />
        ) : (
          <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-300" />
        )}
        <div className="min-w-0 space-y-0.5">
          <p className="break-words">{res.message}</p>
          <p className="font-mono text-[10px] opacity-80">
            Source: {res.testedSource.replace('_', ' ')}
            {res.latencyMs > 0 ? ` · ${res.latencyMs}ms` : ''}
            {res.statusCode ? ` · HTTP ${res.statusCode}` : ''}
            {typeof res.retryAfterSec === 'number' ? ` · Retry-After ${res.retryAfterSec}s` : ''}
          </p>
        </div>
      </div>
    );
  };

  const groqStatus = keyStatuses.find((k) => k.provider === 'groq');
  const geminiStatus = keyStatuses.find((k) => k.provider === 'gemini');
  const primaryModelChoices =
    primaryProvider === 'openrouter' ? OPENROUTER_MODELS : OLLAMA_MODELS;

  return (
    <div className="space-y-6">
      {/* OpenUltron Dual-API Provider Configuration */}
      <section className="rounded-xl border border-red-500/25 bg-[#0C0708] p-4 sm:p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-red-100">
              OpenUltron Dual-API Provider Configuration
            </h3>
            <p className="text-xs text-neutral-400">
              Run OpenUltron with official Groq API and Google Gemini API. Streaming and automatic failover switch seamlessly if the primary provider encounters errors or rate limits.
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveRoutingConfig()}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shrink-0 ${
              isDirty
                ? 'bg-red-600 hover:bg-red-500 text-white'
                : 'border border-red-500/40 bg-red-950/25 text-red-100 hover:bg-red-900/40'
            } disabled:opacity-45`}
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>Save Configuration</span>
          </button>
        </div>

        {/* Primary & Fallback Provider Routing */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-neutral-200">Primary Provider</span>
            <select
              value={primaryProvider}
              disabled={saving}
              onChange={(e) => handlePrimaryChange(e.target.value as UltronConcreteProviderId)}
              className="w-full rounded-lg border border-white/15 bg-[#070506] px-3 py-2 text-xs text-neutral-100 focus:border-red-500 focus:outline-none"
            >
              <option value="gemini">Google Gemini API</option>
              <option value="groq">Groq API</option>
              <option value="openrouter">OpenRouter (Optional)</option>
              <option value="ollama">Ollama (Optional)</option>
            </select>
          </label>

          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-neutral-200">Fallback Provider</span>
            <select
              value={fallbackProvider}
              disabled={saving}
              onChange={(e) => setFallbackProvider(e.target.value as UltronFallbackProviderId)}
              className="w-full rounded-lg border border-white/15 bg-[#070506] px-3 py-2 text-xs text-neutral-100 focus:border-red-500 focus:outline-none"
            >
              {(['gemini', 'groq', 'openrouter', 'ollama'] as const)
                .filter((id) => id !== primaryProvider)
                .map((id) => (
                  <option key={id} value={id}>
                    {PROVIDER_LABELS[id]}
                  </option>
                ))}
              <option value="none">None (Primary Only)</option>
            </select>
          </label>
        </div>

        {(primaryProvider === 'openrouter' || primaryProvider === 'ollama') && (
          <label className="space-y-1.5 block">
            <span className="text-xs font-medium text-neutral-200">
              {PROVIDER_LABELS[primaryProvider]} Model
            </span>
            <select
              value={primaryModelChoices.includes(otherModel) ? otherModel : primaryModelChoices[0]}
              disabled={saving}
              onChange={(e) => setOtherModel(e.target.value)}
              className="w-full sm:w-1/2 rounded-lg border border-white/15 bg-[#070506] px-3 py-2 text-xs text-neutral-100 focus:border-red-500 focus:outline-none"
            >
              {primaryModelChoices.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>
        )}

        {keyNotice && (
          <p className="text-xs text-amber-200 border border-amber-500/30 bg-amber-950/25 rounded-lg px-3 py-2">
            {keyNotice}
          </p>
        )}

        {/* Dual Primary Cards: Groq API + Google Gemini API */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Groq API Card */}
          <div className="rounded-xl border border-white/12 bg-[#080607] p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h4 className="text-xs font-semibold text-neutral-100">Groq API</h4>
                <p className="font-mono text-[10px] text-neutral-400">
                  {formatSourceLabel(groqStatus)}
                </p>
              </div>
              <span
                className={`font-mono text-[10px] px-2 py-0.5 rounded border shrink-0 ${
                  groqStatus?.configured
                    ? 'border-emerald-500/40 bg-emerald-950/25 text-emerald-300'
                    : 'border-white/10 text-neutral-500'
                }`}
              >
                {groqStatus?.configured ? 'READY' : 'NOT SET'}
              </span>
            </div>

            <label className="space-y-1 block">
              <span className="text-[11px] text-neutral-300">Groq API Key</span>
              <input
                type="password"
                autoComplete="off"
                placeholder="gsk_..."
                value={keyDrafts.groq}
                onChange={(e) => setKeyDrafts((prev) => ({ ...prev, groq: e.target.value }))}
                className="w-full rounded-lg border border-white/15 bg-[#050404] px-3 py-2 text-xs text-neutral-100 focus:border-red-500 focus:outline-none"
              />
            </label>

            <label className="space-y-1 block">
              <span className="text-[11px] text-neutral-300">Groq Model</span>
              <select
                value={GROQ_MODELS.includes(groqModel) ? groqModel : GROQ_MODELS[0]}
                disabled={saving}
                onChange={(e) => setGroqModel(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#050404] px-3 py-2 text-xs text-neutral-100 focus:border-red-500 focus:outline-none"
              >
                {GROQ_MODELS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <button
                type="button"
                disabled={!keyDrafts.groq.trim() || keyBusy === 'groq'}
                onClick={() => void handleKeySubmit('groq', false)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-red-600 hover:bg-red-500 text-white disabled:opacity-40 transition-colors"
              >
                {keyBusy === 'groq' ? 'Saving...' : 'Save Key'}
              </button>
              <button
                type="button"
                disabled={testingProvider === 'groq'}
                onClick={() => void handleTest('groq')}
                className="px-3 py-1.5 rounded-lg border border-white/15 hover:border-orange-400/60 text-xs text-neutral-100 inline-flex items-center gap-1.5 disabled:opacity-45"
              >
                {testingProvider === 'groq' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-orange-300" />
                ) : (
                  <PlugZap className="w-3.5 h-3.5 text-orange-300" />
                )}
                <span>Test Connection</span>
              </button>
              {groqStatus?.source === 'user_encrypted' && (
                <button
                  type="button"
                  disabled={keyBusy === 'groq'}
                  onClick={() => void handleKeySubmit('groq', true)}
                  aria-label="Remove Groq API Key"
                  className="p-1.5 rounded-lg border border-white/15 text-neutral-300 hover:border-red-500/60 hover:text-red-300 transition-colors ml-auto"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {renderTestBadge('groq')}
          </div>

          {/* Google Gemini API Card */}
          <div className="rounded-xl border border-white/12 bg-[#080607] p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h4 className="text-xs font-semibold text-neutral-100">Google Gemini API</h4>
                <p className="font-mono text-[10px] text-neutral-400">
                  {formatSourceLabel(geminiStatus)}
                </p>
              </div>
              <span
                className={`font-mono text-[10px] px-2 py-0.5 rounded border shrink-0 ${
                  geminiStatus?.configured
                    ? 'border-emerald-500/40 bg-emerald-950/25 text-emerald-300'
                    : 'border-white/10 text-neutral-500'
                }`}
              >
                {geminiStatus?.configured ? 'READY' : 'NOT SET'}
              </span>
            </div>

            <label className="space-y-1 block">
              <span className="text-[11px] text-neutral-300">
                Gemini API Key (optional override)
              </span>
              <input
                type="password"
                autoComplete="off"
                placeholder="Leave blank to use FAIZA server key pool"
                value={keyDrafts.gemini}
                onChange={(e) => setKeyDrafts((prev) => ({ ...prev, gemini: e.target.value }))}
                className="w-full rounded-lg border border-white/15 bg-[#050404] px-3 py-2 text-xs text-neutral-100 focus:border-red-500 focus:outline-none"
              />
            </label>

            <label className="space-y-1 block">
              <span className="text-[11px] text-neutral-300">Gemini Model</span>
              <select
                value={GEMINI_MODELS.includes(geminiModel) ? geminiModel : GEMINI_MODELS[0]}
                disabled={saving}
                onChange={(e) => setGeminiModel(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-[#050404] px-3 py-2 text-xs text-neutral-100 focus:border-red-500 focus:outline-none"
              >
                {GEMINI_MODELS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <button
                type="button"
                disabled={!keyDrafts.gemini.trim() || keyBusy === 'gemini'}
                onClick={() => void handleKeySubmit('gemini', false)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-red-600 hover:bg-red-500 text-white disabled:opacity-40 transition-colors"
              >
                {keyBusy === 'gemini' ? 'Saving...' : 'Save Key'}
              </button>
              <button
                type="button"
                disabled={testingProvider === 'gemini'}
                onClick={() => void handleTest('gemini')}
                className="px-3 py-1.5 rounded-lg border border-white/15 hover:border-orange-400/60 text-xs text-neutral-100 inline-flex items-center gap-1.5 disabled:opacity-45"
              >
                {testingProvider === 'gemini' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-orange-300" />
                ) : (
                  <PlugZap className="w-3.5 h-3.5 text-orange-300" />
                )}
                <span>Test Connection</span>
              </button>
              {geminiStatus?.source === 'user_encrypted' && (
                <button
                  type="button"
                  disabled={keyBusy === 'gemini'}
                  onClick={() => void handleKeySubmit('gemini', true)}
                  aria-label="Remove Gemini API Key"
                  className="p-1.5 rounded-lg border border-white/15 text-neutral-300 hover:border-red-500/60 hover:text-red-300 transition-colors ml-auto"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {renderTestBadge('gemini')}
          </div>
        </div>

        {/* Provider Health Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          {providers.map((p) => (
            <div
              key={p.id}
              className={`rounded-lg border px-3 py-2 text-xs space-y-0.5 ${
                p.configured
                  ? 'border-red-500/30 bg-red-950/15 text-neutral-100'
                  : 'border-white/10 bg-[#080607] text-neutral-400'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium truncate">{p.label}</span>
                <span
                  className={`font-mono text-[10px] shrink-0 ${
                    p.configured ? 'text-amber-300' : 'text-neutral-500'
                  }`}
                >
                  {p.configured ? 'ACTIVE' : 'NOT SET'}
                </span>
              </div>
              <p className="text-[11px] opacity-80 leading-snug">{p.note}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Optional Backup Providers */}
      <section className="rounded-xl border border-white/12 bg-[#0C0708] p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-orange-400" />
          <h3 className="text-sm font-semibold text-neutral-100">Optional Backup Credentials</h3>
        </div>
        <p className="text-xs text-neutral-400">
          All credentials are encrypted on the server and never sent back to the browser. OpenRouter and Ollama are optional backups alongside Groq and Google Gemini.
        </p>
        <div className="space-y-3">
          {(['openrouter', 'ollama'] as const).map((prov) => {
            const st = keyStatuses.find((k) => k.provider === prov);
            const label = prov === 'openrouter' ? 'OpenRouter API Key' : 'Ollama HTTPS Endpoint URL';
            return (
              <div key={prov} className="space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <div className="sm:w-48 shrink-0">
                    <p className="text-xs font-medium text-neutral-200">{label}</p>
                    <p className="font-mono text-[10px] text-neutral-500">
                      {formatSourceLabel(st)}
                    </p>
                  </div>
                  <input
                    type={prov === 'ollama' ? 'url' : 'password'}
                    autoComplete="off"
                    placeholder={
                      prov === 'ollama' ? 'https://your-ollama-host.example' : `Paste ${label}`
                    }
                    value={keyDrafts[prov]}
                    onChange={(e) => setKeyDrafts((prev) => ({ ...prev, [prov]: e.target.value }))}
                    className="flex-1 min-w-0 rounded-lg border border-white/15 bg-[#070506] px-3 py-2 text-xs text-neutral-100 focus:border-red-500 focus:outline-none"
                  />
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={!keyDrafts[prov].trim() || keyBusy === prov}
                      onClick={() => void handleKeySubmit(prov, false)}
                      className="px-3 py-2 rounded-lg text-xs font-medium bg-red-600 hover:bg-red-500 text-white disabled:opacity-40 transition-colors"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      disabled={testingProvider === prov}
                      onClick={() => void handleTest(prov)}
                      className="px-2.5 py-2 rounded-lg border border-white/15 text-xs text-neutral-200 hover:border-orange-400/60 disabled:opacity-40 inline-flex items-center gap-1"
                    >
                      {testingProvider === prov ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-orange-300" />
                      ) : (
                        <PlugZap className="w-3.5 h-3.5 text-orange-300" />
                      )}
                      <span>Test</span>
                    </button>
                    {st?.source === 'user_encrypted' && (
                      <button
                        type="button"
                        disabled={keyBusy === prov}
                        onClick={() => void handleKeySubmit(prov, true)}
                        aria-label={`Remove ${label}`}
                        className="p-2 rounded-lg border border-white/15 text-neutral-300 hover:border-red-500/60 hover:text-red-300 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                {renderTestBadge(prov)}
              </div>
            );
          })}
        </div>
      </section>

      {/* Voice & Neural Orb */}
      <section className="rounded-xl border border-white/12 bg-[#0C0708] p-4 sm:p-5 space-y-4">
        <h3 className="text-sm font-semibold text-neutral-100">Neural Orb, Visual Style &amp; Voice</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="space-y-1.5 block">
            <span className="text-xs text-neutral-300">Visual Style</span>
            <select
              value={config.visualStyle}
              disabled={saving}
              onChange={(e) => void onSaveConfig({ visualStyle: e.target.value as UltronVisualStyle })}
              className="w-full rounded-lg border border-white/15 bg-[#070506] px-3 py-2 text-xs text-neutral-100"
            >
              <option value="hybrid">Orb + Character</option>
              <option value="orb">Neural Orb Only</option>
              <option value="character">Ultron Character Only</option>
            </select>
          </label>
          <label className="space-y-1.5 block">
            <span className="text-xs text-neutral-300">Orb Color</span>
            <select
              value={config.orbColor}
              disabled={saving}
              onChange={(e) => void onSaveConfig({ orbColor: e.target.value as UltronOrbColorPreset })}
              className="w-full rounded-lg border border-white/15 bg-[#070506] px-3 py-2 text-xs text-neutral-100"
            >
              {Object.entries(ULTRON_ORB_PALETTES).map(([id, pal]) => (
                <option key={id} value={id}>
                  {pal.label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1.5 block">
            <span className="text-xs text-neutral-300">Voice Persona</span>
            <select
              value={config.voiceId}
              disabled={saving}
              onChange={(e) => void onSaveConfig({ voiceId: e.target.value })}
              className="w-full rounded-lg border border-white/15 bg-[#070506] px-3 py-2 text-xs text-neutral-100"
            >
              {['Charon', 'Fenrir', 'Kore', 'Zephyr', 'Puck'].map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1.5 block">
            <div className="flex justify-between text-xs text-neutral-300">
              <span>Voice Speed</span>
              <span className="font-mono text-orange-300">{config.voiceRate.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0.7}
              max={1.4}
              step={0.02}
              value={config.voiceRate}
              onChange={(e) => void onSaveConfig({ voiceRate: Number(e.target.value) })}
              className="w-full accent-red-500 mt-1"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-4 pt-1">
          <label className="inline-flex items-center gap-2 text-xs text-neutral-200 cursor-pointer">
            <input
              type="checkbox"
              checked={config.orbAnimationEnabled}
              onChange={(e) => void onSaveConfig({ orbAnimationEnabled: e.target.checked })}
              className="accent-red-500 rounded"
            />
            <span>Orb Animation Enabled</span>
          </label>
          <label className="inline-flex items-center gap-2 text-xs text-neutral-200 cursor-pointer">
            <input
              type="checkbox"
              checked={config.autoSpeak}
              onChange={(e) => void onSaveConfig({ autoSpeak: e.target.checked })}
              className="accent-red-500 rounded"
            />
            <span>Auto-Speak Responses</span>
          </label>
        </div>
      </section>

      {/* Multi-Agent Limits & Safety */}
      <section className="rounded-xl border border-white/12 bg-[#0C0708] p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-red-400" />
          <h3 className="text-sm font-semibold text-neutral-100">Agent Limits &amp; Tool Permissions</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5 block">
            <div className="flex justify-between text-xs text-neutral-300">
              <span>Max Parallel Agents</span>
              <span className="font-mono text-red-300">{config.maxAgents}</span>
            </div>
            <input
              type="range"
              min={1}
              max={8}
              value={config.maxAgents}
              onChange={(e) => void onSaveConfig({ maxAgents: Number(e.target.value) })}
              className="w-full accent-red-500"
            />
          </label>
          <label className="space-y-1.5 block">
            <div className="flex justify-between text-xs text-neutral-300">
              <span>Max Agent Iterations</span>
              <span className="font-mono text-red-300">{config.maxIterations}</span>
            </div>
            <input
              type="range"
              min={1}
              max={6}
              value={config.maxIterations}
              onChange={(e) => void onSaveConfig({ maxIterations: Number(e.target.value) })}
              className="w-full accent-red-500"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-5 pt-1">
          <label className="inline-flex items-center gap-2 text-xs text-neutral-200 cursor-pointer">
            <input
              type="checkbox"
              checked={config.autonomousMode}
              onChange={(e) => void onSaveConfig({ autonomousMode: e.target.checked })}
              className="accent-red-500 rounded"
            />
            <span>Autonomous Multi-Agent Routing</span>
          </label>
          <label className="inline-flex items-center gap-2 text-xs text-neutral-200 cursor-pointer">
            <input
              type="checkbox"
              checked={config.requireConfirmation}
              onChange={(e) => void onSaveConfig({ requireConfirmation: e.target.checked })}
              className="accent-red-500 rounded"
            />
            <span>Require Confirmation for External/Device Tools</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-white/10">
          {TOOL_PERMISSION_ITEMS.map((item) => (
            <label
              key={item.key}
              className="flex items-start gap-2.5 rounded-lg border border-white/10 bg-[#080607] px-3 py-2.5 cursor-pointer hover:border-red-500/35"
            >
              <input
                type="checkbox"
                checked={config.toolPermissions[item.key]}
                onChange={(e) =>
                  void onSaveConfig({
                    toolPermissions: {
                      ...config.toolPermissions,
                      [item.key]: e.target.checked,
                    },
                  })
                }
                className="accent-red-500 mt-0.5 rounded"
              />
              <span className="text-xs leading-snug">
                <span className="block font-medium text-neutral-100">{item.label}</span>
                <span className="block text-[11px] text-neutral-400">{item.desc}</span>
              </span>
            </label>
          ))}
        </div>
      </section>
    </div>
  );
};
