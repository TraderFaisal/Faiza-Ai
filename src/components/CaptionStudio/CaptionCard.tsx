import React, { useState } from 'react';
import {
  Check,
  Copy,
  Heart,
  LayoutPanelTop,
  Newspaper,
  Palette,
  Share2,
  ChevronDown,
  Lock,
  Clock,
  Sparkles,
} from 'lucide-react';
import type {
  CaptionCategoryId,
  CaptionLanguage,
  CaptionLength,
  CaptionMood,
  CaptionStudioTarget,
  CaptionStyle,
} from '../../types/captionStudio.ts';
import { GoldCrownSvg, GoldTierBadge } from '../Billing/GoldTierBadge.tsx';
import {
  PREMIUM_CAPTION_PRICE_BDT,
  buildCaptionTeaser,
} from '../../services/captionStudio/captionPricing.ts';

export interface CaptionCardItem {
  id: string;
  text: string;
  category: CaptionCategoryId;
  categoryLabel: string;
  language: CaptionLanguage;
  mood: CaptionMood;
  length: CaptionLength;
  style: CaptionStyle;
  trending?: boolean;
  premiumQuote?: boolean;
}

interface CaptionCardProps {
  item: CaptionCardItem;
  accentHex?: string;
  isPremium?: boolean;
  isLocked?: boolean;
  isOwned?: boolean;
  isPending?: boolean;
  isFavorite?: boolean;
  showFavorite?: boolean;
  copiedId: string | null;
  onToggleFavorite?: (id: string) => void;
  onCopy: (item: CaptionCardItem) => void;
  onShare: (item: CaptionCardItem) => void;
  onSendToStudio: (item: CaptionCardItem, target: CaptionStudioTarget) => void;
  onUnlockPremium?: (item: CaptionCardItem) => void;
}

