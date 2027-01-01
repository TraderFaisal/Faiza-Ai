import React, { useCallback, useEffect, useState } from 'react';
import { Laptop, Plus, RotateCcw, Save, Send, ShieldAlert, Trash2, Wallet } from 'lucide-react';
import { apiClient } from '../../services/apiClient.ts';
import type { PaymentMethodInfo, PaymentRecord, PaymentStatus, SubscriptionPlan } from '../../types/faiza.ts';
import {
  fetchAdminTemplatePurchases,
  reviewAdminTemplatePurchase,
  type TemplatePurchaseRecord,
} from '../../services/creativeCatalog/templatePurchaseClient.ts';

// ---------------- LICENSES TAB ----------------
export const AdminLicensesTab: React.FC<{ onChanged?: () => void }> = ({ onChanged }) => {
  const [rows, setRows] = useState<Awaited<ReturnType<typeof apiClient.listAdminLicenses>>>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.listAdminLicenses();
      setRows(res);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = rows.filter((r) => statusFilter === 'ALL' || r.status === statusFilter);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-lg bg-[#0C1220] border border-white/10 text-xs"
        >
          <option value="ALL">All Licenses</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="REVOKED">REVOKED</option>
          <option value="SUPERSEDED">SUPERSEDED</option>
        </select>
        {msg && <span className="text-xs text-[#77DDF7] font-mono">{msg}</span>}
      </div>

      <div className="rounded-xl border border-white/10 bg-[#0C1220] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/10 text-[#8E9BB2] font-mono text-[11px]">
              <th className="py-3 px-4">License ID</th>
              <th className="py-3 px-3">User</th>
              <th className="py-3 px-3">Plan / Source</th>
              <th className="py-3 px-3">Bound Device</th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10 font-mono">
            {loading ? (
              <tr>
                <td colSpan={6} className="py-6 text-center text-[#8E9BB2]">
                  Loading licenses...
                </td>
              </tr>
            ) : (
              filtered.map((l) => (
                <tr key={l.id}>
                  <td className="py-2.5 px-4 text-[11px]">{l.licenseNumber}</td>
                  <td className="py-2.5 px-3 font-sans">{l.userEmail || `User #${l.userId}`}</td>
                  <td className="py-2.5 px-3">
                    {l.planCode} · {l.licenseType}
                  </td>
                  <td className="py-2.5 px-3 text-[11px]">
                    {l.boundDeviceId ? `${l.deviceName || 'Device'} (${l.boundDeviceId})` : 'Unbound'}
                  </td>
                  <td className="py-2.5 px-3">
                    <span
                      className={
                        l.status === 'ACTIVE'
                          ? 'text-emerald-400'
                          : l.status === 'REVOKED'
                            ? 'text-rose-400'
                            : 'text-slate-400'
                      }
                    >
                      {l.status}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {l.boundDeviceId && l.status === 'ACTIVE' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await apiClient.resetAdminLicenseDevice(l.id);
                            setMsg(`Reset device binding on ${l.licenseNumber}`);
                            await load();
                            onChanged?.();
                          }}
                          title="Reset device binding"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#77DDF7]/40 text-[10px] text-[#77DDF7]"
                        >
                          <Laptop className="w-3 h-3" />
                          Reset Dev
                        </button>
                      )}
                      {l.status === 'ACTIVE' ? (
                        <button
                          type="button"
                          onClick={async () => {
                            await apiClient.revokeAdminLicense(l.id, 'Revoked via Admin License Console');
                            setMsg(`Revoked ${l.licenseNumber}`);
                            await load();
                            onChanged?.();
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-rose-500/40 text-[10px] text-rose-300"
                        >
                          <ShieldAlert className="w-3 h-3" />
                          Revoke
                        </button>
                      ) : l.status === 'REVOKED' ? (
                        <button
                          type="button"
                          onClick={async () => {
                            await apiClient.restoreAdminLicense(l.id);
                            setMsg(`Restored ${l.licenseNumber}`);
                            await load();
                            onChanged?.();
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-emerald-400/40 text-[10px] text-emerald-300"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Restore
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ---------------- PAYMENTS TAB ----------------
export const AdminPaymentsTab: React.FC<{
  onChanged?: () => void;
  defaultProductFilter?: 'ALL' | 'AI_PLAN' | 'BOOK' | 'BUNDLE' | 'MEMBERSHIP' | 'GIFT';
}> = ({ onChanged, defaultProductFilter = 'ALL' }) => {
  const [rows, setRows] = useState<PaymentRecord[]>([]);
  const [productFilter, setProductFilter] = useState<
    'ALL' | 'AI_PLAN' | 'BOOK' | 'BUNDLE' | 'MEMBERSHIP' | 'GIFT'
  >(defaultProductFilter);
  const [tplOrders, setTplOrders] = useState<TemplatePurchaseRecord[]>([]);
  const [methods, setMethods] = useState<PaymentMethodInfo[]>([]);
  const [drafts, setDrafts] = useState<Record<string, PaymentMethodInfo>>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [showAddMethod, setShowAddMethod] = useState(false);
  const [newMethod, setNewMethod] = useState({
    code: '',
    label: '',
    accountValue: '',
    accountType: 'Send Money',
    instructions: '',
    accentColor: '#77DDF7',
    displayOrder: 5,
  });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [payRes, methodRes, tplRes] = await Promise.all([
        apiClient.listAdminPayments(productFilter),
        apiClient.listAdminPaymentMethods(),
        fetchAdminTemplatePurchases('ALL').catch(() => [] as TemplatePurchaseRecord[]),
      ]);
      setRows(payRes);
      setMethods(methodRes);
      setTplOrders(tplRes);
      const nextDrafts: Record<string, PaymentMethodInfo> = {};
      for (const m of methodRes) {
        nextDrafts[m.id] = { ...m };
      }
      setDrafts(nextDrafts);
    } finally {
      setLoading(false);
    }
  }, [productFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleStatusChange = async (id: string, status: PaymentStatus) => {
    setMsg(null);
    try {
      await apiClient.updateAdminPaymentStatus(id, status);
      setMsg({ ok: true, text: `Updated payment status to ${status}.` });
      await load();
      onChanged?.();
    } catch (err) {
      setMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to update payment status.',
      });
    }
  };

  const handleTemplateOrderReview = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    setMsg(null);
    try {
      await reviewAdminTemplatePurchase(id, status);
      setMsg({ ok: true, text: `Single-template order marked as ${status}.` });
      await load();
      onChanged?.();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : 'Failed to update template order.' });
    }
  };

  const handleSaveMethod = async (id: string) => {
    const draft = drafts[id];
    if (!draft) return;
    setSavingId(id);
    setMsg(null);
    try {
      await apiClient.updateAdminPaymentMethod(id, {
        label: draft.label,
        accountValue: draft.accountValue,
        accountType: draft.accountType,
        instructions: draft.instructions,
        accentColor: draft.accentColor,
        isActive: draft.isActive,
        displayOrder: draft.displayOrder,
      });
      setMsg({ ok: true, text: `Saved payment method "${draft.label}".` });
      await load();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : 'Failed to save payment method.' });
    } finally {
      setSavingId(null);
    }
  };

  const handleAddMethod = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await apiClient.createAdminPaymentMethod(newMethod);
      setNewMethod({
        code: '',
        label: '',
        accountValue: '',
        accountType: 'Send Money',
        instructions: '',
        accentColor: '#77DDF7',
        displayOrder: methods.length + 1,
      });
      setShowAddMethod(false);
      setMsg({ ok: true, text: 'Added new payment method.' });
      await load();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : 'Failed to create payment method.' });
    }
  };

  const handleDeleteMethod = async (m: PaymentMethodInfo) => {
    setMsg(null);
    try {
      await apiClient.deleteAdminPaymentMethod(m.id);
      setMsg({ ok: true, text: `Deleted payment method "${m.label}".` });
      await load();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : 'Failed to delete payment method.' });
    }
  };

  return (
    <div className="space-y-6">
      {msg && (
        <div
          className={`p-3 rounded-lg border text-xs ${
            msg.ok
              ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Editable Payment Channels Manager */}
      <div className="rounded-xl border border-white/10 bg-[#0C1220] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-[#77DDF7]" />
            <div>
              <h2 className="text-sm font-semibold text-white">Central Payment Accounts &amp; Wallets</h2>
              <p className="text-xs text-[#8E9BB2]">
                Single source of truth — changes here update <strong className="text-white">both FAIZA AI Plans and FAIZA BOOKS</strong> checkouts in real time.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowAddMethod((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#17112A] border border-[#77DDF7]/45 text-[#77DDF7] hover:border-[#77DDF7]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showAddMethod ? 'Close Form' : 'Add Payment Method'}</span>
          </button>
        </div>

        {showAddMethod && (
          <form onSubmit={handleAddMethod} className="p-4 rounded-xl bg-[#070911] border border-white/10 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <input
              type="text"
              required
              value={newMethod.code}
              onChange={(e) => setNewMethod({ ...newMethod, code: e.target.value.toUpperCase() })}
              placeholder="Code (e.g. ROCKET)"
              className="px-3 py-2 rounded-lg bg-[#0C1220] border border-white/15 font-mono"
            />
            <input
              type="text"
              required
              value={newMethod.label}
              onChange={(e) => setNewMethod({ ...newMethod, label: e.target.value })}
              placeholder="Display Name (e.g. Rocket)"
              className="px-3 py-2 rounded-lg bg-[#0C1220] border border-white/15"
            />
            <input
              type="text"
              required
              value={newMethod.accountValue}
              onChange={(e) => setNewMethod({ ...newMethod, accountValue: e.target.value })}
              placeholder="Number / Pay ID / Wallet Address"
              className="px-3 py-2 rounded-lg bg-[#0C1220] border border-white/15 font-mono"
            />
            <input
              type="text"
              value={newMethod.accountType}
              onChange={(e) => setNewMethod({ ...newMethod, accountType: e.target.value })}
              placeholder="Network / Type"
              className="px-3 py-2 rounded-lg bg-[#0C1220] border border-white/15"
            />
            <input
              type="text"
              value={newMethod.instructions}
              onChange={(e) => setNewMethod({ ...newMethod, instructions: e.target.value })}
              placeholder="Instructions for user"
              className="px-3 py-2 rounded-lg bg-[#0C1220] border border-white/15"
            />
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={newMethod.accentColor}
                onChange={(e) => setNewMethod({ ...newMethod, accentColor: e.target.value })}
                aria-label="Accent color"
                className="w-10 h-9 rounded bg-transparent border border-white/15 cursor-pointer"
              />
              <button
                type="submit"
                className="flex-1 py-2 rounded-lg font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911]"
              >
                Create Method
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {methods.map((m) => {
            const d = drafts[m.id] || m;
            return (
              <div
                key={m.id}
                className="p-4 rounded-xl bg-[#070911] border space-y-3 text-xs"
                style={{ borderColor: `${d.accentColor}55` }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-xs" style={{ color: d.accentColor }}>
                      {d.code}
                    </span>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-[#8E9BB2]">
                      <input
                        type="checkbox"
                        checked={d.isActive}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [m.id]: { ...d, isActive: e.target.checked },
                          }))
                        }
                      />
                      Active
                    </label>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={d.accentColor}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [m.id]: { ...d, accentColor: e.target.value },
                        }))
                      }
                      title="Neon Glow Color"
                      className="w-7 h-7 rounded bg-transparent border border-white/15 cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSaveMethod(m.id)}
                      disabled={savingId === m.id}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#17112A] border border-[#77DDF7]/45 text-[11px] font-medium text-[#77DDF7] hover:border-[#77DDF7]"
                    >
                      <Save className="w-3 h-3" />
                      <span>{savingId === m.id ? 'Saving...' : 'Save'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteMethod(m)}
                      title="Delete method"
                      className="p-1.5 rounded-lg border border-rose-500/30 text-rose-300 hover:bg-rose-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] text-[#8E9BB2] mb-1">Display Label</label>
                    <input
                      type="text"
                      value={d.label}
                      onChange={(e) =>
                        setDrafts((prev) => ({ ...prev, [m.id]: { ...d, label: e.target.value } }))
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-[#0C1220] border border-white/15 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#8E9BB2] mb-1">Account Type / Network</label>
                    <input
                      type="text"
                      value={d.accountType}
                      onChange={(e) =>
                        setDrafts((prev) => ({ ...prev, [m.id]: { ...d, accountType: e.target.value } }))
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-[#0C1220] border border-white/15 text-xs text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] text-[#8E9BB2] mb-1">
                    Account Number / Pay ID / Wallet Address
                  </label>
                  <input
                    type="text"
                    value={d.accountValue}
                    onChange={(e) =>
                      setDrafts((prev) => ({ ...prev, [m.id]: { ...d, accountValue: e.target.value } }))
                    }
                    className="w-full px-2.5 py-1.5 rounded bg-[#0C1220] border border-white/15 font-mono text-xs text-[#77DDF7]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                  <div className="sm:col-span-3">
                    <label className="block text-[10px] text-[#8E9BB2] mb-1">Payment Instructions</label>
                    <input
                      type="text"
                      value={d.instructions}
                      onChange={(e) =>
                        setDrafts((prev) => ({ ...prev, [m.id]: { ...d, instructions: e.target.value } }))
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-[#0C1220] border border-white/15 text-xs text-[#CBD5EA]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#8E9BB2] mb-1">Order</label>
                    <input
                      type="number"
                      value={d.displayOrder}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [m.id]: { ...d, displayOrder: Number(e.target.value) || 1 },
                        }))
                      }
                      className="w-full px-2.5 py-1.5 rounded bg-[#0C1220] border border-white/15 font-mono text-xs text-white"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Central Payment Verification Table (AI Plans + Books + Bundles + Membership + Gifts) */}
      <div className="rounded-xl border border-white/10 bg-[#0C1220] overflow-x-auto">
        <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white">Central Payment Verification</h3>
            <p className="text-[11px] text-[#8E9BB2]">
              Approving an AI Plan activates its license only; approving a Book/Bundle/Gift/Membership unlocks only its bookstore entitlement.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(['ALL', 'AI_PLAN', 'BOOK', 'BUNDLE', 'MEMBERSHIP', 'GIFT'] as const).map((pt) => (
              <button
                key={pt}
                type="button"
                onClick={() => setProductFilter(pt)}
                className={`px-2.5 py-1 rounded-lg font-mono text-[10px] border transition-all cursor-pointer ${
                  productFilter === pt
                    ? 'border-[#00F5D4] bg-[#00F5D4]/15 text-[#00F5D4]'
                    : 'border-white/10 bg-[#070911] text-[#8E9BB2] hover:border-white/25 hover:text-white'
                }`}
              >
                {pt.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/10 text-[#8E9BB2] font-mono text-[11px]">
              <th className="py-3 px-4">Reference / TrxID</th>
              <th className="py-3 px-3">User</th>
              <th className="py-3 px-3">Product / Item</th>
              <th className="py-3 px-3">Amount</th>
              <th className="py-3 px-3">Method / Sender</th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-4 text-right">Update Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10 font-mono">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-6 text-center text-[#8E9BB2]">
                  Loading payments...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-6 text-center text-[#8E9BB2]">
                  No payment transactions found for this filter.
                </td>
              </tr>
            ) : (
              rows.map((p) => {
                const pType = p.productType || 'AI_PLAN';
                const badgeCls =
                  pType === 'AI_PLAN'
                    ? 'border-[#77DDF7]/40 bg-[#77DDF7]/10 text-[#77DDF7]'
                    : pType === 'BOOK'
                      ? 'border-amber-400/40 bg-amber-500/10 text-amber-300'
                      : pType === 'BUNDLE'
                        ? 'border-violet-400/40 bg-violet-500/10 text-violet-300'
                        : pType === 'MEMBERSHIP'
                          ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-300'
                          : 'border-pink-400/40 bg-pink-500/10 text-pink-300';
                const isBdtDisplay = p.currency === 'BDT' || (p.amountBdt != null && pType !== 'AI_PLAN');
                return (
                  <tr key={p.id}>
                    <td className="py-2.5 px-4 text-[11px]">
                      {p.purchaseRef || p.paymentReference}
                      {p.gatewayTransactionId && (
                        <span className="block text-[10px] text-[#77DDF7]">
                          TX: {p.gatewayTransactionId}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-sans">{p.userEmail || `User #${p.userId}`}</td>
                    <td className="py-2.5 px-3 font-sans">
                      <span className={`inline-block px-1.5 py-0.5 rounded border text-[9px] font-mono uppercase tracking-wider mr-1.5 ${badgeCls}`}>
                        {pType.replace('_', ' ')}
                      </span>
                      <span className="text-white text-[11px]">
                        {p.productTitle || p.planName || p.planCode || '—'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 tabular-nums">
                      {isBdtDisplay
                        ? `৳${p.amountBdt ?? Math.round(p.amountCents / 100)}`
                        : `${(p.amountCents / 100).toFixed(2)} ${p.currency}`}
                    </td>
                    <td className="py-2.5 px-3 text-[11px]">
                      {p.paymentMethod}
                      {p.senderNumber && (
                        <span className="block text-[10px] text-[#8E9BB2]">{p.senderNumber}</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={
                          p.paymentStatus === 'PAID'
                            ? 'text-emerald-400'
                            : p.paymentStatus === 'PENDING'
                              ? 'text-amber-300'
                              : 'text-rose-400'
                        }
                      >
                        {p.paymentStatus}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <select
                        value={p.paymentStatus}
                        onChange={(e) => void handleStatusChange(p.id, e.target.value as PaymentStatus)}
                        className="px-2 py-1 rounded bg-[#070911] border border-white/15 text-[11px]"
                      >
                        <option value="PENDING">PENDING</option>
                        <option value="PAID">PAID (Verify &amp; Unlock)</option>
                        <option value="FAILED">FAILED</option>
                        <option value="CANCELLED">CANCELLED</option>
                        <option value="REFUNDED">REFUNDED (Revoke)</option>
                      </select>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Single-Template Manual Payment Orders */}
      <div className="rounded-xl border border-emerald-400/25 bg-[#0C1220] overflow-x-auto">
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white">Single-Template Manual Payment Orders</h3>
            <p className="text-[11px] text-[#8E9BB2]">
              Low-cost Poster, News &amp; ৳5 Golden Caption unlocks submitted with bKash/Nagad/Rocket TrxID.
            </p>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-mono font-bold">
            {tplOrders.filter((o) => o.status === 'PENDING').length} Pending
          </span>
        </div>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/10 text-[#8E9BB2] font-mono text-[11px]">
              <th className="py-2.5 px-4">Ref / TrxID</th>
              <th className="py-2.5 px-3">User</th>
              <th className="py-2.5 px-3">Item / Studio</th>
              <th className="py-2.5 px-3">Method / Sender</th>
              <th className="py-2.5 px-3">Amount</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10 font-mono">
            {tplOrders.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-5 text-center text-[#8E9BB2]">
                  No single-template or caption orders yet.
                </td>
              </tr>
            ) : (
              tplOrders.map((o) => (
                <tr key={o.id}>
                  <td className="py-2.5 px-4 text-[11px]">
                    {o.paymentReference}
                    <span className="block text-[10px] text-[#77DDF7]">TX: {o.transactionId}</span>
                  </td>
                  <td className="py-2.5 px-3 font-sans">{o.userEmail || `User #${o.userId}`}</td>
                  <td className="py-2.5 px-3 font-sans">
                    <span className="text-white">{o.templateName}</span>
                    <span
                      className={`block text-[10px] uppercase font-semibold ${
                        o.studio === 'caption' ? 'text-yellow-300' : 'text-[#8E9BB2]'
                      }`}
                    >
                      {o.studio === 'caption' ? 'Golden Caption' : o.studio} · {o.planTier}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-[11px]">
                    {o.paymentMethod}
                    {o.senderNumber && <span className="block text-[10px] text-[#8E9BB2]">{o.senderNumber}</span>}
                  </td>
                  <td className="py-2.5 px-3 tabular-nums text-emerald-300 font-bold">৳{o.amountBdt}</td>
                  <td className="py-2.5 px-3">
                    <span
                      className={
                        o.status === 'APPROVED'
                          ? 'text-emerald-400'
                          : o.status === 'PENDING'
                            ? 'text-amber-300'
                            : 'text-rose-400'
                      }
                    >
                      {o.status}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                    {o.status !== 'APPROVED' && (
                      <button
                        type="button"
                        onClick={() => void handleTemplateOrderReview(o.id, 'APPROVED')}
                        className="px-2.5 py-1 rounded bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 text-[10px] font-semibold hover:bg-emerald-500/35"
                      >
                        Approve
                      </button>
                    )}
                    {o.status === 'PENDING' && (
                      <button
                        type="button"
                        onClick={() => void handleTemplateOrderReview(o.id, 'REJECTED')}
                        className="px-2.5 py-1 rounded bg-rose-500/15 border border-rose-500/40 text-rose-200 text-[10px] font-semibold hover:bg-rose-500/30"
                      >
                        Reject
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ---------------- ANNOUNCEMENTS / NOTIFICATIONS TAB ----------------
export const AdminNotificationsTab: React.FC<{ plans: SubscriptionPlan[] }> = ({ plans }) => {
  const [scope, setScope] = useState<'ALL' | 'PLAN' | 'USER'>('ALL');
  const [targetPlanCode, setTargetPlanCode] = useState('PRO');
  const [userId, setUserId] = useState('');
  const [category, setCategory] = useState<'ANNOUNCEMENT' | 'PLAN' | 'LICENSE' | 'SECURITY' | 'SYSTEM'>('ANNOUNCEMENT');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setFeedback(null);
    try {
      await apiClient.sendAdminNotification({
        scope,
        targetPlanCode: scope === 'PLAN' ? targetPlanCode : undefined,
        userId: scope === 'USER' && userId ? Number(userId) : undefined,
        category,
        title: title.trim(),
        message: message.trim(),
      });
      setTitle('');
      setMessage('');
      setFeedback({ ok: true, text: 'Notification published successfully.' });
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Failed to send notification.' });
    } finally {
      setSending(false);
    }
  };

  return (
    <form
      onSubmit={handleSend}
      className="max-w-2xl p-6 rounded-xl bg-[#0C1220] border border-white/10 space-y-4 text-xs"
    >
      <h2 className="text-base font-semibold">Publish Announcement or Notification</h2>

      {feedback && (
        <div
          className={`p-3 rounded-lg border ${
            feedback.ok
              ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-[#8E9BB2] mb-1">Audience Scope</label>
          <select
            value={scope}
            onChange={(e) => setScope(e.target.value as 'ALL' | 'PLAN' | 'USER')}
            className="w-full px-3 py-2 rounded-lg bg-[#070911] border border-white/15"
          >
            <option value="ALL">All Users (Global)</option>
            <option value="PLAN">Specific Plan</option>
            <option value="USER">Specific User ID</option>
          </select>
        </div>

        {scope === 'PLAN' && (
          <div>
            <label className="block text-[#8E9BB2] mb-1">Plan Code</label>
            <select
              value={targetPlanCode}
              onChange={(e) => setTargetPlanCode(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#070911] border border-white/15"
            >
              {plans.map((p) => (
                <option key={p.id} value={p.code}>
                  {p.name} ({p.code})
                </option>
              ))}
            </select>
          </div>
        )}

        {scope === 'USER' && (
          <div>
            <label className="block text-[#8E9BB2] mb-1">Numeric User ID</label>
            <input
              type="number"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              required
              className="w-full px-3 py-2 rounded-lg bg-[#070911] border border-white/15 font-mono"
            />
          </div>
        )}

        <div>
          <label className="block text-[#8E9BB2] mb-1">Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as typeof category)}
            className="w-full px-3 py-2 rounded-lg bg-[#070911] border border-white/15"
          >
            <option value="ANNOUNCEMENT">ANNOUNCEMENT</option>
            <option value="PLAN">PLAN</option>
            <option value="LICENSE">LICENSE</option>
            <option value="SECURITY">SECURITY</option>
            <option value="SYSTEM">SYSTEM</option>
          </select>
        </div>
      </div>

      <div>
        <label className="block text-[#8E9BB2] mb-1">Title</label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          placeholder="FAIZA Pro Lifetime Release"
          className="w-full px-3 py-2 rounded-lg bg-[#070911] border border-white/15"
        />
      </div>

      <div>
        <label className="block text-[#8E9BB2] mb-1">Message</label>
        <textarea
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          required
          placeholder="Write announcement details..."
          className="w-full px-3 py-2 rounded-lg bg-[#070911] border border-white/15"
        />
      </div>

      <button
        type="submit"
        disabled={sending}
        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911] disabled:opacity-50"
      >
        <Send className="w-3.5 h-3.5" />
        {sending ? 'Sending...' : 'Publish Notification'}
      </button>
    </form>
  );
};

// ---------------- IMMUTABLE AUDIT LOGS TAB ----------------
export const AdminLogsTab: React.FC = () => {
  const [rows, setRows] = useState<Awaited<ReturnType<typeof apiClient.listAdminLogs>>>([]);
  const [actionFilter, setActionFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.listAdminLogs(actionFilter);
      setRows(res);
    } finally {
      setLoading(false);
    }
  }, [actionFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#0C1220] border border-slate-300 dark:border-white/10 text-slate-900 dark:text-[#EAF0FA] text-xs font-mono"
        >
          <option value="ALL">All Actions</option>
          <option value="CODE_GENERATED">CODE_GENERATED</option>
          <option value="CODE_DISABLED">CODE_DISABLED</option>
          <option value="CODE_ENABLED">CODE_ENABLED</option>
          <option value="CODE_DELETED">CODE_DELETED</option>
          <option value="LICENSE_GRANTED">LICENSE_GRANTED</option>
          <option value="LICENSE_REVOKED">LICENSE_REVOKED</option>
          <option value="LICENSE_RESTORED">LICENSE_RESTORED</option>
          <option value="DEVICE_RESET">DEVICE_RESET</option>
          <option value="USER_SUSPENDED">USER_SUSPENDED</option>
          <option value="USER_BANNED">USER_BANNED</option>
          <option value="USER_RESTORED">USER_RESTORED</option>
          <option value="ADMIN_ROLE_CHANGED">ADMIN_ROLE_CHANGED</option>
          <option value="FORCE_LOGOUT">FORCE_LOGOUT</option>
          <option value="NOTIFICATION_SENT">NOTIFICATION_SENT</option>
          <option value="PAYMENT_STATUS_CHANGED">PAYMENT_STATUS_CHANGED</option>
          <option value="PAYMENT_LICENSE_ACTIVATED">PAYMENT_LICENSE_ACTIVATED</option>
          <option value="PAYMENT_METHOD_CREATED">PAYMENT_METHOD_CREATED</option>
          <option value="PAYMENT_METHOD_UPDATED">PAYMENT_METHOD_UPDATED</option>
          <option value="PAYMENT_METHOD_DELETED">PAYMENT_METHOD_DELETED</option>
          <option value="API_KEY_ADDED">API_KEY_ADDED</option>
          <option value="API_KEY_UPDATED">API_KEY_UPDATED</option>
          <option value="API_KEY_TESTED">API_KEY_TESTED</option>
          <option value="API_KEY_DELETED">API_KEY_DELETED</option>
          <option value="API_KEY_CONTROLS_UPDATED">API_KEY_CONTROLS_UPDATED</option>
          <option value="API_KEYS_REORDERED">API_KEYS_REORDERED</option>
          <option value="AI_MODEL_CONFIG_UPDATED">AI_MODEL_CONFIG_UPDATED</option>
          <option value="FEATURE_FLAGS_UPDATED">FEATURE_FLAGS_UPDATED</option>
          <option value="ANNOUNCEMENT_CREATED">ANNOUNCEMENT_CREATED</option>
          <option value="ANNOUNCEMENT_PUBLISHED">ANNOUNCEMENT_PUBLISHED</option>
          <option value="FOUNDER_PROFILE_UPDATED">FOUNDER_PROFILE_UPDATED</option>
          <option value="PLAN_CREATED">PLAN_CREATED</option>
          <option value="PLAN_UPDATED">PLAN_UPDATED</option>
          <option value="PLAN_REMOVED">PLAN_REMOVED</option>
          <option value="PLAN_DELETED">PLAN_DELETED</option>
        </select>
        <span className="font-mono text-[11px] text-[#8E9BB2]">{rows.length} immutable entries</span>
      </div>

      <div className="rounded-xl border border-white/10 bg-[#0C1220] overflow-x-auto">
        <table className="w-full text-left text-xs font-mono">
          <thead>
            <tr className="border-b border-white/10 text-[#8E9BB2] text-[11px]">
              <th className="py-3 px-4">Timestamp</th>
              <th className="py-3 px-3">Action</th>
              <th className="py-3 px-3">Admin</th>
              <th className="py-3 px-3">Target User</th>
              <th className="py-3 px-4">Details / IP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {loading ? (
              <tr>
                <td colSpan={5} className="py-6 text-center text-[#8E9BB2]">
                  Loading audit logs...
                </td>
              </tr>
            ) : (
              rows.map((l) => (
                <tr key={l.id}>
                  <td className="py-2.5 px-4 text-[11px]">{new Date(l.createdAt).toLocaleString()}</td>
                  <td className="py-2.5 px-3 text-[#B78CFF]">{l.action}</td>
                  <td className="py-2.5 px-3 text-[11px]">{l.adminEmail}</td>
                  <td className="py-2.5 px-3">{l.targetUserId ? `#${l.targetUserId}` : '—'}</td>
                  <td className="py-2.5 px-4 text-[11px] text-[#8E9BB2] max-w-md truncate">
                    {l.ipAddress || '—'} · {JSON.stringify(l.details || {})}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
