import { and, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  bookPriceAlerts,
  bookStoreSettings,
  bookWishlists,
  notifications,
} from '../../db/schema.ts';

/**
 * Triggers deduplicated wishlist price-drop notifications ONLY when the effective price
 * strictly decreases. Also pushes to the main FAIZA in-app notifications table.
 */
export async function notifyWishlistPriceDrop(params: {
  bookId: string;
  bookTitle: string;
  oldPriceBdt: number;
  newPriceBdt: number;
  alertType?: 'price_drop' | 'discount' | 'available';
}): Promise<number> {
  if (params.alertType !== 'available' && params.newPriceBdt >= params.oldPriceBdt) {
    return 0;
  }

  const [settings] = await db
    .select()
    .from(bookStoreSettings)
    .where(eq(bookStoreSettings.id, 'default'))
    .limit(1);

  if (settings && settings.priceDropAlertsEnabled === false) return 0;

  const wishers = await db
    .select({ userId: bookWishlists.userId })
    .from(bookWishlists)
    .where(eq(bookWishlists.bookId, params.bookId));

  if (wishers.length === 0) return 0;

  const save = Math.max(0, params.oldPriceBdt - params.newPriceBdt);
  const template =
    settings?.priceDropTemplate ||
    'Price dropped on "{{title}}": now ৳{{newPrice}} (was ৳{{oldPrice}}, save ৳{{save}}).';

  const message =
    params.alertType === 'available'
      ? `"${params.bookTitle}" from your wishlist is now available.`
      : template
          .replace(/\{\{title\}\}/g, params.bookTitle)
          .replace(/\{\{oldPrice\}\}/g, String(params.oldPriceBdt))
          .replace(/\{\{newPrice\}\}/g, String(params.newPriceBdt))
          .replace(/\{\{save\}\}/g, String(save));

  let sent = 0;
  for (const w of wishers) {
    const dedupeKey = `${params.alertType || 'price_drop'}:${params.bookId}:${params.oldPriceBdt}:${params.newPriceBdt}:${w.userId}`;
    const existing = await db
      .select({ id: bookPriceAlerts.id })
      .from(bookPriceAlerts)
      .where(and(eq(bookPriceAlerts.dedupeKey, dedupeKey), eq(bookPriceAlerts.userId, w.userId)))
      .limit(1);
    if (existing.length > 0) continue;

    await db
      .insert(bookPriceAlerts)
      .values({
        userId: w.userId,
        bookId: params.bookId,
        alertType: params.alertType || 'price_drop',
        oldPriceBdt: params.oldPriceBdt,
        newPriceBdt: params.newPriceBdt,
        message,
        dedupeKey,
        channel: 'in_app',
        deliveryStatus: 'sent',
      })
      .onConflictDoNothing();

    await db
      .insert(notifications)
      .values({
        userId: w.userId,
        title: params.alertType === 'available' ? 'Wishlist Book Available' : 'FAIZA BOOKS Price Drop',
        message,
        category: 'BOOK_ALERT',
      })
      .catch(() => undefined);

    sent += 1;
  }
  return sent;
}
