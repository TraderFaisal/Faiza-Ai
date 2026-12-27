import React from 'react';
import { Crown, Lock, Sparkles, X, Check, ArrowRight, Clock } from 'lucide-react';
import { STUDIO_PLAN_CATALOG, formatPlanPriceBdt } from '../../services/licensing/planAccess';

interface PlanUpgradeModalProps {
  open: boolean;
  onClose: () => void;
  onOpenBilling: () => void;
  featureTitle: string;
  reason: string;
  currentPlanCode?: string;
  recommendedCode?: string;
}

const QUICK_PLANS = STUDIO_PLAN_CATALOG.filter((p) =>
  ['PASS_1D', 'PASS_7D', 'PASS_15D', 'PLAN_30D', 'PLAN_60D', 'PLAN_180D', 'PLAN_365D'].includes(p.code)
);

export const PlanUpgradeModal: React.FC<PlanUpgradeModalProps> = ({
  open,
  onClose,
  onOpenBilling,
  featureTitle,
  reason,
  currentPlanCode = 'FREE',
  recommendedCode = 'PLAN_30D',
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="plan-upgrade-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-cyan-400/25 bg-[#090d16] p-5 sm:p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500/25 to-cyan-500/25 border border-amber-400/30 text-amber-300">
              <Crown className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-300">
                  <Lock className="h-3 w-3 text-amber-300" />
                  Current: {currentPlanCode}
                </span>
              </div>
              <h2
                id="plan-upgrade-modal-title"
                className="mt-1 text-lg font-extrabold tracking-tight text-white"
              >
                {featureTitle}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
            aria-label="Close upgrade modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-slate-300">
          {reason}
        </p>

        <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              Flexible Duration Plans
            </span>
            <span className="text-[11px] text-slate-400">bKash · Nagad · Binance · Card</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {QUICK_PLANS.map((plan) => {
              const isRec = plan.code === recommendedCode;
              return (
                <button
                  key={plan.code}
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenBilling();
                  }}
                  className={`relative flex flex-col items-start rounded-xl border p-2.5 text-left transition-all ${
                    isRec
                      ? 'border-cyan-400/70 bg-cyan-500/15 shadow-[0_0_20px_rgba(34,211,238,0.18)]'
                      : 'border-white/10 bg-white/[0.02] hover:border-white/25 hover:bg-white/[0.06]'
                  }`}
                >
                  {isRec && (
                    <span className="absolute -top-2 right-2 rounded-full bg-cyan-400 px-1.5 py-0.5 text-[9px] font-black uppercase text-slate-950">
                      Popular
                    </span>
                  )}
                  <span className="text-[11px] font-bold text-white">{plan.durationLabelBn}</span>
                  <span className="text-[10px] text-slate-400">{plan.durationLabel}</span>
                  <span className="mt-1.5 text-sm font-black text-cyan-300">
                    {formatPlanPriceBdt(plan.priceBdt, plan.priceCents)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <ul className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-300">
          {[
            'More News Card V3 unique templates',
            'Full Poster Studio library & AI design',
            'Logo Studio multi-ref & HD/SVG export',
            'Watermark-free crisp exports',
          ].map((item) => (
            <li key={item} className="flex items-center gap-2">
              <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex flex-col-reverse sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-white/10 transition-colors"
          >
            Continue Free
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenBilling();
            }}
            className="flex-[1.5] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 px-5 py-2.5 text-sm font-extrabold text-slate-950 hover:brightness-110 transition-all shadow-lg"
          >
            <Sparkles className="h-4 w-4" />
            <span>View All Plans & Unlock</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default PlanUpgradeModal;
