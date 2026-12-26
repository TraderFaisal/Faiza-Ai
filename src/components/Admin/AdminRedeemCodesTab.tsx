import React, { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  Check,
  Copy,
  Download,
  KeyRound,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { apiClient } from '../../services/apiClient.ts';
import type { SubscriptionPlan } from '../../types/faiza.ts';

type RedeemCodesResponse = Awaited<ReturnType<typeof apiClient.listAdminRedeemCodes>>;
type SubTab =
  | 'overview'
  | 'generate'
  | 'ALL'
  | 'AVAILABLE'
  | 'REDEEMED'
  | 'DISABLED'
  | 'EXPIRED'
  | 'REVOKED'
  | 'history';

function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>
) {
  const esc = (v: string | number | null | undefined) => {
    const s = String(v ?? '').replace(/"/g, '""');
    return `"${s}"`;
  };
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const AdminRedeemCodesTab: React.FC<{
  plans: SubscriptionPlan[];
  codeStats?: {
    total_codes: number;
    available_codes: number;
    redeemed_codes: number;
    disabled_codes: number;
    expired_codes: number;
    revoked_codes: number;
  };
  onChanged?: () => void;
}> = ({ plans, codeStats, onChanged }) => {
  const [subTab, setSubTab] = useState<SubTab>('generate');
  const [data, setData] = useState<RedeemCodesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [planFilter, setPlanFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const defaultPlan = plans.find((p) => p.code === 'PLUS') || plans[0];
  const [genPlanId, setGenPlanId] = useState(() => defaultPlan?.id || '');
  const [genQuantity, setGenQuantity] = useState(10);
  const [genPrefix, setGenPrefix] = useState('FAIZA');
  const [genLifetime, setGenLifetime] = useState(true);
  const [genExpiresAt, setGenExpiresAt] = useState('');
  const [genDeadline, setGenDeadline] = useState('');
  const [genAssignedEmail, setGenAssignedEmail] = useState('');
  const [genNotes, setGenNotes] = useState('');
  const [customCodesText, setCustomCodesText] = useState('');
  const [useCustomCodes, setUseCustomCodes] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generatedReveal, setGeneratedReveal] = useState<
    Array<{ id: string; code: string; codeMasked: string; planCode: string }>
  >([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if ((!genPlanId || !plans.some((p) => p.id === genPlanId)) && plans.length > 0) {
      const preferred = plans.find((p) => p.code === 'PLUS') || plans[0];
      setGenPlanId(preferred.id);
    }
  }, [genPlanId, plans]);

  const loadCodes = useCallback(async () => {
    setLoading(true);
    try {
      const statusParam =
        subTab === 'ALL' ||
        subTab === 'AVAILABLE' ||
        subTab === 'REDEEMED' ||
        subTab === 'DISABLED' ||
        subTab === 'EXPIRED' ||
        subTab === 'REVOKED'
          ? subTab
          : 'ALL';
      const res = await apiClient.listAdminRedeemCodes({
        status: statusParam,
        planId: planFilter,
        q: query,
        page,
        limit: 25,
      });
      setData(res);
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to load redeem codes.',
      });
    } finally {
      setLoading(false);
    }
  }, [page, planFilter, query, subTab]);

  useEffect(() => {
    void loadCodes();
  }, [loadCodes]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!genPlanId) {
      setFeedback({ ok: false, text: 'Please select a target plan first.' });
      return;
    }

    const parsedCustomCodes = useCustomCodes
      ? customCodesText
          .split(/[\n,;]+/)
          .map((c) => c.trim())
          .filter(Boolean)
      : undefined;

    if (useCustomCodes && (!parsedCustomCodes || parsedCustomCodes.length === 0)) {
      setFeedback({
        ok: false,
        text: 'Enter at least one custom redeem code (minimum 8 characters each), or uncheck custom codes.',
      });
      return;
    }

    setGenerating(true);
    setFeedback(null);
    try {
      const res = await apiClient.generateRedeemCodes({
        planId: genPlanId,
        quantity: parsedCustomCodes ? parsedCustomCodes.length : genQuantity,
        prefix: genPrefix.trim() || 'FAIZA',
        isLifetime: genLifetime,
        expiresAt: genExpiresAt ? new Date(genExpiresAt).toISOString() : null,
        activationDeadline: genDeadline ? new Date(genDeadline).toISOString() : null,
        assignedEmail: genAssignedEmail.trim() || null,
        useCustomCodes,
        customCodes: parsedCustomCodes,
        notes: genNotes.trim() || undefined,
      });

      setGeneratedReveal(
        res.codes.map((c) => ({
          id: c.id,
          code: c.code,
          codeMasked: c.codeMasked || c.masked || c.code,
          planCode: c.planCode,
        }))
      );
      setFeedback({
        ok: true,
        text: `Generated ${res.count} secure single-use code(s). Copy or export CSV now — plaintext codes are never stored on the server.`,
      });
      if (useCustomCodes) setCustomCodesText('');
      await loadCodes();
      onChanged?.();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Generation failed.' });
    } finally {
      setGenerating(false);
    }
  };

  const handleCopyText = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCodeStatus = async (id: string, status: 'AVAILABLE' | 'DISABLED' | 'REVOKED') => {
    try {
      await apiClient.updateRedeemCodeStatus(id, status);
      setFeedback({ ok: true, text: `Redeem code marked ${status}.` });
      await loadCodes();
      onChanged?.();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Status update failed.' });
    }
  };

  const handleDeleteCode = async (id: string) => {
    try {
      await apiClient.deleteRedeemCode(id);
      setFeedback({ ok: true, text: 'Unused redeem code deleted.' });
      await loadCodes();
      onChanged?.();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : 'Delete failed.' });
    }
  };

  const totalPages = Math.max(1, Math.ceil((data?.total || 0) / 25));

  return (
    <div className="space-y-5">
      {/* Sub-navigation tabs (scrollable & swipeable on mobile/tablet) */}
      <div
        className="flex items-center gap-1.5 overflow-x-auto overflow-y-hidden no-scrollbar scroll-smooth snap-x touch-pan-x overscroll-x-contain border-b border-slate-200 dark:border-white/10 pb-2.5"
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        {(
          [
            ['overview', 'Overview'],
            ['generate', 'Generate Codes'],
            ['ALL', 'All Codes'],
            ['AVAILABLE', 'Available'],
            ['REDEEMED', 'Redeemed'],
            ['DISABLED', 'Disabled'],
            ['EXPIRED', 'Expired'],
            ['REVOKED', 'Revoked'],
            ['history', 'Activation History'],
          ] as Array<[SubTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setSubTab(id);
              setPage(1);
            }}
            className={`shrink-0 snap-start px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
              subTab === id
                ? 'bg-slate-900 dark:bg-[#17112A] border border-[#77DDF7]/60 text-[#77DDF7]'
                : 'text-slate-600 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-white border border-transparent'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-lg border text-xs ${
            feedback.ok
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* OVERVIEW */}
      {subTab === 'overview' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {[
            ['Total', codeStats?.total_codes ?? data?.total ?? 0, 'text-slate-900 dark:text-white'],
            ['Available', codeStats?.available_codes ?? 0, 'text-sky-600 dark:text-[#77DDF7]'],
            ['Redeemed', codeStats?.redeemed_codes ?? 0, 'text-emerald-600 dark:text-emerald-400'],
            ['Disabled', codeStats?.disabled_codes ?? 0, 'text-amber-600 dark:text-amber-300'],
            ['Expired', codeStats?.expired_codes ?? 0, 'text-slate-500 dark:text-slate-400'],
            ['Revoked', codeStats?.revoked_codes ?? 0, 'text-rose-600 dark:text-rose-400'],
          ].map(([label, val, cls]) => (
            <div
              key={String(label)}
              className="p-4 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10"
            >
              <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">{label}</p>
              <p className={`mt-1 text-2xl font-mono font-semibold tabular-nums ${cls}`}>{val}</p>
            </div>
          ))}
        </div>
      )}

      {/* GENERATOR */}
      {subTab === 'generate' && (
        <div className="space-y-5">
          <form
            onSubmit={handleGenerate}
            className="p-5 sm:p-6 rounded-xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-4 text-xs"
          >
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#B78CFF]" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-[#EAF0FA]">
                Generate Single or Bulk Redeem Codes
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-slate-600 dark:text-[#8E9BB2] mb-1">Target Plan</label>
                <select
                  value={genPlanId}
                  onChange={(e) => setGenPlanId(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#070911] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-[#EAF0FA]"
                >
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-600 dark:text-[#8E9BB2] mb-1">Prefix</label>
                <input
                  type="text"
                  value={genPrefix}
                  onChange={(e) => setGenPrefix(e.target.value.toUpperCase())}
                  maxLength={10}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#070911] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-[#EAF0FA] font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-600 dark:text-[#8E9BB2] mb-1">
                  Assign to Email (optional)
                </label>
                <input
                  type="email"
                  value={genAssignedEmail}
                  onChange={(e) => setGenAssignedEmail(e.target.value)}
                  placeholder="Restrict code to specific user email"
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#070911] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-[#EAF0FA]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-slate-700 dark:text-[#CBD5EA]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useCustomCodes}
                  onChange={(e) => setUseCustomCodes(e.target.checked)}
                />
                Use custom codes instead of CSPRNG bulk generation
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={genLifetime}
                  onChange={(e) => setGenLifetime(e.target.checked)}
                />
                Grant Lifetime License
              </label>
            </div>

            {useCustomCodes ? (
              <div>
                <label className="block text-slate-600 dark:text-[#8E9BB2] mb-1">
                  Custom Codes (one per line or comma-separated, min 8 characters each)
                </label>
                <textarea
                  rows={3}
                  value={customCodesText}
                  onChange={(e) => setCustomCodesText(e.target.value)}
                  placeholder="FAIZA-VIP-2026-ALPHA"
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#070911] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-[#EAF0FA] font-mono"
                />
              </div>
            ) : (
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label className="block text-slate-600 dark:text-[#8E9BB2] mb-1">
                    Quantity Preset
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {[1, 10, 50, 100, 500].map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setGenQuantity(q)}
                        className={`px-3 py-1.5 rounded-lg font-mono border ${
                          genQuantity === q
                            ? 'border-[#77DDF7] bg-slate-900 dark:bg-[#17112A] text-[#77DDF7]'
                            : 'border-slate-300 dark:border-white/15 text-slate-600 dark:text-[#8E9BB2]'
                        }`}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="w-28">
                  <label className="block text-slate-600 dark:text-[#8E9BB2] mb-1">Custom Qty</label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={genQuantity}
                    onChange={(e) =>
                      setGenQuantity(Math.min(500, Math.max(1, Number(e.target.value) || 1)))
                    }
                    className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-[#070911] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-[#EAF0FA] font-mono"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-slate-600 dark:text-[#8E9BB2] mb-1">
                  Code Expiration Date (optional)
                </label>
                <input
                  type="datetime-local"
                  value={genExpiresAt}
                  onChange={(e) => setGenExpiresAt(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#070911] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-[#EAF0FA] font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-600 dark:text-[#8E9BB2] mb-1">
                  Activation Deadline (optional)
                </label>
                <input
                  type="datetime-local"
                  value={genDeadline}
                  onChange={(e) => setGenDeadline(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#070911] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-[#EAF0FA] font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-600 dark:text-[#8E9BB2] mb-1">
                  Notes / Campaign Batch
                </label>
                <input
                  type="text"
                  value={genNotes}
                  onChange={(e) => setGenNotes(e.target.value)}
                  placeholder="Launch partner batch #1"
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#070911] border border-slate-300 dark:border-white/15 text-slate-900 dark:text-[#EAF0FA]"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={generating || plans.length === 0}
                className="px-5 py-2.5 rounded-lg font-semibold bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911] disabled:opacity-50"
              >
                {generating ? 'Generating...' : 'Generate Secure Codes'}
              </button>
            </div>
          </form>

          {/* One-Time Plaintext Code Export Box */}
          {generatedReveal.length > 0 && (
            <div className="p-5 rounded-xl bg-slate-900 dark:bg-[#0C1220] text-[#EAF0FA] border border-[#77DDF7]/40 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-[#77DDF7]">
                    Generated Plaintext Codes ({generatedReveal.length})
                  </h4>
                  <p className="text-[11px] text-[#8E9BB2]">
                    Save or export these now. Only HMAC hashes and masked previews are retained on the server.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyText(
                        generatedReveal.map((c) => c.code).join('\n'),
                        'ALL_GENERATED'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 text-xs hover:border-[#77DDF7]"
                  >
                    {copiedId === 'ALL_GENERATED' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    Copy All
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadCsv(
                        `faiza-redeem-codes-${Date.now()}.csv`,
                        ['Code', 'Masked', 'Plan'],
                        generatedReveal.map((c) => [c.code, c.codeMasked, c.planCode])
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#77DDF7]/45 text-xs text-[#77DDF7]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export CSV
                  </button>
                </div>
              </div>

              <div className="max-h-64 overflow-y-auto divide-y divide-white/10 rounded-lg bg-[#070911] border border-white/10 px-3">
                {generatedReveal.map((c) => (
                  <div
                    key={c.id}
                    className="py-2 flex items-center justify-between gap-3 font-mono text-xs"
                  >
                    <span>
                      {c.code}{' '}
                      <span className="text-[10px] text-[#8E9BB2] ml-2">[{c.planCode}]</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyText(c.code, c.id)}
                      className="text-[#77DDF7] hover:underline inline-flex items-center gap-1"
                    >
                      {copiedId === c.id ? (
                        <Check className="w-3 h-3" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      {copiedId === c.id ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* CODES TABLE */}
      {(subTab === 'ALL' ||
        subTab === 'AVAILABLE' ||
        subTab === 'REDEEMED' ||
        subTab === 'DISABLED' ||
        subTab === 'EXPIRED' ||
        subTab === 'REVOKED') && (
        <div className="space-y-4">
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
                placeholder="Search full code, masked code, license ID, email, or notes..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-white dark:bg-[#0C1220] border border-slate-300 dark:border-white/10 text-xs text-slate-900 dark:text-[#EAF0FA]"
              />
            </div>

            <select
              value={planFilter}
              onChange={(e) => {
                setPlanFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-lg bg-white dark:bg-[#0C1220] border border-slate-300 dark:border-white/10 text-xs text-slate-900 dark:text-[#EAF0FA]"
            >
              <option value="ALL">All Plans</option>
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.code})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() =>
                downloadCsv(
                  `faiza-codes-inventory-${subTab.toLowerCase()}.csv`,
                  [
                    'Masked Code',
                    'Plan',
                    'Lifetime',
                    'Status',
                    'Assigned Email',
                    'Redeemed By',
                    'Redeemed At',
                    'Bound Device',
                    'License ID',
                    'Expires At',
                    'Created By',
                    'Created At',
                    'Notes',
                  ],
                  (data?.codes || []).map((c) => [
                    c.code_masked,
                    c.plan_code,
                    c.is_lifetime === false ? 'Timed' : 'Lifetime',
                    c.status,
                    c.assigned_email,
                    c.redeemed_by_email,
                    c.redeemed_at,
                    c.device_name || c.bound_device_id,
                    c.license_number,
                    c.expires_at || c.activation_deadline,
                    c.created_by_email,
                    c.created_at,
                    c.notes,
                  ])
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 text-xs text-slate-700 dark:text-[#EAF0FA]"
            >
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C1220] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/10 text-slate-500 dark:text-[#8E9BB2] font-mono text-[11px]">
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-3">Plan</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Redeemed / Assigned</th>
                  <th className="py-3 px-3">Device / License</th>
                  <th className="py-3 px-3">Dates &amp; Admin</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-white/10 font-mono">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-500 dark:text-[#8E9BB2]">
                      Loading codes...
                    </td>
                  </tr>
                ) : (data?.codes || []).length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-500 dark:text-[#8E9BB2]">
                      No codes in this view.
                    </td>
                  </tr>
                ) : (
                  (data?.codes || []).map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                      <td className="py-2.5 px-4">
                        <div className="text-slate-900 dark:text-[#EAF0FA]">{c.code_masked}</div>
                        <div className="text-[10px] font-sans text-slate-500 dark:text-[#8E9BB2]">
                          {c.is_lifetime === false ? 'Timed' : 'Lifetime'}
                          {c.notes ? ` · ${c.notes}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-sky-600 dark:text-[#77DDF7]">{c.plan_code}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={
                            c.status === 'AVAILABLE'
                              ? 'text-sky-600 dark:text-[#77DDF7]'
                              : c.status === 'REDEEMED'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : c.status === 'DISABLED'
                                  ? 'text-amber-600 dark:text-amber-300'
                                  : 'text-rose-600 dark:text-rose-400'
                          }
                        >
                          {c.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-[11px] font-sans">
                        <div className="text-slate-800 dark:text-[#EAF0FA]">
                          {c.redeemed_by_email || c.assigned_email || 'Any user'}
                        </div>
                        {c.redeemed_at && (
                          <div className="text-[10px] font-mono text-slate-500 dark:text-[#8E9BB2]">
                            Redeemed {new Date(c.redeemed_at).toLocaleDateString()}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-[11px]">
                        <div className="text-slate-700 dark:text-[#CBD5EA]">
                          {c.device_name || c.bound_device_id || 'Unbound'}
                        </div>
                        {c.license_number && (
                          <div className="text-[10px] text-[#77DDF7]">{c.license_number}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-[10px] text-slate-500 dark:text-[#8E9BB2]">
                        <div>Created {new Date(c.created_at).toLocaleDateString()}</div>
                        {(c.expires_at || c.activation_deadline) && (
                          <div>
                            Exp {new Date(c.expires_at || c.activation_deadline!).toLocaleDateString()}
                          </div>
                        )}
                        {c.created_by_email && (
                          <div className="font-sans truncate max-w-[140px]">
                            By {c.created_by_email}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {c.status === 'AVAILABLE' && (
                            <button
                              type="button"
                              onClick={() => void handleCodeStatus(c.id, 'DISABLED')}
                              title="Disable unused code"
                              className="p-1.5 rounded border border-slate-300 dark:border-white/15 text-amber-500 dark:text-amber-300 hover:bg-amber-500/10"
                            >
                              <Ban className="w-3 h-3" />
                            </button>
                          )}
                          {c.status === 'DISABLED' && (
                            <button
                              type="button"
                              onClick={() => void handleCodeStatus(c.id, 'AVAILABLE')}
                              title="Re-enable code"
                              className="p-1.5 rounded border border-slate-300 dark:border-white/15 text-sky-600 dark:text-[#77DDF7] hover:bg-sky-500/10"
                            >
                              <RotateCcw className="w-3 h-3" />
                            </button>
                          )}
                          {c.status === 'REDEEMED' && (
                            <button
                              type="button"
                              onClick={() => void handleCodeStatus(c.id, 'REVOKED')}
                              className="px-2 py-1 rounded border border-rose-500/40 text-[10px] text-rose-500 dark:text-rose-300"
                            >
                              Revoke
                            </button>
                          )}
                          {c.status !== 'REDEEMED' && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteCode(c.id)}
                              title="Delete unused code"
                              className="p-1.5 rounded border border-rose-500/30 text-rose-500 dark:text-rose-400 hover:bg-rose-500/10"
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

          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#8E9BB2] font-mono">
            <span>
              Total: {data?.total || 0} · Page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1 rounded border border-slate-300 dark:border-white/15 disabled:opacity-40"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1 rounded border border-slate-300 dark:border-white/15 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ACTIVATION HISTORY */}
      {subTab === 'history' && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                downloadCsv(
                  `faiza-activation-history-${Date.now()}.csv`,
                  ['Code', 'Plan', 'User', 'License', 'Device', 'IP', 'Status', 'Timestamp'],
                  (data?.activationHistory || []).map((h) => [
                    h.codeMasked,
                    h.planCode,
                    h.userEmail,
                    h.licenseNumber,
                    h.deviceName || h.deviceId,
                    h.ipAddress,
                    h.status,
                    h.createdAt,
                  ])
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 text-xs"
            >
              <Download className="w-3.5 h-3.5" />
              Export History CSV
            </button>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C1220] overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead>
                <tr className="border-b border-slate-200 dark:border-white/10 text-slate-500 dark:text-[#8E9BB2] text-[11px]">
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-3">User</th>
                  <th className="py-3 px-3">License ID</th>
                  <th className="py-3 px-3">Device</th>
                  <th className="py-3 px-3">IP</th>
                  <th className="py-3 px-4">Activated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                {(data?.activationHistory || []).map((h) => (
                  <tr key={h.id}>
                    <td className="py-2.5 px-4">{h.codeMasked}</td>
                    <td className="py-2.5 px-3 font-sans">{h.userEmail}</td>
                    <td className="py-2.5 px-3 text-sky-600 dark:text-[#77DDF7]">
                      {h.licenseNumber || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-[11px]">
                      {h.deviceName || h.deviceId || '—'} ({h.devicePlatform || 'Web'})
                    </td>
                    <td className="py-2.5 px-3 text-[11px]">{h.ipAddress || '—'}</td>
                    <td className="py-2.5 px-4 text-[11px]">
                      {new Date(h.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
