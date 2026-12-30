import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Send,
  ShoppingBag,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { apiClient } from '../../services/apiClient.ts';
import type { PaymentMethodInfo } from '../../types/faiza.ts';
import { STUDIO_PLAN_CATALOG, formatPlanPriceBdt } from '../../services/licensing/planAccess.ts';
import type { TemplatePricingInfo } from '../../services/creativeCatalog/templatePricing.ts';
import { GoldCrownSvg, GoldDiamondSvg, GoldTierBadge } from './GoldTierBadge.tsx';
import { submitSingleTemplateOrder } from '../../services/creativeCatalog/templatePurchaseClient.ts';

interface TemplateUnlockModalProps {
  open: boolean;
  onClose: () => void;
  onOpenBilling: () => void;
  templateName: string;
  pricing: TemplatePricingInfo | null;
  currentPlanCode?: string;
  isPending?: boolean;
  isOwned?: boolean;
  onOrderSubmitted?: (studio: 'poster' | 'news' | 'caption', templateId: string) => void;
}

const QUICK_PLANS = STUDIO_PLAN_CATALOG.filter((p) =>
  ['PASS_1D', 'PASS_7D', 'PASS_15D', 'PLAN_30D'].includes(p.code)
);

const DEFAULT_FALLBACK_METHODS: Array<{ code: string; label: string; accountType: string; accentColor: string }> = [
  { code: 'BKASH', label: 'bKash', accountType: 'Send Money', accentColor: '#E2136E' },
  { code: 'NAGAD', label: 'Nagad', accountType: 'Send Money', accentColor: '#F7941D' },
  { code: 'ROCKET', label: 'Rocket', accountType: 'Send Money', accentColor: '#8C3494' },
];

