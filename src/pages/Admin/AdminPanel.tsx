import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  Award,
  Bell,
  CreditCard,
  Download,
  FileSpreadsheet,
  Flame,
  Key,
  KeyRound,
  Layers,
  LayoutDashboard,
  Menu,
  RefreshCw,
  Server,
  ShieldCheck,
  Sliders,
  Users,
  X,
} from 'lucide-react';
import { apiClient } from '../../services/apiClient.ts';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { useSwipeDrawer } from '../../hooks/useSwipeDrawer.ts';
import { AdminOverviewTab } from '../../components/Admin/AdminOverviewTab.tsx';
import { AdminUsersTab } from '../../components/Admin/AdminUsersTab.tsx';
import { AdminPlansTab } from '../../components/Admin/AdminPlansTab.tsx';
import { AdminRedeemCodesTab } from '../../components/Admin/AdminRedeemCodesTab.tsx';
import { AdminApiKeysTab } from '../../components/Admin/AdminApiKeysTab.tsx';
import {
  AdminLicensesTab,
  AdminLogsTab,
  AdminNotificationsTab,
  AdminPaymentsTab,
} from '../../components/Admin/AdminOpsTabs.tsx';
import {
  AdminAnnouncementsTab,
  AdminFeaturesTab,
  AdminMonitoringTab,
} from '../../components/Admin/AdminV3OpsTabs.tsx';
import { AdminSavageEngineTab } from '../../components/Admin/AdminSavageEngineTab.tsx';
import type { SubscriptionPlan } from '../../types/faiza.ts';

type AdminTab =
  | 'overview'
  | 'users'
  | 'plans'
  | 'codes'
  | 'licenses'
  | 'payments'
  | 'apiKeys'
  | 'savageEngine'
  | 'features'
  | 'monitoring'
  | 'notifications'
  | 'logs'
  | 'diagnostics';

const NAV_ITEMS: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'plans', label: 'Plans & Limits', icon: Layers },
  { id: 'codes', label: 'Redeem Codes', icon: KeyRound },
  { id: 'licenses', label: 'Licenses', icon: Award },
  { id: 'payments', label: 'Payments', icon: CreditCard },
  { id: 'apiKeys', label: 'API Keys & AI', icon: Key },
  { id: 'savageEngine', label: 'Savage Engine', icon: Flame },
  { id: 'features', label: 'Feature Management', icon: Sliders },
  { id: 'monitoring', label: 'System Monitoring', icon: Server },
  { id: 'notifications', label: 'Announcements', icon: Bell },
  { id: 'logs', label: 'Activity Logs', icon: FileSpreadsheet },
  { id: 'diagnostics', label: 'Diagnostics', icon: Activity },
];

