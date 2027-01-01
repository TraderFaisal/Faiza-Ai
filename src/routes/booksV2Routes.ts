import crypto from 'node:crypto';
import fs from 'node:fs';
import express, { type Request, type Response } from 'express';
import multer from 'multer';
import { and, desc, eq, gte, inArray, lte, or, sql } from 'drizzle-orm';
import { db, pool } from '../db/index.ts';
import {
  bookAdEvents,
  bookAdminAuditLogs,
  bookAuthors,
  bookBackupRecords,
  bookBanners,
  bookBulkImportJobs,
  bookBundleItems,
  bookBundles,
  bookCategories,
  bookFavoriteQuotes,
  bookFiles,
  bookFlashSaleCampaigns,
  bookFlashSaleItems,
  bookGifts,
  bookHomepageSections,
  bookOfflineAccessRecords,
  bookOrderItems,
  bookOrders,
  bookPayments,
  bookPriceAlerts,
  bookPublishers,
  bookReadingDailyActivity,
  bookReadingGoals,
  bookReadingProgress,
  bookRecommendationConfigs,
  bookRecommendationDismissals,
  bookRefundRequests,
  books,
  bookSeoSettings,
  bookStoreSettings,
  bookSubscriptionPlans,
  bookSubscriptions,
  bookSubscriptionTransactions,
  bookVersions,
  bookWishlists,
  notifications,
  payments,
  userBookEntitlements,
  userBookLibrary,
  users,
} from '../db/schema.ts';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getOrCreateUser } from '../db/users.ts';
import { requireAdmin, requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { getEffectiveAppUrlSync } from '../services/admin/runtimeSecretsVault.ts';
import { getPaymentMethods } from '../services/licensing/licenseEngine.ts';
import {
  acquireTransactionIdLock,
  checkGlobalDuplicateTransactionId,
  normalizeCentralMethodCode,
  recordCentralPaymentForBookOrder,
} from '../services/books/orderFinalizer.ts';
import { buildSlicedPreviewPdf } from '../services/books/previewService.ts';
import {
  computeBundlePrice,
  computeEffectivePriceWithSales,
  computeReadingStreak,
  dateKeyInTimezone,
  scoreBookRecommendation,
  type ActiveFlashSaleMatch,
} from '../services/books/priceAndSaleService.ts';
import {
  BOOKS_BACKUPS_DIR,
  createEncryptedBooksBackup,
  extractBulkZipSafely,
  parseCsvText,
  restoreFromValidatedSnapshot,
  validateBackupFile,
} from '../services/books/bulkAndBackupService.ts';
import { notifyWishlistPriceDrop } from '../services/books/notificationService.ts';
import { formatCsvCell, isEntitlementActive, slugifyBookText } from '../services/books/pricingService.ts';
import {
  BOOKS_COVERS_DIR,
  BOOKS_FILES_DIR,
  detectImageExtensionByMagic,
  ensureBookAssetLocal,
  generateBookStorageKey,
  isEpubMagicBytes,
  isPdfMagicBytes,
  resolveBookConfinedPath,
  safeContentDisposition,
  safeUnlinkBookFile,
  saveBookAssetPersistent,
  signBookAccessToken,
} from '../services/books/storageService.ts';
import type { BookItem } from '../types/books.ts';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_REPORT_TYPES = new Set(['orders', 'books', 'users', 'logs']);
const uploadAnyFile = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 120 * 1024 * 1024 },
});

function escapeXml(raw: string): string {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sanitizeSafeUrl(raw: unknown): string {
  const value = String(raw ?? '').trim();
  if (!value) return '';
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
    return '';
  } catch {
    return '';
  }
}