export const TemplateUnlockModal: React.FC<TemplateUnlockModalProps> = ({
  open,
  onClose,
  onOpenBilling,
  templateName,
  pricing,
  currentPlanCode = 'FREE',
  isPending = false,
  isOwned = false,
  onOrderSubmitted,
}) => {
  const [tab, setTab] = useState<'single' | 'plan'>('single');
  const [methods, setMethods] = useState<PaymentMethodInfo[]>([]);
  const [selectedCode, setSelectedCode] = useState('BKASH');
  const [senderNumber, setSenderNumber] = useState('');
  const [trxId, setTrxId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [orderRef, setOrderRef] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTab('single');
    setError(null);
    setSuccessMsg(null);
    setOrderRef(null);
    setTrxId('');
    let active = true;
    void apiClient
      .listPublicPaymentMethods()
      .then((list) => {
        if (!active || !Array.isArray(list)) return;
        const activeList = list.filter((m) => m.isActive);
        setMethods(activeList);
        if (activeList.length > 0) {
          setSelectedCode(activeList[0].code.toUpperCase());
        }
      })
      .catch(() => {
        // user can still pick fallback method labels if unauthenticated/offline
      });
    return () => {
      active = false;
    };
  }, [open, pricing?.templateId]);

  if (!open || !pricing) return null;

  const activeMethod = methods.find((m) => m.code.toUpperCase() === selectedCode.toUpperCase()) || null;
  const selectableMethods =
    methods.length > 0
      ? methods.map((m) => ({
          code: m.code.toUpperCase(),
          label: m.label,
          accountType: m.accountType,
          accentColor: m.accentColor || '#22D3EE',
        }))
      : DEFAULT_FALLBACK_METHODS;

  const handleCopy = (val: string, key: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 1800);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    if (trxId.trim().length < 4) {
      setError('Please enter a valid Transaction ID (TrxID) from your payment SMS.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await submitSingleTemplateOrder({
        studio: pricing.studio,
        templateId: pricing.templateId,
        templateName,
        paymentMethod: selectedCode,
        senderNumber: senderNumber.trim(),
        transactionId: trxId.trim(),
      });
      setSuccessMsg(res.message);
      setOrderRef(res.purchase.paymentReference);
      onOrderSubmitted?.(pricing.studio, pricing.templateId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit payment order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[130] flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Unlock ${templateName}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-amber-300/45 bg-[linear-gradient(180deg,#11100b_0%,#090d16_24%)] p-4 sm:p-6 shadow-[0_24px_70px_rgba(0,0,0,0.85),0_0_40px_rgba(245,185,22,0.16)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[radial-gradient(circle_at_30%_25%,rgba(253,224,71,0.34),rgba(180,115,6,0.2)_65%,rgba(15,12,6,0.9))] border border-amber-300/55 shadow-[0_0_20px_rgba(245,185,22,0.32)]">
              {pricing.isPro ? (
                <GoldCrownSvg className="h-6 w-6 drop-shadow-[0_2px_6px_rgba(253,224,71,0.55)]" />
              ) : (
                <GoldDiamondSvg className="h-6 w-6 drop-shadow-[0_2px_6px_rgba(253,224,71,0.5)]" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <GoldTierBadge
                  variant={pricing.isPro ? 'pro' : 'paid'}
                  label={`${pricing.shortBadge} · ${pricing.tierLabel}`}
                  showPrice={false}
                  size="sm"
                />
                <span className="text-[10px] font-medium text-slate-400">
                  Plan: {currentPlanCode}
                </span>
              </div>
              <h2 className="mt-1 text-base sm:text-lg font-extrabold text-white truncate">
                {templateName}
              </h2>
              <p className="text-[11px] text-slate-400">
                {pricing.studio === 'poster'
                  ? 'Poster Studio'
                  : pricing.studio === 'caption'
                    ? 'Caption Writer Studio'
                    : 'News Card Studio'}{' '}
                · Single buy ৳{pricing.singlePriceBdt} lifetime
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close unlock modal"
            className="rounded-xl p-2 text-slate-400 hover:bg-white/10 hover:text-white shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] p-1">
          <button
            type="button"
            onClick={() => setTab('single')}
            className={`h-9 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
              tab === 'single'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            Buy Single (৳{pricing.singlePriceBdt})
          </button>
          <button
            type="button"
            onClick={() => setTab('plan')}
            className={`h-9 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
              tab === 'plan'
                ? 'bg-cyan-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Crown className="h-3.5 w-3.5" />
            Upgrade Plan
          </button>
        </div>

        {tab === 'single' ? (
          <div className="mt-4 space-y-3.5">
            {isOwned ? (
              <div className="rounded-2xl border border-emerald-400/35 bg-emerald-500/10 p-4 flex items-center gap-3 text-emerald-200 text-xs">
                <CheckCircle2 className="h-5 w-5 shrink-0" />
                <span>You already own this template permanently! Close this dialog to start editing.</span>
              </div>
            ) : successMsg || isPending ? (
              <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 p-4 space-y-2 text-xs text-amber-100">
                <div className="flex items-center gap-2 font-bold text-amber-300">
                  <Clock className="h-4 w-4 shrink-0" />
                  Pending Manual Verification
                </div>
                <p className="leading-relaxed text-amber-100/90">
                  {successMsg ||
                    'You already submitted a payment order for this template. Once verified by admin, it unlocks permanently for your account.'}
                </p>
                {orderRef && (
                  <div className="inline-flex items-center gap-2 rounded-lg border border-amber-400/30 bg-black/30 px-2.5 py-1 font-mono text-[11px]">
                    <span>Ref: {orderRef}</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(orderRef, 'ref')}
                      className="text-amber-300 hover:text-white"
                      aria-label="Copy order reference"
                    >
                      {copiedKey === 'ref' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3">
                {/* Payment Method Picker */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Wallet className="h-3.5 w-3.5 text-emerald-400" />
                      Step 1: Send ৳{pricing.singlePriceBdt} manually
                    </span>
                    <span className="text-[10px] text-slate-400">One-time low cost</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectableMethods.map((m) => {
                      const active = selectedCode.toUpperCase() === m.code.toUpperCase();
                      return (
                        <button
                          key={m.code}
                          type="button"
                          onClick={() => setSelectedCode(m.code)}
                          className={`h-8 px-3 rounded-lg border text-[11px] font-bold transition-colors ${
                            active
                              ? 'border-emerald-400 bg-emerald-500/20 text-white'
                              : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25'
                          }`}
                        >
                          {m.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Account Details */}
                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 space-y-1.5">
                  {activeMethod ? (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-400">
                          {activeMethod.label} ({activeMethod.accountType})
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(activeMethod.accountValue, 'acct')}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/15 text-[10px] font-semibold text-emerald-300"
                        >
                          {copiedKey === 'acct' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                          {copiedKey === 'acct' ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                      <div className="font-mono text-sm font-bold text-white tracking-wide">
                        {activeMethod.accountValue}
                      </div>
                      {activeMethod.instructions && (
                        <p className="text-[10px] text-slate-400 leading-relaxed">
                          {activeMethod.instructions}
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      Send <strong className="text-emerald-300">৳{pricing.singlePriceBdt}</strong> via {selectedCode} using the payment account listed on the Billing page, then enter your Transaction ID below for verification.
                    </p>
                  )}
                </div>

                {/* Manual TrxID Inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-300">Sender Number (optional)</span>
                    <input
                      type="text"
                      value={senderNumber}
                      onChange={(e) => setSenderNumber(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      className="w-full h-9 px-3 rounded-lg bg-[#0d1322] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-300">Transaction ID (TrxID) *</span>
                    <input
                      type="text"
                      required
                      value={trxId}
                      onChange={(e) => setTrxId(e.target.value)}
                      placeholder="e.g. BL74K92XQ"
                      className="w-full h-9 px-3 rounded-lg bg-[#0d1322] border border-white/15 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
                    />
                  </label>
                </div>

                {error && (
                  <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200">
                    {error}
                  </div>
                )}

                <p className="text-[10px] text-slate-400 leading-relaxed">
                  Manual verification keeps prices low (৳5–৳29). Your{' '}
                  {pricing.studio === 'caption' ? 'premium caption' : 'template'} unlocks permanently as soon as admin confirms the TrxID.
                </p>

                <button
                  type="submit"
                  disabled={submitting}
                  className="faiza-gold-cta w-full h-11 rounded-xl text-sm font-black flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <Send className="h-4 w-4" />
                  {submitting
                    ? 'Submitting Order...'
                    : `Submit Manual Payment (৳${pricing.singlePriceBdt})`}
                </button>
              </form>
            )}
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <p className="text-xs text-slate-300">
              Need multiple templates, AI design plans, and HD watermark-free exports? Unlock whole tiers at once:
            </p>
            <div className="grid grid-cols-2 gap-2">
              {QUICK_PLANS.map((plan) => {
                const isRec = plan.code === pricing.planCode;
                return (
                  <button
                    key={plan.code}
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenBilling();
                    }}
                    className={`relative rounded-xl border p-3 text-left transition-all ${
                      isRec
                        ? 'border-amber-300/75 bg-amber-400/12 shadow-[0_0_18px_rgba(245,185,22,0.18)]'
                        : 'border-white/10 bg-white/[0.03] hover:border-amber-300/35'
                    }`}
                  >
                    {isRec && (
                      <span className="faiza-gold-badge faiza-gold-pro absolute -top-2.5 right-2 rounded-full px-2 py-0.5 text-[8px] font-black uppercase">
                        Includes This
                      </span>
                    )}
                    <div className="text-xs font-bold text-white">{plan.durationLabelBn}</div>
                    <div className="text-[10px] text-slate-400">{plan.durationLabel}</div>
                    <div className={`mt-1 text-sm font-black ${isRec ? 'text-amber-300' : 'text-cyan-300'}`}>
                      {formatPlanPriceBdt(plan.priceBdt, plan.priceCents)}
                    </div>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenBilling();
              }}
              className="w-full h-11 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 text-sm font-extrabold flex items-center justify-center gap-2 hover:brightness-110"
            >
              <Sparkles className="h-4 w-4" />
              View All Plans & Billing
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default TemplateUnlockModal;
