import React, { useEffect, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import type { PaymentMethodInfo, PaymentProductType } from '../../types/faiza.ts';

export function getMethodNeonClasses(code: string): {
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

export interface SharedCheckoutSubmitPayload {
  paymentMethod: string;
  transactionId: string;
  senderNumber: string;
  channelLabel: string;
}

export interface SharedCheckoutResult {
  ok: boolean;
  text: string;
  url?: string;
}

export interface SharedPaymentCheckoutModalProps {
  open: boolean;
  onClose: () => void;
  productType: PaymentProductType;
  title: string;
  subtitle: string;
  paymentMethods: PaymentMethodInfo[];
  initialMethodCode?: string;
  showStripeOption?: boolean;
  /** Optional plan switcher slot used by AI Plan BillingDashboard */
  topSlot?: React.ReactNode;
  /** Optional product-specific slot (e.g. Books Coupon bar or Gift recipient email/message) */
  extraFieldsSlot?: React.ReactNode;
  /** Optional payable amount summary note */
  payableSummary?: string;
  showSenderNumberInput?: boolean;
  requireSenderNumber?: boolean;
  requireTransactionId?: boolean;
  submitLabel?: string;
  externalMessage?: SharedCheckoutResult | null;
  onSubmit: (payload: SharedCheckoutSubmitPayload) => Promise<SharedCheckoutResult | void>;
}

const PRODUCT_BADGE_LABELS: Record<PaymentProductType, string> = {
  AI_PLAN: 'AI Plan',
  BOOK: 'Digital Book',
  BUNDLE: 'Book Bundle',
  MEMBERSHIP: 'Reading Pass',
  GIFT: 'Gift Order',
};

/**
 * Single shared payment checkout modal reused verbatim across:
 * - FAIZA AI Plan / Subscription checkout
 * - FAIZA BOOKS individual book purchase
 * - FAIZA BOOKS bundle purchase
 * - FAIZA BOOKS bookstore-only membership
 * - FAIZA BOOKS gift purchase
 */
export const SharedPaymentCheckoutModal: React.FC<SharedPaymentCheckoutModalProps> = ({
  open,
  onClose,
  productType,
  title,
  subtitle,
  paymentMethods,
  initialMethodCode,
  showStripeOption = true,
  topSlot,
  extraFieldsSlot,
  payableSummary,
  showSenderNumberInput = false,
  requireSenderNumber = false,
  requireTransactionId = false,
  submitLabel = 'Submit Payment Order',
  externalMessage = null,
  onSubmit,
}) => {
  const [paymentMethod, setPaymentMethod] = useState<string>(initialMethodCode || 'BKASH');
  const [gatewayTxId, setGatewayTxId] = useState('');
  const [senderNumber, setSenderNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [message, setMessage] = useState<SharedCheckoutResult | null>(null);

  useEffect(() => {
    if (!open) return;
    setMessage(null);
    if (initialMethodCode) {
      setPaymentMethod(initialMethodCode.toUpperCase());
    } else if (paymentMethods.length > 0) {
      setPaymentMethod((prev) =>
        paymentMethods.some((m) => m.code.toUpperCase() === prev.toUpperCase()) ||
        (showStripeOption && prev === 'STRIPE')
          ? prev
          : paymentMethods[0].code.toUpperCase()
      );
    }
  }, [open, initialMethodCode, paymentMethods, showStripeOption]);

  useEffect(() => {
    if (externalMessage) setMessage(externalMessage);
  }, [externalMessage]);

  if (!open) return null;

  const selectedMethodObj =
    paymentMethods.find((m) => m.code.toUpperCase() === paymentMethod.toUpperCase()) || null;

  const handleCopyValue = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(key);
      window.setTimeout(() => {
        setCopiedId((curr) => (curr === key ? null : curr));
      }, 2000);
    } catch {
      // Clipboard API may be denied inside sandboxed frames
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const isStripe = paymentMethod.toUpperCase() === 'STRIPE';
    if (!isStripe && requireTransactionId && gatewayTxId.trim().length < 5) {
      setMessage({
        ok: false,
        text: 'Please enter a valid Transaction ID (TrxID / TxHash) before submitting.',
      });
      return;
    }
    if (!isStripe && requireSenderNumber && senderNumber.trim().length < 6) {
      setMessage({
        ok: false,
        text: 'Please enter your sender mobile number or wallet reference.',
      });
      return;
    }

    setSubmitting(true);
    setMessage(null);
    try {
      const result = await onSubmit({
        paymentMethod: paymentMethod.toUpperCase(),
        transactionId: gatewayTxId.trim(),
        senderNumber: senderNumber.trim(),
        channelLabel: isStripe ? 'Card / Stripe' : selectedMethodObj?.label || paymentMethod,
      });
      if (result) {
        setMessage(result);
        if (result.ok) {
          setGatewayTxId('');
          setSenderNumber('');
        }
      } else {
        setGatewayTxId('');
        setSenderNumber('');
      }
    } catch (err) {
      setMessage({
        ok: false,
        text: err instanceof Error ? err.message : 'Checkout submission failed.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[90dvh] overflow-y-auto faiza-mobile-scroll rounded-2xl border border-[#00F5D4]/55 bg-[#0A1020] shadow-[0_0_45px_rgba(0,245,212,0.28)] p-5 sm:p-6 space-y-5 text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-[#00F5D4]/15 border border-[#00F5D4]/35 text-[#00F5D4]">
                {PRODUCT_BADGE_LABELS[productType]}
              </span>
              {payableSummary && (
                <span className="font-mono text-[11px] font-bold text-[#FDE047]">
                  {payableSummary}
                </span>
              )}
            </div>
            <h3 className="font-display text-lg font-bold text-white leading-snug">
              {title}
            </h3>
            <p className="text-xs text-[#77DDF7] mt-0.5">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="p-1.5 rounded-lg text-[#8E9BB2] hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleFormSubmit(e)} className="space-y-4">
          {topSlot}

          {extraFieldsSlot}

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#CBD5EA]">Payment Method</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {paymentMethods.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPaymentMethod(m.code.toUpperCase())}
                  className={`py-2 px-2.5 rounded-xl text-[11px] font-mono border transition-all cursor-pointer ${
                    paymentMethod.toUpperCase() === m.code.toUpperCase()
                      ? 'border-[#00F5D4] bg-[#00F5D4]/15 text-[#00F5D4] shadow-[0_0_14px_rgba(0,245,212,0.25)]'
                      : 'border-white/10 bg-[#050711] text-[#8E9BB2] hover:border-white/25'
                  }`}
                >
                  {m.label}
                </button>
              ))}
              {showStripeOption && (
                <button
                  type="button"
                  onClick={() => setPaymentMethod('STRIPE')}
                  className={`py-2 px-2.5 rounded-xl text-[11px] font-mono border transition-all cursor-pointer ${
                    paymentMethod.toUpperCase() === 'STRIPE'
                      ? 'border-[#B78CFF] bg-[#B78CFF]/15 text-[#B78CFF]'
                      : 'border-white/10 bg-[#050711] text-[#8E9BB2] hover:border-white/25'
                  }`}
                >
                  Card / Stripe
                </button>
              )}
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
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] text-white shrink-0 cursor-pointer"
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

          {paymentMethod.toUpperCase() === 'STRIPE' && (
            <div className="p-3.5 rounded-xl border border-[#B78CFF]/45 bg-[#170D28]/70 text-[11px] text-[#DFCDFF]">
              You will be redirected to secure Stripe Checkout if card payments are enabled by the administrator.
            </div>
          )}

          {paymentMethod.toUpperCase() !== 'STRIPE' && (
            <div className="space-y-3">
              {showSenderNumberInput && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#CBD5EA]">
                    Sender Mobile Number / Wallet{requireSenderNumber ? ' *' : ' (optional)'}
                  </label>
                  <input
                    type="text"
                    required={requireSenderNumber}
                    value={senderNumber}
                    onChange={(e) => setSenderNumber(e.target.value)}
                    placeholder="e.g. 01XXXXXXXXX or Sender Binance ID"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#050711] border border-white/15 text-xs font-mono text-white focus:outline-none focus:border-[#00F5D4]"
                  />
                </div>
              )}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#CBD5EA]">
                  Transaction ID / TxHash / Sender Reference{requireTransactionId ? ' *' : ''}
                </label>
                <input
                  type="text"
                  required={requireTransactionId}
                  value={gatewayTxId}
                  onChange={(e) => setGatewayTxId(e.target.value)}
                  placeholder="Enter your bKash/Nagad TrxID, Binance Pay Order ID, or TRC-20 TxHash"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#050711] border border-white/15 text-xs font-mono text-white focus:outline-none focus:border-[#00F5D4]"
                />
              </div>
            </div>
          )}

          {message && (
            <div
              className={`p-3 rounded-xl border text-xs space-y-2 ${
                message.ok
                  ? 'border-[#00F5D4]/45 bg-[#00F5D4]/10 text-[#A7F3D0]'
                  : 'border-rose-500/45 bg-rose-500/10 text-rose-200'
              }`}
            >
              <p>{message.text}</p>
              {message.url && (
                <a
                  href={message.url}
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
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs border border-white/15 text-[#9AA8C7] hover:text-white cursor-pointer"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="faiza-gold-cta px-5 py-2.5 rounded-xl text-xs font-extrabold disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Submitting...' : submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default SharedPaymentCheckoutModal;