export const AdminPanel: React.FC = () => {
  const { userProfile, refreshEntitlement, refreshFeatureFlags } = useFaiza();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const closeDrawer = useCallback(() => setMobileMenuOpen(false), []);
  const swipeDrawer = useSwipeDrawer({ onClose: closeDrawer, direction: 'left' });

  useEffect(() => {
    const btn = mobileTabRefs.current[activeTab];
    if (btn) {
      btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activeTab]);

  const [dashboard, setDashboard] = useState<Awaited<ReturnType<typeof apiClient.getAdminDashboard>> | null>(
    null
  );
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [diagnostics, setDiagnostics] = useState<Awaited<ReturnType<typeof apiClient.getAdminOverview>> | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCore = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dashRes, plansRes, diagRes] = await Promise.all([
        apiClient.getAdminDashboard(),
        apiClient.listAdminPlans(),
        apiClient.getAdminOverview(),
      ]);
      setDashboard(dashRes);
      setPlans(plansRes);
      setDiagnostics(diagRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Admin Panel.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCore();
  }, [loadCore]);

  const handleDataChanged = async () => {
    await Promise.all([loadCore(), refreshEntitlement(), refreshFeatureFlags()]);
  };

  const handleExportDiagnostics = () => {
    if (!diagnostics) return;
    const blob = new Blob([JSON.stringify(diagnostics, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `faiza-diagnostics-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const errorBadgeCount = diagnostics?.metrics.errorCount ?? 0;
  const activeNav = NAV_ITEMS.find((i) => i.id === activeTab)!;

  return (
    <div className="flex-1 flex min-h-0 min-w-0 w-full max-w-full overflow-hidden bg-white dark:bg-[#070911] text-slate-900 dark:text-[#EAF0FA]">
      {/* Desktop Admin Sidebar */}
      <aside className="hidden lg:flex w-60 shrink-0 min-h-0 overflow-hidden flex-col border-r border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0C1220]">
        <div className="shrink-0 px-4 pt-4 pb-3 border-b border-slate-200 dark:border-white/10">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#77DDF7]" />
            <span className="font-display text-sm font-semibold tracking-wide">FAIZA Admin</span>
          </div>
          <p className="mt-1 font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2] truncate">
            {userProfile?.adminRole || 'ADMIN'} · {userProfile?.email}
          </p>
        </div>

        <nav
          aria-label="Admin Navigation"
          className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain p-3 space-y-1"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-[#17112A] border border-[#77DDF7]/45 text-[#EAF0FA]'
                    : 'text-slate-600 dark:text-[#8E9BB2] hover:bg-slate-200/60 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#77DDF7]' : ''}`} />
                <span className="truncate flex-1 text-left">{item.label}</span>
                {item.id === 'diagnostics' && errorBadgeCount > 0 && (
                  <span className="shrink-0 font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 tabular-nums">
                    {errorBadgeCount > 99 ? '99+' : errorBadgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0 px-4 py-3 border-t border-slate-200 dark:border-white/10 text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2]">
          Lifetime Licensing Control
        </div>
      </aside>

      {/* Mobile Drawer (Swipe left to close + vertical scroll) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-xs transition-opacity"
            style={{
              opacity: swipeDrawer.isDragging
                ? Math.max(0.25, 1 + swipeDrawer.dragOffsetX / 260)
                : 1,
            }}
            onClick={closeDrawer}
          />
          <aside
            className={`relative z-10 w-72 max-w-[85vw] h-[100dvh] flex flex-col overflow-hidden bg-[#0C1220] border-r border-white/10 ${
              swipeDrawer.isDragging ? '' : 'transition-transform duration-200 ease-out'
            }`}
            style={{ transform: `translate3d(${swipeDrawer.dragOffsetX}px, 0, 0)` }}
            {...swipeDrawer.handlers}
          >
            <div className="shrink-0 flex items-center justify-between border-b border-white/10 px-4 py-3.5">
              <div className="min-w-0">
                <span className="font-display text-sm font-semibold text-white">FAIZA Admin</span>
                <p className="font-mono text-[10px] text-[#8E9BB2] truncate">
                  {userProfile?.adminRole || 'ADMIN'} · {userProfile?.email}
                </p>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Close admin menu"
                className="inline-flex items-center justify-center min-w-[36px] min-h-[36px] rounded-lg text-[#8E9BB2] hover:bg-white/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav
              aria-label="Admin Mobile Navigation"
              className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y p-3 space-y-1 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
              style={{ WebkitOverflowScrolling: 'touch' }}
            >
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 min-h-[40px] rounded-lg text-xs font-medium border ${
                      isActive
                        ? 'bg-[#17112A] border-[#77DDF7]/45 text-white'
                        : 'border-transparent text-[#8E9BB2] hover:bg-white/5'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#77DDF7]' : ''}`} />
                    <span className="truncate flex-1 text-left">{item.label}</span>
                    {item.id === 'diagnostics' && errorBadgeCount > 0 && (
                      <span className="shrink-0 font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 tabular-nums">
                        {errorBadgeCount > 99 ? '99+' : errorBadgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-h-0 min-w-0 w-full overflow-hidden">
        {/* Scrollable & Swipeable Mobile/Tablet Admin Section Tabs */}
        <nav
          aria-label="Admin Sections"
          className="lg:hidden shrink-0 flex items-center gap-1.5 px-3 py-2 border-b border-slate-200 dark:border-white/10 bg-slate-50/90 dark:bg-[#0C1220]/90 overflow-x-auto overflow-y-hidden no-scrollbar scroll-smooth snap-x touch-pan-x overscroll-x-contain"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open admin sections drawer"
            className="shrink-0 snap-start inline-flex items-center justify-center min-w-[36px] min-h-[34px] rounded-lg border border-slate-300 dark:border-white/15 text-slate-600 dark:text-[#8E9BB2]"
          >
            <Menu className="w-4 h-4" />
          </button>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                ref={(el) => {
                  mobileTabRefs.current[item.id] = el;
                }}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`shrink-0 snap-start inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-medium whitespace-nowrap border transition-colors ${
                  isActive
                    ? 'bg-slate-900 dark:bg-[#17112A] border-[#77DDF7]/55 text-white dark:text-[#EAF0FA]'
                    : 'border-transparent text-slate-600 dark:text-[#8E9BB2] hover:bg-slate-200/60 dark:hover:bg-white/5'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[#77DDF7]' : ''}`} />
                <span>{item.label}</span>
                {item.id === 'diagnostics' && errorBadgeCount > 0 && (
                  <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 tabular-nums">
                    {errorBadgeCount > 99 ? '99+' : errorBadgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex-1 min-h-0 min-w-0 w-full overflow-x-hidden faiza-mobile-scroll p-3 sm:p-6 lg:p-8 pb-[max(5.5rem,env(safe-area-inset-bottom))]">
          <div className="max-w-6xl mx-auto w-full min-w-0 space-y-5 sm:space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 pb-3 sm:pb-4">
              <div className="min-w-0 flex-1">
                <h1 className="font-display text-lg sm:text-2xl font-semibold truncate">{activeNav.label}</h1>
                <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                  FAIZA Lifetime Licensing, User Control, Redeem Keys &amp; Telemetry
                </p>
              </div>

              <button
                type="button"
                onClick={() => void loadCore()}
                className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]/60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

          {error && (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-300 flex flex-wrap items-center justify-between gap-3">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => void loadCore()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-400/40 text-xs font-semibold hover:bg-rose-500/20 shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            </div>
          )}

          {activeTab === 'overview' && dashboard && (
            <AdminOverviewTab data={dashboard} onNavigateTab={(t) => setActiveTab(t)} />
          )}

          {activeTab === 'users' && (
            <AdminUsersTab plans={plans} onChanged={() => void handleDataChanged()} />
          )}

          {activeTab === 'plans' && (
            <AdminPlansTab plans={plans} onRefresh={handleDataChanged} />
          )}

          {activeTab === 'codes' && (
            <AdminRedeemCodesTab
              plans={plans}
              codeStats={dashboard?.codes}
              onChanged={() => void handleDataChanged()}
            />
          )}

          {activeTab === 'licenses' && (
            <AdminLicensesTab onChanged={() => void handleDataChanged()} />
          )}

          {activeTab === 'payments' && (
            <AdminPaymentsTab onChanged={() => void handleDataChanged()} />
          )}

          {activeTab === 'apiKeys' && (
            <AdminApiKeysTab onChanged={() => void handleDataChanged()} />
          )}

          {activeTab === 'savageEngine' && (
            <AdminSavageEngineTab
              onChanged={() => void handleDataChanged()}
              onNavigateAiSettings={() => setActiveTab('apiKeys')}
            />
          )}

          {activeTab === 'features' && (
            <AdminFeaturesTab onChanged={() => void handleDataChanged()} />
          )}

          {activeTab === 'monitoring' && <AdminMonitoringTab />}

          {activeTab === 'notifications' && (
            <div className="space-y-6">
              <AdminAnnouncementsTab plans={plans} />
              <AdminNotificationsTab plans={plans} />
            </div>
          )}

          {activeTab === 'logs' && <AdminLogsTab />}

          {activeTab === 'diagnostics' && diagnostics && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                  Snapshot of AI request latency, service configuration, and recent error logs.
                </p>
                <button
                  type="button"
                  onClick={handleExportDiagnostics}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#77DDF7]/45 bg-[#0E162E] text-xs font-medium text-[#77DDF7] hover:border-[#77DDF7]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Diagnostics JSON</span>
                </button>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10">
                  <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">Total AI Requests</p>
                  <p className="mt-1 text-2xl font-mono font-semibold tabular-nums">
                    {diagnostics.metrics.totalRequests}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10">
                  <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">Errors Logged</p>
                  <p className="mt-1 text-2xl font-mono font-semibold tabular-nums text-rose-400">
                    {diagnostics.metrics.errorCount}
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10">
                  <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">Avg Latency</p>
                  <p className="mt-1 text-2xl font-mono font-semibold tabular-nums text-[#77DDF7]">
                    {diagnostics.metrics.avgLatencyMs} ms
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10">
                  <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">App Version</p>
                  <p className="mt-1 text-2xl font-mono font-semibold text-[#B78CFF]">
                    {diagnostics.appVersion}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                <div className="p-4 sm:p-5 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-3 min-w-0">
                  <h2 className="text-sm font-semibold">Service Configuration</h2>
                  <div className="divide-y divide-slate-200 dark:divide-white/10 text-xs font-mono">
                    <div className="py-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                      <span className="text-slate-500 dark:text-[#8E9BB2]">Gemini Secret</span>
                      <span className={diagnostics.configStatus.geminiConfigured ? 'text-[#77DDF7]' : 'text-rose-400'}>
                        {diagnostics.configStatus.geminiConfigured ? 'CONFIGURED' : 'MISSING'}
                      </span>
                    </div>
                    <div className="py-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                      <span className="text-slate-500 dark:text-[#8E9BB2]">Database Connection</span>
                      <span className={diagnostics.configStatus.databaseConnected ? 'text-[#77DDF7]' : 'text-rose-400'}>
                        {diagnostics.configStatus.databaseConnected ? 'CONNECTED' : 'ERROR'}
                      </span>
                    </div>
                    <div className="py-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                      <span className="text-slate-500 dark:text-[#8E9BB2]">Chat Model</span>
                      <span className="break-all text-right">{diagnostics.configStatus.activeDefaultModel}</span>
                    </div>
                    <div className="py-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                      <span className="text-slate-500 dark:text-[#8E9BB2]">TTS Model</span>
                      <span className="break-all text-right">{diagnostics.configStatus.ttsModel}</span>
                    </div>
                    <div className="py-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                      <span className="text-slate-500 dark:text-[#8E9BB2]">Transcribe Model</span>
                      <span className="break-all text-right">{diagnostics.configStatus.transcribeModel}</span>
                    </div>
                  </div>
                </div>

                <div className="p-4 sm:p-5 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-3 min-w-0">
                  <h2 className="text-sm font-semibold">Model Usage Distribution</h2>
                  {diagnostics.modelBreakdown.length === 0 ? (
                    <p className="text-xs text-slate-500">No requests recorded yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-200 dark:divide-white/10 text-xs font-mono">
                      {diagnostics.modelBreakdown.map((m) => (
                        <div key={m.model} className="py-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                          <span className="break-all min-w-0">{m.model}</span>
                          <span className="text-[#B78CFF] shrink-0">{m.count} calls</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="p-4 sm:p-5 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-3 min-w-0">
                <h2 className="text-sm font-semibold">Recent Error Logs</h2>
                {diagnostics.recentErrors.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">No errors recorded.</p>
                ) : (
                  <div className="space-y-2 text-xs font-mono">
                    {diagnostics.recentErrors.map((err) => (
                      <div
                        key={err.id}
                        className="p-3 rounded-lg bg-white dark:bg-[#070911] border border-rose-500/20 flex flex-col gap-1 min-w-0"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1 text-rose-400">
                          <span className="break-all">
                            {err.endpoint} · {err.model}
                          </span>
                          <span className="shrink-0 text-[11px]">{new Date(err.createdAt).toLocaleString()}</span>
                        </div>
                        <p className="text-slate-600 dark:text-[#8E9BB2] break-words">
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
        </div>
      </div>
    </div>
  );
};
