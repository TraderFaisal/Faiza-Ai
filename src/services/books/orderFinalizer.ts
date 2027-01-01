import { and, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  bookBundles,
  bookCoupons,
  bookFlashSaleCampaigns,
  bookFlashSaleItems,
  bookGifts,
  bookOrderItems,
  bookOrders,
  bookPayments,
  books,
  bookSubscriptionPlans,
  bookSubscriptions,
  bookSubscriptionTransactions,
  payments,
  userBookEntitlements,
  userBookLibrary,
} from '../../db/schema.ts';
import type { BookOrderStatus } from '../../types/books.ts';

export type UnifiedProductType = 'AI_PLAN' | 'BOOK' | 'BUNDLE' | 'MEMBERSHIP' | 'GIFT';

/**
 * Normalizes legacy Books method strings (e.g. manual_bkash) and central AI Plan codes (BKASH)
 * to a single uppercase method code.
 */
export function normalizeCentralMethodCode(raw: string | null | undefined): string {
  const clean = String(raw || '').trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
  if (!clean) return 'BKASH';
  if (clean === 'MANUAL_BKASH' || clean === 'BKASH_SEND_MONEY') return 'BKASH';
  if (clean === 'MANUAL_NAGAD' || clean === 'NAGAD_SEND_MONEY') return 'NAGAD';
  if (clean === 'MANUAL_ROCKET' || clean === 'ROCKET_SEND_MONEY') return 'ROCKET';
  if (clean === 'MANUAL_BANK' || clean === 'BANK_TRANSFER') return 'BANK';
  if (clean === 'MANUAL_BINANCE') return 'BINANCE';
  if (clean === 'MANUAL_USDT' || clean === 'USDT') return 'USDT_TRC20';
  if (clean === 'MANUAL') return 'BKASH';
  return clean;
}

export function mapBookOrderTypeToProductType(orderType: string | null | undefined): UnifiedProductType {
  switch (String(orderType || 'book').toLowerCase()) {
    case 'bundle':
      return 'BUNDLE';
    case 'membership':
      return 'MEMBERSHIP';
    case 'gift':
      return 'GIFT';
    default:
      return 'BOOK';
  }
}

export function mapCentralStatusToBookOrderStatus(
  status: 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED' | 'REFUNDED'
): BookOrderStatus {
  switch (status) {
    case 'PAID':
      return 'paid';
    case 'FAILED':
      return 'failed';
    case 'CANCELLED':
      return 'cancelled';
    case 'REFUNDED':
      return 'refunded';
    default:
      return 'pending';
  }
}

export function mapBookOrderStatusToCentralStatus(
  status: BookOrderStatus
): 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED' | 'REFUNDED' {
  switch (status) {
    case 'paid':
      return 'PAID';
    case 'failed':
      return 'FAILED';
    case 'cancelled':
      return 'CANCELLED';
    case 'refunded':
      return 'REFUNDED';
    default:
      return 'PENDING';
  }
}

/**
 * Validates that a Stripe Checkout Session response strictly matches the server-side payment record
 * (paid status, exact amount, exact currency, and client reference).
 */
export function verifyStripeSessionMatch(params: {
  session: {
    payment_status?: string;
    amount_total?: number | null;
    currency?: string | null;
    client_reference_id?: string | null;
  };
  expectedAmountCents: number;
  expectedCurrency: string;
  expectedReference: string;
}): { ok: boolean; reason?: string } {
  const { session, expectedAmountCents, expectedCurrency, expectedReference } = params;
  if (session.payment_status !== 'paid') {
    return { ok: false, reason: 'Stripe session is not marked paid.' };
  }
  if (typeof session.amount_total === 'number' && session.amount_total !== expectedAmountCents) {
    return { ok: false, reason: 'Stripe payment amount does not match server order amount.' };
  }
  if (
    typeof session.currency === 'string' &&
    session.currency.trim() &&
    session.currency.trim().toUpperCase() !== expectedCurrency.trim().toUpperCase()
  ) {
    return { ok: false, reason: 'Stripe payment currency does not match server order currency.' };
  }
  if (
    typeof session.client_reference_id === 'string' &&
    session.client_reference_id.trim() &&
    session.client_reference_id.trim() !== expectedReference.trim()
  ) {
    return { ok: false, reason: 'Stripe payment reference does not match server order reference.' };
  }
  return { ok: true };
}

/**
 * Serializes concurrent submissions carrying the same manual Transaction ID
 * using a transaction-scoped PostgreSQL advisory lock (no schema change required).
 */
