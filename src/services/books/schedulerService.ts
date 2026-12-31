import { and, eq, lte } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  bookBackupRecords,
  books,
  bookStoreSettings,
  bookSubscriptions,
  userBookEntitlements,
} from '../../db/schema.ts';
import { createEncryptedBooksBackup, BOOKS_BACKUPS_DIR } from './bulkAndBackupService.ts';
import { safeUnlinkBookFile } from './storageService.ts';
import { notifyWishlistPriceDrop } from './notificationService.ts';

let schedulerTimer: NodeJS.Timeout | null = null;
let running = false;

export async function runFaizaBooksSchedulerTick(): Promise<{
  publishedCount: number;
  expiredSubsCount: number;
  backupCreated: boolean;
}> {
  if (running) return { publishedCount: 0, expiredSubsCount: 0, backupCreated: false };
  running = true;
  let publishedCount = 0;
  let expiredSubsCount = 0;
  let backupCreated = false;

  try {
    const now = new Date();

    // 1. Auto-publish scheduled books whose publish timestamp has arrived
    const dueBooks = await db
      .select()
      .from(books)
      .where(and(eq(books.status, 'scheduled'), lte(books.scheduledPublishAt, now)));

    for (const book of dueBooks) {
      await db
        .update(books)
        .set({ status: 'published', updatedAt: now })
        .where(eq(books.id, book.id));
      publishedCount += 1;
      await notifyWishlistPriceDrop({
        bookId: book.id,
        bookTitle: book.title,
        oldPriceBdt: book.sellingPriceBdt,
        newPriceBdt: book.sellingPriceBdt,
        alertType: 'available',
      }).catch(() => undefined);
    }

    // 2. Auto-expire Bookstore-Only memberships & revoke membership-only entitlements
    //    Permanent individual/bundle/gift purchases remain untouched!
    const expiredSubs = await db
      .select()
      .from(bookSubscriptions)
      .where(and(eq(bookSubscriptions.status, 'active'), lte(bookSubscriptions.expiresAt, now)));

    for (const sub of expiredSubs) {
      await db
        .update(bookSubscriptions)
        .set({ status: 'expired', updatedAt: now })
        .where(eq(bookSubscriptions.id, sub.id));

      await db
        .update(userBookEntitlements)
        .set({ isRevoked: true, revokedReason: 'Bookstore membership expired' })
        .where(
          and(
            eq(userBookEntitlements.userId, sub.userId),
            eq(userBookEntitlements.source, 'membership')
          )
        );
      expiredSubsCount += 1;
    }

    // 3. Scheduled encrypted backups (daily / weekly / monthly) + retention cleanup
    const [settings] = await db
      .select()
      .from(bookStoreSettings)
      .where(eq(bookStoreSettings.id, 'default'))
      .limit(1);

    if (settings && settings.backupSchedule && settings.backupSchedule !== 'manual') {
      const intervalMs =
        settings.backupSchedule === 'daily'
          ? 86_400_000
          : settings.backupSchedule === 'weekly'
            ? 7 * 86_400_000
            : 30 * 86_400_000;
      const last = settings.lastBackupAt ? settings.lastBackupAt.getTime() : 0;
      if (Date.now() - last >= intervalMs) {
        await createEncryptedBooksBackup({
          backupType: 'scheduled',
          retentionDays: settings.backupRetentionDays || 30,
          createdByUserId: null,
        });
        backupCreated = true;
      }
    }

    const expiredBackups = await db
      .select()
      .from(bookBackupRecords)
      .where(and(eq(bookBackupRecords.status, 'completed'), lte(bookBackupRecords.expiresAt, now)));

    for (const b of expiredBackups) {
      safeUnlinkBookFile(BOOKS_BACKUPS_DIR, b.storageKey);
      await db
        .update(bookBackupRecords)
        .set({ status: 'deleted' })
        .where(eq(bookBackupRecords.id, b.id));
    }
  } catch (err) {
    console.warn('FAIZA BOOKS scheduler notice:', err instanceof Error ? err.message : err);
  } finally {
    running = false;
  }

  return { publishedCount, expiredSubsCount, backupCreated };
}

export function startFaizaBooksScheduler(): void {
  if (schedulerTimer) return;
  schedulerTimer = setInterval(() => {
    void runFaizaBooksSchedulerTick();
  }, 60_000);
  if (typeof schedulerTimer.unref === 'function') schedulerTimer.unref();
}