export const CaptionCard: React.FC<CaptionCardProps> = ({
  item,
  accentHex = '#67DFFF',
  isPremium = false,
  isLocked = false,
  isOwned = false,
  isPending = false,
  isFavorite = false,
  showFavorite = true,
  copiedId,
  onToggleFavorite,
  onCopy,
  onShare,
  onSendToStudio,
  onUnlockPremium,
}) => {
  const [posterMenuOpen, setPosterMenuOpen] = useState(false);
  const isCopied = copiedId === item.id;
  const isBengali = item.language === 'Bangla';
  const teaser = isLocked ? buildCaptionTeaser(item.text) : null;

  const handleNewsPosterField = (target: CaptionStudioTarget) => {
    setPosterMenuOpen(false);
    onSendToStudio(item, target);
  };

  const cardClasses = isPremium
    ? 'faiza-caption-card-premium'
    : 'faiza-caption-card';

  return (
    <article
      className={`group flex flex-col justify-between gap-4 rounded-2xl p-4 sm:p-5 ${cardClasses}`}
    >
      <div className="relative z-10 space-y-3">
        {/* Top Metadata + Glowing Badge */}
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-medium min-w-0">
            <span
              className="font-semibold"
              style={{ color: isPremium ? '#FDE047' : accentHex }}
            >
              {item.categoryLabel}
            </span>
            <span aria-hidden="true" className={isPremium ? 'text-amber-300/45' : 'text-slate-500'}>
              ·
            </span>
            <span className={isPremium ? 'text-amber-100/80' : 'text-slate-300/85'}>
              {item.language}
            </span>
            <span aria-hidden="true" className={isPremium ? 'text-amber-300/45' : 'text-slate-500'}>
              ·
            </span>
            <span className={isPremium ? 'text-amber-100/75' : 'text-slate-400'}>
              {item.mood}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isPremium && (
              isOwned ? (
                <GoldTierBadge variant="owned" label="OWNED" size="xs" />
              ) : isPending ? (
                <GoldTierBadge variant="pending" label="PENDING" size="xs" />
              ) : isLocked ? (
                <GoldTierBadge
                  variant="pro"
                  label="PREMIUM"
                  priceBdt={PREMIUM_CAPTION_PRICE_BDT}
                  size="xs"
                />
              ) : (
                <GoldTierBadge
                  variant="pro"
                  label="PREMIUM"
                  showPrice={false}
                  size="xs"
                />
              )
            )}

            {showFavorite && onToggleFavorite && (
              <button
                type="button"
                onClick={() => onToggleFavorite(item.id)}
                aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                className={`min-w-[34px] min-h-[34px] -my-1 -mr-1 rounded-lg flex items-center justify-center transition-colors shrink-0 ${
                  isFavorite
                    ? 'text-rose-400 bg-rose-500/15'
                    : isPremium
                      ? 'text-amber-200/70 hover:text-rose-300 hover:bg-white/10'
                      : 'text-slate-400 hover:text-rose-400 hover:bg-white/10'
                }`}
              >
                <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
              </button>
            )}
          </div>
        </div>

        {/* Caption Body — Full Text OR Teaser-Only Hook for Locked Premium */}
        {isLocked && teaser ? (
          <div className="space-y-2.5 select-none">
            <div className="flex items-center gap-1.5 text-[10.5px] font-mono uppercase tracking-wider text-yellow-200/90">
              <GoldCrownSvg className="w-3.5 h-3.5 shrink-0" />
              <span>Golden Preview · {teaser.hiddenWordCount} more words locked</span>
            </div>

            <p
              style={
                isBengali
                  ? { fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', sans-serif" }
                  : undefined
              }
              className={`font-semibold leading-relaxed faiza-plan-gold-text ${
                isBengali ? 'text-[17px] sm:text-[18px]' : 'text-[15.5px] sm:text-[16.5px]'
              }`}
            >
              “{teaser.preview}”
            </p>

            {/* Visually shrouded continuation bars (never exposes real locked text in DOM) */}
            <div className="space-y-1.5 pt-0.5" aria-hidden="true">
              <div className="h-3 w-11/12 rounded-full faiza-caption-teaser-line" />
              <div className="h-3 w-3/4 rounded-full faiza-caption-teaser-line" />
            </div>

            <p className="text-[11px] text-amber-100/75 leading-relaxed">
              Unlock the full emotionally crafted line for only{' '}
              <strong className="text-yellow-200 font-extrabold">৳{PREMIUM_CAPTION_PRICE_BDT}</strong>{' '}
              lifetime — or unlock all with a 7-Day+ plan.
            </p>
          </div>
        ) : (
          <p
            style={
              isBengali
                ? { fontFamily: "'Hind Siliguri', 'Noto Sans Bengali', sans-serif" }
                : undefined
            }
            className={`leading-relaxed select-text ${
              isPremium
                ? 'text-amber-50 font-medium drop-shadow-[0_1px_8px_rgba(250,204,21,0.12)]'
                : 'text-[#EDF2FB]'
            } ${
              isBengali ? 'text-[16px] sm:text-[17.5px]' : 'text-[15px] sm:text-[16px]'
            }`}
          >
            {item.text}
          </p>
        )}

        {/* Style / Meta Footer Row */}
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className={isPremium ? 'text-amber-200/75' : 'text-slate-400'}>
            {item.style}
          </span>
          <span aria-hidden="true" className={isPremium ? 'text-amber-300/40' : 'text-slate-600'}>
            ·
          </span>
          <span className={isPremium ? 'text-amber-200/75' : 'text-slate-400'}>
            {item.length}
          </span>
          {item.premiumQuote && (
            <>
              <span aria-hidden="true" className="text-amber-300/40">
                ·
              </span>
              <span className="inline-flex items-center gap-1 text-yellow-300 font-semibold">
                <Sparkles className="w-3 h-3" />
                Signature
              </span>
            </>
          )}
          {item.trending && (
            <>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="text-cyan-300 font-medium">Trending</span>
            </>
          )}
        </div>
      </div>

      {/* Actions */}
      {isLocked ? (
        <div className="relative z-10 pt-3 faiza-plan-gold-divider/0 border-t border-yellow-300/20 space-y-2">
          {isPending ? (
            <button
              type="button"
              onClick={() => onUnlockPremium?.(item)}
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold border border-amber-300/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 transition-colors"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Pending Verification · View Ref</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onUnlockPremium?.(item)}
              className="faiza-gold-cta w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-black tracking-wide"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Unlock Full Caption · ৳{PREMIUM_CAPTION_PRICE_BDT}</span>
            </button>
          )}
        </div>
      ) : (
        <div
          className={`relative z-10 space-y-2.5 pt-3 border-t ${
            isPremium ? 'border-yellow-300/20' : 'border-white/[0.08]'
          }`}
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onCopy(item)}
              className={`flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-all whitespace-nowrap ${
                isCopied
                  ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200 shadow-[0_0_14px_rgba(16,185,129,0.22)]'
                  : isPremium
                    ? 'border-yellow-300/40 bg-amber-400/12 text-yellow-100 hover:bg-amber-400/22 hover:border-yellow-200/70'
                    : 'border-white/12 bg-white/[0.05] text-[#E2E8F5] hover:bg-white/[0.1] hover:border-cyan-300/35'
              }`}
            >
              {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{isCopied ? 'Copied' : 'Copy'}</span>
            </button>

            <button
              type="button"
              onClick={() => onShare(item)}
              className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap ${
                isPremium
                  ? 'border-yellow-300/30 bg-black/35 text-amber-100 hover:bg-amber-400/15'
                  : 'border-white/12 bg-white/[0.04] text-[#DCE5F5] hover:bg-white/[0.1]'
              }`}
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => onSendToStudio(item, 'poster-text')}
              title="Insert directly into Poster Studio as an editable text layer"
              className="min-h-[38px] inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium bg-indigo-500/14 hover:bg-indigo-500/24 text-indigo-200 border border-indigo-400/25 transition-colors whitespace-nowrap"
            >
              <Palette className="w-3 h-3 shrink-0" />
              <span className="truncate">Poster</span>
            </button>

            <button
              type="button"
              onClick={() => onSendToStudio(item, 'news-editor')}
              title="Insert directly into News Studio editor as an editable text layer"
              className="min-h-[38px] inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium bg-cyan-500/14 hover:bg-cyan-500/24 text-[#8CE6FF] border border-cyan-400/25 transition-colors whitespace-nowrap"
            >
              <Newspaper className="w-3 h-3 shrink-0" />
              <span className="truncate">News Studio</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setPosterMenuOpen((v) => !v)}
                aria-expanded={posterMenuOpen}
                title="Send to News Poster headline, subtitle, or caption field"
                className="w-full min-h-[38px] inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium bg-amber-500/14 hover:bg-amber-500/24 text-amber-200 border border-amber-400/30 transition-colors whitespace-nowrap"
              >
                <LayoutPanelTop className="w-3 h-3 shrink-0" />
                <span className="truncate">News Poster</span>
                <ChevronDown className="w-3 h-3 shrink-0 opacity-80" />
              </button>

              {posterMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => setPosterMenuOpen(false)}
                  />
                  <div className="absolute right-0 bottom-full mb-1.5 z-30 w-44 rounded-xl border border-white/15 bg-[#111827] shadow-2xl p-1.5 space-y-0.5">
                    <p className="px-2.5 py-1 text-[10px] font-medium text-[#7C89A0]">
                      Insert into field
                    </p>
                    <button
                      type="button"
                      onClick={() => handleNewsPosterField('news-poster-headline')}
                      className="w-full text-left px-2.5 py-2 rounded-lg text-xs text-[#E2E8F5] hover:bg-white/10 transition-colors"
                    >
                      Headline
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNewsPosterField('news-poster-subtitle')}
                      className="w-full text-left px-2.5 py-2 rounded-lg text-xs text-[#E2E8F5] hover:bg-white/10 transition-colors"
                    >
                      Subtitle / Support
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNewsPosterField('news-poster-caption')}
                      className="w-full text-left px-2.5 py-2 rounded-lg text-xs text-[#E2E8F5] hover:bg-white/10 transition-colors"
                    >
                      Footer Caption
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </article>
  );
};
