import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Code2,
  Copy,
  ExternalLink,
  FileText,
  GitCompare,
  Globe,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { apiClient } from '../../services/apiClient.ts';
import type {
  PublicApiIntegrationGuide,
  PublicApiRecord,
  PublicApiSyncState,
  PublicApiTestResult,
} from '../../types/faiza.ts';

type InspectorTab = 'details' | 'test' | 'integrate' | 'compare';

export const PublicApisModal: React.FC = () => {
  const { publicApisModalOpen, setPublicApisModalOpen, publicApisSeed } = useFaiza();

  const [apis, setApis] = useState<PublicApiRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [syncState, setSyncState] = useState<PublicApiSyncState | null>(null);
  const [categories, setCategories] = useState<Array<{ category: string; count: number }>>([]);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Filters
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('ALL');
  const [authFilter, setAuthFilter] = useState('ALL');
  const [corsFilter, setCorsFilter] = useState('ALL');
  const [httpsOnly, setHttpsOnly] = useState(false);

  // Inspector & Selection
  const [selectedApi, setSelectedApi] = useState<PublicApiRecord | null>(null);
  const [activeTab, setActiveTab] = useState<InspectorTab>('details');
  const [compareApis, setCompareApis] = useState<PublicApiRecord[]>([]);

  // Live Docs
  const [docLoading, setDocLoading] = useState(false);
  const [docData, setDocData] = useState<{
    docTitle: string;
    discoveredEndpoints: string[];
    summaryText: string;
    rateLimitHint: string | null;
    authNotes: string | null;
    sourceUrl: string;
  } | null>(null);

  // Live Test Runner
  const [testMethod, setTestMethod] = useState('GET');
  const [testUrl, setTestUrl] = useState('');
  const [testHeadersRaw, setTestHeadersRaw] = useState('{}');
  const [testBody, setTestBody] = useState('');
  const [testLoading, setTestLoading] = useState(false);
  const [testResult, setTestResult] = useState<PublicApiTestResult | null>(null);
  const [pendingConfirmMethod, setPendingConfirmMethod] = useState<string | null>(null);

  // Integration Guide
  const [integrateStack, setIntegrateStack] = useState<'typescript' | 'express'>('typescript');
  const [integrateLoading, setIntegrateLoading] = useState(false);
  const [integrationGuide, setIntegrationGuide] = useState<PublicApiIntegrationGuide | null>(null);
  const [copiedBlock, setCopiedBlock] = useState<string | null>(null);

  const loadCategories = useCallback(async () => {
    try {
      const res = await apiClient.listPublicApiCategories();
      setCategories(res.categories);
      if (res.syncState) setSyncState(res.syncState);
    } catch {
      // non-fatal
    }
  }, []);

  const loadCatalog = useCallback(
    async (overrides?: { q?: string; category?: string }) => {
      setLoading(true);
      setError(null);
      try {
        const res = await apiClient.listPublicApis({
          q: (overrides?.q ?? query).trim() || undefined,
          category: overrides?.category ?? category,
          auth: authFilter,
          https: httpsOnly ? 'true' : 'all',
          cors: corsFilter,
          limit: 60,
          offset: 0,
        });
        setApis(res.apis);
        setTotal(res.total);
        if (res.syncState) setSyncState(res.syncState);
        if (res.apis.length > 0 && !selectedApi) {
          setSelectedApi(res.apis[0]);
          setTestUrl(res.apis[0].endpointUrl || res.apis[0].docsUrl);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load Public APIs catalog.');
      } finally {
        setLoading(false);
      }
    },
    [authFilter, category, corsFilter, httpsOnly, query, selectedApi]
  );

  // Open & seed initialization
  useEffect(() => {
    if (!publicApisModalOpen) return;
    setError(null);
    setNotice(null);

    const seedQuery = publicApisSeed?.query || '';
    const seedCategory = publicApisSeed?.category || 'ALL';
    if (seedQuery) setQuery(seedQuery);
    if (seedCategory) setCategory(seedCategory);

    void loadCategories();
    void loadCatalog({ q: seedQuery || undefined, category: seedCategory });

    if (publicApisSeed?.apiId) {
      void apiClient
        .getPublicApiDetails(publicApisSeed.apiId)
        .then((res) => {
          setSelectedApi(res.api);
          setTestUrl(res.api.endpointUrl || res.api.docsUrl);
          setDocData(null);
          setTestResult(null);
          setIntegrationGuide(null);
          setActiveTab('details');
        })
        .catch(() => {});
    }
    // Intentionally initialize when modal opens or seed changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publicApisModalOpen, publicApisSeed]);

  // Refetch on filter changes while open
  useEffect(() => {
    if (!publicApisModalOpen) return;
    const t = setTimeout(() => {
      void loadCatalog();
    }, 180);
    return () => clearTimeout(t);
  }, [publicApisModalOpen, category, authFilter, corsFilter, httpsOnly, loadCatalog]);

  const handleSelectApi = (api: PublicApiRecord) => {
    setSelectedApi(api);
    setTestUrl(api.endpointUrl || api.docsUrl);
    setTestMethod('GET');
    setTestResult(null);
    setPendingConfirmMethod(null);
    setDocData(null);
    setIntegrationGuide(null);
    if (activeTab === 'compare') setActiveTab('details');
  };

  const handleSyncCatalog = async () => {
    setSyncing(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiClient.syncPublicApisCatalog(true);
      if (res.syncState) setSyncState(res.syncState);
      setNotice(
        res.warning ||
          `Synced ${res.totalApis} public APIs across ${res.totalCategories} categories from GitHub.`
      );
      await Promise.all([loadCategories(), loadCatalog()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'GitHub catalog sync failed.');
    } finally {
      setSyncing(false);
    }
  };

  const handleFetchDocs = async () => {
    if (!selectedApi) return;
    setDocLoading(true);
    setError(null);
    try {
      const res = await apiClient.fetchPublicApiDocs(selectedApi.id);
      setDocData({
        docTitle: res.docTitle || selectedApi.name,
        discoveredEndpoints: res.discoveredEndpoints || [],
        summaryText: res.summaryText || 'No summary extracted.',
        rateLimitHint: res.rateLimitHint ?? null,
        authNotes: res.authNotes ?? null,
        sourceUrl: res.api?.docsUrl || selectedApi.docsUrl,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch documentation.');
    } finally {
      setDocLoading(false);
    }
  };

  const handleRunTest = async (confirmed = false) => {
    if (!selectedApi) return;
    setTestLoading(true);
    setError(null);
    setPendingConfirmMethod(null);
    try {
      let parsedHeaders: Record<string, string> | undefined;
      if (testHeadersRaw.trim() && testHeadersRaw.trim() !== '{}') {
        parsedHeaders = JSON.parse(testHeadersRaw) as Record<string, string>;
      }
      const res = await apiClient.testPublicApi(selectedApi.id, {
        url: testUrl.trim() || selectedApi.endpointUrl || selectedApi.docsUrl,
        method: testMethod,
        headers: parsedHeaders,
        body: ['POST', 'PUT', 'PATCH', 'DELETE'].includes(testMethod) ? testBody : undefined,
        confirmed,
      });
      setTestResult(res);
      if (res.requiresConfirmation) {
        setPendingConfirmMethod(testMethod);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'API test execution failed.');
    } finally {
      setTestLoading(false);
    }
  };

  const handleLoadIntegration = async (stackOverride?: 'typescript' | 'express') => {
    if (!selectedApi) return;
    const targetStack = stackOverride || integrateStack;
    setIntegrateLoading(true);
    setError(null);
    try {
      const guide = await apiClient.getPublicApiIntegrationGuide(selectedApi.id, targetStack);
      setIntegrationGuide(guide);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate integration guide.');
    } finally {
      setIntegrateLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'integrate' && selectedApi && !integrationGuide && !integrateLoading) {
      void handleLoadIntegration();
    }
    // Load integration code automatically when switching to Integrate tab
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, selectedApi?.id]);

  const toggleCompare = (api: PublicApiRecord) => {
    setCompareApis((prev) => {
      if (prev.some((a) => a.id === api.id)) {
        return prev.filter((a) => a.id !== api.id);
      }
      if (prev.length >= 4) {
        setNotice('Compare supports up to 4 APIs side-by-side.');
        return prev;
      }
      return [...prev, api];
    });
  };

  const handleCopyCode = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedBlock(key);
      setTimeout(() => setCopiedBlock(null), 1600);
    } catch {
      // ignore
    }
  };

  const formattedTestBody = useMemo(() => {
    if (!testResult?.bodyPreview) return '';
    try {
      return JSON.stringify(JSON.parse(testResult.bodyPreview), null, 2);
    } catch {
      return testResult.bodyPreview;
    }
  }, [testResult?.bodyPreview]);

  if (!publicApisModalOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Public APIs Intelligence Explorer"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-md"
      onClick={() => setPublicApisModalOpen(false)}
    >
      <div
        className="w-full max-w-6xl h-[92dvh] max-h-[860px] rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#090D1A] text-slate-900 dark:text-[#EAF0FA] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <header className="shrink-0 px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0C1220] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#77DDF7]/15 border border-[#77DDF7]/40 flex items-center justify-center shrink-0">
              <Globe className="w-4 h-4 text-[#77DDF7]" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-semibold truncate">
                Public APIs Intelligence
              </h2>
              <p className="font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2] tabular-nums truncate">
                {syncState
                  ? `${syncState.totalApis} APIs · ${syncState.totalCategories} categories · ${syncState.status}`
                  : `${total} APIs indexed`}
                {syncState?.lastSuccessAt
                  ? ` · Synced ${new Date(syncState.lastSuccessAt).toLocaleDateString()}`
                  : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={syncing}
              onClick={() => void handleSyncCatalog()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]/60 whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#77DDF7] ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Syncing GitHub...' : 'Sync GitHub Catalog'}</span>
            </button>

            <button
              type="button"
              onClick={() => setPublicApisModalOpen(false)}
              aria-label="Close Public APIs Explorer"
              className="p-2 rounded-lg text-slate-500 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Filter Strip */}
        <div className="shrink-0 px-4 sm:px-6 py-3 border-b border-slate-200 dark:border-white/10 bg-white dark:bg-[#090D1A] grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-xs">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void loadCatalog();
            }}
            className="sm:col-span-5 relative flex items-center"
          >
            <Search className="w-3.5 h-3.5 absolute left-3 text-slate-400 dark:text-[#8E9BB2]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search weather, crypto, translate, currency, auth..."
              className="w-full pl-9 pr-16 py-2 rounded-lg bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
            />
            <button
              type="submit"
              className="absolute right-1.5 px-2.5 py-1 rounded text-[11px] font-medium bg-[#77DDF7] text-[#070911] whitespace-nowrap"
            >
              Find
            </button>
          </form>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter by category"
            className="sm:col-span-3 px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/15"
          >
            <option value="ALL">All Categories ({categories.length})</option>
            {categories.map((c) => (
              <option key={c.category} value={c.category}>
                {c.category} ({c.count})
              </option>
            ))}
          </select>

          <select
            value={authFilter}
            onChange={(e) => setAuthFilter(e.target.value)}
            aria-label="Filter by auth"
            className="sm:col-span-2 px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/15"
          >
            <option value="ALL">Auth: Any</option>
            <option value="No">Auth: None</option>
            <option value="apiKey">Auth: API Key</option>
            <option value="OAuth">Auth: OAuth</option>
          </select>

          <div className="sm:col-span-2 flex items-center gap-2">
            <select
              value={corsFilter}
              onChange={(e) => setCorsFilter(e.target.value)}
              aria-label="Filter by CORS"
              className="flex-1 min-w-0 px-2 py-2 rounded-lg bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/15"
            >
              <option value="ALL">CORS: Any</option>
              <option value="yes">CORS: Yes</option>
              <option value="no">CORS: No</option>
            </select>
            <button
              type="button"
              onClick={() => setHttpsOnly((v) => !v)}
              className={`px-2.5 py-2 rounded-lg border font-mono text-[11px] whitespace-nowrap shrink-0 ${
                httpsOnly
                  ? 'border-[#77DDF7] bg-[#77DDF7]/15 text-[#77DDF7]'
                  : 'border-slate-200 dark:border-white/15 text-slate-500 dark:text-[#8E9BB2]'
              }`}
            >
              HTTPS
            </button>
          </div>
        </div>

        {(error || notice) && (
          <div className="shrink-0 px-4 sm:px-6 pt-2">
            <div
              className={`px-3.5 py-2 rounded-lg border text-xs flex items-center justify-between gap-3 ${
                error
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-500 dark:text-rose-300'
                  : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              }`}
            >
              <span>{error || notice}</span>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setNotice(null);
                }}
                className="underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Split Body: Catalog List (left) + Inspector (right) */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left Catalog List */}
          <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-white/10 overflow-y-auto divide-y divide-slate-200 dark:divide-white/10">
            {loading && apis.length === 0 ? (
              <div className="p-8 text-center text-xs font-mono text-slate-500 dark:text-[#8E9BB2]">
                Loading Public APIs catalog...
              </div>
            ) : apis.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                  No APIs matched your current filters.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setCategory('ALL');
                    setAuthFilter('ALL');
                    setCorsFilter('ALL');
                    setHttpsOnly(false);
                    void loadCatalog({ q: '', category: 'ALL' });
                  }}
                  className="text-xs text-[#77DDF7] hover:underline"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              apis.map((api) => {
                const isSelected = selectedApi?.id === api.id;
                const isComparing = compareApis.some((c) => c.id === api.id);
                return (
                  <div
                    key={api.id}
                    className={`p-3.5 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-slate-100 dark:bg-[#11192E]'
                        : 'hover:bg-slate-50 dark:hover:bg-white/[0.03]'
                    }`}
                    onClick={() => handleSelectApi(api)}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold truncate">{api.name}</p>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2] tabular-nums truncate">
                          {api.category} · Auth: {api.auth} · {api.https ? 'HTTPS' : 'HTTP'} · CORS: {api.cors}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleCompare(api);
                        }}
                        className={`px-2 py-1 rounded border text-[11px] font-medium whitespace-nowrap shrink-0 ${
                          isComparing
                            ? 'border-[#B78CFF] bg-[#B78CFF]/15 text-[#B78CFF]'
                            : 'border-slate-200 dark:border-white/15 text-slate-500 dark:text-[#8E9BB2] hover:border-[#77DDF7]/60'
                        }`}
                      >
                        {isComparing ? 'Added' : 'Compare'}
                      </button>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-600 dark:text-[#B4C0D9] line-clamp-2">
                      {api.description}
                    </p>
                  </div>
                );
              })
            )}
          </div>

          {/* Right Inspector Panel */}
          <div className="lg:col-span-7 flex flex-col min-h-0 overflow-hidden bg-slate-50/40 dark:bg-[#070A14]">
            {/* Tabs */}
            <div className="shrink-0 px-4 py-2.5 border-b border-slate-200 dark:border-white/10 flex items-center gap-2 overflow-x-auto">
              {[
                { id: 'details' as const, label: 'Details & Docs', icon: FileText },
                { id: 'test' as const, label: 'Live Test', icon: Play },
                { id: 'integrate' as const, label: 'Integrate', icon: Code2 },
                { id: 'compare' as const, label: `Compare (${compareApis.length})`, icon: GitCompare },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                      activeTab === t.id
                        ? 'bg-white dark:bg-[#121A30] border-[#77DDF7]/60 text-slate-900 dark:text-[#EAF0FA]'
                        : 'border-transparent text-slate-500 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 text-[#77DDF7]" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs">
              {activeTab === 'compare' ? (
                compareApis.length === 0 ? (
                  <div className="py-12 text-center text-slate-500 dark:text-[#8E9BB2]">
                    Select &ldquo;Compare&rdquo; on up to 4 APIs from the catalog list to evaluate them side by side.
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C1220]">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-white/10 text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2]">
                          <th className="p-3">API</th>
                          <th className="p-3">Category</th>
                          <th className="p-3">Auth</th>
                          <th className="p-3">HTTPS</th>
                          <th className="p-3">CORS</th>
                          <th className="p-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                        {compareApis.map((api) => (
                          <tr key={api.id}>
                            <td className="p-3 font-semibold">{api.name}</td>
                            <td className="p-3">{api.category}</td>
                            <td className="p-3 font-mono">{api.auth}</td>
                            <td className="p-3 font-mono">{api.https ? 'Yes' : 'No'}</td>
                            <td className="p-3 font-mono">{api.cors}</td>
                            <td className="p-3 text-right space-x-2 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => handleSelectApi(api)}
                                className="text-[#77DDF7] hover:underline"
                              >
                                Inspect
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleCompare(api)}
                                className="text-rose-400 hover:underline"
                              >
                                Remove
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              ) : !selectedApi ? (
                <div className="py-12 text-center text-slate-500 dark:text-[#8E9BB2]">
                  Select any API from the left list to inspect documentation, run a live test, or generate integration code.
                </div>
              ) : (
                <>
                  {/* Selected API Header */}
                  <div className="p-4 rounded-xl bg-white dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-semibold">{selectedApi.name}</h3>
                        <p className="font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2] tabular-nums">
                          {selectedApi.category} · Auth: {selectedApi.auth} ·{' '}
                          {selectedApi.https ? 'HTTPS Supported' : 'HTTP Only'} · CORS: {selectedApi.cors}
                        </p>
                      </div>
                      <a
                        href={selectedApi.docsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-white/15 text-[#77DDF7] hover:border-[#77DDF7] whitespace-nowrap shrink-0"
                      >
                        <span>Official Docs</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    <p className="text-slate-600 dark:text-[#CBD5EA] leading-relaxed">
                      {selectedApi.description}
                    </p>
                  </div>

                  {/* TAB 1: DETAILS & LIVE DOCS */}
                  {activeTab === 'details' && (
                    <div className="space-y-4">
                      <div className="p-4 rounded-xl bg-white dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <ShieldCheck className="w-4 h-4 text-[#77DDF7]" />
                            <span className="font-semibold">Live Documentation &amp; Endpoint Reader</span>
                          </div>
                          <button
                            type="button"
                            disabled={docLoading}
                            onClick={() => void handleFetchDocs()}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium bg-[#77DDF7] text-[#070911] whitespace-nowrap shrink-0 disabled:opacity-50"
                          >
                            <RefreshCw className={`w-3.5 h-3.5 ${docLoading ? 'animate-spin' : ''}`} />
                            <span>{docLoading ? 'Fetching Docs...' : 'Inspect Live Docs'}</span>
                          </button>
                        </div>

                        <p className="text-slate-500 dark:text-[#8E9BB2]">
                          {selectedApi.auth === 'No'
                            ? 'No authentication required — safe for immediate public GET testing.'
                            : `Requires ${selectedApi.auth} authentication. Store credentials securely on the backend rather than in client bundles.`}
                        </p>

                        {docData && (
                          <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-3">
                            {docData.docTitle && (
                              <p className="font-semibold text-[#77DDF7]">{docData.docTitle}</p>
                            )}
                            {(docData.rateLimitHint || docData.authNotes) && (
                              <div className="space-y-1 text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2]">
                                {docData.rateLimitHint && <p>Rate limit: {docData.rateLimitHint}</p>}
                                {docData.authNotes && <p>Auth note: {docData.authNotes}</p>}
                              </div>
                            )}
                            <p className="whitespace-pre-wrap leading-relaxed text-slate-700 dark:text-[#CBD5EA] max-h-52 overflow-y-auto">
                              {docData.summaryText}
                            </p>
                            {docData.discoveredEndpoints.length > 0 && (
                              <div className="space-y-1.5">
                                <p className="font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2]">
                                  DISCOVERED ENDPOINTS (click to load into Live Test)
                                </p>
                                <div className="space-y-1">
                                  {docData.discoveredEndpoints.slice(0, 8).map((ep, idx) => (
                                    <button
                                      key={idx}
                                      type="button"
                                      onClick={() => {
                                        if (/^https?:\/\//i.test(ep)) {
                                          setTestUrl(ep);
                                        }
                                        setActiveTab('test');
                                      }}
                                      className="block w-full text-left font-mono text-[11px] px-2.5 py-1.5 rounded bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/10 hover:border-[#77DDF7]/60 text-[#77DDF7] truncate"
                                    >
                                      {ep}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 2: LIVE API TESTER */}
                  {activeTab === 'test' && (
                    <div className="p-4 rounded-xl bg-white dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <select
                          value={testMethod}
                          onChange={(e) => {
                            setTestMethod(e.target.value);
                            setPendingConfirmMethod(null);
                          }}
                          className="sm:col-span-3 px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/15 font-mono"
                        >
                          <option value="GET">GET</option>
                          <option value="HEAD">HEAD</option>
                          <option value="POST">POST</option>
                          <option value="PUT">PUT</option>
                          <option value="PATCH">PATCH</option>
                          <option value="DELETE">DELETE</option>
                        </select>
                        <input
                          type="url"
                          value={testUrl}
                          onChange={(e) => setTestUrl(e.target.value)}
                          placeholder="https://api.example.com/endpoint"
                          className="sm:col-span-6 px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/15 font-mono"
                        />
                        <button
                          type="button"
                          disabled={testLoading}
                          onClick={() => void handleRunTest(false)}
                          className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg font-semibold bg-[#77DDF7] text-[#070911] whitespace-nowrap shrink-0 disabled:opacity-50"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>{testLoading ? 'Testing...' : 'Send Request'}</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2] mb-1">
                            REQUEST HEADERS (JSON)
                          </label>
                          <textarea
                            rows={2}
                            value={testHeadersRaw}
                            onChange={(e) => setTestHeadersRaw(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/15 font-mono text-[11px]"
                          />
                        </div>
                        {['POST', 'PUT', 'PATCH', 'DELETE'].includes(testMethod) && (
                          <div>
                            <label className="block font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2] mb-1">
                              REQUEST BODY
                            </label>
                            <textarea
                              rows={2}
                              value={testBody}
                              onChange={(e) => setTestBody(e.target.value)}
                              placeholder='{"key":"value"}'
                              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#070911] border border-slate-200 dark:border-white/15 font-mono text-[11px]"
                            />
                          </div>
                        )}
                      </div>

                      {pendingConfirmMethod && (
                        <div className="p-3 rounded-lg border border-amber-400/50 bg-amber-500/10 text-amber-700 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            <span>
                              {pendingConfirmMethod} modifies remote state. Confirm you want to send this request?
                            </span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => setPendingConfirmMethod(null)}
                              className="px-2.5 py-1 rounded border border-amber-400/40 whitespace-nowrap"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleRunTest(true)}
                              className="px-3 py-1 rounded bg-amber-400 text-[#070911] font-semibold whitespace-nowrap"
                            >
                              Confirm &amp; Execute
                            </button>
                          </div>
                        </div>
                      )}

                      {testResult && !testResult.requiresConfirmation && (
                        <div className="pt-2 border-t border-slate-200 dark:border-white/10 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
                            <span className={testResult.success ? 'text-emerald-500' : 'text-rose-400'}>
                              HTTP {testResult.statusCode ?? 'ERR'} · {testResult.success ? 'SUCCESS' : 'FAILED'}
                            </span>
                            <span className="text-slate-500 dark:text-[#8E9BB2]">
                              {testResult.latencyMs ?? 0}ms · {testResult.contentType || 'unknown'}
                            </span>
                          </div>
                          {testResult.error && (
                            <p className="text-rose-400">{testResult.error}</p>
                          )}
                          {formattedTestBody && (
                            <pre className="p-3 rounded-lg bg-slate-950 text-[#CBD5EA] border border-white/10 overflow-x-auto max-h-60 font-mono text-[11px]">
                              {formattedTestBody}
                            </pre>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 3: INTEGRATION SNIPPETS */}
                  {activeTab === 'integrate' && (
                    <div className="p-4 rounded-xl bg-white dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setIntegrateStack('typescript');
                              void handleLoadIntegration('typescript');
                            }}
                            className={`px-3 py-1.5 rounded-lg border font-medium whitespace-nowrap ${
                              integrateStack === 'typescript'
                                ? 'border-[#77DDF7] bg-[#77DDF7]/15 text-[#77DDF7]'
                                : 'border-slate-200 dark:border-white/15'
                            }`}
                          >
                            TypeScript Client
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setIntegrateStack('express');
                              void handleLoadIntegration('express');
                            }}
                            className={`px-3 py-1.5 rounded-lg border font-medium whitespace-nowrap ${
                              integrateStack === 'express'
                                ? 'border-[#B78CFF] bg-[#B78CFF]/15 text-[#B78CFF]'
                                : 'border-slate-200 dark:border-white/15'
                            }`}
                          >
                            Express Proxy
                          </button>
                        </div>
                        <button
                          type="button"
                          disabled={integrateLoading}
                          onClick={() => void handleLoadIntegration()}
                          className="text-[#77DDF7] hover:underline whitespace-nowrap"
                        >
                          {integrateLoading ? 'Generating...' : 'Regenerate'}
                        </button>
                      </div>

                      {integrationGuide && (
                        <div className="space-y-3">
                          {integrationGuide.setupSteps.length > 0 && (
                            <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-[#B4C0D9]">
                              {integrationGuide.setupSteps.map((step, idx) => (
                                <li key={idx}>{step}</li>
                              ))}
                            </ul>
                          )}

                          <div className="space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-[11px] text-[#77DDF7]">
                                CLIENT INTEGRATION ({integrationGuide.envVarName})
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleCopyCode('client', integrationGuide.fetchExample)
                                }
                                className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-[#77DDF7]"
                              >
                                {copiedBlock === 'client' ? (
                                  <Check className="w-3 h-3 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                                <span>{copiedBlock === 'client' ? 'Copied' : 'Copy'}</span>
                              </button>
                            </div>
                            <pre className="p-3 rounded-lg bg-slate-950 text-[#CBD5EA] border border-white/10 overflow-x-auto font-mono text-[11px]">
                              {integrationGuide.fetchExample}
                            </pre>
                          </div>

                          <div className="space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-[11px] text-[#B78CFF]">
                                SERVER-SIDE EXPRESS PROXY (KEEPS SECRETS OFF BROWSER)
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleCopyCode('server', integrationGuide.expressProxyExample)
                                }
                                className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-[#77DDF7]"
                              >
                                {copiedBlock === 'server' ? (
                                  <Check className="w-3 h-3 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                                <span>{copiedBlock === 'server' ? 'Copied' : 'Copy'}</span>
                              </button>
                            </div>
                            <pre className="p-3 rounded-lg bg-slate-950 text-[#CBD5EA] border border-white/10 overflow-x-auto font-mono text-[11px]">
                              {integrationGuide.expressProxyExample}
                            </pre>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