export async function acquireTransactionIdLock(
  tx: { execute: typeof db.execute },
  transactionId: string
): Promise<void> {
  const norm = transactionId.trim().toLowerCase();
  if (!norm || norm.length < 4) return;
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`faiza_trx:${norm}`}))`);
}

/**
 * Prevents the exact same manual Transaction ID / TxHash from being reused across
 * AI Plans, Books, Bundles, Memberships, or Gifts (case-insensitive).
 */
export async function checkGlobalDuplicateTransactionId(
  transactionId: string,
  executor: Pick<typeof db, 'select'> = db
): Promise<boolean> {
  const norm = transactionId.trim().toLowerCase();
  if (!norm || norm.length < 4) return false;

  const [bookDup, centralDup] = await Promise.all([
    executor
      .select({ id: bookOrders.id })
      .from(bookOrders)
      .where(sql`LOWER(COALESCE(${bookOrders.transactionId}, '')) = ${norm}`)
      .limit(1),
    executor
      .select({ id: payments.id })
      .from(payments)
      .where(sql`LOWER(COALESCE(${payments.gatewayTransactionId}, '')) = ${norm}`)
      .limit(1),
  ]);

  return Boolean(bookDup.length > 0 || centralDup.length > 0);
}

/**
 * Inserts a linked PENDING payment row in the single central `payments` table
 * for a FAIZA BOOKS purchase (book, bundle, gift, or bookstore-only membership).
 */
export async function recordCentralPaymentForBookOrder(params: {
  userId: number;
  orderId: string;
  orderRef: string;
  productType: Exclude<UnifiedProductType, 'AI_PLAN'>;
  productId: string | null;
  productTitle: string;
  amountBdt: number;
  currency?: string;
  paymentMethod: string;
  paymentProvider?: string;
  gatewayTransactionId?: string | null;
  senderNumber?: string | null;
  paymentStatus?: 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED' | 'REFUNDED';
}) {
  const currency = (params.currency || 'BDT').toUpperCase();
  const amountCents = Math.max(0, Math.round(params.amountBdt * 100));
  const methodCode = normalizeCentralMethodCode(params.paymentMethod);

  const [created] = await db
    .insert(payments)
    .values({
      userId: params.userId,
      planId: null,
      productType: params.productType,
      productId: params.productId,
      productTitle: params.productTitle.slice(0, 180),
      externalOrderId: params.orderId,
      purchaseRef: params.orderRef,
      senderNumber: params.senderNumber ? params.senderNumber.slice(0, 40) : null,
      amountBdt: Math.max(0, Math.round(params.amountBdt)),
      amountCents,
      currency,
      paymentMethod: methodCode,
      paymentProvider: params.paymentProvider || (methodCode === 'STRIPE' ? 'STRIPE' : 'FAIZA_DIRECT_VERIFIED'),
      paymentStatus: params.paymentStatus || 'PENDING',
      paymentReference: params.orderRef,
      gatewayTransactionId: params.gatewayTransactionId ? params.gatewayTransactionId.slice(0, 120) : null,
      verifiedAt: params.paymentStatus === 'PAID' ? new Date() : null,
    })
    .onConflictDoNothing({ target: payments.paymentReference })
    .returning();

  return created ?? null;
}

/**
 * Keeps the linked central `payments` row synchronized when a Books order status changes
 * via Books callbacks or Books admin endpoints.
 */
export async function syncCentralPaymentStatusForBookOrder(params: {
  orderId: string;
  status: 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED' | 'REFUNDED';
  transactionId?: string | null;
}) {
  const now = new Date();
  await db
    .update(payments)
    .set({
      paymentStatus: params.status,
      refundStatus: params.status === 'REFUNDED' ? 'REFUNDED' : undefined,
      gatewayTransactionId: params.transactionId ?? undefined,
      verifiedAt: params.status === 'PAID' ? now : undefined,
      updatedAt: now,
    })
    .where(eq(payments.externalOrderId, params.orderId));
}

/**
 * Atomically marks a FAIZA BOOKS order paid and grants ONLY book/bundle/gift/membership
 * entitlements. Never touches AI Plan `licenses` or `user_profiles`.
 * Safe against concurrent callbacks, webhook retries, and double admin clicks.
 */
export async function finalizeOrderPaidAndGrantAccess(params: {
  orderId: string;
  transactionId?: string | null;
  gatewayPaymentId?: string | null;
  gatewayPayload?: Record<string, unknown> | null;
  adminNote?: string | null;
  verifiedOnServer: boolean;
}): Promise<{ alreadyPaid: boolean; order: typeof bookOrders.$inferSelect | null }> {
  const txRes = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT id FROM book_orders WHERE id = ${params.orderId} FOR UPDATE`);
    const [existing] = await tx
      .select()
      .from(bookOrders)
      .where(eq(bookOrders.id, params.orderId))
      .limit(1);
    if (!existing) return { alreadyPaid: false, order: null };
    if (existing.paymentStatus === 'paid') {
      return { alreadyPaid: true, order: existing };
    }

    const now = new Date();
    const [updatedOrder] = await tx
      .update(bookOrders)
      .set({
        paymentStatus: 'paid',
        transactionId: params.transactionId || existing.transactionId,
        gatewayRef: params.gatewayPaymentId || existing.gatewayRef,
        gatewayPayloadJson: params.gatewayPayload ?? existing.gatewayPayloadJson,
        adminNote: params.adminNote ?? existing.adminNote,
        paidAt: now,
        updatedAt: now,
      })
      .where(eq(bookOrders.id, existing.id))
      .returning();

    await tx
      .update(bookPayments)
      .set({
        status: 'paid',
        transactionId: params.transactionId || existing.transactionId,
        gatewayPaymentId: params.gatewayPaymentId || existing.gatewayRef,
        verifiedOnServer: params.verifiedOnServer,
        rawResponseJson: params.gatewayPayload ?? undefined,
        updatedAt: now,
      })
      .where(eq(bookPayments.orderId, existing.id));

    await tx
      .update(payments)
      .set({
        paymentStatus: 'PAID',
        gatewayTransactionId: params.transactionId || existing.transactionId || undefined,
        verifiedAt: now,
        updatedAt: now,
      })
      .where(eq(payments.externalOrderId, existing.id));

    const orderType = existing.orderType || 'book';

    if (orderType === 'gift' && existing.giftId) {
      await tx
        .update(bookGifts)
        .set({ paymentStatus: 'paid' })
        .where(eq(bookGifts.id, existing.giftId));
    } else if (orderType === 'membership' && existing.subscriptionPlanId) {
      const [plan] = await tx
        .select()
        .from(bookSubscriptionPlans)
        .where(eq(bookSubscriptionPlans.id, existing.subscriptionPlanId))
        .limit(1);
      if (plan) {
        const exp = new Date(now.getTime() + Math.max(1, plan.durationDays) * 86_400_000);
        await tx
          .update(bookSubscriptions)
          .set({ status: 'active', startsAt: now, expiresAt: exp, updatedAt: now })
          .where(eq(bookSubscriptions.lastOrderId, existing.id));
        await tx
          .update(bookSubscriptionTransactions)
          .set({ status: 'paid' })
          .where(eq(bookSubscriptionTransactions.orderId, existing.id));
        const memberBooks = await tx
          .select({ id: books.id })
          .from(books)
          .where(and(eq(books.membershipIncluded, true), eq(books.status, 'published')));
        for (const mb of memberBooks) {
          await tx
            .insert(userBookEntitlements)
            .values({
              userId: existing.userId,
              bookId: mb.id,
              orderId: existing.id,
              source: 'membership',
              grantedAt: now,
              expiresAt: exp,
              isRevoked: false,
            })
            .onConflictDoNothing();
          await tx
            .insert(userBookLibrary)
            .values({ userId: existing.userId, bookId: mb.id, addedAt: now })
            .onConflictDoNothing();
        }
      }
    } else {
      const items = await tx
        .select()
        .from(bookOrderItems)
        .where(eq(bookOrderItems.orderId, existing.id));

      for (const item of items) {
        const [bookRow] = await tx
          .select({
            id: books.id,
            accessDurationDays: books.accessDurationDays,
          })
          .from(books)
          .where(eq(books.id, item.bookId))
          .limit(1);
        if (!bookRow) continue;

        const expiresAt =
          bookRow.accessDurationDays && bookRow.accessDurationDays > 0
            ? new Date(now.getTime() + bookRow.accessDurationDays * 86_400_000)
            : null;

        await tx
          .insert(userBookEntitlements)
          .values({
            userId: existing.userId,
            bookId: item.bookId,
            orderId: existing.id,
            source: existing.paymentMethod === 'free' ? 'free_claim' : orderType === 'bundle' ? 'bundle' : 'purchase',
            grantedAt: now,
            expiresAt,
            isRevoked: false,
            revokedReason: null,
          })
          .onConflictDoUpdate({
            target: [userBookEntitlements.userId, userBookEntitlements.bookId],
            set: {
              orderId: existing.id,
              source: existing.paymentMethod === 'free' ? 'free_claim' : orderType === 'bundle' ? 'bundle' : 'purchase',
              grantedAt: now,
              expiresAt,
              isRevoked: false,
              revokedReason: null,
            },
          });

        await tx
          .insert(userBookLibrary)
          .values({
            userId: existing.userId,
            bookId: item.bookId,
            addedAt: now,
          })
          .onConflictDoNothing();

        await tx
          .update(books)
          .set({
            salesCount: sql`${books.salesCount} + 1`,
            updatedAt: now,
          })
          .where(eq(books.id, item.bookId));

        if (orderType === 'book') {
          const activeCamps = await tx
            .select({ id: bookFlashSaleCampaigns.id })
            .from(bookFlashSaleCampaigns)
            .where(
              and(
                eq(bookFlashSaleCampaigns.isActive, true),
                sql`${bookFlashSaleCampaigns.startsAt} <= ${now}`,
                sql`${bookFlashSaleCampaigns.endsAt} >= ${now}`
              )
            );
          if (activeCamps.length > 0) {
            await tx
              .update(bookFlashSaleItems)
              .set({ soldCount: sql`${bookFlashSaleItems.soldCount} + 1` })
              .where(
                and(
                  eq(bookFlashSaleItems.bookId, item.bookId),
                  inArray(
                    bookFlashSaleItems.campaignId,
                    activeCamps.map((c) => c.id)
                  )
                )
              );
          }
        }
      }

      if (orderType === 'bundle' && existing.bundleId) {
        await tx
          .update(bookBundles)
          .set({
            salesCount: sql`${bookBundles.salesCount} + 1`,
            revenueBdt: sql`${bookBundles.revenueBdt} + ${existing.totalBdt}`,
            updatedAt: now,
          })
          .where(eq(bookBundles.id, existing.bundleId));
      }
    }

    if (existing.couponCode) {
      await tx
        .update(bookCoupons)
        .set({ usedCount: sql`${bookCoupons.usedCount} + 1` })
        .where(eq(bookCoupons.code, existing.couponCode));
    }

    return { alreadyPaid: false, order: updatedOrder };
  });

  return txRes;
}

