import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Award,
  Bell,
  CreditCard,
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

  const activeNav = NAV_ITEMS.find((i) => i.id === activeTab)!;

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden bg-white dark:bg-[#070911] text-slate-900 dark:text-[#EAF0FA]">
      {/* Desktop Admin Sidebar */}
      <aside className="hidden lg:flex w-60 shrink-0 flex-col border-r border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0C1220] p-4 justify-between">
        <div className="space-y-4">
          <div className="px-2 pt-1 pb-3 border-b border-slate-200 dark:border-white/10">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#77DDF7]" />
              <span className="font-display text-sm font-semibold tracking-wide">FAIZA Admin</span>
            </div>
            <p className="mt-1 font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2] truncate">
              {userProfile?.adminRole || 'ADMIN'} · {userProfile?.email}
            </p>
          </div>

          <nav aria-label="Admin Navigation" className="space-y-1">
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
                      : 'text-slate-600 dark:text-[#8E9BB2] hover:bg-white/5 hover:text-white border border-transparent'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-[#77DDF7]' : ''}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="px-2 pt-3 border-t border-slate-200 dark:border-white/10 text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2]">
          Lifetime Licensing Control
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 h-full bg-[#0C1220] border-r border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <span className="font-display text-sm font-semibold text-white">FAIZA Admin</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-[#8E9BB2]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1">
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
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium ${
                      isActive
                        ? 'bg-[#17112A] border border-[#77DDF7]/45 text-white'
                        : 'text-[#8E9BB2] hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-h-0 faiza-mobile-scroll p-3.5 sm:p-8 pb-[max(5.5rem,env(safe-area-inset-bottom))]">
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open admin sections"
                className="lg:hidden p-2 rounded-lg border border-white/15 text-[#8E9BB2]"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div>
                <h1 className="font-display text-xl sm:text-2xl font-semibold">{activeNav.label}</h1>
                <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                  FAIZA Lifetime Licensing, User Control, Redeem Keys &amp; Telemetry
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void loadCore()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]/60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {error && (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-300">
              {error}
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

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="p-5 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-3">
                  <h2 className="text-sm font-semibold">Service Configuration</h2>
                  <div className="divide-y divide-slate-200 dark:divide-white/10 text-xs font-mono">
                    <div className="py-2 flex justify-between">
                      <span className="text-slate-500 dark:text-[#8E9BB2]">Gemini Secret</span>
                      <span className={diagnostics.configStatus.geminiConfigured ? 'text-[#77DDF7]' : 'text-rose-400'}>
                        {diagnostics.configStatus.geminiConfigured ? 'CONFIGURED' : 'MISSING'}
                      </span>
                    </div>
                    <div className="py-2 flex justify-between">
                      <span className="text-slate-500 dark:text-[#8E9BB2]">Database Connection</span>
                      <span className={diagnostics.configStatus.databaseConnected ? 'text-[#77DDF7]' : 'text-rose-400'}>
                        {diagnostics.configStatus.databaseConnected ? 'CONNECTED' : 'ERROR'}
                      </span>
                    </div>
                    <div className="py-2 flex justify-between">
                      <span className="text-slate-500 dark:text-[#8E9BB2]">Chat Model</span>
                      <span>{diagnostics.configStatus.activeDefaultModel}</span>
                    </div>
                    <div className="py-2 flex justify-between">
                      <span className="text-slate-500 dark:text-[#8E9BB2]">TTS Model</span>
                      <span>{diagnostics.configStatus.ttsModel}</span>
                    </div>
                    <div className="py-2 flex justify-between">
                      <span className="text-slate-500 dark:text-[#8E9BB2]">Transcribe Model</span>
                      <span>{diagnostics.configStatus.transcribeModel}</span>
                    </div>
                  </div>
                </div>

                <div className="p-5 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-3">
                  <h2 className="text-sm font-semibold">Model Usage Distribution</h2>
                  {diagnostics.modelBreakdown.length === 0 ? (
                    <p className="text-xs text-slate-500">No requests recorded yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-200 dark:divide-white/10 text-xs font-mono">
                      {diagnostics.modelBreakdown.map((m) => (
                        <div key={m.model} className="py-2 flex justify-between">
                          <span>{m.model}</span>
                          <span className="text-[#B78CFF]">{m.count} calls</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="p-5 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-3">
                <h2 className="text-sm font-semibold">Recent Error Logs</h2>
                {diagnostics.recentErrors.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">No errors recorded.</p>
                ) : (
                  <div className="space-y-2 text-xs font-mono">
                    {diagnostics.recentErrors.map((err) => (
                      <div
                        key={err.id}
                        className="p-3 rounded-lg bg-white dark:bg-[#070911] border border-rose-500/20 flex flex-col gap-1"
                      >
                        <div className="flex items-center justify-between text-rose-400">
                          <span>
                            {err.endpoint} · {err.model}
                          </span>
                          <span>{new Date(err.createdAt).toLocaleString()}</span>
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
  );
};
