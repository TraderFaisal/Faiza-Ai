import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  CreditCard,
  KeyRound,
  Laptop,
  Mail,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { apiClient } from '../../services/apiClient.ts';
import {
  formatPlanPriceBdt,
  getPlanPresetByCode,
  getRemainingDaysLabel,
} from '../../services/licensing/planAccess.ts';
import type {
  LicenseRecord,
  NotificationItem,
  PaymentMethodInfo,
  PaymentRecord,
  SubscriptionPlan,
  UserEntitlement,
} from '../../types/faiza.ts';

function formatMoney(cents: number, currency = 'USD'): string {
  if (cents <= 0) return 'Free';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
}

function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString([], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getMethodNeonClasses(code: string): {
  card: string;
  badge: string;
  button: string;
  valueBox: string;
} {
  switch (code.toUpperCase()) {
    case 'BKASH':
      return {
        card: 'border-[#FF2E93]/60 bg-gradient-to-br from-[#1B0918] via-[#0D1021] to-[#0A0E1B] shadow-[0_0_30px_rgba(255,46,147,0.24)] hover:border-[#FF2E93]',
        badge: 'text-[#FF4FA3]',
        button: 'border-[#FF2E93]/60 bg-[#FF2E93]/15 text-[#FF85C0] hover:bg-[#FF2E93]/25',
        valueBox: 'border-[#FF2E93]/35 bg-[#120715]/90 text-[#FFD1E8]',
      };
    case 'NAGAD':
      return {
        card: 'border-[#FF7A18]/60 bg-gradient-to-br from-[#1F1007] via-[#0F1020] to-[#0A0E1B] shadow-[0_0_30px_rgba(255,122,24,0.24)] hover:border-[#FF7A18]',
        badge: 'text-[#FF9547]',
        button: 'border-[#FF7A18]/60 bg-[#FF7A18]/15 text-[#FFB37A] hover:bg-[#FF7A18]/25',
        valueBox: 'border-[#FF7A18]/35 bg-[#170C05]/90 text-[#FFE1C7]',
      };
    case 'BINANCE':
      return {
        card: 'border-[#FACC15]/60 bg-gradient-to-br from-[#1C1606] via-[#0F1122] to-[#0A0E1B] shadow-[0_0_30px_rgba(250,204,21,0.22)] hover:border-[#FACC15]',
        badge: 'text-[#FDE047]',
        button: 'border-[#FACC15]/60 bg-[#FACC15]/15 text-[#FEF08A] hover:bg-[#FACC15]/25',
        valueBox: 'border-[#FACC15]/35 bg-[#141004]/90 text-[#FEF9C3]',
      };
    case 'USDT_TRC20':
      return {
        card: 'border-[#00F5D4]/60 bg-gradient-to-br from-[#061D1C] via-[#0B1226] to-[#0A0E1B] shadow-[0_0_30px_rgba(0,245,212,0.24)] hover:border-[#00F5D4]',
        badge: 'text-[#2DFCE0]',
        button: 'border-[#00F5D4]/60 bg-[#00F5D4]/15 text-[#8CFCEB] hover:bg-[#00F5D4]/25',
        valueBox: 'border-[#00F5D4]/35 bg-[#041415]/90 text-[#CCFBF1]',
      };
    default:
      return {
        card: 'border-[#B78CFF]/60 bg-gradient-to-br from-[#170D28] via-[#0D1224] to-[#0A0E1B] shadow-[0_0_30px_rgba(183,140,255,0.24)] hover:border-[#B78CFF]',
        badge: 'text-[#C4A1FF]',
        button: 'border-[#B78CFF]/60 bg-[#B78CFF]/15 text-[#DFCDFF] hover:bg-[#B78CFF]/25',
        valueBox: 'border-[#B78CFF]/35 bg-[#10091E]/90 text-[#EDE9FE]',
      };
  }
}

export const BillingDashboard: React.FC = () => {
  const {
    publicPlans,
    entitlement: ctxEntitlement,
    accountBlocked,
    refreshEntitlement,
    markNotificationRead,
    markAllNotificationsRead,
  } = useFaiza();

  const [dashboard, setDashboard] = useState<{
    entitlement: UserEntitlement;
    licenses: LicenseRecord[];
    payments: PaymentRecord[];
    activations: Array<{
      id: string;
      planCode: string | null;
      planName: string | null;
      codeMasked: string | null;
      deviceId: string | null;
      deviceName: string | null;
      status: string;
      details: string | null;
      createdAt: string;
    }>;
    notifications: NotificationItem[];
  } | null>(null);

  const [plans, setPlans] = useState<SubscriptionPlan[]>(publicPlans);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Redeem code state
  const [redeemInput, setRedeemInput] = useState('');
  const [confirmRedeemOpen, setConfirmRedeemOpen] = useState(false);
  const [redeeming, setRedeeming] = useState(false);
  const [redeemResult, setRedeemResult] = useState<{ ok: boolean; text: string } | null>(null);

  // Checkout modal state
  const [checkoutPlan, setCheckoutPlan] = useState<SubscriptionPlan | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<string>('BKASH');
  const [gatewayTxId, setGatewayTxId] = useState('');
  const [submittingCheckout, setSubmittingCheckout] = useState(false);
  const [checkoutMessage, setCheckoutMessage] = useState<{
    ok: boolean;
    text: string;
    url?: string;
  } | null>(null);
  const [verifyingPaymentId, setVerifyingPaymentId] = useState<string | null>(null);
  const [planTab, setPlanTab] = useState<'ALL' | 'PASS' | 'SUBSCRIPTION' | 'LIFETIME'>('ALL');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [dashData, plansData, methodsData] = await Promise.all([
        apiClient.getLicenseDashboard(),
        apiClient.listPublicPlans(),
        apiClient.listPublicPaymentMethods().catch(() => [] as PaymentMethodInfo[]),
      ]);
      setDashboard(dashData);
      setPlans(plansData);
      setPaymentMethods(methodsData);
      if (methodsData.length > 0) {
        setPaymentMethod((prev) =>
          methodsData.some((m) => m.code === prev) ? prev : methodsData[0].code
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load payment & license dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const ent = dashboard?.entitlement || ctxEntitlement;
  const activeLic = ent?.activeLicense;

  const handleCopyValue = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(key);
      setTimeout(() => {
        setCopiedId((curr) => (curr === key ? null : curr));
      }, 2000);
    } catch {
      // Ignore clipboard denial
    }
  };

  const handlePasteCode = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) setRedeemInput(clip.trim().toUpperCase());
    } catch {
      // Clipboard API may require permission; ignore silently
    }
  };

  const handleValidateRedeem = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = redeemInput.trim().toUpperCase().replace(/\s+/g, '');
    if (cleaned.length < 6) {
      setRedeemResult({ ok: false, text: 'Please enter a valid redeem code (e.g. FAIZA-PLUS-XXXX-XXXX).' });
      return;
    }
    setRedeemResult(null);
    setConfirmRedeemOpen(true);
  };

  const handleConfirmRedeem = async () => {
    setConfirmRedeemOpen(false);
    setRedeeming(true);
    setRedeemResult(null);
    try {
      const res = await apiClient.redeemCode(redeemInput);
      setRedeemResult({ ok: true, text: res.message });
      setRedeemInput('');
      await Promise.all([loadDashboard(), refreshEntitlement()]);
    } catch (err) {
      setRedeemResult({
        ok: false,
        text: err instanceof Error ? err.message : 'Failed to redeem license code.',
      });
    } finally {
      setRedeeming(false);
    }
  };

  const openCheckoutWithMethod = (methodCode?: string, targetPlan?: SubscriptionPlan) => {
    const defaultPaidPlan =
      targetPlan ||
      plans.find((p) => p.code === 'PRO' && p.priceCents > 0) ||
      plans.find((p) => p.priceCents > 0) ||
      null;
    if (!defaultPaidPlan) return;
    setCheckoutPlan(defaultPaidPlan);
    if (methodCode) setPaymentMethod(methodCode);
    setCheckoutMessage(null);
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutPlan) return;
    setSubmittingCheckout(true);
    setCheckoutMessage(null);
    try {
      const res = await apiClient.createCheckout({
        planId: checkoutPlan.id,
        paymentMethod,
        gatewayTransactionId: gatewayTxId.trim() || undefined,
      });
      if (res.checkoutUrl) {
        setCheckoutMessage({
          ok: true,
          text: `${res.message} Reference: ${res.payment.paymentReference}`,
          url: res.checkoutUrl,
        });
      } else {
        setCheckoutMessage({ ok: true, text: res.message });
      }
      setGatewayTxId('');
      await loadDashboard();
    } catch (err) {
      setCheckoutMessage({
        ok: false,
        text: err instanceof Error ? err.message : 'Checkout submission failed.',
      });
    } finally {
      setSubmittingCheckout(false);
    }
  };

  const handleVerifyPayment = async (paymentId: string) => {
    setVerifyingPaymentId(paymentId);
    try {
      const res = await apiClient.verifyPayment(paymentId);
      if (res.verified) {
        await Promise.all([loadDashboard(), refreshEntitlement()]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment is still pending verification.');
    } finally {
      setVerifyingPaymentId(null);
    }
  };

  const msgLimit = ent?.limits.dailyMessages ?? 40;
  const msgUsed = ent?.dailyMessagesUsed ?? 0;
  const msgPct = msgLimit >= 99999 ? 8 : Math.min(100, Math.round((msgUsed / Math.max(1, msgLimit)) * 100));

  const memLimit = ent?.limits.maxMemories ?? 25;
  const memUsed = ent?.memoryCount ?? 0;
  const memPct = memLimit >= 99999 ? 8 : Math.min(100, Math.round((memUsed / Math.max(1, memLimit)) * 100));

  const boundDevice =
    ent?.registeredDevices.find((d) => d.deviceId === activeLic?.boundDeviceId) ||
    ent?.registeredDevices.find((d) => d.deviceId === ent?.currentDeviceId) ||
    ent?.registeredDevices[0];

  const unreadCount = (dashboard?.notifications || []).filter((n) => !n.isRead).length;
  const selectedMethodObj = paymentMethods.find((m) => m.code === paymentMethod) || null;
  const paidPlans = plans.filter((p) => p.priceCents > 0);

  return (
    <div className="flex-1 min-h-0 faiza-mobile-scroll pb-[max(5.5rem,env(safe-area-inset-bottom))] relative bg-[#050711] text-[#EAF0FA]">
      {/* Colorful Neon Ambient Glow Field */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden opacity-85"
      >
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-[#FF2E93]/18 blur-[120px]" />
        <div className="absolute top-1/4 right-0 w-[420px] h-[420px] rounded-full bg-[#00F5D4]/14 blur-[130px]" />
        <div className="absolute bottom-0 left-1/3 w-[440px] h-[360px] rounded-full bg-[#8B5CF6]/18 blur-[140px]" />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-8">
        {/* Neon Header Banner */}
        <div className="rounded-2xl p-6 sm:p-7 border border-[#77DDF7]/35 bg-gradient-to-r from-[#0C1225]/95 via-[#160D2B]/90 to-[#0B1726]/95 shadow-[0_0_40px_rgba(119,221,247,0.16)] flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight bg-gradient-to-r from-[#00F5D4] via-[#77DDF7] to-[#FF4FA3] bg-clip-text text-transparent">
              Plans, Passes &amp; License Studio
            </h1>
            <p className="text-sm text-[#B7C4DE] max-w-2xl">
              Choose flexible 1-day, 7-day, 15-day, 30-day, 2-month, 6-month, 1-year, or lifetime plans. Pay via bKash, Nagad, Binance Pay, USDT (TRC-20), or redeem a license key.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void Promise.all([loadDashboard(), refreshEntitlement()])}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border border-[#00F5D4]/50 bg-[#071820]/80 text-[#77DDF7] shadow-[0_0_18px_rgba(0,245,212,0.22)] hover:border-[#00F5D4] hover:text-white transition-all whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Status</span>
          </button>
        </div>

        {/* Account Suspension / Device Lock Alerts */}
        {accountBlocked && (
          <div className="p-4 rounded-xl border border-rose-500/60 bg-rose-950/50 shadow-[0_0_24px_rgba(244,63,94,0.22)] flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-rose-200">
                Account {accountBlocked.status === 'BANNED' ? 'Banned' : 'Suspended'}
              </p>
              <p className="text-xs text-rose-200/90 mt-1">{accountBlocked.message}</p>
            </div>
          </div>
        )}

        {ent && !ent.deviceAuthorized && ent.deviceMismatchMessage && (
          <div className="p-4 rounded-xl border border-amber-400/60 bg-amber-950/40 shadow-[0_0_24px_rgba(251,191,36,0.2)] flex items-start gap-3">
            <Laptop className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-200">Device Binding Notice</p>
              <p className="text-xs text-amber-100/90 mt-1">{ent.deviceMismatchMessage}</p>
            </div>
          </div>
        )}

        {error && (
          <div className="p-4 rounded-xl border border-rose-500/45 bg-rose-950/40 text-xs text-rose-200 flex items-center justify-between gap-2">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)} className="text-rose-200 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Section 1: Colorful Neon Payment Accounts & Crypto Wallets */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Wallet className="w-5 h-5 text-[#00F5D4]" />
              <div>
                <h2 className="font-display text-xl font-semibold text-white">
                  Direct Payment Channels
                </h2>
                <p className="text-xs text-[#9AA8C7]">
                  Send your one-time lifetime plan amount to any channel below, copy the address/number, then submit your TrxID.
                </p>
              </div>
            </div>
            {paidPlans.length > 0 && (
              <button
                type="button"
                onClick={() => openCheckoutWithMethod(paymentMethods[0]?.code)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#FF2E93] via-[#B78CFF] to-[#00F5D4] text-[#050711] shadow-[0_0_24px_rgba(183,140,255,0.4)] hover:opacity-95 transition-opacity whitespace-nowrap"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>Submit Payment TrxID</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {paymentMethods.map((pm) => {
              const neon = getMethodNeonClasses(pm.code);
              const isCopied = copiedId === pm.id;
              return (
                <div
                  key={pm.id}
                  className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-all ${neon.card}`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-lg font-bold text-white">{pm.label}</h3>
                        <p className={`font-mono text-[11px] font-medium ${neon.badge}`}>
                          {pm.accountType}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openCheckoutWithMethod(pm.code)}
                        className={`px-3 py-1.5 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${neon.button}`}
                      >
                        Pay via {pm.label}
                      </button>
                    </div>

                    <div
                      className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3 ${neon.valueBox}`}
                    >
                      <code className="font-mono text-xs sm:text-sm font-semibold break-all select-all">
                        {pm.accountValue}
                      </code>
                      <button
                        type="button"
                        onClick={() => void handleCopyValue(pm.id, pm.accountValue)}
                        aria-label={`Copy ${pm.label} address`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-medium text-white shrink-0 transition-colors"
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#00F5D4]" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>

                    {pm.instructions && (
                      <p className="text-xs text-[#CBD5EA]/90 leading-relaxed">{pm.instructions}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Section 2: Active Plan & License Summary Strip */}
        <section className="rounded-2xl border border-[#77DDF7]/40 bg-gradient-to-br from-[#0A1328]/95 via-[#0E1025]/95 to-[#120B24]/95 shadow-[0_0_30px_rgba(119,221,247,0.14)] p-5 sm:p-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-[#00F5D4]" />
                <span className="text-xs font-mono text-[#77DDF7]">Current Entitlement</span>
              </div>
              <div className="flex items-baseline gap-3 flex-wrap">
                <h2 className="font-display text-2xl font-bold text-white">
                  {ent?.effectivePlanName || 'FAIZA Free'}
                </h2>
                <span className={`font-mono text-xs font-semibold ${ent?.isExpired ? 'text-amber-300' : 'text-[#00F5D4]'}`}>
                  {ent?.isLifetime
                    ? 'LIFETIME LICENSE'
                    : getRemainingDaysLabel(ent).toUpperCase()}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-1 text-xs">
                <div>
                  <p className="text-[#8E9BB2]">License Status</p>
                  <p className="mt-0.5 font-mono font-medium text-[#00F5D4]">
                    {activeLic ? activeLic.status : 'ACTIVE (FREE TIER)'}
                  </p>
                </div>
                <div>
                  <p className="text-[#8E9BB2]">Model Tier</p>
                  <p className="mt-0.5 font-mono font-medium text-[#FF6EC7]">
                    {ent?.limits.allowedModelTier || 'FAST'}
                  </p>
                </div>
                <div>
                  <p className="text-[#8E9BB2]">License ID</p>
                  <p className="mt-0.5 font-mono text-[11px] truncate text-[#EAF0FA]">
                    {activeLic?.licenseNumber || 'STANDARD-FREE'}
                  </p>
                </div>
                <div>
                  <p className="text-[#8E9BB2]">{ent?.expiresAt ? 'Expires' : 'Activated'}</p>
                  <p className="mt-0.5 font-mono text-[11px] truncate text-[#EAF0FA]">
                    {ent?.expiresAt
                      ? formatDate(ent.expiresAt)
                      : activeLic
                        ? formatDate(activeLic.activationDate)
                        : 'Account Default'}
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5 lg:border-l lg:border-white/10 lg:pl-6">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#9AA8C7]">Daily Messages</span>
                  <span className="font-mono tabular-nums font-medium text-[#77DDF7]">
                    {msgUsed} / {msgLimit >= 99999 ? 'Unlimited' : msgLimit}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#00F5D4] via-[#77DDF7] to-[#B78CFF] shadow-[0_0_12px_rgba(0,245,212,0.6)]"
                    style={{ width: `${msgPct}%` }}
                  />
                </div>
                <p className="text-[11px] text-[#9AA8C7]">
                  Live Voice: {ent?.limits.voiceLiveAccess ? 'Enabled' : 'Standard fallback'} · YouTube:{' '}
                  {ent?.limits.youtubeCommands ? 'Enabled' : 'Upgrade required'}
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#9AA8C7]">Persistent Memory</span>
                  <span className="font-mono tabular-nums font-medium text-[#FF6EC7]">
                    {memUsed} / {memLimit >= 99999 ? 'Unlimited' : memLimit}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#B78CFF] via-[#FF2E93] to-[#FF7A18] shadow-[0_0_12px_rgba(255,46,147,0.5)]"
                    style={{ width: `${memPct}%` }}
                  />
                </div>
                <p className="text-[11px] text-[#9AA8C7]">
                  Custom Personality: {ent?.limits.customPersonality ? 'Unlocked' : 'Basic'} · Priority:{' '}
                  {ent?.limits.priorityProcessing ? 'Enabled' : 'Standard'}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Redeem Code Activation + Bound Device */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl border border-[#B78CFF]/45 bg-gradient-to-br from-[#130C27]/95 to-[#0A0F20]/95 shadow-[0_0_28px_rgba(183,140,255,0.16)] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#B78CFF]" />
                <h2 className="font-display text-base font-semibold text-white">Redeem Lifetime Code</h2>
              </div>
              <span className="font-mono text-[11px] text-[#9AA8C7]">
                Single-use · One-device binding
              </span>
            </div>

            <form onSubmit={handleValidateRedeem} className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={redeemInput}
                  onChange={(e) => setRedeemInput(e.target.value.toUpperCase())}
                  placeholder="FAIZA-PLUS-XXXX-XXXX"
                  spellCheck={false}
                  autoComplete="off"
                  className="w-full h-11 pl-3.5 pr-20 rounded-xl bg-[#050711] border border-[#B78CFF]/40 font-mono text-sm tracking-wider text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#00F5D4]"
                />
                <button
                  type="button"
                  onClick={() => void handlePasteCode()}
                  className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] text-[#9AA8C7] hover:text-[#00F5D4]"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  <span>Paste</span>
                </button>
              </div>

              <button
                type="submit"
                disabled={redeeming || !redeemInput.trim()}
                className="h-11 px-5 rounded-xl bg-gradient-to-r from-[#B78CFF] to-[#77DDF7] text-[#050711] text-sm font-semibold shadow-[0_0_20px_rgba(183,140,255,0.35)] disabled:opacity-45 transition-opacity whitespace-nowrap"
              >
                {redeeming ? 'Activating...' : 'Activate Code'}
              </button>
            </form>

            {redeemResult && (
              <div
                className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
                  redeemResult.ok
                    ? 'border-[#00F5D4]/50 bg-[#00F5D4]/10 text-[#A7F3D0]'
                    : 'border-rose-500/50 bg-rose-500/10 text-rose-200'
                }`}
              >
                {redeemResult.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-[#00F5D4] shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                )}
                <span>{redeemResult.text}</span>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-[#77DDF7]/40 bg-gradient-to-br from-[#081526]/95 to-[#0B0E1D]/95 shadow-[0_0_28px_rgba(119,221,247,0.14)] p-5 sm:p-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Laptop className="w-4 h-4 text-[#77DDF7]" />
                <h2 className="font-display text-base font-semibold text-white">Registered Device</h2>
              </div>
              <span
                className={`font-mono text-[11px] font-semibold ${
                  ent?.deviceAuthorized ? 'text-[#00F5D4]' : 'text-amber-300'
                }`}
              >
                {ent?.deviceAuthorized ? 'AUTHORIZED' : 'LOCKED'}
              </span>
            </div>

            {boundDevice ? (
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between gap-2 py-1 border-b border-white/10">
                  <span className="text-[#8E9BB2]">Device</span>
                  <span className="font-medium truncate text-white">{boundDevice.deviceName}</span>
                </div>
                <div className="flex justify-between gap-2 py-1 border-b border-white/10">
                  <span className="text-[#8E9BB2]">Device ID</span>
                  <span className="font-mono text-[11px] text-[#77DDF7]">{boundDevice.deviceId}</span>
                </div>
                <div className="flex justify-between gap-2 py-1 border-b border-white/10">
                  <span className="text-[#8E9BB2]">Platform</span>
                  <span className="font-mono text-white">{boundDevice.devicePlatform}</span>
                </div>
                <div className="flex justify-between gap-2 py-1">
                  <span className="text-[#8E9BB2]">Last Activity</span>
                  <span className="font-mono text-[11px] text-[#CBD5EA]">{formatDate(boundDevice.lastActivityAt)}</span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#8E9BB2]">
                Device proof initializes automatically with your active session.
              </p>
            )}

            <p className="text-[11px] text-[#8E9BB2] pt-1">
              Each lifetime license binds to one verified device. Need a device transfer? Contact FAIZA Support.
            </p>
          </div>
        </section>

        {/* Section 4: Flexible Duration & Lifetime Plans */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold text-white">
                Creator Plans &amp; Duration Passes
              </h2>
              <p className="text-xs text-[#9AA8C7]">
                Try starter features for free, or unlock News Card, Poster, Logo &amp; Photo Studios for 1 day to 1 year (or Lifetime).
              </p>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full">
              {(
                [
                  { id: 'ALL', label: 'All Plans' },
                  { id: 'PASS', label: '1–15 Day Pass' },
                  { id: 'SUBSCRIPTION', label: '1–12 Months' },
                  { id: 'LIFETIME', label: 'Lifetime' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPlanTab(tab.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition-all ${
                    planTab === tab.id
                      ? 'border-[#00F5D4]/60 bg-[#00F5D4]/15 text-[#00F5D4]'
                      : 'border-white/10 bg-white/[0.03] text-[#9AA8C7] hover:text-white hover:border-white/25'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
            {plans
              .filter((plan) => {
                if (planTab === 'ALL') return true;
                const preset = getPlanPresetByCode(plan.code);
                const group =
                  plan.limits?.billingGroup ||
                  preset?.billingGroup ||
                  (plan.priceCents <= 0
                    ? 'FREE'
                    : plan.limits?.durationDays
                      ? plan.limits.durationDays <= 15
                        ? 'PASS'
                        : 'SUBSCRIPTION'
                      : 'LIFETIME');
                return group === planTab || (planTab === 'PASS' && group === 'FREE');
              })
              .map((plan) => {
                const isCurrent = ent?.accountPlanCode === plan.code && !ent?.isExpired;
                const preset = getPlanPresetByCode(plan.code);
                const durationDays =
                  typeof plan.limits?.durationDays === 'number' && plan.limits.durationDays > 0
                    ? plan.limits.durationDays
                    : preset?.durationDays ?? null;
                const priceBdt = plan.limits?.priceBdt ?? preset?.priceBdt;
                const isPopular = plan.code === 'PLAN_30D';
                const isBestValue = plan.code === 'PLAN_365D';
                const isPro = plan.code === 'PRO';
                const isPlus = plan.code === 'PLUS';
                const durationTag =
                  plan.priceCents <= 0
                    ? 'free starter'
                    : durationDays
                      ? `${durationDays} day${durationDays > 1 ? 's' : ''} access`
                      : 'one-time · lifetime';
                const cardTheme =
                  isPro || isBestValue
                    ? 'border-[#FF2E93]/60 bg-gradient-to-b from-[#1A0D2E] via-[#0F1124] to-[#080B18] shadow-[0_0_28px_rgba(255,46,147,0.18)]'
                    : isPopular || isPlus
                      ? 'border-[#00F5D4]/60 bg-gradient-to-b from-[#081D26] via-[#0C1324] to-[#080B18] shadow-[0_0_26px_rgba(0,245,212,0.16)]'
                      : 'border-white/15 bg-[#0C1220]';

                return (
                  <div
                    key={plan.id}
                    className={`rounded-2xl p-5 flex flex-col justify-between gap-4 border transition-all ${cardTheme}`}
                  >
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="font-mono text-[11px] font-bold tracking-wider uppercase"
                          style={{
                            color:
                              isPro || isBestValue
                                ? '#FF6EC7'
                                : isPopular || isPlus
                                  ? '#00F5D4'
                                  : plan.color || '#77DDF7',
                          }}
                        >
                          {plan.badge || plan.code}
                        </span>
                        {isCurrent ? (
                          <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-[#00F5D4]/15 text-[#00F5D4] font-semibold">
                            CURRENT
                          </span>
                        ) : preset?.durationLabelBn ? (
                          <span className="text-[11px] text-[#9AA8C7]">{preset.durationLabelBn}</span>
                        ) : null}
                      </div>

                      <div>
                        <h3 className="font-display text-lg font-semibold text-white">{plan.name}</h3>
                        <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
                          <span className="font-display text-3xl font-bold tabular-nums text-white">
                            {formatPlanPriceBdt(priceBdt, plan.priceCents)}
                          </span>
                          {plan.priceCents > 0 && (
                            <span className="font-mono text-xs text-[#77DDF7]">
                              (~{formatMoney(plan.priceCents, plan.currency)})
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] font-mono text-[#9AA8C7]">{durationTag}</p>
                        <p className="mt-2 text-xs text-[#9AA8C7] leading-relaxed">{plan.description}</p>
                      </div>

                      {/* Compact per-studio access chips */}
                      <div className="grid grid-cols-3 gap-1.5 pt-1 text-[10px] font-mono">
                        <div className="rounded-lg bg-white/[0.04] border border-white/10 px-2 py-1 text-center">
                          <span className="block text-[#8E9BB2]">News</span>
                          <span className="font-bold text-white">
                            {(plan.limits?.newsCardMaxTemplates ?? preset?.limits.newsCardMaxTemplates ?? 6) >= 999
                              ? 'All'
                              : `${plan.limits?.newsCardMaxTemplates ?? preset?.limits.newsCardMaxTemplates ?? 6}`}
                          </span>
                        </div>
                        <div className="rounded-lg bg-white/[0.04] border border-white/10 px-2 py-1 text-center">
                          <span className="block text-[#8E9BB2]">Poster</span>
                          <span className="font-bold text-white">
                            {(plan.limits?.posterMaxTemplates ?? preset?.limits.posterMaxTemplates ?? 8) >= 999
                              ? 'All'
                              : `${plan.limits?.posterMaxTemplates ?? preset?.limits.posterMaxTemplates ?? 8}`}
                          </span>
                        </div>
                        <div className="rounded-lg bg-white/[0.04] border border-white/10 px-2 py-1 text-center">
                          <span className="block text-[#8E9BB2]">Logo/d</span>
                          <span className="font-bold text-white">
                            {plan.limits?.logoDailyGenerations ?? preset?.limits.logoDailyGenerations ?? 1}
                          </span>
                        </div>
                      </div>

                      <ul className="space-y-1.5 pt-2 border-t border-white/10">
                        {plan.features.map((feat) => (
                          <li key={feat.id} className="flex items-start gap-2 text-xs">
                            <Check
                              className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                                feat.enabled
                                  ? isPro || isBestValue
                                    ? 'text-[#FF6EC7]'
                                    : 'text-[#00F5D4]'
                                  : 'text-slate-500 opacity-40'
                              }`}
                            />
                            <span className={feat.enabled ? 'text-[#DCE6FA]' : 'text-slate-500 line-through'}>
                              {feat.label}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {plan.priceCents > 0 ? (
                      <button
                        type="button"
                        onClick={() => openCheckoutWithMethod(paymentMethods[0]?.code, plan)}
                        disabled={isCurrent}
                        className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold transition-all ${
                          isCurrent
                            ? 'border border-white/15 text-slate-400 cursor-default'
                            : isPro || isBestValue
                              ? 'bg-gradient-to-r from-[#FF2E93] via-[#B78CFF] to-[#00F5D4] text-[#050711] shadow-[0_0_20px_rgba(255,46,147,0.3)] hover:opacity-95'
                              : 'bg-gradient-to-r from-[#00F5D4] to-[#77DDF7] text-[#050711] shadow-[0_0_18px_rgba(0,245,212,0.28)] hover:opacity-95'
                        }`}
                      >
                        {isCurrent
                          ? 'Current Active Plan'
                          : durationDays
                            ? `Get ${preset?.durationLabel || `${durationDays} Days`} · ${formatPlanPriceBdt(priceBdt, plan.priceCents)}`
                            : `Buy Lifetime · ${formatPlanPriceBdt(priceBdt, plan.priceCents)}`}
                      </button>
                    ) : (
                      <div className="py-2.5 px-4 rounded-xl text-center text-xs font-mono text-[#8E9BB2] border border-white/10">
                        Starter Free Tier
                      </div>
                    )}
                  </div>
                );
              })}
          </div>

          {/* Studio Access Comparison Matrix */}
          <div className="rounded-2xl border border-white/10 bg-[#0A1020]/90 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[#9AA8C7] font-mono text-[11px]">
                  <th className="py-3 px-4">Studio / Feature</th>
                  <th className="py-3 px-3">Free</th>
                  <th className="py-3 px-3">1–15 Day Pass</th>
                  <th className="py-3 px-3">30d–2m Plan</th>
                  <th className="py-3 px-3 text-[#00F5D4]">6m–1y / Life</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-[#DCE6FA]">
                <tr>
                  <td className="py-2.5 px-4 font-medium">News Card Studio Templates</td>
                  <td className="py-2.5 px-3 text-[#8E9BB2]">6 starter</td>
                  <td className="py-2.5 px-3">40 – 80</td>
                  <td className="py-2.5 px-3">All 100</td>
                  <td className="py-2.5 px-3 text-[#00F5D4] font-semibold">All 100</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-medium">Poster Studio Templates</td>
                  <td className="py-2.5 px-3 text-[#8E9BB2]">8 starter</td>
                  <td className="py-2.5 px-3">40 – 80</td>
                  <td className="py-2.5 px-3">All</td>
                  <td className="py-2.5 px-3 text-[#00F5D4] font-semibold">All</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-medium">Logo Studio AI / Day</td>
                  <td className="py-2.5 px-3 text-[#8E9BB2]">1 / day (1x var)</td>
                  <td className="py-2.5 px-3">5 – 15 / day</td>
                  <td className="py-2.5 px-3">25 – 35 / day</td>
                  <td className="py-2.5 px-3 text-[#00F5D4] font-semibold">50 – 100 / day</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-medium">AI Design Plan &amp; Photo Tools</td>
                  <td className="py-2.5 px-3 text-[#8E9BB2]">Locked</td>
                  <td className="py-2.5 px-3">Unlocked</td>
                  <td className="py-2.5 px-3">Unlocked</td>
                  <td className="py-2.5 px-3 text-[#00F5D4] font-semibold">Priority</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-medium">HD / SVG &amp; Watermark-Free</td>
                  <td className="py-2.5 px-3 text-[#8E9BB2]">1x PNG only</td>
                  <td className="py-2.5 px-3">HD (SVG 15d+)</td>
                  <td className="py-2.5 px-3">HD / 2K / SVG</td>
                  <td className="py-2.5 px-3 text-[#00F5D4] font-semibold">Full HD/2K/SVG</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 5: Notifications & Announcements */}
        <section className="rounded-2xl border border-[#77DDF7]/30 bg-[#0B1120]/95 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#77DDF7]" />
              <h2 className="font-display text-base font-semibold text-white">
                Notifications &amp; Announcements {unreadCount > 0 ? `(${unreadCount} unread)` : ''}
              </h2>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  void markAllNotificationsRead();
                  setDashboard((prev) =>
                    prev
                      ? { ...prev, notifications: prev.notifications.map((n) => ({ ...n, isRead: true })) }
                      : prev
                  );
                }}
                className="text-xs text-[#00F5D4] hover:underline"
              >
                Mark all read
              </button>
            )}
          </div>

          {(dashboard?.notifications || []).length === 0 ? (
            <p className="text-xs text-[#8E9BB2]">No license notices or announcements at this time.</p>
          ) : (
            <div className="divide-y divide-white/10">
              {(dashboard?.notifications || []).slice(0, 10).map((n) => (
                <div key={n.id} className="py-3 flex items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] uppercase text-[#FF6EC7]">
                        {n.category}
                      </span>
                      <span className="text-sm font-medium text-white">{n.title}</span>
                      {!n.isRead && n.userId !== null && (
                        <span className="font-mono text-[10px] text-[#00F5D4]">NEW</span>
                      )}
                    </div>
                    <p className="text-xs text-[#9AA8C7]">{n.message}</p>
                    <p className="font-mono text-[10px] text-[#64748B]">{formatDate(n.createdAt)}</p>
                  </div>
                  {!n.isRead && n.userId !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        void markNotificationRead(n.id);
                        setDashboard((prev) =>
                          prev
                            ? {
                                ...prev,
                                notifications: prev.notifications.map((x) =>
                                  x.id === n.id ? { ...x, isRead: true } : x
                                ),
                              }
                            : prev
                        );
                      }}
                      className="shrink-0 text-[11px] font-mono text-[#00F5D4] hover:underline"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Section 6: Payment History & License History */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-[#00F5D4]/30 bg-[#0B1120]/95 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#00F5D4]" />
              <h2 className="font-display text-base font-semibold text-white">Payment History</h2>
            </div>

            {(dashboard?.payments || []).length === 0 ? (
              <p className="text-xs text-[#8E9BB2]">No one-time payment records yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-[#8E9BB2] font-mono text-[11px]">
                      <th className="py-2 pr-3">Reference</th>
                      <th className="py-2 pr-3">Method / Plan</th>
                      <th className="py-2 pr-3">Amount</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10 font-mono">
                    {(dashboard?.payments || []).map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 pr-3 text-[11px]">
                          {p.paymentReference}
                          {p.gatewayTransactionId && (
                            <span className="block text-[10px] text-[#77DDF7]">
                              TX: {p.gatewayTransactionId}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3">
                          {p.paymentMethod} · {p.planCode || '—'}
                        </td>
                        <td className="py-2.5 pr-3 tabular-nums">
                          {formatMoney(p.amountCents, p.currency)}
                        </td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={
                              p.paymentStatus === 'PAID'
                                ? 'text-[#00F5D4]'
                                : p.paymentStatus === 'PENDING'
                                  ? 'text-amber-300'
                                  : 'text-rose-400'
                            }
                          >
                            {p.paymentStatus}
                          </span>
                        </td>
                        <td className="py-2.5 text-right">
                          {p.paymentStatus === 'PENDING' ? (
                            <button
                              type="button"
                              onClick={() => void handleVerifyPayment(p.id)}
                              disabled={verifyingPaymentId === p.id}
                              className="text-[11px] text-[#77DDF7] hover:underline"
                            >
                              {verifyingPaymentId === p.id ? 'Checking...' : 'Check'}
                            </button>
                          ) : (
                            <span className="text-[11px] text-[#8E9BB2]">
                              {new Date(p.paymentDate).toLocaleDateString()}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#B78CFF]/30 bg-[#0B1120]/95 p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#FF6EC7]" />
              <h2 className="font-display text-base font-semibold text-white">License History</h2>
            </div>

            {(dashboard?.licenses || []).length === 0 ? (
              <p className="text-xs text-[#8E9BB2]">No paid or redeemed licenses yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-[#8E9BB2] font-mono text-[11px]">
                      <th className="py-2 pr-3">License ID</th>
                      <th className="py-2 pr-3">Plan</th>
                      <th className="py-2 pr-3">Source</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10 font-mono">
                    {(dashboard?.licenses || []).map((l) => (
                      <tr key={l.id}>
                        <td className="py-2.5 pr-3 text-[11px]">{l.licenseNumber}</td>
                        <td className="py-2.5 pr-3">
                          {l.planCode} {l.isLifetime ? '· Lifetime' : ''}
                        </td>
                        <td className="py-2.5 pr-3 text-[11px]">{l.licenseType}</td>
                        <td className="py-2.5">
                          <span
                            className={
                              l.status === 'ACTIVE'
                                ? 'text-[#00F5D4]'
                                : l.status === 'REVOKED'
                                  ? 'text-rose-400'
                                  : 'text-slate-400'
                            }
                          >
                            {l.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        {/* Support Footer */}
        <section className="rounded-2xl border border-white/10 bg-[#0B1120]/90 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-[#9AA8C7]">
            <Mail className="w-4 h-4 text-[#00F5D4]" />
            <span>
              Need license assistance or payment verification? You can reset your bound device once every 15 days from the User Panel, or contact{' '}
              <strong className="text-white">faisal.sokal55@gmail.com</strong>.
            </span>
          </div>
          <span className="font-mono text-[11px] text-[#77DDF7]">FAIZA Lifetime Licensing</span>
        </section>
      </div>

      {/* Redeem Confirmation Modal */}
      {confirmRedeemOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#B78CFF]/50 bg-[#0B1122] shadow-[0_0_40px_rgba(183,140,255,0.3)] p-6 space-y-4">
            <h3 className="font-display text-lg font-semibold text-white">Confirm Code Activation</h3>
            <p className="text-xs text-[#9AA8C7] leading-relaxed">
              You are about to activate license key{' '}
              <span className="font-mono text-[#00F5D4] font-semibold">
                {redeemInput.trim().toUpperCase()}
              </span>{' '}
              on this device (<span className="font-mono text-white">{boundDevice?.deviceName || 'Current Device'}</span>).
              Lifetime licenses bind to one device at a time. You can self-reset once every 15 days from the User Panel.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmRedeemOpen(false)}
                className="px-4 py-2 rounded-xl text-xs border border-white/15 text-[#9AA8C7] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmRedeem()}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#00F5D4] to-[#B78CFF] text-[#050711]"
              >
                Activate Lifetime License
              </button>
            </div>
          </div>
        </div>
      )}

      {/* One-Time Checkout Modal with Live Editable Payment Details */}
      {checkoutPlan && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-xl max-h-[90dvh] faiza-mobile-scroll rounded-2xl border border-[#00F5D4]/55 bg-[#0A1020] shadow-[0_0_45px_rgba(0,245,212,0.28)] p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-white">
                  {checkoutPlan.name} · Checkout
                </h3>
                <p className="text-xs text-[#77DDF7]">
                  {formatPlanPriceBdt(checkoutPlan.limits?.priceBdt, checkoutPlan.priceCents)} (~{formatMoney(checkoutPlan.priceCents, checkoutPlan.currency)}) ·{' '}
                  {checkoutPlan.limits?.durationDays
                    ? `${checkoutPlan.limits.durationDays}-Day Plan`
                    : 'One-Time Lifetime Access'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutPlan(null)}
                className="p-1.5 rounded-lg text-[#8E9BB2] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCheckoutSubmit} className="space-y-4">
              {paidPlans.length > 1 && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#CBD5EA]">Selected Plan</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
                    {paidPlans.map((pl) => (
                      <button
                        key={pl.id}
                        type="button"
                        onClick={() => setCheckoutPlan(pl)}
                        className={`py-2 px-2.5 rounded-xl border text-left text-xs transition-all ${
                          checkoutPlan.id === pl.id
                            ? 'border-[#FF2E93] bg-[#FF2E93]/15 text-white shadow-[0_0_16px_rgba(255,46,147,0.25)]'
                            : 'border-white/10 bg-[#050711] text-[#8E9BB2]'
                        }`}
                      >
                        <span className="font-semibold block truncate">{pl.name}</span>
                        <span className="font-mono text-[11px] text-[#00F5D4] tabular-nums">
                          {formatPlanPriceBdt(pl.limits?.priceBdt, pl.priceCents)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#CBD5EA]">Payment Method</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {paymentMethods.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaymentMethod(m.code)}
                      className={`py-2 px-2.5 rounded-xl text-[11px] font-mono border transition-all ${
                        paymentMethod === m.code
                          ? 'border-[#00F5D4] bg-[#00F5D4]/15 text-[#00F5D4] shadow-[0_0_14px_rgba(0,245,212,0.25)]'
                          : 'border-white/10 bg-[#050711] text-[#8E9BB2] hover:border-white/25'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('STRIPE')}
                    className={`py-2 px-2.5 rounded-xl text-[11px] font-mono border transition-all ${
                      paymentMethod === 'STRIPE'
                        ? 'border-[#B78CFF] bg-[#B78CFF]/15 text-[#B78CFF]'
                        : 'border-white/10 bg-[#050711] text-[#8E9BB2] hover:border-white/25'
                    }`}
                  >
                    Card / Stripe
                  </button>
                </div>
              </div>

              {selectedMethodObj && (
                <div
                  className={`p-4 rounded-xl border space-y-2.5 ${getMethodNeonClasses(selectedMethodObj.code).card}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">{selectedMethodObj.label}</span>
                    <span className={`font-mono text-[11px] ${getMethodNeonClasses(selectedMethodObj.code).badge}`}>
                      {selectedMethodObj.accountType}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded-lg bg-black/45 border border-white/15 px-3 py-2">
                    <code className="font-mono text-xs sm:text-sm text-[#00F5D4] break-all select-all">
                      {selectedMethodObj.accountValue}
                    </code>
                    <button
                      type="button"
                      onClick={() => void handleCopyValue(`modal-${selectedMethodObj.id}`, selectedMethodObj.accountValue)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] text-white shrink-0"
                    >
                      {copiedId === `modal-${selectedMethodObj.id}` ? (
                        <>
                          <Check className="w-3 h-3 text-[#00F5D4]" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                  {selectedMethodObj.instructions && (
                    <p className="text-[11px] text-[#CBD5EA]">{selectedMethodObj.instructions}</p>
                  )}
                </div>
              )}

              {paymentMethod !== 'STRIPE' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#CBD5EA]">
                    Transaction ID / TxHash / Sender Reference
                  </label>
                  <input
                    type="text"
                    value={gatewayTxId}
                    onChange={(e) => setGatewayTxId(e.target.value)}
                    placeholder="Enter your bKash/Nagad TrxID, Binance Pay Order ID, or TRC-20 TxHash"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#050711] border border-white/15 text-xs font-mono text-white focus:outline-none focus:border-[#00F5D4]"
                  />
                </div>
              )}

              {checkoutMessage && (
                <div
                  className={`p-3 rounded-xl border text-xs space-y-2 ${
                    checkoutMessage.ok
                      ? 'border-[#00F5D4]/45 bg-[#00F5D4]/10 text-[#A7F3D0]'
                      : 'border-rose-500/45 bg-rose-500/10 text-rose-200'
                  }`}
                >
                  <p>{checkoutMessage.text}</p>
                  {checkoutMessage.url && (
                    <a
                      href={checkoutMessage.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00F5D4] text-[#050711] font-semibold hover:opacity-90"
                    >
                      Continue to Stripe Checkout
                    </a>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setCheckoutPlan(null)}
                  className="px-4 py-2.5 rounded-xl text-xs border border-white/15 text-[#9AA8C7] hover:text-white"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={submittingCheckout}
                  className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#FF2E93] via-[#B78CFF] to-[#00F5D4] text-[#050711] shadow-[0_0_24px_rgba(0,245,212,0.3)] disabled:opacity-50"
                >
                  {submittingCheckout ? 'Submitting...' : 'Submit Payment Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