/**
 * Atomically rejects, cancels, or refunds a FAIZA BOOKS order and revokes ONLY
 * book/gift/membership entitlements linked to that order.
 */
export async function rejectOrRefundBookOrderTx(params: {
  orderId: string;
  action: 'fail' | 'reject' | 'cancel' | 'refund';
  adminNote?: string | null;
}): Promise<
  | { kind: 'not_found' }
  | { kind: 'already_paid' }
  | { kind: 'already_refunded'; order: typeof bookOrders.$inferSelect }
  | { kind: 'updated'; order: typeof bookOrders.$inferSelect }
> {
  const nextStatus: BookOrderStatus =
    params.action === 'refund'
      ? 'refunded'
      : params.action === 'cancel'
        ? 'cancelled'
        : 'failed';
  const centralStatus = mapBookOrderStatusToCentralStatus(nextStatus);
  const now = new Date();

  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT id FROM book_orders WHERE id = ${params.orderId} FOR UPDATE`);
    const [existing] = await tx
      .select()
      .from(bookOrders)
      .where(eq(bookOrders.id, params.orderId))
      .limit(1);
    if (!existing) return { kind: 'not_found' as const };
    if (params.action === 'refund' && existing.paymentStatus === 'refunded') {
      return { kind: 'already_refunded' as const, order: existing };
    }
    if (params.action !== 'refund' && existing.paymentStatus === 'paid') {
      return { kind: 'already_paid' as const };
    }

    const [updated] = await tx
      .update(bookOrders)
      .set({
        paymentStatus: nextStatus,
        adminNote:
          params.adminNote ||
          (params.action === 'refund'
            ? 'Refund processed by admin'
            : params.action === 'cancel'
              ? 'Order cancelled by admin'
              : 'Payment rejected by admin'),
        refundedAt: params.action === 'refund' ? now : undefined,
        updatedAt: now,
      })
      .where(eq(bookOrders.id, params.orderId))
      .returning();

    await tx
      .update(bookPayments)
      .set({ status: nextStatus, updatedAt: now })
      .where(eq(bookPayments.orderId, params.orderId));

    await tx
      .update(payments)
      .set({
        paymentStatus: centralStatus,
        refundStatus: params.action === 'refund' ? 'REFUNDED' : undefined,
        updatedAt: now,
      })
      .where(eq(payments.externalOrderId, params.orderId));

    if (params.action === 'refund') {
      await tx
        .update(userBookEntitlements)
        .set({ isRevoked: true, revokedReason: params.adminNote || 'Order refunded' })
        .where(eq(userBookEntitlements.orderId, params.orderId));
    }

    await tx
      .update(bookGifts)
      .set({
        paymentStatus: params.action === 'refund' ? 'refunded' : 'failed',
        claimStatus: 'revoked',
      })
      .where(eq(bookGifts.orderId, params.orderId));

    await tx
      .update(bookSubscriptions)
      .set({ status: params.action === 'refund' ? 'refunded' : 'cancelled', updatedAt: now })
      .where(eq(bookSubscriptions.lastOrderId, params.orderId));

    await tx
      .update(bookSubscriptionTransactions)
      .set({ status: nextStatus })
      .where(eq(bookSubscriptionTransactions.orderId, params.orderId));

    return { kind: 'updated' as const, order: updated };
  });
}
