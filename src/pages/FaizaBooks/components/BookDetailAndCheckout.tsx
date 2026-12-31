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
  X,
} from 'lucide-react';
import { booksClient } from '../../../services/booksClient.ts';
import { booksV2Client } from '../../../services/booksV2Client.ts';
import type {
  BookGatewayPublicConfig,
  BookItem,
  BookOrderRecord,
  BookPaymentMethod,
  BookReviewItem,
} from '../../../types/books.ts';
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
  const [methods, setMethods] = useState<Array<Omit<BookGatewayPublicConfig, 'configuredKeys' | 'updatedAt'>>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<BookPaymentMethod>('manual_bkash');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountBdt: number } | null>(null);
  const [senderNumber, setSenderNumber] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [claimingFree, setClaimingFree] = useState(false);
  const [receipt, setReceipt] = useState<BookOrderRecord | null>(null);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [savingReview, setSavingReview] = useState(false);

  // Gift modal state
  const [giftOpen, setGiftOpen] = useState(false);
  const [giftEmail, setGiftEmail] = useState('');
  const [giftMessage, setGiftMessage] = useState('');
  const [giftChannel, setGiftChannel] = useState('bKash Send Money');
  const [giftSender, setGiftSender] = useState('');
  const [giftTrxId, setGiftTrxId] = useState('');
  const [giftSubmitting, setGiftSubmitting] = useState(false);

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
      setMethods(pmRes.methods);
      const sslEnabled = !manualPaymentsOnly && pmRes.methods.find((m) => m.gateway === 'sslcommerz' && m.isEnabled && m.credentialsConfigured);
      const bkashEnabled = !manualPaymentsOnly && pmRes.methods.find((m) => m.gateway === 'bkash' && m.isEnabled && m.credentialsConfigured);
      if (sslEnabled) setPaymentMethod('sslcommerz');
      else if (bkashEnabled) setPaymentMethod('bkash');
      else setPaymentMethod('manual_bkash');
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

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!book) return;
    if (!isSignedIn) return onRequireSignIn();
    setSubmitting(true);
    setError(null);
    try {
      const res = await booksClient.createOrder({
        bookId: book.id,
        paymentMethod,
        couponCode: appliedCoupon?.code,
        senderNumber: paymentMethod.startsWith('manual_') ? senderNumber.trim() : undefined,
        transactionId: paymentMethod.startsWith('manual_') ? transactionId.trim() : undefined,
        idempotencyKey: `${book.id}:${paymentMethod}:${transactionId.trim() || Date.now()}`,
      });
      if (res.redirectUrl) {
        window.location.href = res.redirectUrl;
        return;
      }
      setReceipt(res.order);
      setNotice(res.message || 'Order received.');
      onCheckoutComplete(res.order, Boolean(res.unlockedImmediately));
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      setSubmitting(false);
    }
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

  const handleGiftSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!book) return;
    if (!isSignedIn) return onRequireSignIn();
    setGiftSubmitting(true);
    setError(null);
    try {
      const res = await booksV2Client.orderGift({
        bookId: book.id,
        recipientEmail: giftEmail.trim(),
        message: giftMessage.trim(),
        senderNumber: giftSender.trim(),
        transactionId: giftTrxId.trim(),
        paymentChannelLabel: giftChannel,
      });
      setGiftOpen(false);
      setGiftEmail('');
      setGiftMessage('');
      setGiftSender('');
      setGiftTrxId('');
      setNotice(`Gift order ${res.order.orderRef} submitted! Claim code ${res.gift.giftCode} unlocks after admin approval.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit gift order.');
    } finally {
      setGiftSubmitting(false);
    }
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

  const manualGw = methods.find((m) => m.gateway === 'manual');
  const sslGw = methods.find((m) => m.gateway === 'sslcommerz');
  const bkashGw = methods.find((m) => m.gateway === 'bkash');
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

          {/* Checkout Form */}
          {checkoutOpen && !book.owned && !book.effectivePrice.isFree && (
            <form onSubmit={(e) => void handleCheckout(e)} className={`${BOOKS_SURFACE} p-5 space-y-4`}>
              <h2 className="text-base font-semibold text-stone-900 dark:text-[#F6F2EA]">
                Secure Checkout
              </h2>

              {/* Coupon */}
              <div className="flex gap-2">
                <input
                  className={BOOKS_INPUT}
                  placeholder="Coupon code (optional)"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                />
                <button type="button" onClick={() => void handleApplyCoupon()} className={BOOKS_BTN_SECONDARY}>
                  <Tag className="w-3.5 h-3.5" />
                  Apply
                </button>
              </div>

              {/* Payment method selector */}
              <div className="space-y-2">
                <p className="text-xs font-medium text-stone-600 dark:text-stone-300">
                  Select Payment Method
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {!manualPaymentsOnly && sslGw?.isEnabled && sslGw.credentialsConfigured && (
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('sslcommerz')}
                      className={`text-left rounded-lg border p-3 text-xs cursor-pointer ${
                        paymentMethod === 'sslcommerz'
                          ? 'border-amber-600 dark:border-amber-400 bg-amber-500/10'
                          : 'border-stone-200 dark:border-white/10'
                      }`}
                    >
                      <span className="font-semibold block text-stone-900 dark:text-[#F6F2EA]">SSLCommerz</span>
                      <span className="text-stone-500 dark:text-stone-400">Cards, bKash, Nagad, Net Banking</span>
                    </button>
                  )}
                  {!manualPaymentsOnly && bkashGw?.isEnabled && bkashGw.credentialsConfigured && (
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('bkash')}
                      className={`text-left rounded-lg border p-3 text-xs cursor-pointer ${
                        paymentMethod === 'bkash'
                          ? 'border-amber-600 dark:border-amber-400 bg-amber-500/10'
                          : 'border-stone-200 dark:border-white/10'
                      }`}
                    >
                      <span className="font-semibold block text-stone-900 dark:text-[#F6F2EA]">bKash Checkout</span>
                      <span className="text-stone-500 dark:text-stone-400">Instant verified payment</span>
                    </button>
                  )}
                  {(['manual_bkash', 'manual_nagad', 'manual_rocket', 'manual_bank'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPaymentMethod(m)}
                      className={`text-left rounded-lg border p-3 text-xs cursor-pointer ${
                        paymentMethod === m
                          ? 'border-amber-600 dark:border-amber-400 bg-amber-500/10'
                          : 'border-stone-200 dark:border-white/10'
                      }`}
                    >
                      <span className="font-semibold block text-stone-900 dark:text-[#F6F2EA] capitalize">
                        {m === 'manual_bank' ? 'Bank Transfer' : `${m.replace('manual_', '')} Send Money`}
                      </span>
                      <span className="text-stone-500 dark:text-stone-400">Manual TrxID · Admin Approval</span>
                    </button>
                  ))}
                </div>
                {manualPaymentsOnly && (
                  <p className="text-[11px] text-amber-800 dark:text-amber-300">
                    Manual Send Money Only: Submit your Sender Number and TrxID. Admin verifies and unlocks your book.
                    {manualPaymentGuide ? ` ${manualPaymentGuide}` : ''}
                  </p>
                )}
              </div>

              {paymentMethod.startsWith('manual_') && (
                <div className="space-y-3 pt-1">
                  <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
                    {manualGw?.merchantNumber
                      ? <>Send <strong>{formatBdt(finalTotal)}</strong> to <strong>{manualGw.merchantNumber}</strong> and enter your transaction details below.</>
                      : 'Merchant number is configured in Admin → Payments. Submit your real sender number and TrxID for manual verification.'}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      className={BOOKS_INPUT}
                      placeholder="Sender Number (01XXXXXXXXX)"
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
                </div>
              )}

              <div className="flex items-center justify-between pt-3 border-t border-stone-200 dark:border-white/10 text-sm">
                <span className="text-stone-600 dark:text-stone-300">Payable Total</span>
                <span className="font-semibold text-lg text-stone-900 dark:text-[#F6F2EA] tabular-nums">
                  {formatBdt(finalTotal)}
                </span>
              </div>

              <button type="submit" disabled={submitting} className={`${BOOKS_BTN_PRIMARY} w-full`}>
                {submitting ? 'Processing...' : paymentMethod.startsWith('manual_') ? 'Submit Payment Verification' : 'Proceed to Payment'}
              </button>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                Payments are verified strictly on the server before access is granted.
              </p>
            </form>
          )}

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

      {/* Gift This Book Modal (Manual Send Money Only) */}
      {giftOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={(e) => void handleGiftSubmit(e)}
            className="w-full max-w-md rounded-2xl border border-stone-200 dark:border-white/15 bg-white dark:bg-[#111318] p-6 space-y-3 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-stone-900 dark:text-[#F4F1EA]">Gift This Book</h3>
                <p className="text-xs text-stone-500">{book.title} · {formatBdt(book.effectivePrice.effectivePriceBdt)}</p>
              </div>
              <button type="button" onClick={() => setGiftOpen(false)} className="p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-3 text-[11px] text-amber-900 dark:text-amber-200">
              Send <strong>{formatBdt(book.effectivePrice.effectivePriceBdt)}</strong>
              {manualGw?.merchantNumber ? <> to <strong>{manualGw.merchantNumber}</strong></> : ''}. Recipient receives access only after admin approves your TrxID and they redeem the gift code.
            </div>
            <input
              type="email"
              required
              className={BOOKS_INPUT}
              placeholder="Recipient Email *"
              value={giftEmail}
              onChange={(e) => setGiftEmail(e.target.value)}
            />
            <textarea
              rows={2}
              className={BOOKS_INPUT}
              placeholder="Personal gift message (optional)"
              value={giftMessage}
              onChange={(e) => setGiftMessage(e.target.value)}
            />
            <select className={BOOKS_INPUT} value={giftChannel} onChange={(e) => setGiftChannel(e.target.value)}>
              <option>bKash Send Money</option>
              <option>Nagad Send Money</option>
              <option>Rocket Send Money</option>
              <option>Bank Transfer</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                className={BOOKS_INPUT}
                placeholder="Sender Number"
                value={giftSender}
                onChange={(e) => setGiftSender(e.target.value)}
              />
              <input
                required
                className={BOOKS_INPUT}
                placeholder="TrxID"
                value={giftTrxId}
                onChange={(e) => setGiftTrxId(e.target.value)}
              />
            </div>
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setGiftOpen(false)} className={`${BOOKS_BTN_SECONDARY} flex-1`}>
                Cancel
              </button>
              <button type="submit" disabled={giftSubmitting} className={`${BOOKS_BTN_PRIMARY} flex-1`}>
                {giftSubmitting ? 'Submitting...' : 'Submit Gift Order'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
