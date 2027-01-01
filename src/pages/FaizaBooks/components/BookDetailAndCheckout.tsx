import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  CreditCard,
  Download,
  Eye,
  Gift,
  Heart,
  ShieldCheck,
  Star,
  Tag,
} from 'lucide-react';
import { booksClient } from '../../../services/booksClient.ts';
import { booksV2Client } from '../../../services/booksV2Client.ts';
import type {
  BookItem,
  BookOrderRecord,
  BookReviewItem,
} from '../../../types/books.ts';
import type { PaymentMethodInfo } from '../../../types/faiza.ts';
import {
  SharedPaymentCheckoutModal,
  type SharedCheckoutSubmitPayload,
} from '../../../components/Billing/SharedPaymentCheckoutModal.tsx';
import {
  BookCoverArt,
  BOOKS_BTN_PRIMARY,
  BOOKS_BTN_SECONDARY,
  BOOKS_INPUT,
  BOOKS_SURFACE,
  formatBdt,
} from './booksUi.tsx';

interface BookDetailProps {
  bookIdOrSlug: string;
  isSignedIn: boolean;
  manualPaymentsOnly?: boolean;
  manualPaymentGuide?: string;
  onBack: () => void;
  onReadBook: (book: BookItem) => void;
  onPreviewBook?: (book: BookItem) => void;
  onDownloadBook: (book: BookItem) => void;
  onCheckoutComplete: (order: BookOrderRecord, unlockedImmediately: boolean) => void;
  onRequireSignIn: () => void;
}

const ACCESS_LABELS: Record<string, string> = {
  free_reading: 'Free online reading',
  free_download: 'Free reading & PDF download',
  premium_reading: 'Online reading (downloads restricted)',
  premium_download: 'Premium reading & download',
  online_only: 'Online reading only',
  download_only: 'PDF download only',
  read_and_download: 'Online reading & PDF download',
};

