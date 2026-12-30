import React from 'react';
import { Lock, Sparkles, X, Check, ArrowRight, Clock } from 'lucide-react';
import { STUDIO_PLAN_CATALOG, formatPlanPriceBdt } from '../../services/licensing/planAccess';
import { GoldCrownSvg, GoldDiamondSvg } from './GoldTierBadge';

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
      className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="plan-upgrade-modal-title"
      onClick={onClose}
    >
      <div
        className="faiza-plan-gold-popular w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border p-5 sm:p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative z-10 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400/30 to-yellow-600/20 border border-yellow-300/50 shadow-[0_0_20px_rgba(250,204,21,0.3)]">
              <GoldCrownSvg className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full border border-yellow-300/30 bg-black/45 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-200">
                  <Lock className="h-3 w-3 text-yellow-300" />
                  Current: {currentPlanCode}
                </span>
              </div>
              <h2
                id="plan-upgrade-modal-title"
                className="mt-1 text-lg font-extrabold tracking-tight faiza-plan-gold-text"
              >
                {featureTitle}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-amber-100/70 hover:bg-white/10 hover:text-white transition-colors"
            aria-label="Close upgrade modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="relative z-10 mt-3 text-sm leading-relaxed text-amber-50/85">
          {reason}
        </p>

        <div className="relative z-10 mt-4 rounded-2xl border border-amber-400/25 bg-black/35 p-3.5">
          <div className="flex items-center justify-between gap-2 flex-wrap mb-2.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-yellow-200 flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-amber-300" />
              Flexible Golden Duration Plans
            </span>
            <span className="text-[11px] text-amber-100/65">bKash · Nagad · Binance · Card</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {QUICK_PLANS.map((plan) => {
              const isRec = plan.code === recommendedCode;
              const isHighValue = plan.code === 'PLAN_365D' || plan.code === 'PLAN_180D';
              return (
                <button
                  key={plan.code}
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenBilling();
                  }}
                  className={`relative flex flex-col items-start rounded-xl border p-2.5 text-left transition-all ${
                    isHighValue
                      ? 'faiza-plan-gold-card border-yellow-300/65'
                      : isRec
                        ? 'border-yellow-300/75 bg-amber-400/15 shadow-[0_0_20px_rgba(250,204,21,0.22)]'
                        : 'border-amber-400/20 bg-white/[0.03] hover:border-amber-300/55 hover:bg-amber-400/10'
                  }`}
                >
                  {(isRec || plan.code === 'PLAN_365D') && (
                    <span className="faiza-plan-gold-ribbon absolute -top-2 right-2 rounded-full px-1.5 py-0.5 text-[8.5px] font-black uppercase">
                      {plan.code === 'PLAN_365D' ? 'Best Value' : 'Popular'}
                    </span>
                  )}
                  <div className="relative z-10 flex items-center gap-1">
                    {isHighValue ? (
                      <GoldCrownSvg className="w-3 h-3" />
                    ) : (
                      <GoldDiamondSvg className="w-3 h-3" />
                    )}
                    <span className="text-[11px] font-bold text-white">{plan.durationLabelBn}</span>
                  </div>
                  <span className="relative z-10 text-[10px] text-amber-100/70">{plan.durationLabel}</span>
                  <span className="relative z-10 mt-1.5 text-sm font-black faiza-plan-gold-text tabular-nums">
                    {formatPlanPriceBdt(plan.priceBdt, plan.priceCents)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <ul className="relative z-10 mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-amber-50/85">
          {[
            'All 250 News + 272 Poster V3 PRO templates',
            'ALL ৳5 Golden Premium Captions (7-Day+)',
            'Motion Studio V2 (100 presets & captions)',
            'Alerts AI Summary, Agents & Deep Research',
            'Logo Studio multi-ref & Photo/Design Lab',
            'HD / 2K / SVG watermark-free exports',
          ].map((item) => (
            <li key={item} className="flex items-center gap-2">
              <Check className="h-3.5 w-3.5 shrink-0 text-yellow-300" />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <div className="relative z-10 mt-5 flex flex-col-reverse sm:flex-row gap-2.5">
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
            className="faiza-gold-cta flex-[1.5] inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-extrabold"
          >
            <Sparkles className="h-4 w-4" />
            <span>View All Golden Plans</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default PlanUpgradeModal;