function genRef(prefix: string): string {
  const d = new Date();
  const ym = `${String(d.getFullYear()).slice(-2)}${String(d.getMonth() + 1).padStart(2, '0')}`;
  return `${prefix}-${ym}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

async function resolveOptionalUserId(req: Request): Promise<number | null> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  try {
    const decoded = await adminAuth.verifyIdToken(header.slice(7).trim());
    const dbUser = await getOrCreateUser(
      decoded.uid,
      decoded.email || `${decoded.uid}@faiza.local`,
      typeof decoded.name === 'string' ? decoded.name : null
    );
    return dbUser.id;
  } catch {
    return null;
  }
}

async function logAudit(
  adminUserId: number,
  action: string,
  targetType: string,
  targetId: string | null,
  details: Record<string, unknown> = {}
) {
  await db
    .insert(bookAdminAuditLogs)
    .values({ adminUserId, action, targetType, targetId, detailsJson: details })
    .catch(() => undefined);
}

async function loadActiveFlashSaleMap(bookIds?: string[]): Promise<Map<string, ActiveFlashSaleMatch[]>> {
  const now = new Date();
  const map = new Map<string, ActiveFlashSaleMatch[]>();
  const campaigns = await db
    .select()
    .from(bookFlashSaleCampaigns)
    .where(
      and(
        eq(bookFlashSaleCampaigns.isActive, true),
        lte(bookFlashSaleCampaigns.startsAt, now),
        gte(bookFlashSaleCampaigns.endsAt, now)
      )
    );
  if (campaigns.length === 0) return map;
  const campById = new Map(campaigns.map((c) => [c.id, c]));
  const cIds = campaigns.map((c) => c.id);

  const items =
    bookIds && bookIds.length > 0
      ? await db
          .select()
          .from(bookFlashSaleItems)
          .where(and(inArray(bookFlashSaleItems.campaignId, cIds), inArray(bookFlashSaleItems.bookId, bookIds)))
      : await db.select().from(bookFlashSaleItems).where(inArray(bookFlashSaleItems.campaignId, cIds));

  for (const item of items) {
    const camp = campById.get(item.campaignId);
    if (!camp) continue;
    const arr = map.get(item.bookId) || [];
    arr.push({
      campaignId: camp.id,
      campaignTitle: camp.title,
      campaignType: camp.campaignType === 'daily_deal' ? 'daily_deal' : 'flash_sale',
      endsAt: camp.endsAt,
      priority: camp.priority,
      discountPercent: item.discountPercent,
      fixedPriceBdt: item.fixedPriceBdt,
    });
    map.set(item.bookId, arr);
  }
  return map;
}

async function hydrateBooksLite(
  rawBooks: Array<typeof books.$inferSelect>,
  userId: number | null
): Promise<BookItem[]> {
  if (rawBooks.length === 0) return [];
  const bookIds = rawBooks.map((b) => b.id);
  const [cats, auths, pubs, files, saleMap, settingsRows, wishRows, entRows, progRows] = await Promise.all([
    db.select().from(bookCategories),
    db.select().from(bookAuthors),
    db.select().from(bookPublishers),
    db.select().from(bookFiles).where(and(inArray(bookFiles.bookId, bookIds), eq(bookFiles.isPrimary, true))),
    loadActiveFlashSaleMap(bookIds),
    db.select().from(bookStoreSettings).where(eq(bookStoreSettings.id, 'default')).limit(1),
    userId
      ? db.select({ bookId: bookWishlists.bookId }).from(bookWishlists).where(and(eq(bookWishlists.userId, userId), inArray(bookWishlists.bookId, bookIds)))
      : Promise.resolve([]),
    userId
      ? db.select().from(userBookEntitlements).where(and(eq(userBookEntitlements.userId, userId), inArray(userBookEntitlements.bookId, bookIds)))
      : Promise.resolve([]),
    userId
      ? db.select().from(bookReadingProgress).where(and(eq(bookReadingProgress.userId, userId), inArray(bookReadingProgress.bookId, bookIds)))
      : Promise.resolve([]),
  ]);

  const globalLimit = settingsRows[0]?.globalPreviewPageLimit ?? 2;
  const catMap = new Map(cats.map((c) => [c.id, c]));
  const authMap = new Map(auths.map((a) => [a.id, a]));
  const pubMap = new Map(pubs.map((p) => [p.id, p]));
  const fileMap = new Map(files.map((f) => [f.bookId, f]));
  const wishSet = new Set(wishRows.map((w) => w.bookId));
  const entMap = new Map(entRows.map((e) => [e.bookId, e]));
  const progMap = new Map(progRows.map((p) => [p.bookId, p]));

  return rawBooks.map((b) => {
    const cat = b.categoryId ? catMap.get(b.categoryId) : undefined;
    const auth = b.authorId ? authMap.get(b.authorId) : undefined;
    const pub = b.publisherId ? pubMap.get(b.publisherId) : undefined;
    const file = fileMap.get(b.id);
    const ent = entMap.get(b.id);
    const prog = progMap.get(b.id);
    const effPrice = computeEffectivePriceWithSales(b, saleMap.get(b.id) || []);
    const owned = isEntitlementActive(ent);
    const hasAccess = owned || effPrice.isFree;
    const effectivePreviewLimit =
      b.previewEnabled === false
        ? 0
        : typeof b.previewPageLimit === 'number'
          ? Math.max(0, b.previewPageLimit)
          : globalLimit;

    return {
      id: b.id,
      title: b.title,
      subtitle: b.subtitle,
      slug: b.slug,
      description: b.description,
      categoryId: b.categoryId,
      categoryName: cat?.name || null,
      categorySlug: cat?.slug || null,
      authorId: b.authorId,
      authorName: auth?.name || null,
      publisherId: b.publisherId,
      publisherName: pub?.name || null,
      coverUrl: b.coverUrl,
      previewImages: Array.isArray(b.previewImagesJson) ? (b.previewImagesJson as string[]) : [],
      language: b.language,
      pageCount: b.pageCount,
      publishedDate: b.publishedDate,
      isbn: b.isbn,
      tags: Array.isArray(b.tagsJson) ? (b.tagsJson as string[]) : [],
      seoTitle: b.seoTitle,
      seoDescription: b.seoDescription,
      isFree: b.isFree,
      originalPriceBdt: b.originalPriceBdt,
      sellingPriceBdt: b.sellingPriceBdt,
      salePriceBdt: b.salePriceBdt,
      saleStartsAt: b.saleStartsAt ? b.saleStartsAt.toISOString() : null,
      saleEndsAt: b.saleEndsAt ? b.saleEndsAt.toISOString() : null,
      effectivePrice: effPrice,
      accessPolicy: b.accessPolicy as BookItem['accessPolicy'],
      accessDurationDays: b.accessDurationDays,
      status: b.status as BookItem['status'],
      isFeatured: b.isFeatured,
      isBestseller: b.isBestseller,
      isTrending: b.isTrending,
      isEditorsChoice: b.isEditorsChoice,
      ratingAvg: (b.ratingAvg || 0) / 10,
      ratingCount: b.ratingCount || 0,
      salesCount: b.salesCount || 0,
      downloadsCount: b.downloadsCount || 0,
      viewsCount: b.viewsCount || 0,
      hasFile: Boolean(file),
      fileFormat: file?.format === 'epub' ? 'epub' : file ? 'pdf' : null,
      fileSizeBytes: file?.sizeBytes ?? null,
      previewEnabled: b.previewEnabled,
      previewPageLimit: b.previewPageLimit,
      effectivePreviewLimit,
      previewStartPage: b.previewStartPage,
      previewWatermark: b.previewWatermark,
      offlineAllowed: b.offlineAllowed,
      offlineAccessDays: b.offlineAccessDays,
      scheduledPublishAt: b.scheduledPublishAt ? b.scheduledPublishAt.toISOString() : null,
      scheduledTimezone: b.scheduledTimezone,
      membershipIncluded: b.membershipIncluded,
      giftEnabled: b.giftEnabled,
      owned,
      canRead: hasAccess && Boolean(file) && b.accessPolicy !== 'download_only',
      canDownload:
        hasAccess &&
        Boolean(file) &&
        b.accessPolicy !== 'online_only' &&
        b.accessPolicy !== 'free_reading' &&
        b.accessPolicy !== 'premium_reading',
      wishlisted: wishSet.has(b.id),
      progressPercent: prog?.progressPercent ?? 0,
      currentPage: prog?.currentPage ?? 1,
      createdAt: b.createdAt.toISOString(),
      updatedAt: b.updatedAt.toISOString(),
    };
  });
}

async function computeUserReadingStats(userId: number) {
  let [goal] = await db.select().from(bookReadingGoals).where(eq(bookReadingGoals.userId, userId)).limit(1);
  if (!goal) {
    [goal] = await db
      .insert(bookReadingGoals)
      .values({ userId, monthlyBookGoal: 4, dailyMinutesGoal: 20, timezone: 'Asia/Dhaka' })
      .onConflictDoNothing()
      .returning();
    if (!goal) {
      [goal] = await db.select().from(bookReadingGoals).where(eq(bookReadingGoals.userId, userId)).limit(1);
    }
  }

  const tz = goal?.timezone || 'Asia/Dhaka';
  const todayKey = dateKeyInTimezone(new Date(), tz);
  const monthPrefix = todayKey.slice(0, 7);

  const [activityRows, progressRows] = await Promise.all([
    db
      .select()
      .from(bookReadingDailyActivity)
      .where(eq(bookReadingDailyActivity.userId, userId))
      .orderBy(desc(bookReadingDailyActivity.activityDate))
      .limit(120),
    db.select().from(bookReadingProgress).where(eq(bookReadingProgress.userId, userId)),
  ]);

  const qualifying = activityRows.filter((a) => a.qualifiesStreak).map((a) => a.activityDate);
  const streak = computeReadingStreak(qualifying, todayKey);

  const booksCompletedThisMonth = progressRows.filter((p) => {
    if (p.progressPercent < 95) return false;
    const updKey = dateKeyInTimezone(p.updatedAt, tz);
    return updKey.startsWith(monthPrefix);
  }).length;

  const sevenDaysAgo = new Date(Date.now() - 7 * 86_400_000);
  const weeklyMinutes = Math.round(
    activityRows
      .filter((a) => new Date(`${a.activityDate}T00:00:00Z`) >= sevenDaysAgo)
      .reduce((acc, a) => acc + (a.readingSeconds || 0), 0) / 60
  );

  const monthlyGoal = Math.max(1, goal?.monthlyBookGoal || 4);
  const badges = [
    { key: 'streak_7', label: '7-Day Reading Streak', achieved: streak.longestStreak >= 7, targetDays: 7 },
    { key: 'streak_30', label: '30-Day Reading Streak', achieved: streak.longestStreak >= 30, targetDays: 30 },
    { key: 'streak_100', label: '100-Day Reading Streak', achieved: streak.longestStreak >= 100, targetDays: 100 },
  ];

  await db
    .update(bookReadingGoals)
    .set({
      currentStreak: streak.currentStreak,
      longestStreak: streak.longestStreak,
      lastStreakDate: streak.lastStreakDate,
      updatedAt: new Date(),
    })
    .where(eq(bookReadingGoals.userId, userId))
    .catch(() => undefined);

  return {
    monthlyBookGoal: monthlyGoal,
    dailyMinutesGoal: goal?.dailyMinutesGoal || 20,
    timezone: tz,
    remindersEnabled: goal?.remindersEnabled ?? true,
    booksCompletedThisMonth,
    monthlyGoalPercent: Math.min(100, Math.round((booksCompletedThisMonth / monthlyGoal) * 100)),
    currentStreak: streak.currentStreak,
    longestStreak: streak.longestStreak,
    lastStreakDate: streak.lastStreakDate,
    weeklyMinutes,
    badges,
    dailyActivity: activityRows.slice(0, 60).map((a) => ({
      activityDate: a.activityDate,
      readingSeconds: a.readingSeconds,
      pagesTurned: a.pagesTurned,
      qualifiesStreak: a.qualifiesStreak,
    })),
  };
}

export function createBooksV2Router(
  checkRateLimit: (key: string, maxRequests: number, windowMs: number) => boolean
): express.Router {
  const router = express.Router();

  // ========================================================================
  // 1. PUBLIC STOREFRONT: HOMEPAGE LAYOUT, BANNERS, FLASH SALES, BUNDLES, SEO
  // ========================================================================

  router.get('/books/v2/homepage', async (req: Request, res: Response) => {
    try {
      const userId = await resolveOptionalUserId(req);
      const now = new Date();
      const [sections, banners, seoRows, settingsRows] = await Promise.all([
        db
          .select()
          .from(bookHomepageSections)
          .where(eq(bookHomepageSections.isEnabled, true))
          .orderBy(bookHomepageSections.sortOrder),
        db
          .select()
          .from(bookBanners)
          .where(
            and(
              eq(bookBanners.isEnabled, true),
              or(sql`${bookBanners.startsAt} IS NULL`, lte(bookBanners.startsAt, now)),
              or(sql`${bookBanners.endsAt} IS NULL`, gte(bookBanners.endsAt, now))
            )
          )
          .orderBy(desc(bookBanners.priority)),
        db.select().from(bookSeoSettings).where(eq(bookSeoSettings.id, 'default')).limit(1),
        db.select().from(bookStoreSettings).where(eq(bookStoreSettings.id, 'default')).limit(1),
      ]);

      res.json({
        sections: sections.map((s) => ({
          id: s.id,
          sectionKey: s.sectionKey,
          sectionType: s.sectionType,
          title: s.title,
          subtitle: s.subtitle,
          layoutMode: s.layoutMode === 'carousel' ? 'carousel' : 'grid',
          visibleCount: s.visibleCount,
          sortOrder: s.sortOrder,
          isEnabled: s.isEnabled,
          bannerUrl: s.bannerUrl,
          selectedBookIds: Array.isArray(s.selectedBookIdsJson) ? s.selectedBookIdsJson : [],
          collectionSlug: s.collectionSlug,
        })),
        banners: banners.map((b) => ({
          id: b.id,
          title: b.title,
          subtitle: b.subtitle,
          imageUrl: b.imageUrl,
          ctaText: b.ctaText,
          destinationUrl: b.destinationUrl,
          targetCollection: b.targetCollection,
          bannerType: b.bannerType,
          priority: b.priority,
          startsAt: b.startsAt ? b.startsAt.toISOString() : null,
          endsAt: b.endsAt ? b.endsAt.toISOString() : null,
          isEnabled: b.isEnabled,
          impressionsCount: b.impressionsCount,
          clicksCount: b.clicksCount,
          ctrPercent:
            b.impressionsCount > 0 ? Number(((b.clicksCount / b.impressionsCount) * 100).toFixed(2)) : 0,
          createdAt: b.createdAt.toISOString(),
        })),
        seo: seoRows[0] || null,
        settings: settingsRows[0] || null,
        recommendationsEnabled: settingsRows[0]?.recommendationsEnabled !== false,
        priceDropAlertsEnabled: settingsRows[0]?.priceDropAlertsEnabled !== false,
        emailAlertsEnabled: Boolean(settingsRows[0]?.emailAlertsEnabled),
        readingGoalsEnabled: settingsRows[0]?.readingGoalsEnabled !== false,
        offlineReadingEnabled: settingsRows[0]?.offlineReadingEnabled !== false,
        manualPaymentsOnly: settingsRows[0]?.manualPaymentsOnly !== false,
        manualPaymentGuide: settingsRows[0]?.manualPaymentGuide || '',
        globalPreviewPageLimit: settingsRows[0]?.globalPreviewPageLimit ?? 2,
        refundPolicyText: settingsRows[0]?.refundPolicyText || '',
        signedIn: Boolean(userId),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load homepage layout.' });
    }
  });

  router.post('/books/v2/banners/:id/event', async (req: Request, res: Response) => {
    try {
      const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'anon').split(',')[0].trim();
      if (!checkRateLimit(`books:banner:${ip}`, 60, 60_000)) {
        return res.status(429).json({ ok: false, error: 'Too many events.' });
      }
      const id = String(req.params.id || '');
      if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid banner ID.' });
      const eventType = req.body?.eventType === 'click' ? 'click' : 'impression';
      const userId = await resolveOptionalUserId(req);

      await db.insert(bookAdEvents).values({ bannerId: id, eventType, userId });
      await db
        .update(bookBanners)
        .set(
          eventType === 'click'
            ? { clicksCount: sql`${bookBanners.clicksCount} + 1` }
            : { impressionsCount: sql`${bookBanners.impressionsCount} + 1` }
        )
        .where(eq(bookBanners.id, id));
      res.json({ ok: true });
    } catch {
      res.status(200).json({ ok: false });
    }
  });

  // Active Flash Sales & Daily Deals (server-time authoritative)
  router.get('/books/v2/flash-sales', async (req: Request, res: Response) => {
    try {
      const userId = await resolveOptionalUserId(req);
      const now = new Date();
      const campaigns = await db
        .select()
        .from(bookFlashSaleCampaigns)
        .where(
          and(
            eq(bookFlashSaleCampaigns.isActive, true),
            lte(bookFlashSaleCampaigns.startsAt, now),
            gte(bookFlashSaleCampaigns.endsAt, now)
          )
        )
        .orderBy(desc(bookFlashSaleCampaigns.priority), bookFlashSaleCampaigns.endsAt);

      if (campaigns.length === 0) {
        return res.json({ campaigns: [], serverNow: now.toISOString() });
      }
      const cIds = campaigns.map((c) => c.id);
      const items = await db
        .select()
        .from(bookFlashSaleItems)
        .where(inArray(bookFlashSaleItems.campaignId, cIds));
      const bIds = Array.from(new Set(items.map((i) => i.bookId)));
      const rawBooks =
        bIds.length > 0
          ? await db.select().from(books).where(and(inArray(books.id, bIds), eq(books.status, 'published')))
          : [];
      const hydratedMap = new Map((await hydrateBooksLite(rawBooks, userId)).map((b) => [b.id, b]));

      res.json({
        serverNow: now.toISOString(),
        campaigns: campaigns.map((c) => ({
          id: c.id,
          title: c.title,
          subtitle: c.subtitle,
          campaignType: c.campaignType,
          bannerUrl: c.bannerUrl,
          startsAt: c.startsAt.toISOString(),
          endsAt: c.endsAt.toISOString(),
          priority: c.priority,
          maxPurchasesPerUser: c.maxPurchasesPerUser,
          isActive: c.isActive,
          createdAt: c.createdAt.toISOString(),
          items: items
            .filter((i) => i.campaignId === c.id && hydratedMap.has(i.bookId))
            .map((i) => ({
              id: i.id,
              bookId: i.bookId,
              book: hydratedMap.get(i.bookId),
              discountPercent: i.discountPercent,
              fixedPriceBdt: i.fixedPriceBdt,
              stockLimit: i.stockLimit,
              soldCount: i.soldCount,
            })),
        })),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load flash sales.' });
    }
  });

  // 2. AI Book Recommendation Engine (real DB signals, zero fake personalization)
  router.get('/books/v2/recommendations', async (req: Request, res: Response) => {
    try {
      const userId = await resolveOptionalUserId(req);
      const [settings] = await db.select().from(bookStoreSettings).where(eq(bookStoreSettings.id, 'default')).limit(1);
      if (settings && settings.recommendationsEnabled === false) {
        return res.json({ sections: [], enabled: false });
      }

      const configs = await db
        .select()
        .from(bookRecommendationConfigs)
        .where(eq(bookRecommendationConfigs.isEnabled, true))
        .orderBy(bookRecommendationConfigs.sortOrder);

      const allPublished = await db.select().from(books).where(eq(books.status, 'published')).limit(150);
      if (allPublished.length === 0) return res.json({ sections: [], enabled: true });

      const preferredCategoryIds = new Set<string>();
      const preferredAuthorIds = new Set<string>();
      const preferredTags = new Set<string>();
      const dismissedIds = new Set<string>();
      const ownedIds = new Set<string>();

      if (userId) {
        const [entRows, wishRows, progRows, disRows] = await Promise.all([
          db.select({ bookId: userBookEntitlements.bookId }).from(userBookEntitlements).where(and(eq(userBookEntitlements.userId, userId), eq(userBookEntitlements.isRevoked, false))),
          db.select({ bookId: bookWishlists.bookId }).from(bookWishlists).where(eq(bookWishlists.userId, userId)),
          db.select({ bookId: bookReadingProgress.bookId }).from(bookReadingProgress).where(eq(bookReadingProgress.userId, userId)),
          db.select({ bookId: bookRecommendationDismissals.bookId }).from(bookRecommendationDismissals).where(eq(bookRecommendationDismissals.userId, userId)),
        ]);
        disRows.forEach((d) => dismissedIds.add(d.bookId));
        entRows.forEach((e) => ownedIds.add(e.bookId));

        const signalIds = new Set([...entRows.map((e) => e.bookId), ...wishRows.map((w) => w.bookId), ...progRows.map((p) => p.bookId)]);
        for (const b of allPublished) {
          if (signalIds.has(b.id)) {
            if (b.categoryId) preferredCategoryIds.add(b.categoryId);
            if (b.authorId) preferredAuthorIds.add(b.authorId);
            if (Array.isArray(b.tagsJson)) {
              for (const t of b.tagsJson as string[]) preferredTags.add(String(t).toLowerCase());
            }
          }
        }
      }

      const hydratedAll = await hydrateBooksLite(allPublished, userId);
      const resultSections = configs.map((cfg) => {
        const pinnedIds = new Set(Array.isArray(cfg.pinnedBookIdsJson) ? cfg.pinnedBookIdsJson : []);
        const candidates = hydratedAll.filter((b) => !dismissedIds.has(b.id) && (pinnedIds.has(b.id) || !ownedIds.has(b.id)));
        const scored = candidates
          .map((b) => {
            let score = scoreBookRecommendation(b, {
              preferredCategoryIds,
              preferredAuthorIds,
              preferredTags,
              pinnedIds,
            });
            if (cfg.sourceType === 'trending' && b.isTrending) score += 80;
            if (cfg.sourceType === 'popular') score += b.salesCount * 5;
            if (cfg.sourceType === 'category' && b.categoryId && preferredCategoryIds.has(b.categoryId)) score += 60;
            return { b, score };
          })
          .sort((a, b) => b.score - a.score)
          .slice(0, 6)
          .map((x) => x.b);

        return {
          sectionKey: cfg.sectionKey,
          title: cfg.title,
          sourceType: cfg.sourceType,
          isEnabled: cfg.isEnabled,
          sortOrder: cfg.sortOrder,
          pinnedBookIds: [...pinnedIds],
          books: scored,
        };
      }).filter((s) => s.books.length > 0);

      res.json({ sections: resultSections, enabled: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load recommendations.' });
    }
  });

  router.post('/books/v2/recommendations/dismiss', requireAuth, async (req: AuthRequest, res: Response) => {
    const bookId = String(req.body?.bookId || '');
    if (!UUID_RE.test(bookId)) return res.status(400).json({ error: 'Invalid book ID.' });
    await db
      .insert(bookRecommendationDismissals)
      .values({ userId: req.dbUser!.id, bookId })
      .onConflictDoNothing();
    res.json({ ok: true });
  });

  // 3. Read Before Buy — REAL Server-Side Sliced PDF Preview
  router.get('/books/v2/:id/preview-pdf', async (req: Request, res: Response) => {
    try {
      const bookId = String(req.params.id || '');
      if (!UUID_RE.test(bookId)) return res.status(400).json({ error: 'Invalid book ID.' });
      const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'anon').slice(0, 64);
      if (!checkRateLimit(`books:preview:${ip}`, 25, 60_000)) {
        return res.status(429).json({ error: 'Too many preview requests. Please wait a moment.' });
      }

      const [bookRow] = await db.select().from(books).where(eq(books.id, bookId)).limit(1);
      if (!bookRow || bookRow.status !== 'published') {
        return res.status(404).json({ error: 'Book not found.' });
      }

      const [settings] = await db.select().from(bookStoreSettings).where(eq(bookStoreSettings.id, 'default')).limit(1);
      if (settings?.allowGuestPreview === false) {
        const uid = await resolveOptionalUserId(req);
        if (!uid) return res.status(401).json({ error: 'Please sign in to preview this book.' });
      }

      const globalLimit = settings?.globalPreviewPageLimit ?? 2;
      const pageLimit =
        bookRow.previewEnabled === false
          ? 0
          : typeof bookRow.previewPageLimit === 'number'
            ? Math.max(0, bookRow.previewPageLimit)
            : globalLimit;

      if (pageLimit <= 0) {
        return res.status(403).json({ error: 'Read Before Buy preview is disabled for this book.' });
      }

      const [fileRow] = await db
        .select()
        .from(bookFiles)
        .where(and(eq(bookFiles.bookId, bookId), eq(bookFiles.isPrimary, true)))
        .limit(1);

      if (!fileRow || fileRow.format !== 'pdf') {
        return res.status(404).json({ error: 'PDF preview is not available for this book yet.' });
      }

      const asset = await ensureBookAssetLocal('file', fileRow.storageKey);
      if (!asset.exists) {
        return res.status(404).json({
          error: 'Stored book file is missing on server storage. Please contact the administrator to re-upload this PDF.',
          code: 'BOOK_FILE_MISSING',
        });
      }

      const sliced = await buildSlicedPreviewPdf({
        sourcePath: asset.fullPath,
        startPage: bookRow.previewStartPage || 1,
        pageLimit,
        watermark: bookRow.previewWatermark !== false,
        storeName: settings?.storeName || 'FAIZA BOOKS',
      });

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, max-age=300');
      res.setHeader('X-Preview-Included-Pages', String(sliced.includedPages));
      res.setHeader('X-Preview-Total-Pages', String(sliced.totalSourcePages));
      res.setHeader('X-Preview-Start-Page', String(sliced.startPage));
      res.setHeader('Content-Disposition', 'inline; filename="preview.pdf"');
      res.send(sliced.buffer);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to generate preview PDF.' });
    }
  });

  // 4. SEO Sitemap & Robots.txt
  router.get('/books/seo/sitemap.xml', async (_req: Request, res: Response) => {
    try {
      const [seo] = await db.select().from(bookSeoSettings).where(eq(bookSeoSettings.id, 'default')).limit(1);
      const rawBase = (seo?.canonicalBaseUrl || getEffectiveAppUrlSync('https://faiza.ai')).replace(/\/$/, '');
      const base = escapeXml((sanitizeSafeUrl(rawBase) || 'https://faiza.ai').replace(/\/$/, ''));
      const pubBooks = await db
        .select({ slug: books.slug, updatedAt: books.updatedAt })
        .from(books)
        .where(eq(books.status, 'published'));
      const cats = await db
        .select({ slug: bookCategories.slug })
        .from(bookCategories)
        .where(eq(bookCategories.isActive, true));

      const urls = [
        `<url><loc>${base}/books</loc><changefreq>daily</changefreq><priority>1.0</priority></url>`,
        ...cats.map((c) => `<url><loc>${base}/books?category=${escapeXml(encodeURIComponent(c.slug))}</loc><changefreq>weekly</changefreq><priority>0.7</priority></url>`),
        ...pubBooks.map(
          (b) =>
            `<url><loc>${base}/books?book=${escapeXml(encodeURIComponent(b.slug))}</loc><lastmod>${escapeXml(b.updatedAt.toISOString().slice(0, 10))}</lastmod><changefreq>weekly</changefreq><priority>0.9</priority></url>`
        ),
      ];
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`);
    } catch {
      res.status(500).send('Unable to generate sitemap');
    }
  });

  router.get('/books/seo/robots.txt', async (_req: Request, res: Response) => {
    const [seo] = await db.select().from(bookSeoSettings).where(eq(bookSeoSettings.id, 'default')).limit(1);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(
      seo?.robotsTxt ||
        'User-agent: *\nAllow: /books\nDisallow: /books/library\nDisallow: /admin/books\nDisallow: /api/\n'
    );
  });

  // 5. Public Bundles & Bookstore-Only Membership Plans
  router.get('/books/v2/bundles', async (req: Request, res: Response) => {
    try {
      const userId = await resolveOptionalUserId(req);
      const now = new Date();
      const rows = await db
        .select()
        .from(bookBundles)
        .where(
          and(
            eq(bookBundles.isEnabled, true),
            or(sql`${bookBundles.startsAt} IS NULL`, lte(bookBundles.startsAt, now)),
            or(sql`${bookBundles.endsAt} IS NULL`, gte(bookBundles.endsAt, now))
          )
        )
        .orderBy(desc(bookBundles.isFeatured), desc(bookBundles.createdAt));

      if (rows.length === 0) return res.json({ bundles: [] });
      const bIds = rows.map((r) => r.id);
      const items = await db.select().from(bookBundleItems).where(inArray(bookBundleItems.bundleId, bIds));
      const allBookIds = Array.from(new Set(items.map((i) => i.bookId)));
      const rawBooks = allBookIds.length > 0 ? await db.select().from(books).where(inArray(books.id, allBookIds)) : [];
      const hydrated = await hydrateBooksLite(rawBooks, userId);
      const bookMap = new Map(hydrated.map((b) => [b.id, b]));
      const ownedSet = new Set(hydrated.filter((b) => b.owned).map((b) => b.id));

      res.json({
        bundles: rows.map((r) => {
          const bBooks = items
            .filter((i) => i.bundleId === r.id && bookMap.has(i.bookId))
            .map((i) => bookMap.get(i.bookId)!);
          const pricing = computeBundlePrice({
            bundlePriceBdt: r.bundlePriceBdt,
            originalTotalBdt: r.originalTotalBdt,
            reduceForOwned: r.reduceForOwned,
            items: bBooks.map((b) => ({ bookId: b.id, priceBdt: b.effectivePrice.effectivePriceBdt })),
            ownedBookIds: ownedSet,
          });
          return {
            id: r.id,
            title: r.title,
            slug: r.slug,
            description: r.description,
            coverUrl: r.coverUrl,
            originalTotalBdt: r.originalTotalBdt,
            bundlePriceBdt: r.bundlePriceBdt,
            effectivePriceBdt: pricing.payableBdt,
            ownedBookCount: pricing.ownedCount,
            discountPercent: pricing.discountPercent,
            reduceForOwned: r.reduceForOwned,
            startsAt: r.startsAt ? r.startsAt.toISOString() : null,
            endsAt: r.endsAt ? r.endsAt.toISOString() : null,
            isFeatured: r.isFeatured,
            isEnabled: r.isEnabled,
            salesCount: r.salesCount,
            revenueBdt: r.revenueBdt,
            books: bBooks,
          };
        }),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load bundles.' });
    }
  });

  router.get('/books/v2/membership-plans', async (_req: Request, res: Response) => {
    try {
      const plans = await db
        .select()
        .from(bookSubscriptionPlans)
        .where(eq(bookSubscriptionPlans.isEnabled, true))
        .orderBy(bookSubscriptionPlans.durationDays);
      res.json({
        plans: plans.map((p) => ({
          id: p.id,
          code: p.code,
          name: p.name,
          billingCycle: p.billingCycle,
          durationDays: p.durationDays,
          priceBdt: p.priceBdt,
          originalPriceBdt: p.originalPriceBdt,
          description: p.description,
          benefits: Array.isArray(p.benefitsJson) ? p.benefitsJson : [],
          memberDiscountPercent: p.memberDiscountPercent,
          accessScope: p.accessScope,
          isEnabled: p.isEnabled,
        })),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load membership plans.' });
    }
  });

  // ========================================================================
  // 2. AUTHENTICATED USER FEATURES: ALERTS, STREAKS, GOALS, QUOTES, SYNC,
  //    OFFLINE, REFUNDS, GIFTS, MANUAL CHECKOUT (BUNDLES/MEMBERSHIPS/GIFTS)
  // ========================================================================

  router.get('/books/v2/alerts', requireAuth, async (req: AuthRequest, res: Response) => {
    const rows = await db
      .select({
        id: bookPriceAlerts.id,
        bookId: bookPriceAlerts.bookId,
        bookTitle: books.title,
        alertType: bookPriceAlerts.alertType,
        oldPriceBdt: bookPriceAlerts.oldPriceBdt,
        newPriceBdt: bookPriceAlerts.newPriceBdt,
        message: bookPriceAlerts.message,
        channel: bookPriceAlerts.channel,
        deliveryStatus: bookPriceAlerts.deliveryStatus,
        isRead: bookPriceAlerts.isRead,
        createdAt: bookPriceAlerts.createdAt,
      })
      .from(bookPriceAlerts)
      .leftJoin(books, eq(bookPriceAlerts.bookId, books.id))
      .where(eq(bookPriceAlerts.userId, req.dbUser!.id))
      .orderBy(desc(bookPriceAlerts.createdAt))
      .limit(40);
    const formatted = rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
    const unreadCount = formatted.filter((r) => !r.isRead).length;
    res.json({ alerts: formatted, unreadCount });
  });

  router.post('/books/v2/alerts/mark-read', requireAuth, async (req: AuthRequest, res: Response) => {
    await db
      .update(bookPriceAlerts)
      .set({ isRead: true })
      .where(eq(bookPriceAlerts.userId, req.dbUser!.id));
    res.json({ ok: true });
  });

  // Reading Streaks, Calendar & Monthly Reading Goals
  router.get('/books/v2/reading-stats', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const stats = await computeUserReadingStats(req.dbUser!.id);
      res.json({ ...stats, stats });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load reading stats.' });
    }
  });

  router.put('/books/v2/reading-goals', requireAuth, async (req: AuthRequest, res: Response) => {
    const monthlyBookGoal = Math.min(100, Math.max(1, Number(req.body?.monthlyBookGoal) || 4));
    const dailyMinutesGoal = Math.min(480, Math.max(5, Number(req.body?.dailyMinutesGoal) || 20));
    const timezone = String(req.body?.timezone || 'Asia/Dhaka').slice(0, 64);
    const remindersEnabled = req.body?.remindersEnabled !== false;

    await db
      .insert(bookReadingGoals)
      .values({ userId: req.dbUser!.id, monthlyBookGoal, dailyMinutesGoal, timezone, remindersEnabled })
      .onConflictDoUpdate({
        target: bookReadingGoals.userId,
        set: { monthlyBookGoal, dailyMinutesGoal, timezone, remindersEnabled, updatedAt: new Date() },
      });
    const stats = await computeUserReadingStats(req.dbUser!.id);
    res.json({ stats });
  });

  // Meaningful Reading Heartbeat + Streak + Cross-Device Sync
  router.post('/books/v2/reading-activity', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const bookId = String(req.body?.bookId || '');
      const secondsDelta = Math.min(300, Math.max(0, Number(req.body?.secondsDelta) || 0));
      const pagesDelta = Math.min(50, Math.max(0, Number(req.body?.pagesDelta) || 0));
      if (!UUID_RE.test(bookId) || (secondsDelta === 0 && pagesDelta === 0)) {
        return res.json({ ok: true });
      }

      const [goal] = await db.select().from(bookReadingGoals).where(eq(bookReadingGoals.userId, userId)).limit(1);
      const tz = goal?.timezone || 'Asia/Dhaka';
      const dateKey = dateKeyInTimezone(new Date(), tz);

      const [existing] = await db
        .select()
        .from(bookReadingDailyActivity)
        .where(and(eq(bookReadingDailyActivity.userId, userId), eq(bookReadingDailyActivity.activityDate, dateKey)))
        .limit(1);

      const newSec = (existing?.readingSeconds || 0) + secondsDelta;
      const newPages = (existing?.pagesTurned || 0) + pagesDelta;
      const booksSet = new Set(Array.isArray(existing?.booksTouchedJson) ? existing.booksTouchedJson : []);
      booksSet.add(bookId);
      // Meaningful activity threshold: at least 60s read OR 2 real page turns
      const qualifies = newSec >= 60 || newPages >= 2;

      await db
        .insert(bookReadingDailyActivity)
        .values({
          userId,
          activityDate: dateKey,
          timezone: tz,
          readingSeconds: newSec,
          pagesTurned: newPages,
          booksTouchedJson: [...booksSet],
          qualifiesStreak: qualifies,
        })
        .onConflictDoUpdate({
          target: [bookReadingDailyActivity.userId, bookReadingDailyActivity.activityDate],
          set: {
            readingSeconds: newSec,
            pagesTurned: newPages,
            booksTouchedJson: [...booksSet],
            qualifiesStreak: qualifies,
            updatedAt: new Date(),
          },
        });

      await db
        .update(bookReadingProgress)
        .set({
          readingDurationSec: sql`${bookReadingProgress.readingDurationSec} + ${secondsDelta}`,
          lastSyncedAt: new Date(),
        })
        .where(and(eq(bookReadingProgress.userId, userId), eq(bookReadingProgress.bookId, bookId)));

      res.json({ ok: true, activityDate: dateKey, readingSeconds: newSec, qualifiesStreak: qualifies });
    } catch {
      res.status(500).json({ error: 'Failed to record reading activity.' });
    }
  });

  // Cross-Device Progress Sync (last-write-wins using clientUpdatedAt)
  router.post('/books/v2/sync/progress', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    const items = Array.isArray(req.body?.items) ? req.body.items.slice(0, 50) : [];
    const deviceId = String(req.body?.deviceId || 'browser').slice(0, 64);
    let synced = 0;

    for (const item of items) {
      const bookId = String(item?.bookId || '');
      if (!UUID_RE.test(bookId)) continue;
      const currentPage = Math.max(1, Number(item?.currentPage) || 1);
      const totalPages = Math.max(0, Number(item?.totalPages) || 0);
      const pct = totalPages > 0 ? Math.min(100, Math.round((currentPage / totalPages) * 100)) : 0;
      const rawTs = item?.clientUpdatedAt || item?.updatedAt;
      const parsedTs = rawTs ? new Date(String(rawTs)) : new Date();
      const clientTs = Number.isNaN(parsedTs.getTime()) ? new Date() : parsedTs;
      const [existing] = await db
        .select()
        .from(bookReadingProgress)
        .where(and(eq(bookReadingProgress.userId, userId), eq(bookReadingProgress.bookId, bookId)))
        .limit(1);

      if (!existing || !existing.updatedAt || clientTs.getTime() >= existing.updatedAt.getTime()) {
        await db
          .insert(bookReadingProgress)
          .values({
            userId,
            bookId,
            currentPage,
            totalPages,
            progressPercent: pct,
            bookmarksJson: Array.isArray(item?.bookmarks) ? item.bookmarks.slice(0, 100) : [],
            readerTheme: item?.readerTheme === 'light' || item?.readerTheme === 'sepia' ? item.readerTheme : 'dark',
            clientUpdatedAt: clientTs,
            deviceId,
            lastSyncedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: [bookReadingProgress.userId, bookReadingProgress.bookId],
            set: {
              currentPage,
              totalPages,
              progressPercent: pct,
              clientUpdatedAt: clientTs,
              deviceId,
              lastSyncedAt: new Date(),
              updatedAt: new Date(),
            },
          });
        synced += 1;
      }
    }

    const latest = await db.select().from(bookReadingProgress).where(eq(bookReadingProgress.userId, userId));
    res.json({
      synced,
      serverNow: new Date().toISOString(),
      progress: latest.map((p) => ({
        bookId: p.bookId,
        currentPage: p.currentPage,
        totalPages: p.totalPages,
        progressPercent: p.progressPercent,
        bookmarks: Array.isArray(p.bookmarksJson) ? p.bookmarksJson : [],
        readerTheme: p.readerTheme,
        updatedAt: p.updatedAt.toISOString(),
      })),
    });
  });

  // Favorite Quotes CRUD (strictly user-scoped)
  router.get('/books/v2/quotes', requireAuth, async (req: AuthRequest, res: Response) => {
    const rows = await db
      .select()
      .from(bookFavoriteQuotes)
      .where(eq(bookFavoriteQuotes.userId, req.dbUser!.id))
      .orderBy(desc(bookFavoriteQuotes.createdAt));
    res.json({
      quotes: rows.map((q) => ({
        ...q,
        createdAt: q.createdAt.toISOString(),
        updatedAt: q.updatedAt.toISOString(),
      })),
    });
  });

  router.post('/books/v2/quotes', requireAuth, async (req: AuthRequest, res: Response) => {
    const quoteText = String(req.body?.quoteText || '').trim().slice(0, 2000);
    const bookTitle = String(req.body?.bookTitle || '').trim().slice(0, 200);
    if (!quoteText || !bookTitle) {
      return res.status(400).json({ error: 'Quote text and book title are required.' });
    }
    const bookId = UUID_RE.test(String(req.body?.bookId || '')) ? String(req.body.bookId) : null;
    const [created] = await db
      .insert(bookFavoriteQuotes)
      .values({
        userId: req.dbUser!.id,
        bookId,
        bookTitle,
        authorName: String(req.body?.authorName || '').trim().slice(0, 120),
        pageNumber: Math.max(1, Number(req.body?.pageNumber) || 1),
        quoteText,
        personalNote: String(req.body?.personalNote || '').trim().slice(0, 1000),
        themeKey: String(req.body?.themeKey || 'parchment').slice(0, 32),
      })
      .returning();
    res.status(201).json({ quote: { ...created, createdAt: created.createdAt.toISOString(), updatedAt: created.updatedAt.toISOString() } });
  });

  router.put('/books/v2/quotes/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id || '');
    if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid quote ID.' });
    const [updated] = await db
      .update(bookFavoriteQuotes)
      .set({
        personalNote: String(req.body?.personalNote ?? '').trim().slice(0, 1000),
        themeKey: String(req.body?.themeKey || 'parchment').slice(0, 32),
        updatedAt: new Date(),
      })
      .where(and(eq(bookFavoriteQuotes.id, id), eq(bookFavoriteQuotes.userId, req.dbUser!.id)))
      .returning();
    if (!updated) return res.status(404).json({ error: 'Quote not found.' });
    res.json({ quote: { ...updated, createdAt: updated.createdAt.toISOString(), updatedAt: updated.updatedAt.toISOString() } });
  });

  router.delete('/books/v2/quotes/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id || '');
    if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid quote ID.' });
    await db
      .delete(bookFavoriteQuotes)
      .where(and(eq(bookFavoriteQuotes.id, id), eq(bookFavoriteQuotes.userId, req.dbUser!.id)));
    res.json({ ok: true });
  });

  // Offline Access Registration & Revalidation
  router.post('/books/v2/offline/authorize', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    const bookId = String(req.body?.bookId || '');
    const deviceId = String(req.body?.deviceId || 'browser').slice(0, 64);
    if (!UUID_RE.test(bookId)) return res.status(400).json({ error: 'Invalid book ID.' });

    const [settings] = await db.select().from(bookStoreSettings).where(eq(bookStoreSettings.id, 'default')).limit(1);
    if (settings?.offlineReadingEnabled === false) {
      return res.status(403).json({ error: 'Offline reading is currently disabled by administrator.' });
    }
    const [bookRow] = await db.select().from(books).where(eq(books.id, bookId)).limit(1);
    if (!bookRow || bookRow.offlineAllowed === false) {
      return res.status(403).json({ error: 'Offline reading is disabled for this book.' });
    }
    const [ent] = await db
      .select()
      .from(userBookEntitlements)
      .where(and(eq(userBookEntitlements.userId, userId), eq(userBookEntitlements.bookId, bookId)))
      .limit(1);
    if (!isEntitlementActive(ent) && !(bookRow.isFree && bookRow.status === 'published')) {
      return res.status(403).json({ error: 'Purchase or unlock this book before saving offline.' });
    }

    const [fileRow] = await db
      .select({ id: bookFiles.id })
      .from(bookFiles)
      .where(and(eq(bookFiles.bookId, bookId), eq(bookFiles.isPrimary, true)))
      .limit(1);
    if (!fileRow) {
      return res.status(404).json({ error: 'Digital book file has not been uploaded yet.' });
    }

    const expiresAt = ent?.expiresAt
      ? ent.expiresAt
      : bookRow.offlineAccessDays && bookRow.offlineAccessDays > 0
        ? new Date(Date.now() + bookRow.offlineAccessDays * 86_400_000)
        : null;

    await db
      .insert(bookOfflineAccessRecords)
      .values({
        userId,
        bookId,
        deviceId,
        accessSource: ent?.source || 'free',
        expiresAt,
        lastVerifiedAt: new Date(),
        isRevoked: false,
      })
      .onConflictDoUpdate({
        target: [bookOfflineAccessRecords.userId, bookOfflineAccessRecords.bookId, bookOfflineAccessRecords.deviceId],
        set: { expiresAt, lastVerifiedAt: new Date(), isRevoked: false },
      });

    const token = signBookAccessToken(userId, bookId, 'read', 600);
    const streamUrl = `/api/books/stream/${encodeURIComponent(token)}`;
    const disclaimer =
      'Saved for offline reading inside this browser. Browser storage cannot block screenshots or copying.';

    res.json({
      allowed: true,
      authorized: true,
      streamUrl,
      accessSource: ent?.source || 'free',
      expiresAt: expiresAt ? expiresAt.toISOString() : null,
      disclaimer,
      notice: disclaimer,
    });
  });

  // Refund Requests (User)
  router.get('/books/v2/refunds/mine', requireAuth, async (req: AuthRequest, res: Response) => {
    const rows = await db
      .select({
        id: bookRefundRequests.id,
        orderId: bookRefundRequests.orderId,
        orderRef: bookOrders.orderRef,
        userId: bookRefundRequests.userId,
        reason: bookRefundRequests.reason,
        details: bookRefundRequests.details,
        status: bookRefundRequests.status,
        amountBdt: bookRefundRequests.amountBdt,
        refundTxId: bookRefundRequests.refundTxId,
        internalNote: sql<string>`''`,
        customerNote: bookRefundRequests.customerNote,
        reviewedAt: bookRefundRequests.reviewedAt,
        createdAt: bookRefundRequests.createdAt,
      })
      .from(bookRefundRequests)
      .leftJoin(bookOrders, eq(bookRefundRequests.orderId, bookOrders.id))
      .where(eq(bookRefundRequests.userId, req.dbUser!.id))
      .orderBy(desc(bookRefundRequests.createdAt));

    res.json({
      refunds: rows.map((r) => ({
        ...r,
        reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
        createdAt: r.createdAt.toISOString(),
      })),
    });
  });

  router.post('/books/v2/refunds', requireAuth, async (req: AuthRequest, res: Response) => {
    const orderId = String(req.body?.orderId || '');
    const reason = String(req.body?.reason || '').trim().slice(0, 120);
    const details = String(req.body?.details || '').trim().slice(0, 1000);
    if (!UUID_RE.test(orderId) || !reason) {
      return res.status(400).json({ error: 'Valid order and refund reason are required.' });
    }
    const [order] = await db
      .select()
      .from(bookOrders)
      .where(and(eq(bookOrders.id, orderId), eq(bookOrders.userId, req.dbUser!.id)))
      .limit(1);
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    if (order.paymentStatus !== 'paid') {
      return res.status(400).json({ error: 'Only paid orders are eligible for refund requests.' });
    }
    const existing = await db.select().from(bookRefundRequests).where(eq(bookRefundRequests.orderId, orderId)).limit(1);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'A refund request already exists for this order.' });
    }
    const [created] = await db
      .insert(bookRefundRequests)
      .values({
        orderId,
        userId: req.dbUser!.id,
        reason,
        details,
        amountBdt: order.totalBdt,
        status: 'requested',
      })
      .returning();
    res.status(201).json({
      refund: { ...created, orderRef: order.orderRef, reviewedAt: null, createdAt: created.createdAt.toISOString() },
    });
  });

  // Gifts — Send (Manual Payment Order), List Mine, Claim
  router.get('/books/v2/gifts/mine', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    const email = (req.dbUser!.email || '').toLowerCase();
    const rows = await db
      .select({
        id: bookGifts.id,
        giftCode: bookGifts.giftCode,
        senderUserId: bookGifts.senderUserId,
        recipientEmail: bookGifts.recipientEmail,
        recipientUserId: bookGifts.recipientUserId,
        bookId: bookGifts.bookId,
        bookTitle: books.title,
        coverUrl: books.coverUrl,
        orderId: bookGifts.orderId,
        orderRef: bookOrders.orderRef,
        message: bookGifts.message,
        paymentStatus: bookGifts.paymentStatus,
        claimStatus: bookGifts.claimStatus,
        claimedAt: bookGifts.claimedAt,
        createdAt: bookGifts.createdAt,
      })
      .from(bookGifts)
      .leftJoin(books, eq(bookGifts.bookId, books.id))
      .leftJoin(bookOrders, eq(bookGifts.orderId, bookOrders.id))
      .where(or(eq(bookGifts.senderUserId, userId), eq(sql`LOWER(${bookGifts.recipientEmail})`, email)))
      .orderBy(desc(bookGifts.createdAt));

    const gifts = rows.map((g) => ({
      ...g,
      claimedAt: g.claimedAt ? g.claimedAt.toISOString() : null,
      createdAt: g.createdAt.toISOString(),
    }));
    res.json({
      gifts,
      sent: gifts.filter((g) => g.senderUserId === userId),
      received: gifts.filter((g) => g.recipientEmail.toLowerCase() === email),
    });
  });

  router.post('/books/v2/gifts/order', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    const bookId = String(req.body?.bookId || '');
    const recipientEmail = String(req.body?.recipientEmail || '').trim().toLowerCase();
    const message = String(req.body?.message || '').trim().slice(0, 500);
    const senderNumber = String(req.body?.senderNumber || '').trim().slice(0, 32);
    const transactionId = String(req.body?.transactionId || '').trim().slice(0, 80);
    const rawMethod = String(req.body?.paymentMethod || req.body?.paymentChannelLabel || 'BKASH').trim();
    const methodCode = normalizeCentralMethodCode(rawMethod);
    const centralMethods = await getPaymentMethods(false);
    const matchedMethod = centralMethods.find((m) => m.code.toUpperCase() === methodCode);
    if (!matchedMethod) {
      return res.status(400).json({
        error: `Payment method "${rawMethod || methodCode}" is not enabled in Central Admin → Payments.`,
      });
    }
    const paymentChannelLabel = matchedMethod.label;

    if (!UUID_RE.test(bookId) || !recipientEmail.includes('@')) {
      return res.status(400).json({ error: 'Valid book and recipient email are required.' });
    }
    if (senderNumber && senderNumber.length < 6) {
      return res.status(400).json({ error: 'Please enter a valid sender number.' });
    }
    if (transactionId.length < 5) {
      return res.status(400).json({ error: 'Valid Transaction ID (5+ chars) is required for manual payment.' });
    }
    const [bookRow] = await db.select().from(books).where(and(eq(books.id, bookId), eq(books.status, 'published'))).limit(1);
    if (!bookRow || bookRow.giftEnabled === false) {
      return res.status(404).json({ error: 'This book cannot be gifted.' });
    }
    const saleMap = await loadActiveFlashSaleMap([bookRow.id]);
    const eff = computeEffectivePriceWithSales(bookRow, saleMap.get(bookRow.id) || []);
    const orderRef = genRef('GFT');
    const giftCode = `GIFT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    const giftTx = await db.transaction(async (tx) => {
      await acquireTransactionIdLock(tx, transactionId);
      if (await checkGlobalDuplicateTransactionId(transactionId, tx)) {
        return { kind: 'duplicate' as const };
      }
      const [ord] = await tx
        .insert(bookOrders)
        .values({
          orderRef,
          userId,
          orderType: 'gift',
          subtotalBdt: eff.effectivePriceBdt,
          discountBdt: 0,
          totalBdt: eff.effectivePriceBdt,
          currency: 'BDT',
          paymentMethod: methodCode,
          paymentChannelLabel,
          paymentStatus: 'pending',
          senderNumber: senderNumber || null,
          transactionId,
        })
        .returning();

      await tx.insert(bookOrderItems).values({
        orderId: ord.id,
        bookId: bookRow.id,
        titleSnapshot: `[Gift] ${bookRow.title}`,
        unitPriceBdt: eff.originalPriceBdt,
        discountBdt: Math.max(0, eff.originalPriceBdt - eff.effectivePriceBdt),
        finalPriceBdt: eff.effectivePriceBdt,
      });
      await tx.insert(bookPayments).values({
        orderId: ord.id,
        userId,
        gateway: methodCode,
        mode: 'manual',
        amountBdt: eff.effectivePriceBdt,
        currency: 'BDT',
        transactionId,
        status: 'pending',
        verifiedOnServer: false,
      });
      const [gift] = await tx
        .insert(bookGifts)
        .values({
          giftCode,
          senderUserId: userId,
          recipientEmail,
          bookId: bookRow.id,
          orderId: ord.id,
          message,
          paymentStatus: 'pending',
          claimStatus: 'unclaimed',
        })
        .returning();
      await tx.update(bookOrders).set({ giftId: gift.id }).where(eq(bookOrders.id, ord.id));
      return { kind: 'created' as const, ord, gift };
    });
    if (giftTx.kind === 'duplicate') {
      return res.status(409).json({ error: 'This Transaction ID has already been submitted.' });
    }
    const created = giftTx;

    await recordCentralPaymentForBookOrder({
      userId,
      orderId: created.ord.id,
      orderRef,
      productType: 'GIFT',
      productId: bookRow.id,
      productTitle: `[Gift] ${bookRow.title} → ${recipientEmail}`,
      amountBdt: eff.effectivePriceBdt,
      currency: 'BDT',
      paymentMethod: methodCode,
      paymentProvider: 'FAIZA_DIRECT_VERIFIED',
      gatewayTransactionId: transactionId,
      senderNumber: senderNumber || null,
      paymentStatus: 'PENDING',
    });

    res.status(201).json({
      orderRef: created.ord.orderRef,
      giftCode: created.gift.giftCode,
      order: created.ord,
      gift: created.gift,
      message: 'Gift order submitted! After admin verifies your manual payment, the recipient can claim the book.',
    });
  });

  router.post('/books/v2/gifts/claim', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    const email = (req.dbUser!.email || '').toLowerCase();
    const giftCode = String(req.body?.giftCode || '').trim().toUpperCase();
    if (!giftCode) return res.status(400).json({ error: 'Gift code is required.' });

    const [gift] = await db.select().from(bookGifts).where(eq(bookGifts.giftCode, giftCode)).limit(1);
    if (!gift) return res.status(404).json({ error: 'Gift code not found.' });
    if (gift.paymentStatus !== 'paid') {
      return res.status(400).json({ error: 'This gift payment is still pending admin verification.' });
    }
    if (gift.claimStatus === 'claimed') {
      return res.status(409).json({ error: 'This gift has already been claimed.' });
    }
    if (gift.claimStatus === 'revoked') {
      return res.status(403).json({ error: 'This gift has been revoked.' });
    }
    if (gift.recipientEmail.toLowerCase() !== email) {
      return res.status(403).json({ error: 'This gift was sent to a different email address.' });
    }

    const now = new Date();
    await db.transaction(async (tx) => {
      await tx
        .update(bookGifts)
        .set({ recipientUserId: userId, claimStatus: 'claimed', claimedAt: now })
        .where(eq(bookGifts.id, gift.id));
      await tx
        .insert(userBookEntitlements)
        .values({
          userId,
          bookId: gift.bookId,
          orderId: gift.orderId,
          source: 'gift',
          grantedAt: now,
          isRevoked: false,
        })
        .onConflictDoUpdate({
          target: [userBookEntitlements.userId, userBookEntitlements.bookId],
          set: { isRevoked: false, revokedReason: null, source: 'gift', grantedAt: now },
        });
      await tx.insert(userBookLibrary).values({ userId, bookId: gift.bookId, addedAt: now }).onConflictDoNothing();
    });

    const [bk] = await db.select({ title: books.title }).from(books).where(eq(books.id, gift.bookId)).limit(1);
    const bookTitle = bk?.title || 'Digital Edition';
    res.json({ ok: true, bookTitle, message: `Gift claimed! "${bookTitle}" is now in your My Digital Library.` });
  });

  // Manual Bundle Order
  router.post('/books/v2/bundles/:id/order', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    const bundleId = String(req.params.id || '');
    const senderNumber = String(req.body?.senderNumber || '').trim().slice(0, 32);
    const transactionId = String(req.body?.transactionId || '').trim().slice(0, 80);
    const rawMethod = String(req.body?.paymentMethod || req.body?.paymentChannelLabel || 'BKASH').trim();
    const methodCode = normalizeCentralMethodCode(rawMethod);
    const centralMethods = await getPaymentMethods(false);
    const matchedMethod = centralMethods.find((m) => m.code.toUpperCase() === methodCode);
    if (!matchedMethod) {
      return res.status(400).json({
        error: `Payment method "${rawMethod || methodCode}" is not enabled in Central Admin → Payments.`,
      });
    }
    const paymentChannelLabel = matchedMethod.label;

    if (!UUID_RE.test(bundleId)) return res.status(400).json({ error: 'Invalid bundle ID.' });
    if (senderNumber && senderNumber.length < 6) {
      return res.status(400).json({ error: 'Please enter a valid sender number.' });
    }
    if (transactionId.length < 5) {
      return res.status(400).json({ error: 'Valid Transaction ID (5+ chars) is required.' });
    }

    const [bundle] = await db.select().from(bookBundles).where(and(eq(bookBundles.id, bundleId), eq(bookBundles.isEnabled, true))).limit(1);
    if (!bundle) return res.status(404).json({ error: 'Bundle not found.' });
    const bItems = await db.select().from(bookBundleItems).where(eq(bookBundleItems.bundleId, bundleId));
    if (bItems.length === 0) return res.status(400).json({ error: 'Bundle has no books configured.' });

    const bIds = bItems.map((i) => i.bookId);
    const [bBooks, entRows, saleMap] = await Promise.all([
      db.select().from(books).where(inArray(books.id, bIds)),
      db.select().from(userBookEntitlements).where(and(eq(userBookEntitlements.userId, userId), inArray(userBookEntitlements.bookId, bIds))),
      loadActiveFlashSaleMap(bIds),
    ]);
    const ownedSet = new Set(entRows.filter((e) => isEntitlementActive(e)).map((e) => e.bookId));
    const pricing = computeBundlePrice({
      bundlePriceBdt: bundle.bundlePriceBdt,
      originalTotalBdt: bundle.originalTotalBdt,
      reduceForOwned: bundle.reduceForOwned,
      items: bBooks.map((b) => ({
        bookId: b.id,
        priceBdt: computeEffectivePriceWithSales(b, saleMap.get(b.id) || []).effectivePriceBdt,
      })),
      ownedBookIds: ownedSet,
    });
    if (pricing.payableBdt <= 0) {
      return res.status(409).json({ error: 'You already own all books in this bundle.' });
    }

    const orderRef = genRef('BND');
    const bundleTx = await db.transaction(async (tx) => {
      await acquireTransactionIdLock(tx, transactionId);
      if (await checkGlobalDuplicateTransactionId(transactionId, tx)) {
        return { kind: 'duplicate' as const };
      }
      const [ord] = await tx
        .insert(bookOrders)
        .values({
          orderRef,
          userId,
          orderType: 'bundle',
          bundleId: bundle.id,
          subtotalBdt: bundle.originalTotalBdt,
          discountBdt: Math.max(0, bundle.originalTotalBdt - pricing.payableBdt),
          totalBdt: pricing.payableBdt,
          currency: 'BDT',
          paymentMethod: methodCode,
          paymentChannelLabel,
          paymentStatus: 'pending',
          senderNumber: senderNumber || null,
          transactionId,
        })
        .returning();
      const unownedBooks = bBooks.filter((b) => !ownedSet.has(b.id));
      for (const bk of unownedBooks) {
        await tx.insert(bookOrderItems).values({
          orderId: ord.id,
          bookId: bk.id,
          titleSnapshot: bk.title,
          unitPriceBdt: bk.sellingPriceBdt,
          discountBdt: 0,
          finalPriceBdt: Math.round(pricing.payableBdt / Math.max(1, unownedBooks.length)),
        });
      }
      await tx.insert(bookPayments).values({
        orderId: ord.id,
        userId,
        gateway: methodCode,
        mode: 'manual',
        amountBdt: pricing.payableBdt,
        currency: 'BDT',
        transactionId,
        status: 'pending',
        verifiedOnServer: false,
      });
      return { kind: 'created' as const, ord };
    });
    if (bundleTx.kind === 'duplicate') {
      return res.status(409).json({ error: 'This Transaction ID has already been submitted.' });
    }
    const createdOrd = bundleTx.ord;

    await recordCentralPaymentForBookOrder({
      userId,
      orderId: createdOrd.id,
      orderRef,
      productType: 'BUNDLE',
      productId: bundle.id,
      productTitle: bundle.title,
      amountBdt: pricing.payableBdt,
      currency: 'BDT',
      paymentMethod: methodCode,
      paymentProvider: 'FAIZA_DIRECT_VERIFIED',
      gatewayTransactionId: transactionId,
      senderNumber: senderNumber || null,
      paymentStatus: 'PENDING',
    });

    res.status(201).json({
      orderRef,
      totalBdt: pricing.payableBdt,
      order: createdOrd,
      message: 'Bundle order submitted! All included books will unlock once approved in Admin → Payments.',
    });
  });

  // Bookstore-Only Membership: My Subscription & Manual Order
  router.get('/books/v2/membership/mine', requireAuth, async (req: AuthRequest, res: Response) => {
    const subs = await db
      .select({
        id: bookSubscriptions.id,
        userId: bookSubscriptions.userId,
        planId: bookSubscriptions.planId,
        planName: bookSubscriptionPlans.name,
        billingCycle: bookSubscriptionPlans.billingCycle,
        status: bookSubscriptions.status,
        startsAt: bookSubscriptions.startsAt,
        expiresAt: bookSubscriptions.expiresAt,
        source: bookSubscriptions.source,
        createdAt: bookSubscriptions.createdAt,
      })
      .from(bookSubscriptions)
      .leftJoin(bookSubscriptionPlans, eq(bookSubscriptions.planId, bookSubscriptionPlans.id))
      .where(eq(bookSubscriptions.userId, req.dbUser!.id))
      .orderBy(desc(bookSubscriptions.createdAt))
      .limit(10);

    const formatted = subs.map((s) => ({
      ...s,
      startsAt: s.startsAt ? s.startsAt.toISOString() : null,
      expiresAt: s.expiresAt ? s.expiresAt.toISOString() : null,
      createdAt: s.createdAt.toISOString(),
    }));
    const active = formatted.find((s) => s.status === 'active' && (!s.expiresAt || new Date(s.expiresAt) > new Date())) || null;
    res.json({
      subscriptions: formatted,
      active,
      history: formatted,
    });
  });

  router.post('/books/v2/membership/:planId/order', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    const planId = String(req.params.planId || '');
    const senderNumber = String(req.body?.senderNumber || '').trim().slice(0, 32);
    const transactionId = String(req.body?.transactionId || '').trim().slice(0, 80);
    const rawMethod = String(req.body?.paymentMethod || req.body?.paymentChannelLabel || 'BKASH').trim();
    const methodCode = normalizeCentralMethodCode(rawMethod);
    const centralMethods = await getPaymentMethods(false);
    const matchedMethod = centralMethods.find((m) => m.code.toUpperCase() === methodCode);
    if (!matchedMethod) {
      return res.status(400).json({
        error: `Payment method "${rawMethod || methodCode}" is not enabled in Central Admin → Payments.`,
      });
    }
    const paymentChannelLabel = matchedMethod.label;

    if (!UUID_RE.test(planId)) return res.status(400).json({ error: 'Invalid plan ID.' });
    if (senderNumber && senderNumber.length < 6) {
      return res.status(400).json({ error: 'Please enter a valid sender number.' });
    }
    if (transactionId.length < 5) {
      return res.status(400).json({ error: 'Valid Transaction ID (5+ chars) is required.' });
    }
    const [plan] = await db
      .select()
      .from(bookSubscriptionPlans)
      .where(and(eq(bookSubscriptionPlans.id, planId), eq(bookSubscriptionPlans.isEnabled, true)))
      .limit(1);
    if (!plan || plan.priceBdt <= 0) {
      return res.status(404).json({ error: 'This bookstore membership plan is not currently available.' });
    }

    const orderRef = genRef('MEM');
    const memberTx = await db.transaction(async (tx) => {
      await acquireTransactionIdLock(tx, transactionId);
      if (await checkGlobalDuplicateTransactionId(transactionId, tx)) {
        return { kind: 'duplicate' as const };
      }
      const [ord] = await tx
        .insert(bookOrders)
        .values({
          orderRef,
          userId,
          orderType: 'membership',
          subscriptionPlanId: plan.id,
          subtotalBdt: plan.priceBdt,
          discountBdt: 0,
          totalBdt: plan.priceBdt,
          currency: 'BDT',
          paymentMethod: methodCode,
          paymentChannelLabel,
          paymentStatus: 'pending',
          senderNumber: senderNumber || null,
          transactionId,
        })
        .returning();
      const [sub] = await tx
        .insert(bookSubscriptions)
        .values({
          userId,
          planId: plan.id,
          status: 'pending',
          source: 'manual_order',
          lastOrderId: ord.id,
        })
        .returning();
      await tx.insert(bookSubscriptionTransactions).values({
        subscriptionId: sub.id,
        userId,
        orderId: ord.id,
        amountBdt: plan.priceBdt,
        paymentMethod: methodCode,
        transactionId,
        status: 'pending',
      });
      await tx.insert(bookPayments).values({
        orderId: ord.id,
        userId,
        gateway: methodCode,
        mode: 'manual',
        amountBdt: plan.priceBdt,
        currency: 'BDT',
        transactionId,
        status: 'pending',
        verifiedOnServer: false,
      });
      return { kind: 'created' as const, ord, sub };
    });
    if (memberTx.kind === 'duplicate') {
      return res.status(409).json({ error: 'This Transaction ID has already been submitted.' });
    }
    const created = memberTx;

    await recordCentralPaymentForBookOrder({
      userId,
      orderId: created.ord.id,
      orderRef,
      productType: 'MEMBERSHIP',
      productId: plan.id,
      productTitle: `${plan.name} (Bookstore-Only)`,
      amountBdt: plan.priceBdt,
      currency: 'BDT',
      paymentMethod: methodCode,
      paymentProvider: 'FAIZA_DIRECT_VERIFIED',
      gatewayTransactionId: transactionId,
      senderNumber: senderNumber || null,
      paymentStatus: 'PENDING',
    });

    res.status(201).json({
      orderRef,
      totalBdt: plan.priceBdt,
      order: created.ord,
      subscription: created.sub,
      message: 'Bookstore membership request submitted! It activates once approved in Admin → Payments.',
    });
  });

  // ========================================================================
  // 3. ADMIN V2 ROUTES (ALL PROTECTED BY requireAuth + requireAdmin)
  // ========================================================================

  const admin = express.Router();
  admin.use(requireAuth, requireAdmin);

  // Flash Sales & Daily Deals
  admin.get('/flash-sales', async (_req, res) => {
    const camps = await db.select().from(bookFlashSaleCampaigns).orderBy(desc(bookFlashSaleCampaigns.createdAt));
    const items = await db.select().from(bookFlashSaleItems);
    res.json({
      campaigns: camps.map((c) => ({
        ...c,
        startsAt: c.startsAt.toISOString(),
        endsAt: c.endsAt.toISOString(),
        createdAt: c.createdAt.toISOString(),
        items: items.filter((i) => i.campaignId === c.id),
      })),
    });
  });

  admin.post('/flash-sales', async (req: AuthRequest, res: Response) => {
    const title = String(req.body?.title || '').trim();
    const startsAt = new Date(String(req.body?.startsAt || ''));
    const endsAt = new Date(String(req.body?.endsAt || ''));
    if (!title || Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime()) || endsAt <= startsAt) {
      return res.status(400).json({ error: 'Valid title, start date, and end date (after start) are required.' });
    }
    const [camp] = await db
      .insert(bookFlashSaleCampaigns)
      .values({
        title,
        subtitle: String(req.body?.subtitle || '').trim(),
        campaignType: req.body?.campaignType === 'daily_deal' ? 'daily_deal' : 'flash_sale',
        bannerUrl: sanitizeSafeUrl(req.body?.bannerUrl) || null,
        startsAt,
        endsAt,
        priority: Number(req.body?.priority) || 10,
        maxPurchasesPerUser:
          req.body?.maxPurchasesPerUser && Number(req.body.maxPurchasesPerUser) >= 1
            ? Math.floor(Number(req.body.maxPurchasesPerUser))
            : null,
        isActive: req.body?.isActive !== false,
      })
      .returning();

    const itemsInput = Array.isArray(req.body?.items) ? req.body.items : [];
    for (const it of itemsInput) {
      const bookId = String(it?.bookId || '');
      if (!UUID_RE.test(bookId)) continue;
      const discountPercent =
        it?.discountPercent !== undefined && it?.discountPercent !== '' && it?.discountPercent !== null
          ? Math.min(95, Math.max(1, Math.round(Number(it.discountPercent))))
          : null;
      const fixedPriceBdt =
        it?.fixedPriceBdt !== undefined && it?.fixedPriceBdt !== '' && it?.fixedPriceBdt !== null
          ? Math.max(0, Math.round(Number(it.fixedPriceBdt)))
          : null;
      const stockLimit =
        it?.stockLimit !== undefined && it?.stockLimit !== '' && it?.stockLimit !== null
          ? Math.max(1, Math.floor(Number(it.stockLimit)))
          : null;
      await db
        .insert(bookFlashSaleItems)
        .values({
          campaignId: camp.id,
          bookId,
          discountPercent,
          fixedPriceBdt,
          stockLimit,
        })
        .onConflictDoNothing();

      // Trigger wishlist price-drop notification if campaign is already active
      const nowMs = Date.now();
      if (camp.isActive && nowMs >= startsAt.getTime() && nowMs <= endsAt.getTime()) {
        const [bk] = await db.select().from(books).where(eq(books.id, bookId)).limit(1);
        if (bk && !bk.isFree) {
          const newEff = computeEffectivePriceWithSales(bk, [
            {
              campaignId: camp.id,
              campaignTitle: camp.title,
              campaignType: camp.campaignType === 'daily_deal' ? 'daily_deal' : 'flash_sale',
              endsAt,
              priority: camp.priority,
              discountPercent: it?.discountPercent ? Number(it.discountPercent) : null,
              fixedPriceBdt: it?.fixedPriceBdt !== undefined && it?.fixedPriceBdt !== '' ? Number(it.fixedPriceBdt) : null,
            },
          ]);
          await notifyWishlistPriceDrop({
            bookId: bk.id,
            bookTitle: bk.title,
            oldPriceBdt: bk.sellingPriceBdt,
            newPriceBdt: newEff.effectivePriceBdt,
            alertType: 'discount',
          });
        }
      }
    }

    await logAudit(req.dbUser!.id, 'CREATE_FLASH_SALE', 'flash_sale', camp.id, { title });
    res.status(201).json({ campaign: camp });
  });

  admin.patch('/flash-sales/:id', async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id || '');
    if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid campaign ID.' });
    const [updated] = await db
      .update(bookFlashSaleCampaigns)
      .set({ isActive: Boolean(req.body?.isActive), updatedAt: new Date() })
      .where(eq(bookFlashSaleCampaigns.id, id))
      .returning();
    if (!updated) return res.status(404).json({ error: 'Campaign not found.' });
    await logAudit(req.dbUser!.id, 'TOGGLE_FLASH_SALE', 'flash_sale', id, { isActive: updated.isActive });
    res.json({ campaign: updated });
  });

  admin.delete('/flash-sales/:id', async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id || '');
    if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid campaign ID.' });
    await db.delete(bookFlashSaleCampaigns).where(eq(bookFlashSaleCampaigns.id, id));
    await logAudit(req.dbUser!.id, 'DELETE_FLASH_SALE', 'flash_sale', id);
    res.json({ ok: true });
  });

  // Refund Requests (Admin)
  admin.get('/refunds', async (_req, res) => {
    const rows = await db
      .select({
        id: bookRefundRequests.id,
        orderId: bookRefundRequests.orderId,
        orderRef: bookOrders.orderRef,
        userId: bookRefundRequests.userId,
        userEmail: users.email,
        reason: bookRefundRequests.reason,
        details: bookRefundRequests.details,
        status: bookRefundRequests.status,
        amountBdt: bookRefundRequests.amountBdt,
        refundTxId: bookRefundRequests.refundTxId,
        internalNote: bookRefundRequests.internalNote,
        customerNote: bookRefundRequests.customerNote,
        reviewedAt: bookRefundRequests.reviewedAt,
        createdAt: bookRefundRequests.createdAt,
      })
      .from(bookRefundRequests)
      .leftJoin(bookOrders, eq(bookRefundRequests.orderId, bookOrders.id))
      .leftJoin(users, eq(bookRefundRequests.userId, users.id))
      .orderBy(desc(bookRefundRequests.createdAt));

    res.json({
      refunds: rows.map((r) => ({
        ...r,
        reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
        createdAt: r.createdAt.toISOString(),
      })),
    });
  });

  admin.patch('/refunds/:id', async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id || '');
    const status = String(req.body?.status || '').trim();
    const allowed = new Set(['under_review', 'approved', 'rejected', 'processing', 'refunded']);
    if (!UUID_RE.test(id) || !allowed.has(status)) {
      return res.status(400).json({ error: 'Invalid refund ID or status.' });
    }
    const now = new Date();
    const txRes = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT id FROM book_refund_requests WHERE id = ${id} FOR UPDATE`);
      const [existing] = await tx.select().from(bookRefundRequests).where(eq(bookRefundRequests.id, id)).limit(1);
      if (!existing) return { kind: 'not_found' as const };
      if (status === 'refunded' && existing.status === 'refunded') {
        return { kind: 'already_refunded' as const, refund: existing };
      }

      const [updated] = await tx
        .update(bookRefundRequests)
        .set({
          status,
          refundTxId: req.body?.refundTxId ? String(req.body.refundTxId).trim().slice(0, 80) : undefined,
          internalNote: String(req.body?.internalNote || '').slice(0, 500),
          customerNote: String(req.body?.customerNote || '').slice(0, 500),
          reviewedByUserId: req.dbUser!.id,
          reviewedAt: now,
          updatedAt: now,
        })
        .where(eq(bookRefundRequests.id, id))
        .returning();

      if (status === 'refunded') {
        await tx
          .update(bookOrders)
          .set({ paymentStatus: 'refunded', refundedAt: now, updatedAt: now })
          .where(eq(bookOrders.id, updated.orderId));
        await tx
          .update(bookPayments)
          .set({ status: 'refunded', updatedAt: now })
          .where(eq(bookPayments.orderId, updated.orderId));
        await tx
          .update(payments)
          .set({ paymentStatus: 'REFUNDED', refundStatus: 'REFUNDED', updatedAt: now })
          .where(eq(payments.externalOrderId, updated.orderId));
        await tx
          .update(userBookEntitlements)
          .set({ isRevoked: true, revokedReason: 'Approved refund processed' })
          .where(eq(userBookEntitlements.orderId, updated.orderId));
        await tx
          .update(bookGifts)
          .set({ paymentStatus: 'refunded', claimStatus: 'revoked' })
          .where(eq(bookGifts.orderId, updated.orderId));
        await tx
          .update(bookSubscriptions)
          .set({ status: 'refunded', updatedAt: now })
          .where(eq(bookSubscriptions.lastOrderId, updated.orderId));
        await tx
          .update(bookSubscriptionTransactions)
          .set({ status: 'refunded' })
          .where(eq(bookSubscriptionTransactions.orderId, updated.orderId));
      }
      return { kind: 'updated' as const, refund: updated };
    });
    if (txRes.kind === 'not_found') return res.status(404).json({ error: 'Refund request not found.' });
    if (txRes.kind === 'already_refunded') return res.json({ refund: txRes.refund, alreadyRefunded: true });

    await logAudit(req.dbUser!.id, `REFUND_${status.toUpperCase()}`, 'refund', id, { orderId: txRes.refund.orderId });
    res.json({ refund: txRes.refund });
  });

  // PDF Replacement & Version History
  admin.get('/books/:bookId/versions', async (req: AuthRequest, res: Response) => {
    const bookId = String(req.params.bookId || '');
    if (!UUID_RE.test(bookId)) return res.status(400).json({ error: 'Invalid book ID.' });
    const rows = await db
      .select({
        id: bookVersions.id,
        bookId: bookVersions.bookId,
        versionNumber: bookVersions.versionNumber,
        originalFilename: bookVersions.originalFilename,
        format: bookVersions.format,
        sizeBytes: bookVersions.sizeBytes,
        note: bookVersions.note,
        isActive: bookVersions.isActive,
        uploadedByEmail: users.email,
        createdAt: bookVersions.createdAt,
      })
      .from(bookVersions)
      .leftJoin(users, eq(bookVersions.uploadedByUserId, users.id))
      .where(eq(bookVersions.bookId, bookId))
      .orderBy(desc(bookVersions.versionNumber));
    res.json({ versions: rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })) });
  });

  admin.post('/books/:bookId/replace-pdf', uploadAnyFile.single('file'), async (req: AuthRequest, res: Response) => {
    try {
      const bookId = String(req.params.bookId || '');
      if (!UUID_RE.test(bookId)) return res.status(400).json({ error: 'Invalid book ID.' });
      const file = req.file;
      if (!file || !file.buffer?.length) return res.status(400).json({ error: 'Please select a replacement PDF/EPUB file.' });
      const isPdf = isPdfMagicBytes(file.buffer);
      const isEpub = !isPdf && isEpubMagicBytes(file.buffer) && file.originalname.toLowerCase().endsWith('.epub');
      if (!isPdf && !isEpub) return res.status(400).json({ error: 'Invalid PDF or EPUB signature.' });

      const [bookRow] = await db.select().from(books).where(eq(books.id, bookId)).limit(1);
      if (!bookRow) return res.status(404).json({ error: 'Book not found.' });

      // Snapshot existing primary file into version history if none logged yet
      const existingVers = await db.select().from(bookVersions).where(eq(bookVersions.bookId, bookId));
      const [oldPrimary] = await db.select().from(bookFiles).where(and(eq(bookFiles.bookId, bookId), eq(bookFiles.isPrimary, true))).limit(1);
      let nextVersion = existingVers.reduce((max, v) => Math.max(max, v.versionNumber), 0) + 1;
      if (oldPrimary && existingVers.length === 0) {
        await db.insert(bookVersions).values({
          bookId,
          versionNumber: 1,
          storageKey: oldPrimary.storageKey,
          originalFilename: oldPrimary.originalFilename,
          format: oldPrimary.format,
          sizeBytes: oldPrimary.sizeBytes,
          sha256: oldPrimary.sha256,
          note: 'Initial version archived before replacement',
          uploadedByUserId: oldPrimary.uploadedByUserId,
          isActive: false,
        });
        nextVersion = 2;
      } else {
        await db.update(bookVersions).set({ isActive: false }).where(eq(bookVersions.bookId, bookId));
      }

      const storageKey = generateBookStorageKey(isPdf ? '.pdf' : '.epub');
      const mimeType = isPdf ? 'application/pdf' : 'application/epub+zip';
      await saveBookAssetPersistent('file', storageKey, file.buffer, mimeType);
      const sha256 = crypto.createHash('sha256').update(file.buffer).digest('hex');

      await db.update(bookFiles).set({ isPrimary: false }).where(eq(bookFiles.bookId, bookId));
      await db.insert(bookFiles).values({
        bookId,
        format: isPdf ? 'pdf' : 'epub',
        storageKey,
        originalFilename: file.originalname.slice(0, 140),
        mimeType,
        sizeBytes: file.buffer.length,
        sha256,
        isPrimary: true,
        uploadedByUserId: req.dbUser!.id,
      });

      const [ver] = await db
        .insert(bookVersions)
        .values({
          bookId,
          versionNumber: nextVersion,
          storageKey,
          originalFilename: file.originalname.slice(0, 140),
          format: isPdf ? 'pdf' : 'epub',
          sizeBytes: file.buffer.length,
          sha256,
          note: String(req.body?.note || 'Replaced via Admin Console').slice(0, 300),
          uploadedByUserId: req.dbUser!.id,
          isActive: true,
        })
        .returning();

      await logAudit(req.dbUser!.id, 'REPLACE_BOOK_PDF', 'book', bookId, {
        versionNumber: nextVersion,
        filename: file.originalname,
      });
      res.status(201).json({ version: { ...ver, createdAt: ver.createdAt.toISOString() } });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'PDF replacement failed.' });
    }
  });

  admin.post('/books/:bookId/versions/:versionId/restore', async (req: AuthRequest, res: Response) => {
    const bookId = String(req.params.bookId || '');
    const versionId = String(req.params.versionId || '');
    if (!UUID_RE.test(bookId) || !UUID_RE.test(versionId)) return res.status(400).json({ error: 'Invalid ID.' });

    const [ver] = await db
      .select()
      .from(bookVersions)
      .where(and(eq(bookVersions.id, versionId), eq(bookVersions.bookId, bookId)))
      .limit(1);
    if (!ver) return res.status(404).json({ error: 'Version not found.' });

    const asset = await ensureBookAssetLocal('file', ver.storageKey);
    if (!asset.exists) return res.status(404).json({ error: 'Archived file no longer exists in storage.', code: 'BOOK_FILE_MISSING' });

    await db.update(bookVersions).set({ isActive: false }).where(eq(bookVersions.bookId, bookId));
    await db.update(bookVersions).set({ isActive: true }).where(eq(bookVersions.id, versionId));
    await db.update(bookFiles).set({ isPrimary: false }).where(eq(bookFiles.bookId, bookId));
    await db
      .update(bookFiles)
      .set({ isPrimary: true })
      .where(and(eq(bookFiles.bookId, bookId), eq(bookFiles.storageKey, ver.storageKey)));

    await logAudit(req.dbUser!.id, 'RESTORE_BOOK_VERSION', 'book', bookId, { versionNumber: ver.versionNumber });
    res.json({ ok: true, restoredVersion: ver.versionNumber });
  });

  // Bulk Upload & Import (CSV or ZIP)
  admin.get('/bulk-imports', async (_req, res) => {
    const jobs = await db.select().from(bookBulkImportJobs).orderBy(desc(bookBulkImportJobs.createdAt)).limit(30);
    res.json({
      jobs: jobs.map((j) => ({
        ...j,
        createdAt: j.createdAt.toISOString(),
        completedAt: j.completedAt ? j.completedAt.toISOString() : null,
      })),
    });
  });

  admin.post('/bulk-imports', uploadAnyFile.single('file'), async (req: AuthRequest, res: Response) => {
    try {
      const file = req.file;
      if (!file || !file.buffer?.length) return res.status(400).json({ error: 'Please upload a CSV or ZIP file.' });
      const lower = file.originalname.toLowerCase();
      const isZip = lower.endsWith('.zip');
      const isCsv = lower.endsWith('.csv');
      if (!isZip && !isCsv) return res.status(400).json({ error: 'Only .csv or .zip files are supported.' });

      let rows: Array<Record<string, string>> = [];
      let savedPdfs = new Map<string, { storageKey: string; sizeBytes: number; sha256: string; format: 'pdf' | 'epub'; originalName: string }>();
      let savedCovers = new Map<string, string>();
      const errors: string[] = [];

      if (isZip) {
        const extracted = extractBulkZipSafely(file.buffer);
        rows = extracted.csvRows;
        savedPdfs = extracted.savedPdfs;
        savedCovers = extracted.savedCovers;
        errors.push(...extracted.errors);

        for (const [, pdfInfo] of savedPdfs) {
          try {
            const p = resolveBookConfinedPath(BOOKS_FILES_DIR, pdfInfo.storageKey);
            if (fs.existsSync(p)) {
              const buf = fs.readFileSync(p);
              await saveBookAssetPersistent(
                'file',
                pdfInfo.storageKey,
                buf,
                pdfInfo.format === 'pdf' ? 'application/pdf' : 'application/epub+zip'
              );
            }
          } catch (persistErr) {
            errors.push(`Persistence warning for ${pdfInfo.originalName}: ${persistErr instanceof Error ? persistErr.message : 'failed'}`);
          }
        }

        for (const [coverName, coverUrl] of savedCovers) {
          try {
            const key = coverUrl.split('/').pop() || '';
            if (!key) continue;
            const p = resolveBookConfinedPath(BOOKS_COVERS_DIR, key);
            if (fs.existsSync(p)) {
              const buf = fs.readFileSync(p);
              const lowerKey = key.toLowerCase();
              const mime = lowerKey.endsWith('.png')
                ? 'image/png'
                : lowerKey.endsWith('.webp')
                  ? 'image/webp'
                  : 'image/jpeg';
              await saveBookAssetPersistent('cover', key, buf, mime);
            }
          } catch (persistErr) {
            errors.push(`Cover persistence warning for ${coverName}: ${persistErr instanceof Error ? persistErr.message : 'failed'}`);
          }
        }
      } else {
        rows = parseCsvText(file.buffer.toString('utf8'));
      }

      if (rows.length === 0) {
        return res.status(400).json({ error: 'No valid CSV metadata rows found inside upload.' });
      }

      const cats = await db.select().from(bookCategories);
      const catByName = new Map(cats.map((c) => [c.name.toLowerCase(), c.id]));
      let imported = 0;
      let duplicates = 0;
      let failed = 0;

      for (const r of rows) {
        const title = (r.title || '').trim();
        if (!title) {
          failed += 1;
          errors.push('Row missing required Title.');
          continue;
        }
        const slug = slugifyBookText(title);
        const existing = await db.select({ id: books.id }).from(books).where(eq(books.slug, slug)).limit(1);
        if (existing.length > 0) {
          duplicates += 1;
          errors.push(`Duplicate skipped: "${title}"`);
          continue;
        }

        try {
          const isFree = /^(free|true|yes|1)$/i.test(r.book_type || r.is_free || '') || Number(r.selling_price || 0) === 0;
          const origPrice = Math.max(0, Math.round(Number(r.original_price || 0)));
          const sellPrice = isFree ? 0 : Math.max(0, Math.round(Number(r.selling_price || origPrice)));
          const catId = r.category ? catByName.get(r.category.toLowerCase()) || null : null;
          const coverKey = (r.cover_filename || '').trim().toLowerCase();
          const pdfKey = (r.pdf_filename || '').trim().toLowerCase();
          const previewLimit =
            r.preview_page_limit !== undefined && r.preview_page_limit !== ''
              ? Math.max(0, Number(r.preview_page_limit))
              : null;

          const [newBook] = await db
            .insert(books)
            .values({
              title,
              subtitle: (r.subtitle || '').trim(),
              slug,
              description: (r.description || '').trim(),
              categoryId: catId,
              coverUrl: coverKey ? savedCovers.get(coverKey) || null : null,
              language: (r.language || 'Bangla').trim(),
              publishedDate: r.publication_date || null,
              tagsJson: (r.tags || '').split(',').map((t) => t.trim()).filter(Boolean),
              isFree,
              originalPriceBdt: origPrice,
              sellingPriceBdt: sellPrice,
              accessPolicy: (r.download_permission || '').toLowerCase() === 'no' ? 'online_only' : 'read_and_download',
              previewPageLimit: previewLimit,
              status: r.publication_status === 'published' ? 'published' : 'draft',
            })
            .returning();

          const pdfInfo = pdfKey ? savedPdfs.get(pdfKey) : undefined;
          if (pdfInfo) {
            await db.insert(bookFiles).values({
              bookId: newBook.id,
              format: pdfInfo.format,
              storageKey: pdfInfo.storageKey,
              originalFilename: pdfInfo.originalName,
              mimeType: pdfInfo.format === 'pdf' ? 'application/pdf' : 'application/epub+zip',
              sizeBytes: pdfInfo.sizeBytes,
              sha256: pdfInfo.sha256,
              isPrimary: true,
              uploadedByUserId: req.dbUser!.id,
            });
          }
          imported += 1;
        } catch (rowErr) {
          failed += 1;
          errors.push(`Failed "${title}": ${rowErr instanceof Error ? rowErr.message : 'DB error'}`);
        }
      }

      const [job] = await db
        .insert(bookBulkImportJobs)
        .values({
          adminUserId: req.dbUser!.id,
          sourceType: isZip ? 'zip' : 'csv',
          filename: file.originalname.slice(0, 140),
          status: failed > 0 && imported === 0 ? 'failed' : failed > 0 || duplicates > 0 ? 'partial' : 'completed',
          totalRecords: rows.length,
          importedCount: imported,
          failedCount: failed,
          duplicateCount: duplicates,
          reportJson: { errors },
          completedAt: new Date(),
        })
        .returning();

      await logAudit(req.dbUser!.id, 'BULK_IMPORT', 'import_job', job.id, { imported, failed, duplicates });
      res.status(201).json({ job });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Bulk import failed.' });
    }
  });

  // Encrypted Backup & Restore
  admin.get('/backups', async (_req, res) => {
    const rows = await db.select().from(bookBackupRecords).orderBy(desc(bookBackupRecords.createdAt)).limit(40);
    res.json({
      backups: rows.map((r) => ({
        id: r.id,
        filename: r.filename,
        backupType: r.backupType,
        sizeBytes: r.sizeBytes,
        encrypted: r.encrypted,
        status: r.status,
        tableCounts: (r.tableCountsJson || {}) as Record<string, number>,
        expiresAt: r.expiresAt ? r.expiresAt.toISOString() : null,
        createdAt: r.createdAt.toISOString(),
      })),
    });
  });

  admin.post('/backups', async (req: AuthRequest, res: Response) => {
    try {
      const [settings] = await db.select().from(bookStoreSettings).where(eq(bookStoreSettings.id, 'default')).limit(1);
      const created = await createEncryptedBooksBackup({
        backupType: 'manual',
        retentionDays: settings?.backupRetentionDays || 30,
        createdByUserId: req.dbUser!.id,
      });
      await logAudit(req.dbUser!.id, 'CREATE_BACKUP', 'backup', created.id, { sizeBytes: created.sizeBytes });
      res.status(201).json({ backup: created });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Backup creation failed.' });
    }
  });

  admin.get('/backups/:id/download', async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id || '');
    if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid backup ID.' });
    const [rec] = await db.select().from(bookBackupRecords).where(eq(bookBackupRecords.id, id)).limit(1);
    if (!rec || rec.status !== 'completed') return res.status(404).json({ error: 'Backup not available.' });
    const full = resolveBookConfinedPath(BOOKS_BACKUPS_DIR, rec.storageKey);
    if (!fs.existsSync(full)) return res.status(404).json({ error: 'Backup file missing.' });
    await logAudit(req.dbUser!.id, 'DOWNLOAD_BACKUP', 'backup', id);
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', safeContentDisposition(rec.filename, false));
    fs.createReadStream(full).pipe(res);
  });

  admin.post('/backups/:id/restore', async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id || '');
      if (!UUID_RE.test(id) || req.body?.confirm !== true) {
        return res.status(400).json({ error: 'Explicit confirmation is required before restoring a backup.' });
      }
      const [rec] = await db.select().from(bookBackupRecords).where(eq(bookBackupRecords.id, id)).limit(1);
      if (!rec || rec.status !== 'completed') return res.status(404).json({ error: 'Backup not found.' });

      const snapshot = validateBackupFile(rec.storageKey);
      // Always take a pre-restore safety snapshot first!
      await createEncryptedBooksBackup({
        backupType: 'pre_restore',
        retentionDays: 30,
        createdByUserId: req.dbUser!.id,
      });
      const restored = await restoreFromValidatedSnapshot(snapshot);
      await logAudit(req.dbUser!.id, 'RESTORE_BACKUP', 'backup', id, { restored });
      res.json({ ok: true, restored });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Restore failed.' });
    }
  });

  admin.delete('/backups/:id', async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id || '');
    if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid backup ID.' });
    const [rec] = await db.select().from(bookBackupRecords).where(eq(bookBackupRecords.id, id)).limit(1);
    if (rec) {
      safeUnlinkBookFile(BOOKS_BACKUPS_DIR, rec.storageKey);
      await db.update(bookBackupRecords).set({ status: 'deleted' }).where(eq(bookBackupRecords.id, id));
      await logAudit(req.dbUser!.id, 'DELETE_BACKUP', 'backup', id);
    }
    res.json({ ok: true });
  });

  // Homepage Layout Editor
  admin.get('/homepage-sections', async (_req, res) => {
    const rows = await db.select().from(bookHomepageSections).orderBy(bookHomepageSections.sortOrder);
    res.json({ sections: rows });
  });

  admin.put('/homepage-sections/:id', async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id || '');
    if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid section ID.' });
    const [updated] = await db
      .update(bookHomepageSections)
      .set({
        title: String(req.body?.title || '').trim(),
        subtitle: String(req.body?.subtitle || '').trim(),
        layoutMode: req.body?.layoutMode === 'carousel' ? 'carousel' : 'grid',
        visibleCount: Math.min(24, Math.max(1, Number(req.body?.visibleCount) || 8)),
        sortOrder: Number(req.body?.sortOrder) || 0,
        isEnabled: Boolean(req.body?.isEnabled),
        updatedAt: new Date(),
      })
      .where(eq(bookHomepageSections.id, id))
      .returning();
    await logAudit(req.dbUser!.id, 'UPDATE_HOME_SECTION', 'homepage_section', id);
    res.json({ section: updated });
  });

  // Banners & Advertisement Manager
  admin.get('/banners', async (_req, res) => {
    const rows = await db.select().from(bookBanners).orderBy(desc(bookBanners.priority), desc(bookBanners.createdAt));
    res.json({
      banners: rows.map((b) => ({
        ...b,
        startsAt: b.startsAt ? b.startsAt.toISOString() : null,
        endsAt: b.endsAt ? b.endsAt.toISOString() : null,
        ctrPercent: b.impressionsCount > 0 ? Number(((b.clicksCount / b.impressionsCount) * 100).toFixed(2)) : 0,
        createdAt: b.createdAt.toISOString(),
      })),
    });
  });

  admin.post('/banners', uploadAnyFile.single('image'), async (req: AuthRequest, res: Response) => {
    let imageUrl = String(req.body?.imageUrl || '').trim();
    if (req.file?.buffer?.length) {
      const ext = detectImageExtensionByMagic(req.file.buffer);
      if (!ext) return res.status(400).json({ error: 'Banner image must be JPEG, PNG, or WebP.' });
      const key = generateBookStorageKey(ext);
      const extMime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
      await saveBookAssetPersistent('cover', key, req.file.buffer, extMime);
      imageUrl = `/api/books/media/covers/${key}`;
    }
    imageUrl = sanitizeSafeUrl(imageUrl);
    const title = String(req.body?.title || '').trim();
    if (!title || !imageUrl) return res.status(400).json({ error: 'Title and valid banner image URL are required.' });
    const [created] = await db
      .insert(bookBanners)
      .values({
        title,
        subtitle: String(req.body?.subtitle || '').trim(),
        imageUrl,
        ctaText: String(req.body?.ctaText || 'Explore Now').trim(),
        destinationUrl: sanitizeSafeUrl(req.body?.destinationUrl),
        targetCollection: req.body?.targetCollection ? String(req.body.targetCollection) : null,
        bannerType: String(req.body?.bannerType || 'promo'),
        priority: Number(req.body?.priority) || 10,
        startsAt: req.body?.startsAt ? new Date(String(req.body.startsAt)) : null,
        endsAt: req.body?.endsAt ? new Date(String(req.body.endsAt)) : null,
        isEnabled: req.body?.isEnabled !== 'false' && req.body?.isEnabled !== false,
      })
      .returning();
    await logAudit(req.dbUser!.id, 'CREATE_BANNER', 'banner', created.id, { title });
    res.status(201).json({ banner: created });
  });

  admin.delete('/banners/:id', async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id || '');
    if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid banner ID.' });
    await db.delete(bookBanners).where(eq(bookBanners.id, id));
    await logAudit(req.dbUser!.id, 'DELETE_BANNER', 'banner', id);
    res.json({ ok: true });
  });

  // SEO Management
  admin.get('/seo', async (_req, res) => {
    const [seo] = await db.select().from(bookSeoSettings).where(eq(bookSeoSettings.id, 'default')).limit(1);
    res.json({ seo: seo || null });
  });

  admin.put('/seo', async (req: AuthRequest, res: Response) => {
    const safeOg = sanitizeSafeUrl(req.body?.ogImageUrl);
    const safeCanonical = sanitizeSafeUrl(req.body?.canonicalBaseUrl);
    const [updated] = await db
      .insert(bookSeoSettings)
      .values({
        id: 'default',
        metaTitle: String(req.body?.metaTitle || '').trim(),
        metaDescription: String(req.body?.metaDescription || '').trim(),
        metaKeywords: String(req.body?.metaKeywords || '').trim(),
        ogImageUrl: safeOg,
        canonicalBaseUrl: safeCanonical,
        robotsTxt: String(req.body?.robotsTxt || ''),
      })
      .onConflictDoUpdate({
        target: bookSeoSettings.id,
        set: {
          metaTitle: String(req.body?.metaTitle || '').trim(),
          metaDescription: String(req.body?.metaDescription || '').trim(),
          metaKeywords: String(req.body?.metaKeywords || '').trim(),
          ogImageUrl: safeOg,
          canonicalBaseUrl: safeCanonical,
          robotsTxt: String(req.body?.robotsTxt || ''),
          updatedAt: new Date(),
        },
      })
      .returning();
    await logAudit(req.dbUser!.id, 'UPDATE_SEO', 'seo', 'default');
    res.json({ seo: updated });
  });

  // Recommendations Config & Price Alert Logs
  admin.get('/recommendations', async (_req, res) => {
    const rows = await db.select().from(bookRecommendationConfigs).orderBy(bookRecommendationConfigs.sortOrder);
    res.json({ configs: rows });
  });

  admin.put('/recommendations/:sectionKey', async (req: AuthRequest, res: Response) => {
    const sectionKey = String(req.params.sectionKey || '');
    const pinnedBookIds = Array.isArray(req.body?.pinnedBookIds)
      ? req.body.pinnedBookIds.map((x: unknown) => String(x)).filter((x: string) => UUID_RE.test(x))
      : [];
    const [updated] = await db
      .update(bookRecommendationConfigs)
      .set({
        title: String(req.body?.title || '').trim(),
        sourceType: String(req.body?.sourceType || 'hybrid'),
        isEnabled: Boolean(req.body?.isEnabled),
        pinnedBookIdsJson: pinnedBookIds,
        updatedAt: new Date(),
      })
      .where(eq(bookRecommendationConfigs.sectionKey, sectionKey))
      .returning();
    if (!updated) return res.status(404).json({ error: 'Recommendation section not found.' });
    await logAudit(req.dbUser!.id, 'UPDATE_RECOMMENDATIONS', 'recommendation', sectionKey);
    res.json({ config: updated });
  });

  admin.get('/price-alerts', async (_req, res) => {
    const rows = await db
      .select({
        id: bookPriceAlerts.id,
        bookTitle: books.title,
        userEmail: users.email,
        alertType: bookPriceAlerts.alertType,
        oldPriceBdt: bookPriceAlerts.oldPriceBdt,
        newPriceBdt: bookPriceAlerts.newPriceBdt,
        channel: bookPriceAlerts.channel,
        deliveryStatus: bookPriceAlerts.deliveryStatus,
        createdAt: bookPriceAlerts.createdAt,
      })
      .from(bookPriceAlerts)
      .leftJoin(books, eq(bookPriceAlerts.bookId, books.id))
      .leftJoin(users, eq(bookPriceAlerts.userId, users.id))
      .orderBy(desc(bookPriceAlerts.createdAt))
      .limit(100);
    res.json({ logs: rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })) });
  });

  // Bookstore-Only Membership Plans & Subscribers
  admin.get('/memberships', async (_req, res) => {
    const [plans, subs] = await Promise.all([
      db.select().from(bookSubscriptionPlans).orderBy(bookSubscriptionPlans.durationDays),
      db
        .select({
          id: bookSubscriptions.id,
          userId: bookSubscriptions.userId,
          userEmail: users.email,
          planId: bookSubscriptions.planId,
          planName: bookSubscriptionPlans.name,
          status: bookSubscriptions.status,
          startsAt: bookSubscriptions.startsAt,
          expiresAt: bookSubscriptions.expiresAt,
          source: bookSubscriptions.source,
          createdAt: bookSubscriptions.createdAt,
        })
        .from(bookSubscriptions)
        .leftJoin(users, eq(bookSubscriptions.userId, users.id))
        .leftJoin(bookSubscriptionPlans, eq(bookSubscriptions.planId, bookSubscriptionPlans.id))
        .orderBy(desc(bookSubscriptions.createdAt))
        .limit(100),
    ]);
    res.json({
      plans: plans.map((p) => ({ ...p, benefits: Array.isArray(p.benefitsJson) ? p.benefitsJson : [] })),
      subscriptions: subs.map((s) => ({
        ...s,
        startsAt: s.startsAt ? s.startsAt.toISOString() : null,
        expiresAt: s.expiresAt ? s.expiresAt.toISOString() : null,
        createdAt: s.createdAt.toISOString(),
      })),
    });
  });

  admin.put('/membership-plans/:id', async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id || '');
    if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid plan ID.' });
    const [existing] = await db.select().from(bookSubscriptionPlans).where(eq(bookSubscriptionPlans.id, id)).limit(1);
    if (!existing) return res.status(404).json({ error: 'Membership plan not found.' });
    const [updated] = await db
      .update(bookSubscriptionPlans)
      .set({
        name: req.body?.name !== undefined ? String(req.body.name).trim() || existing.name : existing.name,
        priceBdt: req.body?.priceBdt !== undefined ? Math.max(0, Math.round(Number(req.body.priceBdt) || 0)) : existing.priceBdt,
        originalPriceBdt:
          req.body?.originalPriceBdt !== undefined
            ? Math.max(0, Math.round(Number(req.body.originalPriceBdt) || 0))
            : existing.originalPriceBdt,
        description: req.body?.description !== undefined ? String(req.body.description).trim() : existing.description,
        memberDiscountPercent:
          req.body?.memberDiscountPercent !== undefined
            ? Math.min(80, Math.max(0, Number(req.body.memberDiscountPercent) || 0))
            : existing.memberDiscountPercent,
        benefitsJson: Array.isArray(req.body?.benefits) ? req.body.benefits : existing.benefitsJson,
        isEnabled: req.body?.isEnabled !== undefined ? Boolean(req.body.isEnabled) : existing.isEnabled,
        updatedAt: new Date(),
      })
      .where(eq(bookSubscriptionPlans.id, id))
      .returning();
    await logAudit(req.dbUser!.id, 'UPDATE_MEMBERSHIP_PLAN', 'membership_plan', id, { priceBdt: updated.priceBdt, isEnabled: updated.isEnabled });
    res.json({ plan: updated });
  });

  // Gifts Admin
  admin.get('/gifts', async (_req, res) => {
    const rows = await db
      .select({
        id: bookGifts.id,
        giftCode: bookGifts.giftCode,
        senderEmail: users.email,
        recipientEmail: bookGifts.recipientEmail,
        bookTitle: books.title,
        message: bookGifts.message,
        paymentStatus: bookGifts.paymentStatus,
        claimStatus: bookGifts.claimStatus,
        claimedAt: bookGifts.claimedAt,
        createdAt: bookGifts.createdAt,
      })
      .from(bookGifts)
      .leftJoin(users, eq(bookGifts.senderUserId, users.id))
      .leftJoin(books, eq(bookGifts.bookId, books.id))
      .orderBy(desc(bookGifts.createdAt))
      .limit(100);
    res.json({
      gifts: rows.map((r) => ({
        ...r,
        claimedAt: r.claimedAt ? r.claimedAt.toISOString() : null,
        createdAt: r.createdAt.toISOString(),
      })),
    });
  });

  // Book Bundles Admin
  admin.get('/bundles', async (_req, res) => {
    const rows = await db.select().from(bookBundles).orderBy(desc(bookBundles.createdAt));
    const items = await db.select().from(bookBundleItems);
    res.json({
      bundles: rows.map((r) => ({
        ...r,
        bookIds: items.filter((i) => i.bundleId === r.id).map((i) => i.bookId),
      })),
    });
  });

  admin.post('/bundles', async (req: AuthRequest, res: Response) => {
    const title = String(req.body?.title || '').trim();
    const bookIds = Array.isArray(req.body?.bookIds) ? req.body.bookIds.filter((id: string) => UUID_RE.test(id)) : [];
    if (!title || bookIds.length === 0) {
      return res.status(400).json({ error: 'Bundle title and at least one book are required.' });
    }
    const selBooks = await db.select().from(books).where(inArray(books.id, bookIds));
    const originalTotalBdt = selBooks.reduce((s, b) => s + (b.sellingPriceBdt || 0), 0);
    const bundlePriceBdt = Math.max(0, Math.round(Number(req.body?.bundlePriceBdt) || originalTotalBdt));
    const [created] = await db
      .insert(bookBundles)
      .values({
        title,
        slug: `${slugifyBookText(title)}-${crypto.randomBytes(2).toString('hex')}`,
        description: String(req.body?.description || '').trim(),
        originalTotalBdt,
        bundlePriceBdt,
        reduceForOwned: req.body?.reduceForOwned !== false,
        isFeatured: Boolean(req.body?.isFeatured),
        isEnabled: req.body?.isEnabled !== false,
      })
      .returning();
    for (const bk of selBooks) {
      await db.insert(bookBundleItems).values({ bundleId: created.id, bookId: bk.id }).onConflictDoNothing();
    }
    await logAudit(req.dbUser!.id, 'CREATE_BUNDLE', 'bundle', created.id, { title, bookCount: selBooks.length });
    res.status(201).json({ bundle: created });
  });

  admin.delete('/bundles/:id', async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id || '');
    if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid bundle ID.' });
    await db.delete(bookBundles).where(eq(bookBundles.id, id));
    await logAudit(req.dbUser!.id, 'DELETE_BUNDLE', 'bundle', id);
    res.json({ ok: true });
  });

  // Advanced Formula-Safe CSV Reports (sales | orders | books | users | logs)
  admin.get('/reports/export', async (req: AuthRequest, res: Response) => {
    const rawType = String(req.query.type || 'orders').toLowerCase();
    const reportType = ALLOWED_REPORT_TYPES.has(rawType) ? rawType : 'orders';
    const lines: string[] = [];

    if (reportType === 'books') {
      const r = await pool.query<Record<string, unknown>>(`
        SELECT b.title, COALESCE(a.name,'') AS author, COALESCE(c.name,'') AS category,
               b.selling_price_bdt, b.sales_count, b.downloads_count,
               COALESCE(SUM(oi.final_price_bdt) FILTER (WHERE o.payment_status='paid'), 0)::int AS revenue_bdt
        FROM books b
        LEFT JOIN book_authors a ON a.id=b.author_id
        LEFT JOIN book_categories c ON c.id=b.category_id
        LEFT JOIN book_order_items oi ON oi.book_id=b.id
        LEFT JOIN book_orders o ON o.id=oi.order_id
        GROUP BY b.id, a.name, c.name ORDER BY revenue_bdt DESC
      `);
      lines.push(['Title', 'Author', 'Category', 'Price (BDT)', 'Sales', 'Downloads', 'Revenue (BDT)'].map(formatCsvCell).join(','));
      for (const row of r.rows) {
        lines.push([row.title, row.author, row.category, row.selling_price_bdt, row.sales_count, row.downloads_count, row.revenue_bdt].map(formatCsvCell).join(','));
      }
    } else if (reportType === 'users') {
      const r = await pool.query<Record<string, unknown>>(`
        SELECT u.id, u.created_at,
               COUNT(o.id) FILTER (WHERE o.payment_status='paid')::int AS paid_orders,
               COALESCE(SUM(o.total_bdt) FILTER (WHERE o.payment_status='paid'), 0)::int AS total_spent_bdt
        FROM users u
        LEFT JOIN book_orders o ON o.user_id=u.id
        GROUP BY u.id ORDER BY total_spent_bdt DESC
      `);
      lines.push(['User ID', 'Registered', 'Paid Orders', 'Total Spent (BDT)'].map(formatCsvCell).join(','));
      for (const row of r.rows) {
        lines.push([row.id, row.created_at, row.paid_orders, row.total_spent_bdt].map(formatCsvCell).join(','));
      }
    } else if (reportType === 'logs') {
      const r = await pool.query<Record<string, unknown>>(`
        SELECT l.created_at, COALESCE(u.email,'admin') AS admin_email, l.action, l.target_type, l.target_id, l.details_json
        FROM book_admin_audit_logs l LEFT JOIN users u ON u.id=l.admin_user_id
        ORDER BY l.created_at DESC LIMIT 1000
      `);
      lines.push(['Timestamp', 'Admin', 'Action', 'Target Type', 'Target ID', 'Details'].map(formatCsvCell).join(','));
      for (const row of r.rows) {
        lines.push([row.created_at, row.admin_email, row.action, row.target_type, row.target_id, JSON.stringify(row.details_json || {})].map(formatCsvCell).join(','));
      }
    } else {
      const r = await pool.query<Record<string, unknown>>(`
        SELECT o.order_ref, o.user_id, o.order_type, o.created_at, o.payment_method, o.transaction_id, o.payment_status, o.subtotal_bdt, o.discount_bdt, o.total_bdt
        FROM book_orders o ORDER BY o.created_at DESC LIMIT 2000
      `);
      lines.push(['Order Ref', 'Customer ID', 'Type', 'Date', 'Method', 'TrxID', 'Status', 'Subtotal (BDT)', 'Discount (BDT)', 'Total (BDT)'].map(formatCsvCell).join(','));
      for (const row of r.rows) {
        lines.push([row.order_ref, row.user_id, row.order_type, row.created_at, row.payment_method, row.transaction_id, row.payment_status, row.subtotal_bdt, row.discount_bdt, row.total_bdt].map(formatCsvCell).join(','));
      }
    }

    await logAudit(req.dbUser!.id, 'EXPORT_REPORT', 'report', reportType);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', safeContentDisposition(`faiza-books-${reportType}-report.csv`, false));
    res.send(lines.join('\n'));
  });

  // Multer error handler returning JSON cleanly
  admin.use((err: unknown, _req: Request, res: Response, next: express.NextFunction) => {
    if (err instanceof multer.MulterError) {
      res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: err.message });
      return;
    }
    next(err);
  });

  router.use('/admin/books/v2', admin);
  return router;
}
