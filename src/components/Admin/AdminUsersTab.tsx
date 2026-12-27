import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Laptop,
  LogOut,
  RotateCcw,
  Search,
  Send,
  Shield,
  UserCheck,
  X,
} from 'lucide-react';
import { apiClient } from '../../services/apiClient.ts';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import type { AccountStatus, AdminRoleType, SubscriptionPlan } from '../../types/faiza.ts';

type AdminUserRow = Awaited<ReturnType<typeof apiClient.listAdminUsers>>['users'][number];
type AdminUserDetail = Awaited<ReturnType<typeof apiClient.getAdminUserDetail>>;

function safeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export const AdminUsersTab: React.FC<{
  plans: SubscriptionPlan[];
  onChanged?: () => void;
}> = ({ plans, onChanged }) => {
  const { userProfile } = useFaiza();
  const [rows, setRows] = useState<AdminUserRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [planFilter, setPlanFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // User Detail Drawer state
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [detail, setDetail] = useState<AdminUserDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionMsg, setActionMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Action inputs
  const [grantPlanId, setGrantPlanId] = useState('');
  const [grantLifetime, setGrantLifetime] = useState(true);
  const [statusReason, setStatusReason] = useState('');
  const [notifyTitle, setNotifyTitle] = useState('');
  const [notifyMessage, setNotifyMessage] = useState('');
  const [confirmAction, setConfirmAction] = useState<{
    label: string;
    description: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.listAdminUsers({
        q: debouncedQuery,
        plan: planFilter,
        status: statusFilter,
        page,
        limit: 20,
      });
      setRows(res.users);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users.');
    } finally {
      setLoading(false);
    }
  }, [page, planFilter, debouncedQuery, statusFilter]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const hasActiveFilters = query.trim().length > 0 || planFilter !== 'ALL' || statusFilter !== 'ALL';

  const handleClearFilters = () => {
    setQuery('');
    setDebouncedQuery('');
    setPlanFilter('ALL');
    setStatusFilter('ALL');
    setPage(1);
  };

  const handleExportCsv = () => {
    if (rows.length === 0) return;
    const header = [
      'ID',
      'Email',
      'Display Name',
      'Plan',
      'Lifetime',
      'Status',
      'Admin Role',
      'Active License',
      'Bound Device',
      'Device Count',
    ];
    const csvRows = [
      header.map(safeCsvCell).join(','),
      ...rows.map((u) =>
        [
          u.id,
          u.email,
          u.display_name || '',
          u.plan_code,
          u.is_lifetime ? 'YES' : 'NO',
          u.account_status,
          u.admin_role || '',
          u.active_license_number || '',
          u.bound_device_id || '',
          u.device_count,
        ]
          .map(safeCsvCell)
          .join(',')
      ),
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `faiza-users-page-${page}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openUserDetail = async (id: number) => {
    setSelectedUserId(id);
    setDetailLoading(true);
    setActionMsg(null);
    setStatusReason('');
    try {
      const data = await apiClient.getAdminUserDetail(id);
      setDetail(data);
      const paidPlan = plans.find((p) => p.code === 'PLUS') || plans[0];
      if (paidPlan) setGrantPlanId(paidPlan.id);
    } catch (err) {
      setActionMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to load user details.',
      });
    } finally {
      setDetailLoading(false);
    }
  };

  const refreshSelected = async () => {
    if (selectedUserId) {
      const data = await apiClient.getAdminUserDetail(selectedUserId);
      setDetail(data);
    }
    await loadUsers();
    onChanged?.();
  };

  const runAction = async (fn: () => Promise<unknown>, successText: string) => {
    try {
      await fn();
      setActionMsg({ ok: true, text: successText });
      await refreshSelected();
    } catch (err) {
      setActionMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Action failed.',
      });
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / 20));

  return (
    <div className="space-y-4">
      {/* Search & Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-auto sm:flex-1 min-w-0 sm:min-w-[220px]">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search by email, name, or UID..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 text-xs focus:outline-none focus:border-[#77DDF7]"
          />
        </div>

        <select
          value={planFilter}
          onChange={(e) => {
            setPlanFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 text-xs"
        >
          <option value="ALL">All Plans</option>
          {plans.map((p) => (
            <option key={p.id} value={p.code}>
              {p.name} ({p.code})
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 text-xs"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="SUSPENDED">SUSPENDED</option>
          <option value="BANNED">BANNED</option>
        </select>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={handleClearFilters}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-white/15 text-xs text-slate-600 dark:text-[#CBD5EA] hover:border-[#77DDF7]/60 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Clear Filters</span>
          </button>
        )}

        <button
          type="button"
          disabled={rows.length === 0 || loading}
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#77DDF7]/40 bg-[#0E162E] text-xs font-medium text-[#77DDF7] hover:border-[#77DDF7] disabled:opacity-45 whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export CSV</span>
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Compact User KPI Summary Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0C1220]">
          <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2]">Matching Accounts</p>
          <p className="mt-0.5 text-lg font-mono font-semibold tabular-nums">{total}</p>
        </div>
        <div className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0C1220]">
          <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2]">Active (Page)</p>
          <p className="mt-0.5 text-lg font-mono font-semibold tabular-nums text-emerald-400">
            {rows.filter((r) => r.account_status === 'ACTIVE').length}
          </p>
        </div>
        <div className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0C1220]">
          <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2]">Suspended / Banned</p>
          <p className="mt-0.5 text-lg font-mono font-semibold tabular-nums text-amber-300">
            {rows.filter((r) => r.account_status !== 'ACTIVE').length}
          </p>
        </div>
        <div className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0C1220]">
          <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2]">Paid / Free (Page)</p>
          <p className="mt-0.5 text-lg font-mono font-semibold tabular-nums text-[#77DDF7]">
            {rows.filter((r) => r.plan_code !== 'FREE').length} /{' '}
            {rows.filter((r) => r.plan_code === 'FREE').length}
          </p>
        </div>
      </div>

      {/* Users Table */}
      <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0C1220] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-white/10 text-slate-500 dark:text-[#8E9BB2] font-mono text-[11px]">
              <th className="py-3 px-4">User</th>
              <th className="py-3 px-3">Plan</th>
              <th className="py-3 px-3">License</th>
              <th className="py-3 px-3">Bound Device</th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-white/10">
            {loading ? (
              <tr>
                <td colSpan={6} className="py-6 px-4 text-center text-slate-500">
                  Loading users...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-6 px-4 text-center text-slate-500">
                  No matching users found.
                </td>
              </tr>
            ) : (
              rows.map((u) => (
                <tr key={u.id} className="hover:bg-white/[0.03]">
                  <td className="py-3 px-4">
                    <p className="font-medium text-slate-900 dark:text-[#EAF0FA]">
                      {u.display_name || 'Unnamed User'}{' '}
                      {u.admin_role && (
                        <span className="font-mono text-[10px] text-[#B78CFF] ml-1">
                          [{u.admin_role}]
                        </span>
                      )}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2]">
                      {u.email}
                    </p>
                  </td>
                  <td className="py-3 px-3 font-mono">
                    <span className="text-[#77DDF7] font-semibold">{u.plan_code}</span>
                    {u.is_lifetime && (
                      <span className="block text-[10px] text-emerald-400">LIFETIME</span>
                    )}
                  </td>
                  <td className="py-3 px-3 font-mono text-[11px]">
                    {u.active_license_number || '—'}
                  </td>
                  <td className="py-3 px-3 font-mono text-[11px]">
                    {u.bound_device_id || `${u.device_count} dev`}
                  </td>
                  <td className="py-3 px-3 font-mono text-[11px]">
                    <span
                      className={
                        u.account_status === 'ACTIVE'
                          ? 'text-emerald-400'
                          : u.account_status === 'SUSPENDED'
                            ? 'text-amber-300'
                            : 'text-rose-400'
                      }
                    >
                      {u.account_status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => void openUserDetail(u.id)}
                      className="px-2.5 py-1.5 rounded-lg border border-white/15 hover:border-[#77DDF7] text-[11px] font-medium"
                    >
                      Manage
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#8E9BB2]">
        <span className="font-mono tabular-nums">
          Total: {total} · Page {page} of {totalPages}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-3 py-1 rounded border border-white/15 disabled:opacity-40"
          >
            Prev
          </button>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="px-3 py-1 rounded border border-white/15 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>

      {/* User Detail Modal / Drawer */}
      {selectedUserId !== null && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex justify-end"
        >
          <div className="w-full max-w-2xl h-[100dvh] overflow-y-auto overscroll-y-contain bg-[#070911] border-l border-white/15 p-4 sm:p-6 space-y-5 sm:space-y-6">
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
              <div className="min-w-0">
                <h3 className="font-display text-lg font-semibold text-white break-words">
                  {detail?.user.displayName || detail?.user.email || `User #${selectedUserId}`}
                </h3>
                <p className="font-mono text-xs text-[#8E9BB2] break-all">
                  {detail?.user.email} · UID: {detail?.user.uid}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUserId(null)}
                className="shrink-0 p-2 rounded-lg text-[#8E9BB2] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {detailLoading && <p className="text-xs text-[#8E9BB2]">Loading user details...</p>}

            {actionMsg && (
              <div
                className={`p-3 rounded-lg border text-xs ${
                  actionMsg.ok
                    ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
                    : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                }`}
              >
                {actionMsg.text}
              </div>
            )}

            {detail && (
              <>
                {/* Grant / Change Plan */}
                <div className="p-4 rounded-xl bg-[#0C1220] border border-white/10 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <Shield className="w-4 h-4 text-[#77DDF7]" />
                    <span>Plan &amp; Lifetime License Assignment</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <select
                      value={grantPlanId}
                      onChange={(e) => setGrantPlanId(e.target.value)}
                      className="w-full sm:w-auto sm:flex-1 min-w-0 sm:min-w-[180px] px-3 py-2 rounded-lg bg-[#070911] border border-white/15 text-xs"
                    >
                      {plans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.code})
                        </option>
                      ))}
                    </select>
                    <label className="inline-flex items-center gap-1.5 text-xs text-[#CBD5EA]">
                      <input
                        type="checkbox"
                        checked={grantLifetime}
                        onChange={(e) => setGrantLifetime(e.target.checked)}
                      />
                      Lifetime
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        void runAction(
                          () =>
                            apiClient.updateAdminUserPlan(detail.user.id, {
                              planId: grantPlanId,
                              isLifetime: grantLifetime,
                              action: 'GRANT',
                            }),
                          'Plan license granted and activated.'
                        )
                      }
                      className="px-3.5 py-2 rounded-lg bg-[#17112A] border border-[#77DDF7]/50 text-xs font-medium text-[#EAF0FA]"
                    >
                      Assign / Grant
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmAction({
                          label: 'Revert to Free Plan',
                          description:
                            'This will revoke the user’s active paid license and revert them to the Free plan.',
                          onConfirm: async () => {
                            await runAction(
                              () =>
                                apiClient.updateAdminUserPlan(detail.user.id, {
                                  action: 'REMOVE',
                                  reason: 'Reverted to Free by Admin',
                                }),
                              'User reverted to Free plan.'
                            );
                          },
                        })
                      }
                      className="px-3 py-2 rounded-lg border border-rose-500/40 text-xs text-rose-300 hover:bg-rose-500/10"
                    >
                      Revert to Free
                    </button>
                  </div>
                </div>

                {/* Account Security & Device Controls */}
                <div className="p-4 rounded-xl bg-[#0C1220] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">Account Status &amp; Device Binding</span>
                    <span className="font-mono text-xs text-[#77DDF7]">
                      Status: {detail.profile.accountStatus}
                    </span>
                  </div>

                  <input
                    type="text"
                    value={statusReason}
                    onChange={(e) => setStatusReason(e.target.value)}
                    placeholder="Optional reason for suspension/ban..."
                    className="w-full px-3 py-2 rounded-lg bg-[#070911] border border-white/15 text-xs"
                  />

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmAction({
                          label: 'Reset Device Binding',
                          description:
                            'Unbinds all active devices on this account so the user can activate their lifetime license on a new device.',
                          onConfirm: async () => {
                            await runAction(
                              () => apiClient.resetAdminUserDevice(detail.user.id),
                              'Device binding reset. User can bind a new device on next login.'
                            );
                          },
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#77DDF7]/40 text-xs text-[#77DDF7]"
                    >
                      <Laptop className="w-3.5 h-3.5" />
                      Reset Device
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setConfirmAction({
                          label: 'Force Logout User',
                          description: 'Immediately invalidates all active sessions for this user.',
                          onConfirm: async () => {
                            await runAction(
                              () => apiClient.forceLogoutAdminUser(detail.user.id),
                              'Force logout applied.'
                            );
                          },
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/15 text-xs text-[#CBD5EA]"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Force Logout
                    </button>

                    {(['ACTIVE', 'SUSPENDED', 'BANNED'] as AccountStatus[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() =>
                          setConfirmAction({
                            label: `Set Status to ${st}`,
                            description: `Change ${detail.user.email}'s account access status to ${st}.`,
                            onConfirm: async () => {
                              await runAction(
                                () =>
                                  apiClient.updateAdminUserStatus(detail.user.id, {
                                    accountStatus: st,
                                    reason: statusReason || undefined,
                                  }),
                                `Account status updated to ${st}.`
                              );
                            },
                          })
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs ${
                          st === 'ACTIVE'
                            ? 'border-emerald-400/40 text-emerald-300'
                            : st === 'SUSPENDED'
                              ? 'border-amber-400/40 text-amber-300'
                              : 'border-rose-500/40 text-rose-300'
                        }`}
                      >
                        {st === 'ACTIVE' ? (
                          <UserCheck className="w-3.5 h-3.5" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5" />
                        )}
                        {st === 'ACTIVE' ? 'Activate' : st === 'SUSPENDED' ? 'Suspend' : 'Ban'}
                      </button>
                    ))}
                  </div>

                  {userProfile?.adminRole === 'SUPER_ADMIN' && (
                    <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
                      <span className="text-xs text-[#8E9BB2]">Admin Role</span>
                      <select
                        value={detail.adminRole?.isActive ? detail.adminRole.role : 'NONE'}
                        onChange={(e) =>
                          void runAction(
                            () =>
                              apiClient.updateAdminUserRole(
                                detail.user.id,
                                e.target.value as AdminRoleType | 'NONE'
                              ),
                            'Admin role updated.'
                          )
                        }
                        className="px-3 py-1.5 rounded-lg bg-[#070911] border border-white/15 text-xs font-mono"
                      >
                        <option value="NONE">Regular User</option>
                        <option value="SUPPORT">SUPPORT</option>
                        <option value="ADMIN">ADMIN</option>
                        <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                      </select>
                    </div>
                  )}
                </div>

                {/* Direct User Notification */}
                <div className="p-4 rounded-xl bg-[#0C1220] border border-white/10 space-y-2.5">
                  <h4 className="text-xs font-semibold">Send Direct Notification</h4>
                  <input
                    type="text"
                    value={notifyTitle}
                    onChange={(e) => setNotifyTitle(e.target.value)}
                    placeholder="Notification title"
                    className="w-full px-3 py-2 rounded-lg bg-[#070911] border border-white/15 text-xs"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={notifyMessage}
                      onChange={(e) => setNotifyMessage(e.target.value)}
                      placeholder="Message to user..."
                      className="flex-1 px-3 py-2 rounded-lg bg-[#070911] border border-white/15 text-xs"
                    />
                    <button
                      type="button"
                      disabled={!notifyTitle.trim() || !notifyMessage.trim()}
                      onClick={() =>
                        void runAction(async () => {
                          await apiClient.sendAdminNotification({
                            scope: 'USER',
                            userId: detail.user.id,
                            title: notifyTitle.trim(),
                            message: notifyMessage.trim(),
                            category: 'SYSTEM',
                          });
                          setNotifyTitle('');
                          setNotifyMessage('');
                        }, 'Notification sent to user.')
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#17112A] border border-[#77DDF7]/45 text-xs disabled:opacity-45"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Send
                    </button>
                  </div>
                </div>

                {/* Licenses & Devices History */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-[#0C1220] border border-white/10 space-y-2">
                    <h4 className="text-xs font-semibold">Licenses ({detail.licenses.length})</h4>
                    <div className="divide-y divide-white/10 text-[11px] font-mono">
                      {detail.licenses.map((l) => (
                        <div key={l.id} className="py-2">
                          <div className="flex justify-between">
                            <span>{l.licenseNumber}</span>
                            <span className={l.status === 'ACTIVE' ? 'text-emerald-400' : 'text-rose-400'}>
                              {l.status}
                            </span>
                          </div>
                          <p className="text-[#8E9BB2]">
                            {l.planCode} · {l.licenseType} · Dev: {l.boundDeviceId || 'Unbound'}
                          </p>
                        </div>
                      ))}
                      {detail.licenses.length === 0 && (
                        <p className="text-[#8E9BB2]">No licenses issued.</p>
                      )}
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-[#0C1220] border border-white/10 space-y-2">
                    <h4 className="text-xs font-semibold">Devices ({detail.devices.length})</h4>
                    <div className="divide-y divide-white/10 text-[11px] font-mono">
                      {detail.devices.map((d) => (
                        <div key={d.id} className="py-2">
                          <div className="flex justify-between">
                            <span>{d.deviceName}</span>
                            <span className={d.status === 'ACTIVE' ? 'text-[#77DDF7]' : 'text-slate-400'}>
                              {d.status}
                            </span>
                          </div>
                          <p className="text-[#8E9BB2]">
                            {d.deviceId} · {d.devicePlatform}
                          </p>
                        </div>
                      ))}
                      {detail.devices.length === 0 && (
                        <p className="text-[#8E9BB2]">No registered devices.</p>
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Confirmation Dialog */}
      {confirmAction && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[60] bg-black/75 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-white/15 bg-[#0C1220] p-6 space-y-4">
            <h4 className="font-display text-base font-semibold text-white">{confirmAction.label}</h4>
            <p className="text-xs text-[#8E9BB2]">{confirmAction.description}</p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 rounded-lg text-xs border border-white/15 text-[#8E9BB2]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const fn = confirmAction.onConfirm;
                  setConfirmAction(null);
                  await fn();
                }}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911]"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
