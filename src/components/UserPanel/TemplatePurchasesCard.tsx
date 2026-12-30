import React, { useState } from 'react';
import { Check, Copy, Image, Newspaper, ShoppingBag, Sparkles } from 'lucide-react';
import { GoldTierBadge } from '../Billing/GoldTierBadge.tsx';
import type { TemplatePurchaseRecord } from '../../services/creativeCatalog/templatePurchaseClient.ts';

interface TemplatePurchasesCardProps {
  purchases: TemplatePurchaseRecord[];
  onOpenStudio: (studio: 'poster' | 'news' | 'caption') => void;
}

export const TemplatePurchasesCard: React.FC<TemplatePurchasesCardProps> = ({
  purchases,
  onOpenStudio,
}) => {
  const [copiedRef, setCopiedRef] = useState<string | null>(null);

  const handleCopyRef = (ref: string) => {
    navigator.clipboard?.writeText(ref).catch(() => {});
    setCopiedRef(ref);
    window.setTimeout(() => setCopiedRef((c) => (c === ref ? null : c)), 1800);
  };

  return (
    <section className="p-5 rounded-2xl bg-slate-50 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 space-y-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShoppingBag className="w-4 h-4 text-amber-300" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            My Template Orders
          </h2>
        </div>
        <span className="font-mono text-[10px] text-slate-500 dark:text-[#8E9BB2]">
          {purchases.length} total
        </span>
      </div>

      {purchases.length === 0 ? (
        <div className="p-3 rounded-xl bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 space-y-2">
          <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2]">
            No single-item purchases yet. Unlock individual Captions (৳5) or Poster/News templates starting at ৳9.
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => onOpenStudio('caption')}
              className="h-8 rounded-lg border border-yellow-300/40 bg-yellow-500/12 hover:bg-yellow-500/20 text-[10.5px] font-semibold text-yellow-200 inline-flex items-center justify-center gap-1"
            >
              <Sparkles className="w-3 h-3" />
              Captions
            </button>
            <button
              type="button"
              onClick={() => onOpenStudio('poster')}
              className="h-8 rounded-lg border border-amber-300/35 bg-amber-500/10 hover:bg-amber-500/20 text-[10.5px] font-semibold text-amber-200 inline-flex items-center justify-center gap-1"
            >
              <Image className="w-3 h-3" />
              Posters
            </button>
            <button
              type="button"
              onClick={() => onOpenStudio('news')}
              className="h-8 rounded-lg border border-emerald-400/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-[10.5px] font-semibold text-emerald-200 inline-flex items-center justify-center gap-1"
            >
              <Newspaper className="w-3 h-3" />
              News
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2 max-h-52 overflow-y-auto pr-0.5">
          {purchases.slice(0, 8).map((p) => (
            <div
              key={p.id}
              className="p-3 rounded-xl bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 space-y-1.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-[11px] text-slate-900 dark:text-white truncate">
                    {p.templateName}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-[#8E9BB2]">
                    {p.studio === 'poster'
                      ? 'Poster Studio'
                      : p.studio === 'caption'
                        ? 'Caption Writer Studio'
                        : 'News Studio'}{' '}
                    · ৳{p.amountBdt} · {p.paymentMethod}
                  </p>
                </div>
                {p.status === 'APPROVED' ? (
                  <GoldTierBadge variant="owned" label="OWNED" size="xs" />
                ) : p.status === 'PENDING' ? (
                  <GoldTierBadge variant="pending" label="PENDING" size="xs" />
                ) : (
                  <span className="font-mono text-[9px] font-bold text-rose-400 uppercase shrink-0">
                    REJECTED
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70 dark:border-white/5">
                <button
                  type="button"
                  onClick={() => handleCopyRef(p.paymentReference)}
                  className="inline-flex items-center gap-1 font-mono text-[10px] text-[#77DDF7] hover:underline"
                >
                  {copiedRef === p.paymentReference ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>Ref: {p.paymentReference}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenStudio(p.studio)}
                  className="text-[10px] font-semibold text-amber-300 hover:underline"
                >
                  Open Studio →
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