export const BookDetailAndCheckout: React.FC<BookDetailProps> = ({
  bookIdOrSlug,
  isSignedIn,
  manualPaymentsOnly = true,
  manualPaymentGuide = '',
  onBack,
  onReadBook,
  onPreviewBook,
  onDownloadBook,
  onCheckoutComplete,
  onRequireSignIn,
}) => {
  const [book, setBook] = useState<BookItem | null>(null);
  const [reviews, setReviews] = useState<BookReviewItem[]>([]);
  const [centralMethods, setCentralMethods] = useState<PaymentMethodInfo[]>([]);
  const [stripeEnabled, setStripeEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountBdt: number } | null>(null);
  const [claimingFree, setClaimingFree] = useState(false);
  const [receipt, setReceipt] = useState<BookOrderRecord | null>(null);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [savingReview, setSavingReview] = useState(false);

  // Gift modal state
  const [giftOpen, setGiftOpen] = useState(false);
  const [giftEmail, setGiftEmail] = useState('');
  const [giftMessage, setGiftMessage] = useState('');

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [detailRes, pmRes] = await Promise.all([
        booksClient.getBookDetail(bookIdOrSlug),
        booksClient.getPaymentMethods(),
      ]);
      setBook(detailRes.book);
      setReviews(detailRes.reviews);
      setCentralMethods((pmRes.centralMethods || []) as PaymentMethodInfo[]);
      setStripeEnabled(Boolean(pmRes.stripeEnabled));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load book details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookIdOrSlug]);

  const handleToggleWishlist = async () => {
    if (!book) return;
    if (!isSignedIn) return onRequireSignIn();
    try {
      const res = await booksClient.toggleWishlist(book.id);
      setBook({ ...book, wishlisted: res.wishlisted });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Wishlist update failed.');
    }
  };

  const handleClaimFree = async () => {
    if (!book) return;
    if (!isSignedIn) return onRequireSignIn();
    setClaimingFree(true);
    setError(null);
    try {
      const res = await booksClient.claimFreeBook(book.id);
      setNotice(res.message);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to claim free book.');
    } finally {
      setClaimingFree(false);
    }
  };

  const handleApplyCoupon = async () => {
    if (!book || !couponInput.trim()) return;
    if (!isSignedIn) return onRequireSignIn();
    setError(null);
    try {
      const res = await booksClient.validateCoupon(couponInput.trim(), book.effectivePrice.effectivePriceBdt);
      setAppliedCoupon({ code: res.code, discountBdt: res.discountBdt });
      setNotice(`Coupon ${res.code} applied (-${formatBdt(res.discountBdt)}).`);
    } catch (err) {
      setAppliedCoupon(null);
      setError(err instanceof Error ? err.message : 'Invalid coupon.');
    }
  };

  const handleSharedBookCheckout = async (payload: SharedCheckoutSubmitPayload) => {
    if (!book) return { ok: false, text: 'Book not found.' };
    if (!isSignedIn) {
      onRequireSignIn();
      return { ok: false, text: 'Please sign in first.' };
    }
    const res = await booksClient.createOrder({
      bookId: book.id,
      paymentMethod: payload.paymentMethod,
      couponCode: appliedCoupon?.code,
      senderNumber: payload.paymentMethod === 'STRIPE' ? undefined : payload.senderNumber || undefined,
      transactionId: payload.paymentMethod === 'STRIPE' ? undefined : payload.transactionId || undefined,
      idempotencyKey: `${book.id}:${payload.paymentMethod}:${payload.transactionId || Date.now()}`,
    });
    if (res.redirectUrl) {
      return {
        ok: true,
        text: res.message || 'Stripe checkout initialized. Click below to continue.',
        url: res.redirectUrl,
      };
    }
    setReceipt(res.order);
    setNotice(res.message || 'Order received.');
    onCheckoutComplete(res.order, Boolean(res.unlockedImmediately));
    await loadData();
    return {
      ok: true,
      text: res.message || `Order ${res.order.orderRef} submitted for verification.`,
    };
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!book) return;
    if (!isSignedIn) return onRequireSignIn();
    setSavingReview(true);
    setError(null);
    try {
      await booksClient.submitReview(book.id, reviewRating, reviewComment.trim());
      setReviewComment('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save review.');
    } finally {
      setSavingReview(false);
    }
  };

  const handleSharedGiftSubmit = async (payload: SharedCheckoutSubmitPayload) => {
    if (!book) return { ok: false, text: 'Book not found.' };
    if (!isSignedIn) {
      onRequireSignIn();
      return { ok: false, text: 'Please sign in first.' };
    }
    if (!giftEmail.trim() || !giftEmail.includes('@')) {
      return { ok: false, text: 'Please enter a valid recipient email address.' };
    }
    const res = await booksV2Client.orderGift({
      bookId: book.id,
      recipientEmail: giftEmail.trim(),
      message: giftMessage.trim(),
      paymentMethod: payload.paymentMethod,
      senderNumber: payload.senderNumber,
      transactionId: payload.transactionId,
      paymentChannelLabel: payload.channelLabel,
    });
    setGiftEmail('');
    setGiftMessage('');
    const msg = `Gift order ${res.order.orderRef} submitted! Claim code ${res.gift.giftCode} unlocks after approval in Admin → Payments.`;
    setNotice(msg);
    return { ok: true, text: msg };
  };

  if (loading) {
    return (
      <div className="py-16 text-center text-sm text-stone-500 animate-pulse">
        Loading book details...
      </div>
    );
  }

  if (!book) {
    return (
      <div className="space-y-4 py-10">
        <button type="button" onClick={onBack} className={BOOKS_BTN_SECONDARY}>
          <ArrowLeft className="w-4 h-4" />
          Back to Store
        </button>
        <p className="text-sm text-rose-600 dark:text-rose-400">{error || 'Book not found.'}</p>
      </div>
    );
  }

  const subtotal = book.effectivePrice.effectivePriceBdt;
  const finalTotal = Math.max(0, subtotal - (appliedCoupon?.discountBdt || 0));

  return (
    <div className="space-y-8 pb-10">
      <button type="button" onClick={onBack} className={BOOKS_BTN_SECONDARY + ' text-xs'}>
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Bookstore
      </button>

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-800 dark:text-rose-200">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Contiguous PDP: Cover left + Sticky Purchase Module right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-4">
          <div className="aspect-[3/4] w-full max-w-md mx-auto overflow-hidden rounded-xl border border-stone-200 dark:border-white/10 bg-stone-100 dark:bg-[#161920]">
            <BookCoverArt
              title={book.title}
              coverUrl={book.coverUrl}
              categoryName={book.categoryName}
            />
          </div>
          {book.previewImages.length > 0 && (
            <div className="grid grid-cols-3 gap-2 max-w-md mx-auto">
              {book.previewImages.slice(0, 3).map((src, i) => (
                <img
                  key={i}
                  src={src}
                  alt={`${book.title} preview ${i + 1}`}
                  referrerPolicy="no-referrer"
                  className="aspect-[3/4] w-full object-cover rounded-lg border border-stone-200 dark:border-white/10"
                />
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 space-y-6">
          <div className="space-y-2">
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {book.categoryName || 'Curated'} · {book.language}
              {book.publishedDate ? ` · ${book.publishedDate}` : ''}
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-stone-900 dark:text-[#F6F2EA] text-balance">
              {book.title}
            </h1>
            {book.subtitle && (
              <p className="text-base text-stone-600 dark:text-stone-300 leading-relaxed">
                {book.subtitle}
              </p>
            )}
            <p className="text-sm text-stone-600 dark:text-stone-300 pt-1">
              {book.authorName ? <>By <strong>{book.authorName}</strong></> : 'Independent Edition'}
              {book.publisherName ? ` · Published by ${book.publisherName}` : ''}
            </p>
            <div className="flex flex-wrap items-center gap-4 text-xs text-stone-500 dark:text-stone-400 tabular-nums pt-1">
              {book.ratingCount > 0 && (
                <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium">
                  <Star className="w-3.5 h-3.5 fill-current" />
                  {book.ratingAvg.toFixed(1)} ({book.ratingCount} reviews)
                </span>
              )}
              {book.pageCount > 0 && <span>{book.pageCount} pages</span>}
              {book.isbn && <span>ISBN {book.isbn}</span>}
              <span>{book.salesCount} copies delivered</span>
            </div>
          </div>

          {/* Purchase Box */}
          <div className={`${BOOKS_SURFACE} p-5 space-y-4`}>
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div className="flex items-baseline gap-3 tabular-nums">
                <span className="text-3xl font-semibold text-stone-900 dark:text-[#F6F2EA]">
                  {book.effectivePrice.isFree ? 'Free' : formatBdt(book.effectivePrice.effectivePriceBdt)}
                </span>
                {!book.effectivePrice.isFree &&
                  book.effectivePrice.originalPriceBdt > book.effectivePrice.effectivePriceBdt && (
                    <>
                      <span className="text-base line-through text-stone-400">
                        {formatBdt(book.effectivePrice.originalPriceBdt)}
                      </span>
                      <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        Save {book.effectivePrice.discountPercent}%
                      </span>
                    </>
                  )}
              </div>
              <span className="text-xs text-stone-500 dark:text-stone-400 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                {book.accessDurationDays ? `${book.accessDurationDays}-day access` : 'Lifetime access'}
              </span>
            </div>

            <p className="text-xs text-stone-600 dark:text-stone-300">
              Access: {ACCESS_LABELS[book.accessPolicy] || 'Online reading & download'}
              {book.fileFormat ? ` · Format: ${book.fileFormat.toUpperCase()}` : ''}
            </p>

            <div className="flex flex-wrap items-center gap-3">
              {book.owned || book.effectivePrice.isFree ? (
                <>
                  {book.effectivePrice.isFree && !book.owned && (
                    <button
                      type="button"
                      disabled={claimingFree}
                      onClick={() => void handleClaimFree()}
                      className={BOOKS_BTN_PRIMARY}
                    >
                      <BookOpen className="w-4 h-4" />
                      {claimingFree ? 'Adding...' : 'Add to My Library'}
                    </button>
                  )}
                  {book.canRead && (
                    <button
                      type="button"
                      onClick={() => (isSignedIn ? onReadBook(book) : onRequireSignIn())}
                      className={BOOKS_BTN_PRIMARY}
                    >
                      <BookOpen className="w-4 h-4" />
                      Read Now
                    </button>
                  )}
                  {book.canDownload && (
                    <button
                      type="button"
                      onClick={() => (isSignedIn ? onDownloadBook(book) : onRequireSignIn())}
                      className={BOOKS_BTN_SECONDARY}
                    >
                      <Download className="w-4 h-4" />
                      Download PDF
                    </button>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (!isSignedIn) return onRequireSignIn();
                    setCheckoutOpen((v) => !v);
                  }}
                  className={BOOKS_BTN_PRIMARY}
                >
                  <CreditCard className="w-4 h-4" />
                  {checkoutOpen ? 'Hide Checkout' : `Buy Now · ${formatBdt(book.effectivePrice.effectivePriceBdt)}`}
                </button>
              )}

              {!book.owned &&
                book.hasFile &&
                book.previewEnabled !== false &&
                (book.effectivePreviewLimit ?? 2) > 0 &&
                onPreviewBook && (
                  <button
                    type="button"
                    onClick={() => onPreviewBook(book)}
                    className={BOOKS_BTN_SECONDARY}
                  >
                    <Eye className="w-4 h-4" />
                    <span>Preview ({book.effectivePreviewLimit ?? 2}p)</span>
                  </button>
                )}

              {!book.effectivePrice.isFree && book.giftEnabled !== false && (
                <button
                  type="button"
                  onClick={() => (isSignedIn ? setGiftOpen(true) : onRequireSignIn())}
                  className={BOOKS_BTN_SECONDARY}
                >
                  <Gift className="w-4 h-4" />
                  <span>Gift Book</span>
                </button>
              )}

              <button type="button" onClick={() => void handleToggleWishlist()} className={BOOKS_BTN_SECONDARY}>
                <Heart className={`w-4 h-4 ${book.wishlisted ? 'fill-rose-500 text-rose-500' : ''}`} />
                <span>{book.wishlisted ? 'Saved' : 'Wishlist'}</span>
              </button>
            </div>
          </div>

          {/* Receipt Confirmation */}
          {receipt && (
            <div className={`${BOOKS_SURFACE} p-5 border-emerald-500/50 space-y-2`}>
              <h3 className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                Order {receipt.orderRef} — {receipt.paymentStatus.toUpperCase()}
              </h3>
              <p className="text-xs text-stone-600 dark:text-stone-300 tabular-nums">
                Total: {formatBdt(receipt.totalBdt)} · Method: {receipt.paymentMethod.replace('manual_', 'Manual ').toUpperCase()}
                {receipt.transactionId ? ` · TrxID: ${receipt.transactionId}` : ''}
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {receipt.paymentStatus === 'paid'
                  ? 'Your book is unlocked permanently inside My Digital Library.'
                  : 'Once your payment is verified on the server by our team, access unlocks automatically.'}
              </p>
            </div>
          )}

          {/* Checkout opens the EXACT shared AI Plan SharedPaymentCheckoutModal below */}

          {/* Description */}
          <div className="space-y-2 pt-2">
            <h2 className="text-base font-semibold text-stone-900 dark:text-[#F6F2EA]">
              About This Book
            </h2>
            <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed whitespace-pre-wrap max-w-prose">
              {book.description || 'No description provided yet.'}
            </p>
          </div>

          {/* Reviews */}
          <div className="space-y-4 pt-4 border-t border-stone-200 dark:border-white/10">
            <h2 className="text-base font-semibold text-stone-900 dark:text-[#F6F2EA]">
              Reader Reviews ({reviews.length})
            </h2>
            {isSignedIn && (
              <form onSubmit={(e) => void handleSubmitReview(e)} className="space-y-2.5">
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setReviewRating(n)}
                      className="p-1 cursor-pointer"
                      aria-label={`Rate ${n} stars`}
                    >
                      <Star
                        className={`w-5 h-5 ${
                          n <= reviewRating ? 'fill-amber-500 text-amber-500' : 'text-stone-400'
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <textarea
                  rows={2}
                  className={BOOKS_INPUT}
                  placeholder="Share your honest thoughts on this book..."
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                />
                <button type="submit" disabled={savingReview} className={BOOKS_BTN_SECONDARY + ' text-xs'}>
                  {savingReview ? 'Saving...' : 'Submit Review'}
                </button>
              </form>
            )}
            <div className="space-y-3">
              {reviews.map((r) => (
                <div key={r.id} className="pb-3 border-b border-stone-200/70 dark:border-white/10 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-stone-900 dark:text-[#F6F2EA]">{r.userName}</span>
                    <span className="text-amber-600 dark:text-amber-400 tabular-nums">{r.rating}/5</span>
                  </div>
                  {r.comment && <p className="text-sm text-stone-600 dark:text-stone-300">{r.comment}</p>}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Shared Central AI Plan Payment Checkout Modal — Book Purchase */}
      <SharedPaymentCheckoutModal
        open={checkoutOpen && !book.owned && !book.effectivePrice.isFree}
        onClose={() => setCheckoutOpen(false)}
        productType="BOOK"
        title={`${book.title} · Checkout`}
        subtitle={`${formatBdt(finalTotal)} · ${
          book.accessDurationDays ? `${book.accessDurationDays}-Day Access` : 'One-Time Lifetime Library Access'
        }${manualPaymentGuide ? ` · ${manualPaymentGuide}` : ''}`}
        payableSummary={formatBdt(finalTotal)}
        paymentMethods={centralMethods}
        showStripeOption={!manualPaymentsOnly && stripeEnabled}
        showSenderNumberInput
        requireSenderNumber={false}
        requireTransactionId
        submitLabel="Submit Payment Order"
        extraFieldsSlot={
          <div className="flex gap-2">
            <input
              className="flex-1 px-3.5 py-2 rounded-xl bg-[#050711] border border-white/15 text-xs font-mono text-white focus:outline-none focus:border-[#00F5D4]"
              placeholder="Coupon code (optional)"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
            />
            <button
              type="button"
              onClick={() => void handleApplyCoupon()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#00F5D4]/40 bg-[#00F5D4]/10 text-[#00F5D4] text-xs font-semibold hover:bg-[#00F5D4]/20 cursor-pointer"
            >
              <Tag className="w-3.5 h-3.5" />
              Apply
            </button>
          </div>
        }
        onSubmit={handleSharedBookCheckout}
      />

      {/* Shared Central AI Plan Payment Checkout Modal — Gift This Book */}
      <SharedPaymentCheckoutModal
        open={giftOpen}
        onClose={() => setGiftOpen(false)}
        productType="GIFT"
        title={`Gift: ${book.title}`}
        subtitle={`${formatBdt(book.effectivePrice.effectivePriceBdt)} · Recipient claims via gift code after approval in Admin → Payments`}
        payableSummary={formatBdt(book.effectivePrice.effectivePriceBdt)}
        paymentMethods={centralMethods}
        showStripeOption={false}
        showSenderNumberInput
        requireSenderNumber={false}
        requireTransactionId
        submitLabel="Submit Gift Order"
        extraFieldsSlot={
          <div className="space-y-2.5">
            <div className="space-y-1">
              <label className="text-xs font-medium text-[#CBD5EA]">Recipient Email *</label>
              <input
                type="email"
                required
                placeholder="friend@example.com"
                value={giftEmail}
                onChange={(e) => setGiftEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#050711] border border-white/15 text-xs text-white focus:outline-none focus:border-[#00F5D4]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[#CBD5EA]">Personal Message (optional)</label>
              <textarea
                rows={2}
                placeholder="Write a note for the recipient..."
                value={giftMessage}
                onChange={(e) => setGiftMessage(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#050711] border border-white/15 text-xs text-white focus:outline-none focus:border-[#00F5D4]"
              />
            </div>
          </div>
        }
        onSubmit={handleSharedGiftSubmit}
      />
    </div>
  );
};
