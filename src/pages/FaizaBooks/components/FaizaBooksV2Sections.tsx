import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import {
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  CloudOff,
  Download,
  Flame,
  Gift,
  Layers,
  Quote,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { booksV2Client } from '../../../services/booksV2Client.ts';
import { booksClient } from '../../../services/booksClient.ts';
import {
  clearOfflineProgressQueue,
  drainOfflineProgressQueue,
  getOrCreateReaderDeviceId,
  listOfflineBooks,
  OFFLINE_SECURITY_DISCLAIMER,
  removeOfflineBook,
  type OfflineBookRecord,
} from '../../../services/books/offlineLibrary.ts';
import type {
  BookBannerItem,
  BookBundleItem,
  BookFavoriteQuoteItem,
  BookFlashSaleCampaign,
  BookGatewayPublicConfig,
  BookGiftItem,
  BookItem,
  BookOrderRecord,
  BookPriceAlertItem,
  BookReadingStats,
  BookRecommendationSection,
  BookRefundRequestItem,
  BookSubscriptionItem,
  BookSubscriptionPlanItem,
} from '../../../types/books.ts';
import {
  BookCard,
  BookCoverArt,
  BOOKS_BTN_PRIMARY,
  BOOKS_BTN_SECONDARY,
  BOOKS_INPUT,
  BOOKS_SURFACE,
  BooksEmpty,
  formatBdt,
} from './booksUi.tsx';

// ============================================================================
// SHARED MANUAL PAYMENT MODAL (MANUAL SEND MONEY ONLY)
// ============================================================================

export const ManualPaymentFieldsForm: React.FC<{
  totalBdt: number;
  title: string;
  subtitle?: string;
  manualGateway?: Omit<BookGatewayPublicConfig, 'configuredKeys' | 'updatedAt'> | null;
  manualPaymentGuide?: string;
  submitting: boolean;
  error: string | null;
  onCancel: () => void;
  onSubmit: (fields: { senderNumber: string; transactionId: string; paymentChannelLabel: string }) => void;
}> = ({ totalBdt, title, subtitle, manualGateway, manualPaymentGuide, submitting, error, onCancel, onSubmit }) => {
  const [channel, setChannel] = useState('bKash Send Money');
  const [senderNumber, setSenderNumber] = useState('');
  const [transactionId, setTransactionId] = useState('');

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit({
            senderNumber: senderNumber.trim(),
            transactionId: transactionId.trim(),
            paymentChannelLabel: channel,
          });
        }}
        className="w-full max-w-md rounded-2xl border border-stone-200 dark:border-white/15 bg-white dark:bg-[#111318] p-6 space-y-4 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold text-stone-900 dark:text-[#F4F1EA]">{title}</h3>
            {subtitle && <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1 rounded-lg hover:bg-stone-100 dark:hover:bg-white/10 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3.5 text-xs text-amber-900 dark:text-amber-200 space-y-1.5">
          <p className="font-semibold">Manual Send Money Only (Admin Approval)</p>
          <p className="leading-relaxed">
            Send <strong>{formatBdt(totalBdt)}</strong>
            {manualGateway?.merchantNumber ? (
              <> to <strong>{manualGateway.merchantNumber}</strong></>
            ) : (
              ' to the store merchant number configured by admin'
            )}
            , then submit your sender number and TrxID. Access unlocks after admin verification.
          </p>
          {(manualGateway?.instructions || manualPaymentGuide) && (
            <p className="opacity-85 whitespace-pre-line">{manualGateway?.instructions || manualPaymentGuide}</p>
          )}
        </div>

        {error && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-200">
            {error}
          </div>
        )}

        <div className="space-y-2">
          <label className="text-xs font-medium text-stone-600 dark:text-stone-300">Payment Channel</label>
          <div className="grid grid-cols-2 gap-2">
            {['bKash Send Money', 'Nagad Send Money', 'Rocket Send Money', 'Bank Transfer'].map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setChannel(opt)}
                className={`rounded-lg border px-3 py-2 text-xs font-medium text-left cursor-pointer ${
                  channel === opt
                    ? 'border-amber-600 dark:border-amber-400 bg-amber-500/10 text-stone-900 dark:text-[#F4F1EA]'
                    : 'border-stone-200 dark:border-white/10 text-stone-600 dark:text-stone-400'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          <input
            className={BOOKS_INPUT}
            placeholder="Sender Number (e.g. 01XXXXXXXXX)"
            value={senderNumber}
            onChange={(e) => setSenderNumber(e.target.value)}
            required
          />
          <input
            className={BOOKS_INPUT}
            placeholder="Transaction ID (TrxID)"
            value={transactionId}
            onChange={(e) => setTransactionId(e.target.value)}
            required
          />
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-stone-200 dark:border-white/10">
          <span className="text-xs text-stone-500 dark:text-stone-400">Payable Total</span>
          <span className="text-lg font-bold tabular-nums text-stone-900 dark:text-[#F4F1EA]">
            {formatBdt(totalBdt)}
          </span>
        </div>

        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className={`${BOOKS_BTN_SECONDARY} flex-1`}>
            Cancel
          </button>
          <button type="submit" disabled={submitting} className={`${BOOKS_BTN_PRIMARY} flex-1`}>
            {submitting ? 'Submitting...' : 'Submit for Approval'}
          </button>
        </div>
      </form>
    </div>
  );
};

// ============================================================================
// PROMO BANNERS CAROUSEL (WITH IMPRESSION & CLICK TRACKING)
// ============================================================================

export const PromoBannersCarousel: React.FC<{
  banners: BookBannerItem[];
  onNavigateCollection?: (col: string) => void;
}> = ({ banners, onNavigateCollection }) => {
  const trackedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    for (const b of banners.slice(0, 3)) {
      if (!trackedRef.current.has(b.id)) {
        trackedRef.current.add(b.id);
        void booksV2Client.trackBannerEvent(b.id, 'impression');
      }
    }
  }, [banners]);

  if (!banners.length) return null;

  return (
    <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {banners.slice(0, 4).map((b) => (
        <div
          key={b.id}
          className="relative overflow-hidden rounded-2xl border border-stone-200 dark:border-white/10 bg-stone-900 min-h-[160px] flex items-end p-5"
        >
          {b.imageUrl && (
            <img
              src={b.imageUrl}
              alt={b.title}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-55"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
          <div className="relative z-10 space-y-1.5 text-white">
            <h3 className="text-lg font-bold leading-snug">{b.title}</h3>
            {b.subtitle && <p className="text-xs text-stone-200 max-w-md">{b.subtitle}</p>}
            <button
              type="button"
              onClick={() => {
                void booksV2Client.trackBannerEvent(b.id, 'click');
                if (b.targetCollection && onNavigateCollection) {
                  onNavigateCollection(b.targetCollection);
                } else if (b.destinationUrl) {
                  window.location.href = b.destinationUrl;
                }
              }}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#14110A] text-xs font-semibold px-3.5 py-1.5 cursor-pointer"
            >
              {b.ctaText || 'Explore'}
            </button>
          </div>
        </div>
      ))}
    </section>
  );
};

// ============================================================================
// FLASH SALE & DAILY DEALS LIVE COUNTDOWN
// ============================================================================

function formatRemaining(ms: number): string {
  if (ms <= 0) return 'Ended';
  const totalSec = Math.floor(ms / 1000);
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return d > 0 ? `${d}d ${pad(h)}h ${pad(m)}m` : `${pad(h)}:${pad(m)}:${pad(s)}`;
}

export const FlashSalesSection: React.FC<{
  onViewDetails: (book: BookItem) => void;
  onBuyOrOpen: (book: BookItem) => void;
  onToggleWishlist?: (book: BookItem) => void;
}> = ({ onViewDetails, onBuyOrOpen, onToggleWishlist }) => {
  const [campaigns, setCampaigns] = useState<BookFlashSaleCampaign[]>([]);
  const [offsetMs, setOffsetMs] = useState(0);
  const [tick, setTick] = useState(Date.now());

  useEffect(() => {
    let active = true;
    void booksV2Client
      .getFlashSales()
      .then((res) => {
        if (!active) return;
        setCampaigns(res.campaigns || []);
        const serverNow = new Date(res.serverNow).getTime();
        if (!Number.isNaN(serverNow)) setOffsetMs(serverNow - Date.now());
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!campaigns.length) return;
    const t = window.setInterval(() => setTick(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [campaigns.length]);

  const nowMs = tick + offsetMs;
  const visible = campaigns.filter((c) => new Date(c.endsAt).getTime() > nowMs && c.items.some((i) => i.book));
  if (!visible.length) return null;

  return (
    <div className="space-y-8">
      {visible.map((camp) => {
        const remaining = new Date(camp.endsAt).getTime() - nowMs;
        return (
          <section key={camp.id} className={`${BOOKS_SURFACE} p-5 sm:p-6 space-y-5`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 dark:border-white/10 pb-4">
              <div className="space-y-0.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5" />
                  {camp.campaignType === 'daily_deal' ? 'Daily Deal' : 'Flash Sale'}
                </p>
                <h2 className="text-xl font-bold text-stone-900 dark:text-[#F4F1EA]">{camp.title}</h2>
                {camp.subtitle && <p className="text-xs text-stone-500 dark:text-stone-400">{camp.subtitle}</p>}
              </div>
              <div className="flex items-center gap-2 rounded-lg bg-stone-900 dark:bg-amber-400 text-stone-50 dark:text-[#14110A] px-3.5 py-2 text-xs font-semibold tabular-nums">
                <Clock className="w-3.5 h-3.5" />
                <span>Ends in {formatRemaining(remaining)}</span>
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
              {camp.items
                .filter((it): it is typeof it & { book: BookItem } => Boolean(it.book))
                .slice(0, 8)
                .map((it) => (
                  <BookCard
                    key={it.id}
                    book={it.book}
                    onViewDetails={onViewDetails}
                    onBuyOrOpen={onBuyOrOpen}
                    onToggleWishlist={onToggleWishlist}
                  />
                ))}
            </div>
          </section>
        );
      })}
    </div>
  );
};

// ============================================================================
// AI RECOMMENDATIONS SHELF
// ============================================================================

export const RecommendationsShelf: React.FC<{
  bookId?: string;
  isSignedIn: boolean;
  onViewDetails: (book: BookItem) => void;
  onBuyOrOpen: (book: BookItem) => void;
  onToggleWishlist?: (book: BookItem) => void;
}> = ({ bookId, isSignedIn, onViewDetails, onBuyOrOpen, onToggleWishlist }) => {
  const [sections, setSections] = useState<BookRecommendationSection[]>([]);

  const load = useCallback(async () => {
    try {
      const res = await booksV2Client.getRecommendations(bookId);
      setSections(res.sections || []);
    } catch {
      setSections([]);
    }
  }, [bookId]);

  useEffect(() => {
    void load();
  }, [load, isSignedIn]);

  const handleDismiss = async (bid: string) => {
    if (!isSignedIn) return;
    try {
      await booksV2Client.dismissRecommendation(bid);
      setSections((prev) =>
        prev.map((sec) => ({ ...sec, books: sec.books.filter((b) => b.id !== bid) }))
      );
    } catch {
      // ignore
    }
  };

  const active = sections.filter((s) => s.books.length > 0);
  if (!active.length) return null;

  return (
    <div className="space-y-8">
      {active.map((sec) => (
        <section key={sec.sectionKey} className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-stone-900 dark:text-[#F4F1EA] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              {sec.title}
            </h2>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
            {sec.books.slice(0, 4).map((b) => (
              <div key={b.id} className="relative flex flex-col">
                {isSignedIn && (
                  <button
                    type="button"
                    title="Not interested"
                    onClick={() => void handleDismiss(b.id)}
                    className="absolute bottom-[98px] right-2 z-10 w-6 h-6 rounded-full bg-black/65 text-white flex items-center justify-center opacity-0 hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                    aria-label="Dismiss recommendation"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
                <BookCard
                  book={b}
                  onViewDetails={onViewDetails}
                  onBuyOrOpen={onBuyOrOpen}
                  onToggleWishlist={onToggleWishlist}
                />
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
};

// ============================================================================
// PRICE DROP ALERTS BELL BUTTON
// ============================================================================

export const AlertsBellButton: React.FC<{ isSignedIn: boolean; onOpenBook?: (bookId: string) => void }> = ({
  isSignedIn,
  onOpenBook,
}) => {
  const [open, setOpen] = useState(false);
  const [alerts, setAlerts] = useState<BookPriceAlertItem[]>([]);
  const [unread, setUnread] = useState(0);

  const load = useCallback(async () => {
    if (!isSignedIn) return;
    try {
      const res = await booksV2Client.getAlerts();
      setAlerts(res.alerts || []);
      setUnread(res.unreadCount || 0);
    } catch {
      // ignore
    }
  }, [isSignedIn]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!isSignedIn) return null;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          if (!open && unread > 0) {
            void booksV2Client.markAlertsRead().then(() => setUnread(0)).catch(() => undefined);
          }
        }}
        aria-label="Price drop alerts"
        className="relative p-2 rounded-lg border border-stone-300 dark:border-white/15 bg-white dark:bg-white/[0.04] hover:bg-stone-100 dark:hover:bg-white/[0.08] cursor-pointer"
      >
        <Bell className="w-4 h-4" />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-xl border border-stone-200 dark:border-white/15 bg-white dark:bg-[#111318] shadow-2xl z-40 p-3 space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-semibold text-stone-900 dark:text-[#F4F1EA]">Price Drop Alerts</span>
            <button type="button" onClick={() => setOpen(false)} className="p-1 cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {alerts.length === 0 ? (
            <p className="text-xs text-stone-500 dark:text-stone-400 px-1 py-4 text-center">
              No price drop notifications yet. Save books to your wishlist to track discounts.
            </p>
          ) : (
            <div className="max-h-72 overflow-y-auto divide-y divide-stone-200/70 dark:divide-white/10">
              {alerts.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onOpenBook?.(a.bookId);
                  }}
                  className="w-full text-left py-2.5 px-1.5 hover:bg-stone-100/70 dark:hover:bg-white/[0.05] rounded cursor-pointer"
                >
                  <p className="text-xs font-semibold text-stone-900 dark:text-[#F4F1EA]">{a.bookTitle || 'Book Deal'}</p>
                  <p className="text-[11px] text-stone-600 dark:text-stone-300 mt-0.5">{a.message}</p>
                  <p className="text-[10px] text-stone-400 mt-0.5 tabular-nums">
                    {formatBdt(a.oldPriceBdt)} → {formatBdt(a.newPriceBdt)}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// BOOK BUNDLES VIEW
// ============================================================================

export const BundlesView: React.FC<{
  isSignedIn: boolean;
  manualPaymentGuide?: string;
  onRequireSignIn: () => void;
  onOrderSuccess: (msg: string) => void;
}> = ({ isSignedIn, manualPaymentGuide, onRequireSignIn, onOrderSuccess }) => {
  const [bundles, setBundles] = useState<BookBundleItem[]>([]);
  const [manualGw, setManualGw] = useState<Omit<BookGatewayPublicConfig, 'configuredKeys' | 'updatedAt'> | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeBundle, setActiveBundle] = useState<BookBundleItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    void Promise.all([booksV2Client.getBundles(), booksClient.getPaymentMethods()])
      .then(([bRes, pRes]) => {
        setBundles(bRes.bundles || []);
        setManualGw(pRes.methods.find((m) => m.gateway === 'manual') || null);
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [isSignedIn]);

  const handleOrder = async (fields: { senderNumber: string; transactionId: string; paymentChannelLabel: string }) => {
    if (!activeBundle) return;
    setSubmitting(true);
    setErr(null);
    try {
      const res = await booksV2Client.orderBundle(activeBundle.id, fields);
      setActiveBundle(null);
      onOrderSuccess(`Bundle order ${res.order.orderRef} submitted for manual admin verification.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to submit bundle order.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="py-12 text-center text-sm text-stone-500">Loading book bundles...</div>;
  if (!bundles.length) {
    return (
      <BooksEmpty
        title="No bundles available yet"
        description="When the administrator curates multi-book discount packs, they will appear here with automatic savings."
      />
    );
  }

  return (
    <section className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">Curated Book Bundles</h1>
        <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">
          Save more with curated book collections. Manual Send Money approval unlocks every book in the bundle.
        </p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {bundles.map((bundle) => {
          const payable = bundle.effectivePriceBdt ?? bundle.bundlePriceBdt;
          return (
            <div key={bundle.id} className={`${BOOKS_SURFACE} p-5 flex flex-col gap-4`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300 flex items-center gap-1">
                    <Layers className="w-3.5 h-3.5" />
                    {bundle.books.length}-Book Collection
                  </p>
                  <h2 className="text-lg font-bold text-stone-900 dark:text-[#F4F1EA] mt-0.5">{bundle.title}</h2>
                  {bundle.description && (
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 leading-relaxed">{bundle.description}</p>
                  )}
                </div>
                {bundle.discountPercent > 0 && (
                  <span className="px-2 py-1 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-semibold tabular-nums shrink-0">
                    -{bundle.discountPercent}%
                  </span>
                )}
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {bundle.books.slice(0, 4).map((b) => (
                  <div key={b.id} className="space-y-1">
                    <div className="aspect-[3/4] rounded-lg overflow-hidden bg-stone-100 dark:bg-[#161920]">
                      <BookCoverArt title={b.title} coverUrl={b.coverUrl} categoryName={b.categoryName} />
                    </div>
                    <p className="text-[11px] text-stone-700 dark:text-stone-300 line-clamp-1">{b.title}</p>
                  </div>
                ))}
              </div>

              {Boolean(bundle.ownedBookCount) && (
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                  Includes {bundle.ownedBookCount} book{bundle.ownedBookCount === 1 ? '' : 's'} you already own
                  {bundle.reduceForOwned ? ' — bundle price adjusted automatically.' : '.'}
                </p>
              )}

              <div className="mt-auto pt-3 border-t border-stone-200 dark:border-white/10 flex items-center justify-between gap-3">
                <div className="tabular-nums">
                  <span className="text-xl font-bold text-stone-900 dark:text-[#F4F1EA]">{formatBdt(payable)}</span>
                  {bundle.originalTotalBdt > payable && (
                    <span className="ml-2 text-xs line-through text-stone-400">{formatBdt(bundle.originalTotalBdt)}</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!isSignedIn) return onRequireSignIn();
                    setErr(null);
                    setActiveBundle(bundle);
                  }}
                  className={BOOKS_BTN_PRIMARY}
                >
                  Buy Bundle
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {activeBundle && (
        <ManualPaymentFieldsForm
          title={`Order Bundle: ${activeBundle.title}`}
          subtitle={`${activeBundle.books.length} books included`}
          totalBdt={activeBundle.effectivePriceBdt ?? activeBundle.bundlePriceBdt}
          manualGateway={manualGw}
          manualPaymentGuide={manualPaymentGuide}
          submitting={submitting}
          error={err}
          onCancel={() => setActiveBundle(null)}
          onSubmit={(f) => void handleOrder(f)}
        />
      )}
    </section>
  );
};

// ============================================================================
// BOOKSTORE-ONLY MEMBERSHIP VIEW (ISOLATED FROM FAIZA AI MODULES)
// ============================================================================

export const MembershipView: React.FC<{
  isSignedIn: boolean;
  manualPaymentGuide?: string;
  onRequireSignIn: () => void;
  onOrderSuccess: (msg: string) => void;
}> = ({ isSignedIn, manualPaymentGuide, onRequireSignIn, onOrderSuccess }) => {
  const [plans, setPlans] = useState<BookSubscriptionPlanItem[]>([]);
  const [activeSub, setActiveSub] = useState<BookSubscriptionItem | null>(null);
  const [manualGw, setManualGw] = useState<Omit<BookGatewayPublicConfig, 'configuredKeys' | 'updatedAt'> | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<BookSubscriptionPlanItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [pRes, gwRes] = await Promise.all([
        booksV2Client.getMembershipPlans(),
        booksClient.getPaymentMethods(),
      ]);
      setPlans(pRes.plans || []);
      setManualGw(gwRes.methods.find((m) => m.gateway === 'manual') || null);
      if (isSignedIn) {
        const my = await booksV2Client.getMyMembership();
        setActiveSub(my.active);
      } else {
        setActiveSub(null);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [isSignedIn]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleOrder = async (fields: { senderNumber: string; transactionId: string; paymentChannelLabel: string }) => {
    if (!selectedPlan) return;
    setSubmitting(true);
    setErr(null);
    try {
      const res = await booksV2Client.orderMembership(selectedPlan.id, fields);
      setSelectedPlan(null);
      await load();
      onOrderSuccess(`Membership request ${res.order.orderRef} submitted for manual admin approval.`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to request membership.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="py-12 text-center text-sm text-stone-500">Loading bookstore memberships...</div>;

  return (
    <section className="space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">FAIZA BOOKS Reading Pass</h1>
        <p className="text-sm text-stone-600 dark:text-stone-300 max-w-2xl">
          Optional monthly or yearly reading access strictly for participating ebooks inside FAIZA BOOKS.
        </p>
        <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            <strong>Bookstore-Only Scope:</strong> This membership unlocks eligible books inside FAIZA BOOKS only. It does{' '}
            <strong>not</strong> modify or unlock FAIZA AI chat, voice, Motion Studio, Poster Studio, Photo Studio, or any other module.
          </span>
        </div>
      </div>

      {activeSub && (
        <div className={`${BOOKS_SURFACE} p-4 border-emerald-500/40 flex flex-wrap items-center justify-between gap-3`}>
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <div>
              <p className="text-sm font-semibold text-stone-900 dark:text-[#F4F1EA]">
                Active Pass: {activeSub.planName || 'FAIZA BOOKS Pass'}
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Valid until {activeSub.expiresAt ? new Date(activeSub.expiresAt).toLocaleDateString() : '—'}
              </p>
            </div>
          </div>
        </div>
      )}

      {!plans.length ? (
        <BooksEmpty
          title="Reading Pass plans are currently paused"
          description="The store administrator can enable monthly or yearly Bookstore-Only plans anytime from Admin Console."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl">
          {plans.map((plan) => (
            <div key={plan.id} className={`${BOOKS_SURFACE} p-6 flex flex-col gap-4`}>
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  {plan.billingCycle === 'yearly' ? 'Annual Reading Pass' : 'Monthly Reading Pass'}
                </p>
                <h2 className="text-xl font-bold text-stone-900 dark:text-[#F4F1EA]">{plan.name}</h2>
                <p className="text-xs text-stone-500 dark:text-stone-400">{plan.description}</p>
              </div>
              <div className="flex items-baseline gap-2 tabular-nums">
                <span className="text-3xl font-bold text-stone-900 dark:text-[#F4F1EA]">{formatBdt(plan.priceBdt)}</span>
                <span className="text-xs text-stone-500">/ {plan.durationDays} days</span>
                {plan.originalPriceBdt > plan.priceBdt && (
                  <span className="text-xs line-through text-stone-400 ml-1">{formatBdt(plan.originalPriceBdt)}</span>
                )}
              </div>
              <ul className="space-y-1.5 text-xs text-stone-600 dark:text-stone-300">
                {plan.benefits.map((b, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>{b}</span>
                  </li>
                ))}
                {plan.memberDiscountPercent > 0 && (
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>{plan.memberDiscountPercent}% member discount on eligible books</span>
                  </li>
                )}
              </ul>
              <button
                type="button"
                onClick={() => {
                  if (!isSignedIn) return onRequireSignIn();
                  setErr(null);
                  setSelectedPlan(plan);
                }}
                className={`${BOOKS_BTN_PRIMARY} mt-auto w-full`}
              >
                Request Membership (Manual Payment)
              </button>
            </div>
          ))}
        </div>
      )}

      {selectedPlan && (
        <ManualPaymentFieldsForm
          title={`Subscribe: ${selectedPlan.name}`}
          subtitle="Bookstore-Only access · Manual admin approval"
          totalBdt={selectedPlan.priceBdt}
          manualGateway={manualGw}
          manualPaymentGuide={manualPaymentGuide}
          submitting={submitting}
          error={err}
          onCancel={() => setSelectedPlan(null)}
          onSubmit={(f) => void handleOrder(f)}
        />
      )}
    </section>
  );
};

// ============================================================================
// READING STATS, STREAK, HEATMAP & GOALS PANEL
// ============================================================================

export const ReadingStatsPanel: React.FC<{ isSignedIn: boolean }> = ({ isSignedIn }) => {
  const [stats, setStats] = useState<BookReadingStats | null>(null);
  const [editing, setEditing] = useState(false);
  const [bookGoal, setBookGoal] = useState(4);
  const [minGoal, setMinGoal] = useState(20);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!isSignedIn) return;
    try {
      const s = await booksV2Client.getReadingStats();
      setStats(s);
      setBookGoal(s.monthlyBookGoal);
      setMinGoal(s.dailyMinutesGoal);
    } catch {
      // ignore
    }
  }, [isSignedIn]);

  useEffect(() => {
    void load();
  }, [load]);

  const heatmapDays = useMemo(() => {
    if (!stats) return [];
    const map = new Map(stats.dailyActivity.map((d) => [d.activityDate, d]));
    const out: Array<{ key: string; minutes: number; qualifies: boolean }> = [];
    const now = new Date();
    for (let i = 27; i >= 0; i -= 1) {
      const d = new Date(now.getTime() - i * 86400_000);
      const key = d.toISOString().slice(0, 10);
      const entry = map.get(key);
      out.push({
        key,
        minutes: entry ? Math.round(entry.readingSeconds / 60) : 0,
        qualifies: Boolean(entry?.qualifiesStreak),
      });
    }
    return out;
  }, [stats]);

  if (!isSignedIn || !stats) return null;

  const saveGoals = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await booksV2Client.updateReadingGoals({
        monthlyBookGoal: bookGoal,
        dailyMinutesGoal: minGoal,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Dhaka',
        remindersEnabled: true,
      });
      setEditing(false);
      await load();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={`${BOOKS_SURFACE} p-5 space-y-5`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Flame className="w-5 h-5 text-amber-600 dark:text-amber-400" />
          <h2 className="text-base font-bold text-stone-900 dark:text-[#F4F1EA]">Reading Streak & Monthly Goals</h2>
        </div>
        <button type="button" onClick={() => setEditing((v) => !v)} className={`${BOOKS_BTN_SECONDARY} text-xs py-1.5`}>
          <Target className="w-3.5 h-3.5" />
          {editing ? 'Cancel' : 'Edit Goals'}
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 tabular-nums">
        <div className="space-y-0.5">
          <p className="text-[11px] text-stone-500 dark:text-stone-400">Current Streak</p>
          <p className="text-2xl font-bold text-stone-900 dark:text-[#F4F1EA]">{stats.currentStreak}d</p>
        </div>
        <div className="space-y-0.5">
          <p className="text-[11px] text-stone-500 dark:text-stone-400">Longest Streak</p>
          <p className="text-2xl font-bold text-stone-900 dark:text-[#F4F1EA]">{stats.longestStreak}d</p>
        </div>
        <div className="space-y-0.5">
          <p className="text-[11px] text-stone-500 dark:text-stone-400">This Month</p>
          <p className="text-2xl font-bold text-stone-900 dark:text-[#F4F1EA]">
            {stats.booksCompletedThisMonth}/{stats.monthlyBookGoal}
          </p>
        </div>
        <div className="space-y-0.5">
          <p className="text-[11px] text-stone-500 dark:text-stone-400">Last 7 Days</p>
          <p className="text-2xl font-bold text-stone-900 dark:text-[#F4F1EA]">{stats.weeklyMinutes}m</p>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex justify-between text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
          <span>Monthly book goal progress</span>
          <span>{stats.monthlyGoalPercent}%</span>
        </div>
        <div className="h-2 rounded-full bg-stone-200 dark:bg-white/10 overflow-hidden">
          <div className="h-full bg-amber-600 dark:bg-amber-400 rounded-full" style={{ width: `${stats.monthlyGoalPercent}%` }} />
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-[11px] text-stone-500 dark:text-stone-400 flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5" />
          Last 28 days reading activity
        </p>
        <div className="grid grid-cols-7 sm:grid-cols-14 gap-1.5">
          {heatmapDays.map((d) => (
            <div
              key={d.key}
              title={`${d.key}: ${d.minutes} min`}
              className={`h-4 rounded-sm ${
                d.qualifies
                  ? 'bg-emerald-500 dark:bg-emerald-400'
                  : d.minutes > 0
                    ? 'bg-amber-400/60'
                    : 'bg-stone-200 dark:bg-white/10'
              }`}
            />
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-3 pt-1">
        {stats.badges.map((b) => (
          <div
            key={b.key}
            className={`inline-flex items-center gap-1.5 text-xs ${
              b.achieved ? 'text-emerald-700 dark:text-emerald-400 font-semibold' : 'text-stone-400'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>{b.label}</span>
          </div>
        ))}
      </div>

      {editing && (
        <form onSubmit={(e) => void saveGoals(e)} className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-stone-200 dark:border-white/10">
          <div>
            <label className="text-[11px] text-stone-500 block mb-1">Books per month</label>
            <input
              type="number"
              min={1}
              max={100}
              className={BOOKS_INPUT}
              value={bookGoal}
              onChange={(e) => setBookGoal(Number(e.target.value))}
            />
          </div>
          <div>
            <label className="text-[11px] text-stone-500 block mb-1">Minutes per day</label>
            <input
              type="number"
              min={5}
              max={480}
              className={BOOKS_INPUT}
              value={minGoal}
              onChange={(e) => setMinGoal(Number(e.target.value))}
            />
          </div>
          <div className="flex items-end">
            <button type="submit" disabled={saving} className={`${BOOKS_BTN_PRIMARY} w-full`}>
              {saving ? 'Saving...' : 'Save Goals'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

// ============================================================================
// OFFLINE LIBRARY & SYNC SECTION
// ============================================================================

export const OfflineLibrarySection: React.FC<{
  onReadOffline?: (bookId: string, title: string) => void;
}> = ({ onReadOffline }) => {
  const [items, setItems] = useState<Array<Omit<OfflineBookRecord, 'pdfBytes'>>>([]);
  const [queuedCount, setQueuedCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [books, q] = await Promise.all([listOfflineBooks(), drainOfflineProgressQueue()]);
      setItems(books);
      setQueuedCount(q.length);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSyncQueue = async () => {
    setSyncing(true);
    setSyncMsg(null);
    try {
      const q = await drainOfflineProgressQueue();
      if (!q.length) {
        setSyncMsg('Everything is already synced across devices.');
        return;
      }
      const res = await booksV2Client.syncOfflineProgress(q, getOrCreateReaderDeviceId());
      await clearOfflineProgressQueue(q.map((x) => x.bookId));
      setQueuedCount(0);
      setSyncMsg(`Synced ${res.synced} reading progress update${res.synced === 1 ? '' : 's'}.`);
    } catch (e) {
      setSyncMsg(e instanceof Error ? e.message : 'Sync failed — will retry when online.');
    } finally {
      setSyncing(false);
    }
  };

  if (!items.length && !queuedCount) return null;

  return (
    <div className={`${BOOKS_SURFACE} p-5 space-y-4`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-stone-900 dark:text-[#F4F1EA] flex items-center gap-2">
            <CloudOff className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            Offline Library ({items.length})
          </h3>
          <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 max-w-xl">
            {OFFLINE_SECURITY_DISCLAIMER}
          </p>
        </div>
        <button type="button" disabled={syncing} onClick={() => void handleSyncQueue()} className={`${BOOKS_BTN_SECONDARY} text-xs py-1.5`}>
          <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
          Sync Progress{queuedCount ? ` (${queuedCount})` : ''}
        </button>
      </div>
      {syncMsg && <p className="text-xs text-emerald-700 dark:text-emerald-400">{syncMsg}</p>}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {items.map((it) => (
          <div key={it.bookId} className="rounded-lg border border-stone-200 dark:border-white/10 p-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold truncate">{it.title}</p>
              <p className="text-[11px] text-stone-500 tabular-nums">
                {(it.sizeBytes / (1024 * 1024)).toFixed(1)} MB · Saved {new Date(it.savedAt).toLocaleDateString()}
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {onReadOffline && (
                <button
                  type="button"
                  onClick={() => onReadOffline(it.bookId, it.title)}
                  className="p-1.5 rounded bg-stone-900 text-white dark:bg-amber-400 dark:text-[#14110A] cursor-pointer"
                  aria-label="Open offline copy"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => void removeOfflineBook(it.bookId).then(load)}
                className="p-1.5 rounded hover:bg-rose-500/15 text-rose-500 cursor-pointer"
                aria-label="Remove offline copy"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// FAVORITE QUOTES VIEW + SHAREABLE QUOTE CARD EXPORT
// ============================================================================

const QUOTE_THEMES: Record<string, { label: string; className: string }> = {
  parchment: {
    label: 'Warm Paper',
    className: 'bg-[#F5EFE2] text-[#241E14] border-[#DDD2BA]',
  },
  obsidian: {
    label: 'Editorial Dark',
    className: 'bg-gradient-to-br from-[#141720] via-[#1B1F2B] to-[#0B0D12] text-[#F5EFE2] border-white/15',
  },
  emerald: {
    label: 'Deep Forest',
    className: 'bg-gradient-to-br from-[#0F2E28] to-[#071916] text-[#F3EFE4] border-emerald-400/20',
  },
  amber: {
    label: 'Gilded Dusk',
    className: 'bg-gradient-to-br from-[#2B1F10] via-[#3A2812] to-[#19120A] text-[#FDF2DC] border-amber-300/25',
  },
};

export const QuotesView: React.FC<{ isSignedIn: boolean; onRequireSignIn: () => void }> = ({
  isSignedIn,
  onRequireSignIn,
}) => {
  const [quotes, setQuotes] = useState<BookFavoriteQuoteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [bookTitle, setBookTitle] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [pageNumber, setPageNumber] = useState(1);
  const [quoteText, setQuoteText] = useState('');
  const [personalNote, setPersonalNote] = useState('');
  const [themeKey, setThemeKey] = useState('obsidian');
  const [saving, setSaving] = useState(false);
  const [shareQuote, setShareQuote] = useState<BookFavoriteQuoteItem | null>(null);
  const [shareTheme, setShareTheme] = useState('obsidian');
  const cardRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async () => {
    if (!isSignedIn) {
      setLoading(false);
      return;
    }
    try {
      const res = await booksV2Client.getQuotes();
      setQuotes(res.quotes || []);
    } finally {
      setLoading(false);
    }
  }, [isSignedIn]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteText.trim() || !bookTitle.trim()) return;
    setSaving(true);
    try {
      await booksV2Client.createQuote({
        bookTitle: bookTitle.trim(),
        authorName: authorName.trim(),
        pageNumber,
        quoteText: quoteText.trim(),
        personalNote: personalNote.trim(),
        themeKey,
      });
      setBookTitle('');
      setAuthorName('');
      setQuoteText('');
      setPersonalNote('');
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleExportPng = async () => {
    if (!cardRef.current || !shareQuote) return;
    const dataUrl = await toPng(cardRef.current, { pixelRatio: 2, cacheBust: true });
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `faiza-quote-${shareQuote.id.slice(0, 8)}.png`;
    a.click();
  };

  if (!isSignedIn) {
    return (
      <BooksEmpty
        title="Sign in to save your favorite quotes"
        description="Highlight lines while reading and turn them into clean editorial quote cards."
        action={<button type="button" onClick={onRequireSignIn} className={BOOKS_BTN_PRIMARY}>Sign In</button>}
      />
    );
  }

  return (
    <section className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">My Favorite Quotes</h1>
        <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">
          Collect memorable passages and download shareable PNG quote cards.
        </p>
      </div>

      <form onSubmit={(e) => void handleAdd(e)} className={`${BOOKS_SURFACE} p-5 space-y-3`}>
        <h2 className="text-sm font-semibold">Add a Quote</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input className={BOOKS_INPUT} placeholder="Book title *" value={bookTitle} onChange={(e) => setBookTitle(e.target.value)} required />
          <input className={BOOKS_INPUT} placeholder="Author (optional)" value={authorName} onChange={(e) => setAuthorName(e.target.value)} />
          <input type="number" min={1} className={BOOKS_INPUT} placeholder="Page #" value={pageNumber} onChange={(e) => setPageNumber(Number(e.target.value) || 1)} />
        </div>
        <textarea rows={3} className={BOOKS_INPUT} placeholder="Paste or type the quote passage *" value={quoteText} onChange={(e) => setQuoteText(e.target.value)} required />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input className={BOOKS_INPUT} placeholder="Personal note (optional)" value={personalNote} onChange={(e) => setPersonalNote(e.target.value)} />
          <select className={BOOKS_INPUT} value={themeKey} onChange={(e) => setThemeKey(e.target.value)}>
            {Object.entries(QUOTE_THEMES).map(([k, v]) => (
              <option key={k} value={k}>Card theme: {v.label}</option>
            ))}
          </select>
        </div>
        <button type="submit" disabled={saving} className={BOOKS_BTN_PRIMARY}>
          <Quote className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save Quote'}
        </button>
      </form>

      {loading ? (
        <p className="text-sm text-stone-500">Loading quotes...</p>
      ) : quotes.length === 0 ? (
        <BooksEmpty title="No quotes saved yet" description="Save lines directly from the PDF reader or add one above." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {quotes.map((q) => {
            const t = QUOTE_THEMES[q.themeKey] || QUOTE_THEMES.obsidian;
            return (
              <article key={q.id} className={`rounded-2xl border p-5 flex flex-col gap-3 ${t.className}`}>
                <p className="font-serif text-base leading-relaxed">“{q.quoteText}”</p>
                {q.personalNote && <p className="text-xs opacity-75 italic">Note: {q.personalNote}</p>}
                <div className="mt-auto pt-3 border-t border-current/15 flex items-center justify-between gap-2 text-xs">
                  <span className="truncate opacity-80">
                    {q.bookTitle}{q.authorName ? ` · ${q.authorName}` : ''} · p.{q.pageNumber}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setShareTheme(q.themeKey || 'obsidian');
                        setShareQuote(q);
                      }}
                      className="px-2.5 py-1 rounded bg-white/15 hover:bg-white/25 text-[11px] font-medium cursor-pointer"
                    >
                      Share Card
                    </button>
                    <button
                      type="button"
                      onClick={() => void booksV2Client.deleteQuote(q.id).then(load)}
                      className="p-1.5 rounded hover:bg-rose-500/20 text-rose-400 cursor-pointer"
                      aria-label="Delete quote"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {shareQuote && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#111318] border border-stone-200 dark:border-white/15 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Export Quote Card</h3>
              <button type="button" onClick={() => setShareQuote(null)} className="p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              ref={cardRef}
              className={`rounded-2xl border p-8 space-y-5 ${(QUOTE_THEMES[shareTheme] || QUOTE_THEMES.obsidian).className}`}
            >
              <Quote className="w-6 h-6 opacity-50" />
              <p className="font-serif text-xl leading-relaxed">“{shareQuote.quoteText}”</p>
              <div className="pt-4 border-t border-current/15 flex items-end justify-between gap-3 text-xs">
                <div>
                  <p className="font-semibold">{shareQuote.bookTitle}</p>
                  <p className="opacity-75">
                    {shareQuote.authorName || 'Curated Edition'} · Page {shareQuote.pageNumber}
                  </p>
                </div>
                <div className="text-right opacity-70 text-[10px] leading-tight">
                  <p className="font-semibold tracking-widest uppercase">FAIZA BOOKS</p>
                  <p>Developed by Faisal Ahmed.</p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-1.5">
                {Object.entries(QUOTE_THEMES).map(([k, v]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setShareTheme(k)}
                    className={`px-2.5 py-1 rounded text-[11px] border cursor-pointer ${
                      shareTheme === k ? 'border-amber-500 font-semibold' : 'border-stone-300 dark:border-white/15'
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => void handleExportPng()} className={BOOKS_BTN_PRIMARY}>
                <Download className="w-4 h-4" />
                Download PNG
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

// ============================================================================
// GIFTS & REFUNDS VIEWS
// ============================================================================

export const GiftsView: React.FC<{
  isSignedIn: boolean;
  onRequireSignIn: () => void;
  onClaimed: (msg: string) => void;
}> = ({ isSignedIn, onRequireSignIn, onClaimed }) => {
  const [sent, setSent] = useState<BookGiftItem[]>([]);
  const [received, setReceived] = useState<BookGiftItem[]>([]);
  const [code, setCode] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!isSignedIn) return;
    try {
      const res = await booksV2Client.getMyGifts();
      setSent(res.sent || []);
      setReceived(res.received || []);
    } catch {
      // ignore
    }
  }, [isSignedIn]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setClaiming(true);
    setErr(null);
    try {
      const res = await booksV2Client.claimGift(code.trim().toUpperCase());
      setCode('');
      await load();
      onClaimed(`Gift claimed! "${res.bookTitle}" is now in My Digital Library.`);
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Unable to claim gift code.');
    } finally {
      setClaiming(false);
    }
  };

  if (!isSignedIn) {
    return (
      <BooksEmpty
        title="Sign in to view or claim gifts"
        description="Redeem book gift codes or track gifts you have sent to friends and family."
        action={<button type="button" onClick={onRequireSignIn} className={BOOKS_BTN_PRIMARY}>Sign In</button>}
      />
    );
  }

  return (
    <section className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">Book Gifts</h1>
        <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">
          Claim a gift code to unlock a book permanently, or track gifts you ordered.
        </p>
      </div>

      <form onSubmit={(e) => void handleClaim(e)} className={`${BOOKS_SURFACE} p-5 flex flex-col sm:flex-row gap-3`}>
        <input
          className={BOOKS_INPUT}
          placeholder="Enter gift claim code (e.g. GIFT-XXXX-XXXX)"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
        />
        <button type="submit" disabled={claiming} className={BOOKS_BTN_PRIMARY}>
          <Gift className="w-4 h-4" />
          {claiming ? 'Claiming...' : 'Claim Gift'}
        </button>
      </form>
      {err && <p className="text-xs text-rose-600 dark:text-rose-400">{err}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className={`${BOOKS_SURFACE} p-5 space-y-3`}>
          <h2 className="text-sm font-bold">Received Gifts ({received.length})</h2>
          {received.length === 0 ? (
            <p className="text-xs text-stone-500">No gifts received yet.</p>
          ) : (
            received.map((g) => (
              <div key={g.id} className="border-b border-stone-200/70 dark:border-white/10 pb-2.5 text-xs space-y-0.5">
                <p className="font-semibold">{g.bookTitle || 'Digital Edition'}</p>
                <p className="text-stone-500">Status: {g.claimStatus} · Code: <span className="font-mono">{g.giftCode}</span></p>
                {g.message && <p className="italic text-stone-600 dark:text-stone-300">“{g.message}”</p>}
              </div>
            ))
          )}
        </div>
        <div className={`${BOOKS_SURFACE} p-5 space-y-3`}>
          <h2 className="text-sm font-bold">Sent Gifts ({sent.length})</h2>
          {sent.length === 0 ? (
            <p className="text-xs text-stone-500">Open any book page and click “Gift This Book” to send one.</p>
          ) : (
            sent.map((g) => (
              <div key={g.id} className="border-b border-stone-200/70 dark:border-white/10 pb-2.5 text-xs space-y-0.5">
                <p className="font-semibold">{g.bookTitle || 'Digital Edition'} → {g.recipientEmail}</p>
                <p className="text-stone-500">
                  Payment: {g.paymentStatus} · Claim: {g.claimStatus} · Code: <span className="font-mono">{g.giftCode}</span>
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
};

export const RefundsView: React.FC<{ isSignedIn: boolean; refundPolicyText?: string; onRequireSignIn: () => void }> = ({
  isSignedIn,
  refundPolicyText,
  onRequireSignIn,
}) => {
  const [orders, setOrders] = useState<BookOrderRecord[]>([]);
  const [refunds, setRefunds] = useState<BookRefundRequestItem[]>([]);
  const [orderId, setOrderId] = useState('');
  const [reason, setReason] = useState('Duplicate payment');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!isSignedIn) return;
    try {
      const [oRes, rRes] = await Promise.all([booksClient.getMyOrders(), booksV2Client.getMyRefunds()]);
      const paid = (oRes.orders || []).filter((o) => o.paymentStatus === 'paid' && o.totalBdt > 0);
      setOrders(paid);
      if (paid.length && !orderId) setOrderId(paid[0].id);
      setRefunds(rRes.refunds || []);
    } catch {
      // ignore
    }
  }, [isSignedIn, orderId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderId) return;
    setSubmitting(true);
    setMsg(null);
    setErr(null);
    try {
      await booksV2Client.requestRefund({ orderId, reason, details });
      setDetails('');
      setMsg('Refund request submitted for admin review.');
      await load();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : 'Unable to submit refund request.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isSignedIn) {
    return (
      <BooksEmpty
        title="Sign in to request a refund"
        description="View your paid orders and track refund reviews transparently."
        action={<button type="button" onClick={onRequireSignIn} className={BOOKS_BTN_PRIMARY}>Sign In</button>}
      />
    );
  }

  return (
    <section className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">Refund Requests</h1>
        {refundPolicyText && (
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 max-w-2xl">{refundPolicyText}</p>
        )}
      </div>

      {orders.length > 0 && (
        <form onSubmit={(e) => void handleSubmit(e)} className={`${BOOKS_SURFACE} p-5 space-y-3`}>
          <h2 className="text-sm font-semibold">Submit a New Refund Request</h2>
          {msg && <p className="text-xs text-emerald-700 dark:text-emerald-400">{msg}</p>}
          {err && <p className="text-xs text-rose-600 dark:text-rose-400">{err}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select className={BOOKS_INPUT} value={orderId} onChange={(e) => setOrderId(e.target.value)}>
              {orders.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.orderRef} — {formatBdt(o.totalBdt)}
                </option>
              ))}
            </select>
            <select className={BOOKS_INPUT} value={reason} onChange={(e) => setReason(e.target.value)}>
              <option>Duplicate payment</option>
              <option>Accidental purchase</option>
              <option>File issue / corrupted PDF</option>
              <option>Other</option>
            </select>
          </div>
          <textarea
            rows={2}
            className={BOOKS_INPUT}
            placeholder="Describe the issue briefly..."
            value={details}
            onChange={(e) => setDetails(e.target.value)}
          />
          <button type="submit" disabled={submitting} className={BOOKS_BTN_PRIMARY}>
            <RotateCcw className="w-4 h-4" />
            {submitting ? 'Submitting...' : 'Submit Request'}
          </button>
        </form>
      )}

      <div className={`${BOOKS_SURFACE} p-5 space-y-3`}>
        <h2 className="text-sm font-bold">Your Refund History ({refunds.length})</h2>
        {refunds.length === 0 ? (
          <p className="text-xs text-stone-500">No refund requests submitted yet.</p>
        ) : (
          refunds.map((r) => (
            <div key={r.id} className="border-b border-stone-200/70 dark:border-white/10 pb-3 flex flex-wrap justify-between gap-2 text-xs">
              <div>
                <p className="font-semibold">{r.orderRef || r.orderId.slice(0, 8)} — {r.reason}</p>
                {r.customerNote && <p className="text-stone-600 dark:text-stone-300 mt-0.5">Admin note: {r.customerNote}</p>}
                {r.refundTxId && <p className="text-stone-400 font-mono">Refund TxID: {r.refundTxId}</p>}
              </div>
              <div className="text-right tabular-nums">
                <p className="font-semibold">{formatBdt(r.amountBdt)}</p>
                <p className="uppercase text-[11px] text-amber-700 dark:text-amber-300">{r.status.replace('_', ' ')}</p>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
};
