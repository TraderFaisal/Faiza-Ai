import React from 'react';
import { Bell, Flame, Key, Layers, Server, Sliders } from 'lucide-react';
import type { apiClient } from '../../services/apiClient.ts';

type AdminDashboardData = Awaited<ReturnType<typeof apiClient.getAdminDashboard>>;

function formatMoney(cents: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
}

export type AdminOverviewNavTab =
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

const QUICK_CONSOLE_ITEMS: Array<{
  tab: AdminOverviewNavTab;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}> = [
  { tab: 'plans', title: 'Plans & Limits', subtitle: 'Tiers, durations & quotas', icon: Layers, accent: 'text-[#77DDF7]' },
  { tab: 'apiKeys', title: 'API Keys & AI', subtitle: 'Model pool & providers', icon: Key, accent: 'text-amber-300' },
  { tab: 'features', title: 'Feature Flags', subtitle: 'Enable or lock modules', icon: Sliders, accent: 'text-[#B78CFF]' },
  { tab: 'monitoring', title: 'System Health', subtitle: 'CPU, memory & DB ping', icon: Server, accent: 'text-emerald-300' },
  { tab: 'savageEngine', title: 'Savage Engine', subtitle: 'Persona & safety tuning', icon: Flame, accent: 'text-rose-300' },
  { tab: 'notifications', title: 'Announcements', subtitle: 'Broadcast to user plans', icon: Bell, accent: 'text-sky-300' },
];

export const AdminOverviewTab: React.FC<{
  data: AdminDashboardData;
  onNavigateTab: (tab: AdminOverviewNavTab) => void;
}> = ({ data, onNavigateTab }) => {
  const totalPlanUsers = Math.max(
    1,
    data.planDistribution.reduce((sum, item) => sum + item.count, 0)
  );

  return (
    <div className="space-y-6">
      {/* KPI Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab('users')}
          className="text-left p-4 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 hover:border-[#77DDF7]/50 transition-colors"
        >
          <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">Total Users</p>
          <p className="mt-1 text-2xl font-mono font-semibold tabular-nums">
            {data.users.total_users}
          </p>
          <p className="mt-1 text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2]">
            {data.users.active_users} active · {data.users.suspended_users} susp
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('licenses')}
          className="text-left p-4 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 hover:border-[#B78CFF]/50 transition-colors"
        >
          <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">Lifetime Licenses</p>
          <p className="mt-1 text-2xl font-mono font-semibold tabular-nums text-[#B78CFF]">
            {data.licenses.lifetime_licenses}
          </p>
          <p className="mt-1 text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2]">
            {data.licenses.active_licenses} active · {data.licenses.revoked_licenses} revoked
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('codes')}
          className="text-left p-4 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 hover:border-[#77DDF7]/50 transition-colors"
        >
          <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">Available Codes</p>
          <p className="mt-1 text-2xl font-mono font-semibold tabular-nums text-[#77DDF7]">
            {data.codes.available_codes}
          </p>
          <p className="mt-1 text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2]">
            {data.codes.redeemed_codes} redeemed · {data.codes.total_codes} total
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('payments')}
          className="text-left p-4 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 hover:border-emerald-400/50 transition-colors"
        >
          <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">One-Time Revenue</p>
          <p className="mt-1 text-2xl font-mono font-semibold tabular-nums text-emerald-400">
            {formatMoney(data.revenue.total_revenue_cents)}
          </p>
          <p className="mt-1 text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2]">
            {data.revenue.paid_count} paid · {data.revenue.pending_count} pending
          </p>
        </button>

        <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10">
          <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">Registered Devices</p>
          <p className="mt-1 text-2xl font-mono font-semibold tabular-nums">
            {data.devicesByPlatform.reduce((s, d) => s + d.active_count, 0)}
          </p>
          <p className="mt-1 text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2]">
            {data.devicesByPlatform.length} platforms tracked
          </p>
        </div>
      </div>

      {/* Quick Admin Console Launcher */}
      <div className="space-y-2.5">
        <h2 className="text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-[#8E9BB2]">
          Quick Admin Console
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {QUICK_CONSOLE_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.tab}
                type="button"
                onClick={() => onNavigateTab(item.tab)}
                className="text-left p-3 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 hover:border-[#77DDF7]/50 transition-colors flex flex-col gap-1.5 min-w-0"
              >
                <Icon className={`w-4 h-4 ${item.accent} shrink-0`} />
                <span className="text-xs font-semibold truncate">{item.title}</span>
                <span className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2] truncate">
                  {item.subtitle}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Distribution Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-4">
          <h2 className="text-sm font-semibold">Users by Plan</h2>
          <div className="space-y-3">
            {data.planDistribution.map((item) => {
              const pct = Math.round((item.count / totalPlanUsers) * 100);
              return (
                <div key={item.plan_code} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span>
                      {item.plan_name} ({item.plan_code})
                    </span>
                    <span className="tabular-nums">
                      {item.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(4, pct)}%`,
                        backgroundColor: item.color || '#77DDF7',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="p-5 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-4">
          <h2 className="text-sm font-semibold">Registered Devices by Platform</h2>
          {data.devicesByPlatform.length === 0 ? (
            <p className="text-xs text-slate-500">No devices registered yet.</p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-white/10 text-xs font-mono">
              {data.devicesByPlatform.map((d) => (
                <div key={d.platform} className="py-2 flex items-center justify-between">
                  <span>{d.platform}</span>
                  <span className="tabular-nums text-[#77DDF7]">
                    {d.active_count} active / {d.count} total
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Activity Feed Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Recent Code Activations</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('codes')}
              className="text-xs text-[#77DDF7] hover:underline"
            >
              Manage codes
            </button>
          </div>
          {data.recentActivations.length === 0 ? (
            <p className="text-xs text-slate-500">No activations recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-white/10 text-xs">
              {data.recentActivations.map((a) => (
                <div key={a.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium truncate">{a.userEmail || 'Unknown user'}</p>
                    <p className="font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2] truncate">
                      {a.codeMasked} · {a.planCode} · {a.devicePlatform || 'Web'}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400 shrink-0">
                    {new Date(a.createdAt).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-5 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Recent Admin Audit Actions</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('logs')}
              className="text-xs text-[#77DDF7] hover:underline"
            >
              View audit log
            </button>
          </div>
          {data.recentLogs.length === 0 ? (
            <p className="text-xs text-slate-500">No administrative actions recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-white/10 text-xs">
              {data.recentLogs.slice(0, 6).map((l) => (
                <div key={l.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono font-medium text-[#B78CFF]">{l.action}</p>
                    <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2] truncate">
                      by {l.adminEmail}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400 shrink-0">
                    {new Date(l.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
