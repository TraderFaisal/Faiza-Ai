import crypto from 'node:crypto';
import fs from 'node:fs';
import express, { type Request, type Response } from 'express';
import multer from 'multer';
import { and, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import { db, pool } from '../db/index.ts';
import {
  bookAdminAuditLogs,
  bookAuthors,
  bookBundles,
  bookCategories,
  bookCoupons,
  bookDownloadLogs,
  bookFiles,
  bookFlashSaleCampaigns,
  bookFlashSaleItems,
  bookGatewaySettings,
  bookGifts,
  bookOrderItems,
  bookOrders,
  bookPayments,
  bookPublishers,
  bookReadingProgress,
  bookReviews,
  books,
  bookStoreSettings,
  bookSubscriptionPlans,
  bookSubscriptions,
  bookSubscriptionTransactions,
  bookWishlists,
  userBookEntitlements,
  userBookLibrary,
  users,
} from '../db/schema.ts';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getOrCreateUser } from '../db/users.ts';
import { requireAdmin, requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { encryptApiKey } from '../services/gemini/apiKeyManager.ts';
import {
  getEffectiveAppUrlSync,
  getEffectiveExtraAdminEmailsSync,
} from '../services/admin/runtimeSecretsVault.ts';
import {
  BOOKS_COVERS_DIR,
  BOOKS_FILES_DIR,
  batchCheckBookAssetsAvailable,
  deleteBookAssetPersistent,
  detectImageExtensionByMagic,
  ensureBookAssetLocal,
  ensureBookStorageDirs,
  generateBookStorageKey,
  isEpubMagicBytes,
  isPdfMagicBytes,
  parseByteRange,
  resolveBookConfinedPath,
  safeContentDisposition,
  safeUnlinkBookFile,
  saveBookAssetPersistent,
  signBookAccessToken,
  verifyBookAccessToken,
} from '../services/books/storageService.ts';
import {
  canDownloadByPolicy,
  canReadByPolicy,
  computeCouponDiscount,
  computeEffectivePrice,
  formatCsvCell,
  isEntitlementActive,
  slugifyBookText,
} from '../services/books/pricingService.ts';
import {
  computeEffectivePriceWithSales,
  type ActiveFlashSaleMatch,
} from '../services/books/priceAndSaleService.ts';
import { notifyWishlistPriceDrop } from '../services/books/notificationService.ts';
import {
  executeBkashPayment,
  getConfiguredKeyNames,
  hasGatewayApiCredentials,
  initBkashCheckout,
  initSslCommerzSession,
  parseGatewayCredentials,
  verifySslCommerzPayment,
} from '../services/books/paymentService.ts';
import { getPaymentMethods } from '../services/licensing/licenseEngine.ts';
import { resolveUnifiedProviderKey } from '../services/gemini/apiKeyManager.ts';
import {
  acquireTransactionIdLock,
  checkGlobalDuplicateTransactionId,
  finalizeOrderPaidAndGrantAccess,
  normalizeCentralMethodCode,
  recordCentralPaymentForBookOrder,
  rejectOrRefundBookOrderTx,
} from '../services/books/orderFinalizer.ts';
import type {
  BookAccessPolicy,
  BookGatewayId,
  BookItem,
  BookOrderRecord,
  BookOrderStatus,
  BookPaymentMethod,
  BookStatus,
} from '../types/books.ts';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_ACCESS_POLICIES = new Set<BookAccessPolicy>([
  'free_reading',
  'free_download',
  'premium_reading',
  'premium_download',
  'online_only',
  'download_only',
  'read_and_download',
]);
const VALID_BOOK_STATUSES = new Set<BookStatus>([
  'draft',
  'published',
  'unpublished',
  'scheduled',
  'archived',
]);
const VALID_GATEWAYS = new Set<BookGatewayId>([
  'sslcommerz',
  'bkash',
  'nagad',
  'rocket',
  'manual',
]);

const uploadBookFile = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 80 * 1024 * 1024 },
});

const uploadCoverImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
});

function genOrderRef(): string {
  const d = new Date();
  const ym = `${String(d.getFullYear()).slice(-2)}${String(d.getMonth() + 1).padStart(2, '0')}`;
  return `FBK-${ym}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

function sanitizeSafeUrl(raw: unknown): string | null {
  const value = String(raw ?? '').trim();
  if (!value) return null;
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
    return null;
  } catch {
    return null;
  }
}

function getAppBaseUrl(req: Request): string {
  const configured = getEffectiveAppUrlSync('');
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/$/, '');
  }
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.get('host') || '').split(',')[0].trim();
  if (!host) {
    throw new Error('Server APP_URL is not configured and request Host header is missing.');
  }
  return `${proto}://${host}`;
}

async function resolveOptionalUserId(req: Request): Promise<number | null> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  try {
    const token = header.slice(7).trim();
    const decoded = await adminAuth.verifyIdToken(token);
    const email = decoded.email || `${decoded.uid}@faiza.local`;
    const dbUser = await getOrCreateUser(
      decoded.uid,
      email,
      typeof decoded.name === 'string' ? decoded.name : null
    );
    return dbUser.id;
  } catch {
    return null;
  }
}

async function logBookAudit(
  adminUserId: number,
  action: string,
  targetType: string,
  targetId: string | null,
  details: Record<string, unknown> = {}
) {
  try {
    await db.insert(bookAdminAuditLogs).values({
      adminUserId,
      action,
      targetType,
      targetId,
      detailsJson: details,
    });
  } catch (err) {
    console.warn('Book audit log failed:', err);
  }
}

// Book order finalization & rejection/refund live in src/services/books/orderFinalizer.ts
// so both FAIZA BOOKS and central Admin Payments share one atomic implementation.

async function hydrateBooks(
  rawBooks: Array<typeof books.$inferSelect>,
  userId: number | null
): Promise<BookItem[]> {
  if (rawBooks.length === 0) return [];
  const bookIds = rawBooks.map((b) => b.id);
  const catIds = Array.from(new Set(rawBooks.map((b) => b.categoryId).filter(Boolean) as string[]));
  const authIds = Array.from(new Set(rawBooks.map((b) => b.authorId).filter(Boolean) as string[]));
  const pubIds = Array.from(new Set(rawBooks.map((b) => b.publisherId).filter(Boolean) as string[]));

  const nowDate = new Date();
  const [catRows, authRows, pubRows, fileRows, entRows, wishRows, activeCamps] = await Promise.all([
    catIds.length ? db.select().from(bookCategories).where(inArray(bookCategories.id, catIds)) : Promise.resolve([]),
    authIds.length ? db.select().from(bookAuthors).where(inArray(bookAuthors.id, authIds)) : Promise.resolve([]),
    pubIds.length ? db.select().from(bookPublishers).where(inArray(bookPublishers.id, pubIds)) : Promise.resolve([]),
    db
      .select({
        bookId: bookFiles.bookId,
        storageKey: bookFiles.storageKey,
        originalFilename: bookFiles.originalFilename,
        format: bookFiles.format,
        sizeBytes: bookFiles.sizeBytes,
        isPrimary: bookFiles.isPrimary,
      })
      .from(bookFiles)
      .where(and(inArray(bookFiles.bookId, bookIds), eq(bookFiles.isPrimary, true))),
    userId
      ? db
          .select()
          .from(userBookEntitlements)
          .where(and(eq(userBookEntitlements.userId, userId), inArray(userBookEntitlements.bookId, bookIds)))
      : Promise.resolve([]),
    userId
      ? db
          .select({ bookId: bookWishlists.bookId })
          .from(bookWishlists)
          .where(and(eq(bookWishlists.userId, userId), inArray(bookWishlists.bookId, bookIds)))
      : Promise.resolve([]),
    db
      .select()
      .from(bookFlashSaleCampaigns)
      .where(
        and(
          eq(bookFlashSaleCampaigns.isActive, true),
          sql`${bookFlashSaleCampaigns.startsAt} <= ${nowDate}`,
          sql`${bookFlashSaleCampaigns.endsAt} >= ${nowDate}`
        )
      ),
  ]);

  const saleMap = new Map<string, ActiveFlashSaleMatch[]>();
  if (activeCamps.length > 0) {
    const campById = new Map(activeCamps.map((c) => [c.id, c]));
    const saleItems = await db
      .select()
      .from(bookFlashSaleItems)
      .where(
        and(
          inArray(bookFlashSaleItems.campaignId, activeCamps.map((c) => c.id)),
          inArray(bookFlashSaleItems.bookId, bookIds)
        )
      );
    for (const it of saleItems) {
      if (it.stockLimit && it.stockLimit > 0 && it.soldCount >= it.stockLimit) continue;
      const camp = campById.get(it.campaignId);
      if (!camp) continue;
      const list = saleMap.get(it.bookId) || [];
      list.push({
        campaignId: camp.id,
        campaignTitle: camp.title,
        campaignType: camp.campaignType === 'daily_deal' ? 'daily_deal' : 'flash_sale',
        endsAt: camp.endsAt,
        priority: camp.priority,
        discountPercent: it.discountPercent,
        fixedPriceBdt: it.fixedPriceBdt,
      });
      saleMap.set(it.bookId, list);
    }
  }

  const availableFileKeys = await batchCheckBookAssetsAvailable(
    'file',
    fileRows.map((f) => f.storageKey)
  );

  const catMap = new Map(catRows.map((c) => [c.id, c.name]));
  const authMap = new Map(authRows.map((a) => [a.id, a.name]));
  const pubMap = new Map(pubRows.map((p) => [p.id, p.name]));
  const fileMap = new Map(fileRows.map((f) => [f.bookId, f]));
  const entMap = new Map(entRows.map((e) => [e.bookId, e]));
  const wishSet = new Set(wishRows.map((w) => w.bookId));

  return rawBooks.map((b) => {
    const file = fileMap.get(b.id);
    const ent = entMap.get(b.id);
    const policy = (VALID_ACCESS_POLICIES.has(b.accessPolicy as BookAccessPolicy)
      ? b.accessPolicy
      : 'read_and_download') as BookAccessPolicy;
    const effective = computeEffectivePriceWithSales(
      {
        isFree: b.isFree,
        originalPriceBdt: b.originalPriceBdt,
        sellingPriceBdt: b.sellingPriceBdt,
        salePriceBdt: b.salePriceBdt,
        saleStartsAt: b.saleStartsAt,
        saleEndsAt: b.saleEndsAt,
      },
      saleMap.get(b.id) || []
    );
    const owned = isEntitlementActive(ent);
    const freeAccessible = effective.isFree;
    const hasAccess = owned || freeAccessible;

    return {
      id: b.id,
      title: b.title,
      subtitle: b.subtitle,
      slug: b.slug,
      description: b.description,
      categoryId: b.categoryId,
      categoryName: b.categoryId ? catMap.get(b.categoryId) || null : null,
      authorId: b.authorId,
      authorName: b.authorId ? authMap.get(b.authorId) || null : null,
      publisherId: b.publisherId,
      publisherName: b.publisherId ? pubMap.get(b.publisherId) || null : null,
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
      effectivePrice: effective,
      accessPolicy: policy,
      accessDurationDays: b.accessDurationDays,
      status: (VALID_BOOK_STATUSES.has(b.status as BookStatus) ? b.status : 'draft') as BookStatus,
      isFeatured: b.isFeatured,
      isBestseller: b.isBestseller,
      isTrending: b.isTrending,
      isEditorsChoice: b.isEditorsChoice,
      ratingAvg: b.ratingCount > 0 ? Number((b.ratingAvg / 10).toFixed(1)) : 0,
      ratingCount: b.ratingCount,
      salesCount: b.salesCount,
      downloadsCount: b.downloadsCount,
      viewsCount: b.viewsCount,
      hasFile: Boolean(file),
      fileAvailable: file ? availableFileKeys.has(file.storageKey) : false,
      fileOriginalName: file ? file.originalFilename : null,
      fileFormat: file ? (file.format === 'epub' ? 'epub' : 'pdf') : null,
      fileSizeBytes: file ? file.sizeBytes : null,
      previewEnabled: b.previewEnabled,
      previewPageLimit: b.previewPageLimit,
      effectivePreviewLimit: b.previewEnabled === false ? 0 : typeof b.previewPageLimit === 'number' ? b.previewPageLimit : 2,
      previewStartPage: b.previewStartPage,
      previewWatermark: b.previewWatermark,
      offlineAllowed: b.offlineAllowed,
      offlineAccessDays: b.offlineAccessDays,
      scheduledPublishAt: b.scheduledPublishAt ? b.scheduledPublishAt.toISOString() : null,
      scheduledTimezone: b.scheduledTimezone,
      membershipIncluded: b.membershipIncluded,
      giftEnabled: b.giftEnabled,
      owned,
      wishlisted: wishSet.has(b.id),
      canRead: hasAccess && canReadByPolicy(policy) && Boolean(file),
      canDownload: hasAccess && canDownloadByPolicy(policy) && Boolean(file),
      createdAt: b.createdAt.toISOString(),
      updatedAt: b.updatedAt.toISOString(),
    };
  });
}

async function hydrateOrders(orderRows: Array<typeof bookOrders.$inferSelect>): Promise<BookOrderRecord[]> {
  if (orderRows.length === 0) return [];
  const orderIds = orderRows.map((o) => o.id);
  const userIds = Array.from(new Set(orderRows.map((o) => o.userId)));

  const [itemRows, userRows] = await Promise.all([
    db.select().from(bookOrderItems).where(inArray(bookOrderItems.orderId, orderIds)),
    db
      .select({ id: users.id, email: users.email, displayName: users.displayName })
      .from(users)
      .where(inArray(users.id, userIds)),
  ]);

  const bookIds = Array.from(new Set(itemRows.map((i) => i.bookId)));
  const coverRows = bookIds.length
    ? await db.select({ id: books.id, coverUrl: books.coverUrl }).from(books).where(inArray(books.id, bookIds))
    : [];

  const userMap = new Map(userRows.map((u) => [u.id, u]));
  const coverMap = new Map(coverRows.map((c) => [c.id, c.coverUrl]));
  const itemsByOrder = new Map<string, typeof itemRows>();
  for (const it of itemRows) {
    const arr = itemsByOrder.get(it.orderId) || [];
    arr.push(it);
    itemsByOrder.set(it.orderId, arr);
  }

  return orderRows.map((o) => {
    const u = userMap.get(o.userId);
    const items = (itemsByOrder.get(o.id) || []).map((it) => ({
      bookId: it.bookId,
      titleSnapshot: it.titleSnapshot,
      unitPriceBdt: it.unitPriceBdt,
      discountBdt: it.discountBdt,
      finalPriceBdt: it.finalPriceBdt,
      coverUrl: coverMap.get(it.bookId) || null,
    }));
    return {
      id: o.id,
      orderRef: o.orderRef,
      userId: o.userId,
      userEmail: u?.email,
      userName: u?.displayName || undefined,
      subtotalBdt: o.subtotalBdt,
      discountBdt: o.discountBdt,
      totalBdt: o.totalBdt,
      couponCode: o.couponCode,
      currency: o.currency,
      paymentMethod: o.paymentMethod as BookPaymentMethod,
      paymentStatus: o.paymentStatus as BookOrderStatus,
      transactionId: o.transactionId,
      senderNumber: o.senderNumber,
      gatewayRef: o.gatewayRef,
      adminNote: o.adminNote,
      paidAt: o.paidAt ? o.paidAt.toISOString() : null,
      refundedAt: o.refundedAt ? o.refundedAt.toISOString() : null,
      items,
      createdAt: o.createdAt.toISOString(),
    };
  });
}

async function resolveUniqueSlug(baseText: string, table: 'books' | 'categories' | 'authors' | 'publishers', excludeId?: string): Promise<string> {
  const base = slugifyBookText(baseText);
  let candidate = base;
  for (let i = 0; i < 20; i += 1) {
    const exists =
      table === 'books'
        ? await db.select({ id: books.id }).from(books).where(eq(books.slug, candidate)).limit(1)
        : table === 'categories'
          ? await db.select({ id: bookCategories.id }).from(bookCategories).where(eq(bookCategories.slug, candidate)).limit(1)
          : table === 'authors'
            ? await db.select({ id: bookAuthors.id }).from(bookAuthors).where(eq(bookAuthors.slug, candidate)).limit(1)
            : await db.select({ id: bookPublishers.id }).from(bookPublishers).where(eq(bookPublishers.slug, candidate)).limit(1);
    if (exists.length === 0 || (excludeId && exists[0].id === excludeId)) return candidate;
    candidate = `${base}-${crypto.randomBytes(2).toString('hex')}`;
  }
  return `${base}-${Date.now()}`;
}

export function createBooksRouter(
  checkRateLimit: (key: string, maxRequests?: number, windowMs?: number) => boolean
) {
  ensureBookStorageDirs();
  const router = express.Router();

  // ========================================================================
  // PUBLIC / STOREFRONT ENDPOINTS
  // ========================================================================

  router.get('/books/media/covers/:key', async (req: Request, res: Response) => {
    try {
      const key = String(req.params.key || '');
      const asset = await ensureBookAssetLocal('cover', key);
      if (!asset.exists) {
        res.status(404).end();
        return;
      }
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.sendFile(asset.fullPath);
    } catch {
      res.status(400).json({ error: 'Invalid cover path.' });
    }
  });

  router.get('/books/settings', async (_req: Request, res: Response) => {
    try {
      const [row] = await db.select().from(bookStoreSettings).where(eq(bookStoreSettings.id, 'default')).limit(1);
      res.json({
        settings: row
          ? {
              storeName: row.storeName,
              tagline: row.tagline,
              supportEmail: row.supportEmail,
              supportPhone: row.supportPhone,
              watermarkEnabled: row.watermarkEnabled,
              allowGuestPreview: row.allowGuestPreview,
              globalPreviewPageLimit: row.globalPreviewPageLimit ?? 2,
              recommendationsEnabled: row.recommendationsEnabled ?? true,
              priceDropAlertsEnabled: row.priceDropAlertsEnabled ?? true,
              emailAlertsEnabled: row.emailAlertsEnabled ?? false,
              readingGoalsEnabled: row.readingGoalsEnabled ?? true,
              offlineReadingEnabled: row.offlineReadingEnabled ?? true,
              manualPaymentsOnly: row.manualPaymentsOnly ?? true,
              manualPaymentGuide: row.manualPaymentGuide || '',
              refundPolicyText: row.refundPolicyText || '',
            }
          : {
              storeName: 'FAIZA BOOKS',
              tagline: 'Curated Digital Bookstore for Bangladesh',
              supportEmail: '',
              supportPhone: '',
              watermarkEnabled: true,
              allowGuestPreview: true,
              globalPreviewPageLimit: 2,
              recommendationsEnabled: true,
              priceDropAlertsEnabled: true,
              emailAlertsEnabled: false,
              readingGoalsEnabled: true,
              offlineReadingEnabled: true,
              manualPaymentsOnly: true,
              manualPaymentGuide: '',
              refundPolicyText: '',
            },
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load store settings.' });
    }
  });

  // SINGLE SOURCE OF TRUTH: Read active payment accounts directly from the central
  // AI Plan `payment_methods` table (managed in Admin -> Payments).
  router.get('/books/payment-methods', async (_req: Request, res: Response) => {
    try {
      const [centralRows, stripeKey] = await Promise.all([
        getPaymentMethods(false),
        resolveUnifiedProviderKey('STRIPE', 'STRIPE_SECRET_KEY').catch(() => null),
      ]);
      const primaryMfs = centralRows.find((r) => r.code.toUpperCase() === 'BKASH') || centralRows[0] || null;
      const methods = centralRows.length > 0
        ? [
            {
              gateway: 'manual' as BookGatewayId,
              isEnabled: true,
              mode: 'production' as const,
              displayLabel: primaryMfs?.label || 'Manual Send Money',
              merchantNumber: primaryMfs?.accountValue || '',
              instructions: primaryMfs?.instructions || '',
              credentialsConfigured: Boolean(primaryMfs?.accountValue?.trim()),
            },
          ]
        : [];

      res.json({
        source: 'central_payment_methods',
        centralMethods: centralRows,
        stripeEnabled: Boolean(stripeKey),
        methods,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load payment methods.' });
    }
  });

  router.get('/books/categories', async (_req: Request, res: Response) => {
    try {
      const [cats, counts] = await Promise.all([
        db
          .select()
          .from(bookCategories)
          .where(eq(bookCategories.isActive, true))
          .orderBy(bookCategories.sortOrder, bookCategories.name),
        db
          .select({
            categoryId: books.categoryId,
            cnt: sql<number>`count(*)::int`,
          })
          .from(books)
          .where(eq(books.status, 'published'))
          .groupBy(books.categoryId),
      ]);
      const cntMap = new Map(counts.map((c) => [c.categoryId, Number(c.cnt)]));
      res.json({
        categories: cats.map((c) => ({
          id: c.id,
          name: c.name,
          slug: c.slug,
          description: c.description,
          imageUrl: c.imageUrl,
          parentId: c.parentId,
          sortOrder: c.sortOrder,
          isActive: c.isActive,
          bookCount: cntMap.get(c.id) || 0,
        })),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load categories.' });
    }
  });

  router.get('/books/authors', async (_req: Request, res: Response) => {
    try {
      const rows = await db.select().from(bookAuthors).orderBy(bookAuthors.name);
      res.json({ authors: rows });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load authors.' });
    }
  });

  router.get('/books/publishers', async (_req: Request, res: Response) => {
    try {
      const rows = await db.select().from(bookPublishers).orderBy(bookPublishers.name);
      res.json({ publishers: rows });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load publishers.' });
    }
  });

  router.get('/books/catalog', async (req: Request, res: Response) => {
    try {
      const userId = await resolveOptionalUserId(req);
      const q = String(req.query.q || '').trim().slice(0, 120);
      const categorySlug = String(req.query.category || '').trim();
      const collection = String(req.query.collection || 'all').trim();
      const language = String(req.query.language || '').trim();
      const sort = String(req.query.sort || 'newest').trim();
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(48, Math.max(1, Number(req.query.limit) || 24));

      const conditions = [eq(books.status, 'published')];

      if (categorySlug && categorySlug !== 'all') {
        if (UUID_RE.test(categorySlug)) {
          conditions.push(eq(books.categoryId, categorySlug));
        } else {
          const [cat] = await db
            .select({ id: bookCategories.id })
            .from(bookCategories)
            .where(eq(bookCategories.slug, categorySlug))
            .limit(1);
          if (!cat) {
            res.json({ books: [], total: 0, page, limit });
            return;
          }
          conditions.push(eq(books.categoryId, cat.id));
        }
      }

      if (language && language !== 'all') {
        conditions.push(eq(books.language, language));
      }

      if (q) {
        const pattern = `%${q}%`;
        const matchingAuthors = await db
          .select({ id: bookAuthors.id })
          .from(bookAuthors)
          .where(ilike(bookAuthors.name, pattern));
        const aIds = matchingAuthors.map((a) => a.id);
        const searchConds = [ilike(books.title, pattern), ilike(books.subtitle, pattern), ilike(books.description, pattern)];
        if (aIds.length > 0) searchConds.push(inArray(books.authorId, aIds));
        conditions.push(or(...searchConds)!);
      }

      if (collection === 'featured') conditions.push(eq(books.isFeatured, true));
      else if (collection === 'bestseller') conditions.push(eq(books.isBestseller, true));
      else if (collection === 'trending') conditions.push(eq(books.isTrending, true));
      else if (collection === 'editors' || collection === 'editors_choice') {
        conditions.push(eq(books.isEditorsChoice, true));
      }
      else if (collection === 'free') conditions.push(eq(books.isFree, true));
      else if (collection === 'premium') conditions.push(eq(books.isFree, false));
      else if (collection === 'discounted') {
        conditions.push(sql`${books.isFree} = false AND (${books.sellingPriceBdt} < ${books.originalPriceBdt} OR ${books.salePriceBdt} IS NOT NULL)`);
      }

      const whereClause = and(...conditions);

      const orderByExpr =
        sort === 'popular' || collection === 'popular'
          ? desc(books.salesCount)
          : sort === 'price_asc'
            ? sql`${books.sellingPriceBdt} ASC`
            : sort === 'price_desc'
              ? desc(books.sellingPriceBdt)
              : sort === 'rating'
                ? desc(books.ratingAvg)
                : desc(books.createdAt);

      const [totalRow, rawRows] = await Promise.all([
        db.select({ count: sql<number>`count(*)::int` }).from(books).where(whereClause),
        db
          .select()
          .from(books)
          .where(whereClause)
          .orderBy(orderByExpr)
          .limit(limit)
          .offset((page - 1) * limit),
      ]);

      const hydrated = await hydrateBooks(rawRows, userId);
      res.json({
        books: hydrated,
        total: Number(totalRow[0]?.count || 0),
        page,
        limit,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load bookstore catalog.' });
    }
  });

  // ========================================================================
  // USER LIBRARY, WISHLIST & ORDERS (AUTH REQUIRED — placed before :idOrSlug)
  // ========================================================================

  router.get('/books/user/library', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const [entRows, libRows, progRows] = await Promise.all([
        db
          .select()
          .from(userBookEntitlements)
          .where(and(eq(userBookEntitlements.userId, userId), eq(userBookEntitlements.isRevoked, false))),
        db.select().from(userBookLibrary).where(eq(userBookLibrary.userId, userId)),
        db.select().from(bookReadingProgress).where(eq(bookReadingProgress.userId, userId)),
      ]);

      if (entRows.length === 0) {
        res.json({ entries: [] });
        return;
      }

      const bookIds = entRows.map((e) => e.bookId);
      const bookRows = await db.select().from(books).where(inArray(books.id, bookIds));
      const hydratedBooks = await hydrateBooks(bookRows, userId);
      const bookMap = new Map(hydratedBooks.map((b) => [b.id, b]));
      const libMap = new Map(libRows.map((l) => [l.bookId, l]));
      const progMap = new Map(progRows.map((p) => [p.bookId, p]));

      const entries = entRows
        .map((e) => {
          const book = bookMap.get(e.bookId);
          if (!book) return null;
          const lib = libMap.get(e.bookId);
          const prog = progMap.get(e.bookId);
          const expired = Boolean(e.expiresAt && Date.now() >= e.expiresAt.getTime());
          return {
            book: {
              ...book,
              owned: !expired,
              canRead: !expired && book.canRead,
              canDownload: !expired && book.canDownload,
            },
            source: e.source as 'purchase' | 'free_claim' | 'admin_grant',
            grantedAt: e.grantedAt.toISOString(),
            expiresAt: e.expiresAt ? e.expiresAt.toISOString() : null,
            isExpired: expired,
            isFavorite: Boolean(lib?.isFavorite),
            lastOpenedAt: lib?.lastOpenedAt ? lib.lastOpenedAt.toISOString() : null,
            downloadedAt: lib?.downloadedAt ? lib.downloadedAt.toISOString() : null,
            currentPage: prog?.currentPage || 1,
            totalPages: prog?.totalPages || book.pageCount || 0,
            progressPercent: prog?.progressPercent || 0,
            bookmarks: Array.isArray(prog?.bookmarksJson) ? (prog!.bookmarksJson as number[]) : [],
            readerTheme: (prog?.readerTheme === 'light' || prog?.readerTheme === 'sepia'
              ? prog.readerTheme
              : 'dark') as 'light' | 'dark' | 'sepia',
          };
        })
        .filter(Boolean);

      res.json({ entries });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load digital library.' });
    }
  });

  router.patch('/books/user/library/:bookId', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const bookId = String(req.params.bookId || '');
      if (!UUID_RE.test(bookId)) return res.status(400).json({ error: 'Invalid book ID.' });
      const isFavorite = Boolean(req.body?.isFavorite);
      await db
        .insert(userBookLibrary)
        .values({ userId, bookId, isFavorite })
        .onConflictDoUpdate({
          target: [userBookLibrary.userId, userBookLibrary.bookId],
          set: { isFavorite },
        });
      res.json({ ok: true, isFavorite });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update library item.' });
    }
  });

  router.get('/books/user/wishlist', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const wishRows = await db.select().from(bookWishlists).where(eq(bookWishlists.userId, userId));
      if (wishRows.length === 0) return res.json({ books: [] });
      const bookRows = await db
        .select()
        .from(books)
        .where(and(inArray(books.id, wishRows.map((w) => w.bookId)), eq(books.status, 'published')));
      res.json({ books: await hydrateBooks(bookRows, userId) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load wishlist.' });
    }
  });

  router.get('/books/orders/mine', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const rows = await db
        .select()
        .from(bookOrders)
        .where(eq(bookOrders.userId, userId))
        .orderBy(desc(bookOrders.createdAt))
        .limit(100);
      res.json({ orders: await hydrateOrders(rows) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load orders.' });
    }
  });

  router.post('/books/coupons/validate', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const code = String(req.body?.code || '').trim().toUpperCase();
      const subtotalBdt = Math.max(0, Math.round(Number(req.body?.subtotalBdt) || 0));
      if (!code) return res.status(400).json({ error: 'Enter a coupon code.' });
      const [coupon] = await db.select().from(bookCoupons).where(eq(bookCoupons.code, code)).limit(1);
      if (!coupon) return res.status(404).json({ error: 'Coupon code not found.' });
      const check = computeCouponDiscount(subtotalBdt, {
        discountType: coupon.discountType === 'fixed' ? 'fixed' : 'percent',
        discountValue: coupon.discountValue,
        minOrderBdt: coupon.minOrderBdt,
        maxDiscountBdt: coupon.maxDiscountBdt,
        usageLimit: coupon.usageLimit,
        usedCount: coupon.usedCount,
        expiresAt: coupon.expiresAt,
        isActive: coupon.isActive,
      });
      if (!check.valid) return res.status(400).json({ error: check.reason || 'Coupon cannot be applied.' });
      res.json({
        valid: true,
        code: coupon.code,
        discountBdt: check.discountBdt,
        finalTotalBdt: Math.max(0, subtotalBdt - check.discountBdt),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to validate coupon.' });
    }
  });

  // ========================================================================
  // CREATE ORDER & REAL PAYMENT INITIATION
  // ========================================================================

  router.post('/books/orders', requireAuth, async (req: AuthRequest, res: Response) => {
    const userId = req.dbUser!.id;
    if (!checkRateLimit(`books:order:${userId}`, 15, 10 * 60_000)) {
      return res.status(429).json({ error: 'Too many checkout requests. Please wait a few minutes.' });
    }

    try {
      const bookId = String(req.body?.bookId || '').trim();
      const requestedMethod = String(req.body?.paymentMethod || '').trim().toLowerCase() as BookPaymentMethod;
      const couponCodeRaw = String(req.body?.couponCode || '').trim().toUpperCase();
      const senderNumber = String(req.body?.senderNumber || '').trim().slice(0, 32);
      const transactionId = String(req.body?.transactionId || '').trim().slice(0, 80);
      const idempotencyKeyRaw = String(req.body?.idempotencyKey || req.headers['idempotency-key'] || '').trim().slice(0, 96);

      if (!UUID_RE.test(bookId)) {
        return res.status(400).json({ error: 'Valid book ID is required.' });
      }

      if (idempotencyKeyRaw) {
        const [dup] = await db
          .select()
          .from(bookOrders)
          .where(and(eq(bookOrders.idempotencyKey, idempotencyKeyRaw), eq(bookOrders.userId, userId)))
          .limit(1);
        if (dup) {
          const [hydrated] = await hydrateOrders([dup]);
          return res.json({ order: hydrated, duplicate: true });
        }
      }

      const [bookRow] = await db
        .select()
        .from(books)
        .where(and(eq(books.id, bookId), eq(books.status, 'published')))
        .limit(1);
      if (!bookRow) return res.status(404).json({ error: 'Book not found or unavailable.' });

      // Prevent duplicate purchase for permanently owned books
      const [existingEnt] = await db
        .select()
        .from(userBookEntitlements)
        .where(and(eq(userBookEntitlements.userId, userId), eq(userBookEntitlements.bookId, bookId)))
        .limit(1);
      if (isEntitlementActive(existingEnt) && !existingEnt.expiresAt) {
        return res.status(409).json({
          error: 'You already own permanent access to this book in My Digital Library.',
          alreadyOwned: true,
        });
      }

      // Server-authoritative price calculation INCLUDING active Flash Sales / Daily Deals
      const nowDate = new Date();
      const activeCamps = await db
        .select()
        .from(bookFlashSaleCampaigns)
        .where(and(eq(bookFlashSaleCampaigns.isActive, true), sql`${bookFlashSaleCampaigns.startsAt} <= ${nowDate}`, sql`${bookFlashSaleCampaigns.endsAt} >= ${nowDate}`));
      const saleMatches: ActiveFlashSaleMatch[] = [];
      if (activeCamps.length > 0) {
        const cMap = new Map(activeCamps.map((c) => [c.id, c]));
        const items = await db
          .select()
          .from(bookFlashSaleItems)
          .where(and(eq(bookFlashSaleItems.bookId, bookRow.id), inArray(bookFlashSaleItems.campaignId, activeCamps.map((c) => c.id))));
        for (const it of items) {
          const c = cMap.get(it.campaignId);
          if (!c) continue;
          if (it.stockLimit && it.stockLimit > 0 && it.soldCount >= it.stockLimit) {
            continue;
          }
          if (c.maxPurchasesPerUser && c.maxPurchasesPerUser > 0) {
            const [{ cnt }] = await db
              .select({ cnt: sql<number>`COUNT(*)::int` })
              .from(bookOrderItems)
              .innerJoin(bookOrders, eq(bookOrders.id, bookOrderItems.orderId))
              .where(
                and(
                  eq(bookOrders.userId, userId),
                  eq(bookOrderItems.bookId, bookRow.id),
                  inArray(bookOrders.paymentStatus, ['pending', 'paid']),
                  sql`${bookOrders.createdAt} >= ${c.startsAt}`,
                  sql`${bookOrders.createdAt} <= ${c.endsAt}`
                )
              );
            if (cnt >= c.maxPurchasesPerUser) continue;
          }
          saleMatches.push({
            campaignId: c.id,
            campaignTitle: c.title,
            campaignType: c.campaignType === 'daily_deal' ? 'daily_deal' : 'flash_sale',
            endsAt: c.endsAt,
            priority: c.priority,
            discountPercent: it.discountPercent,
            fixedPriceBdt: it.fixedPriceBdt,
          });
        }
      }

      const effective = computeEffectivePriceWithSales(
        {
          isFree: bookRow.isFree,
          originalPriceBdt: bookRow.originalPriceBdt,
          sellingPriceBdt: bookRow.sellingPriceBdt,
          salePriceBdt: bookRow.salePriceBdt,
          saleStartsAt: bookRow.saleStartsAt,
          saleEndsAt: bookRow.saleEndsAt,
        },
        saleMatches
      );

      const subtotalBdt = effective.effectivePriceBdt;
      let discountBdt = 0;
      let appliedCouponCode: string | null = null;

      if (couponCodeRaw && subtotalBdt > 0) {
        const [coupon] = await db.select().from(bookCoupons).where(eq(bookCoupons.code, couponCodeRaw)).limit(1);
        if (!coupon) return res.status(400).json({ error: 'Coupon code not found.' });
        const check = computeCouponDiscount(subtotalBdt, {
          discountType: coupon.discountType === 'fixed' ? 'fixed' : 'percent',
          discountValue: coupon.discountValue,
          minOrderBdt: coupon.minOrderBdt,
          maxDiscountBdt: coupon.maxDiscountBdt,
          usageLimit: coupon.usageLimit,
          usedCount: coupon.usedCount,
          expiresAt: coupon.expiresAt,
          isActive: coupon.isActive,
        });
        if (!check.valid) return res.status(400).json({ error: check.reason || 'Coupon invalid.' });
        discountBdt = check.discountBdt;
        appliedCouponCode = coupon.code;
      }

      const totalBdt = Math.max(0, subtotalBdt - discountBdt);

      // Free book or 100% coupon order: grant instantly on server
      if (totalBdt === 0) {
        const orderRef = genOrderRef();
        const created = await db.transaction(async (tx) => {
          const [ord] = await tx
            .insert(bookOrders)
            .values({
              orderRef,
              userId,
              subtotalBdt,
              discountBdt,
              totalBdt: 0,
              couponCode: appliedCouponCode,
              currency: 'BDT',
              paymentMethod: 'free',
              paymentStatus: 'pending',
              idempotencyKey: idempotencyKeyRaw || null,
            })
            .returning();
          await tx.insert(bookOrderItems).values({
            orderId: ord.id,
            bookId: bookRow.id,
            titleSnapshot: bookRow.title,
            unitPriceBdt: effective.originalPriceBdt,
            discountBdt: Math.max(0, effective.originalPriceBdt - totalBdt),
            finalPriceBdt: 0,
          });
          await tx.insert(bookPayments).values({
            orderId: ord.id,
            userId,
            gateway: 'free',
            mode: 'production',
            amountBdt: 0,
            currency: 'BDT',
            status: 'pending',
            verifiedOnServer: true,
          });
          return ord;
        });

        const finalized = await finalizeOrderPaidAndGrantAccess({
          orderId: created.id,
          verifiedOnServer: true,
        });
        const [hydrated] = await hydrateOrders([finalized.order || created]);
        return res.status(201).json({ order: hydrated, unlockedImmediately: true });
      }

      // Paid order validation using SINGLE CENTRAL `payment_methods` table (AI Plan source of truth)
      const centralMethods = await getPaymentMethods(false);
      const rawMethodUpper = String(requestedMethod || '').trim().toUpperCase();
      const normalizedCode = normalizeCentralMethodCode(rawMethodUpper);
      const matchedCentral = centralMethods.find((m) => m.code.toUpperCase() === normalizedCode);
      const isLegacyManual =
        rawMethodUpper === 'MANUAL' ||
        rawMethodUpper === 'MANUAL_BKASH' ||
        rawMethodUpper === 'MANUAL_NAGAD' ||
        rawMethodUpper === 'MANUAL_ROCKET' ||
        rawMethodUpper === 'MANUAL_BANK' ||
        rawMethodUpper === 'BANK';
      const isStripeRequested = normalizedCode === 'STRIPE';
      const isManual = !isStripeRequested;

      const [storeSettingsRow] = await db
        .select({ manualPaymentsOnly: bookStoreSettings.manualPaymentsOnly })
        .from(bookStoreSettings)
        .where(eq(bookStoreSettings.id, 'default'))
        .limit(1);

      if (isStripeRequested) {
        if (storeSettingsRow?.manualPaymentsOnly !== false) {
          return res.status(400).json({
            error: 'This bookstore currently accepts Manual Send Money payments only (approved by admin). Please choose a manual payment method.',
          });
        }
        const stripeSecretKey = await resolveUnifiedProviderKey('STRIPE', 'STRIPE_SECRET_KEY').catch(() => null);
        if (!stripeSecretKey) {
          return res.status(400).json({
            error: 'Card / Stripe checkout is not configured yet. Please select a manual payment method.',
          });
        }

        const orderRef = genOrderRef();
        const createdStripeOrd = await db.transaction(async (tx) => {
          const [ord] = await tx
            .insert(bookOrders)
            .values({
              orderRef,
              userId,
              orderType: 'book',
              subtotalBdt,
              discountBdt,
              totalBdt,
              couponCode: appliedCouponCode,
              currency: 'BDT',
              paymentMethod: 'STRIPE',
              paymentChannelLabel: 'Card / Stripe',
              paymentStatus: 'processing',
              idempotencyKey: idempotencyKeyRaw || null,
            })
            .returning();
          await tx.insert(bookOrderItems).values({
            orderId: ord.id,
            bookId: bookRow.id,
            titleSnapshot: bookRow.title,
            unitPriceBdt: effective.originalPriceBdt,
            discountBdt: Math.max(0, effective.originalPriceBdt - totalBdt),
            finalPriceBdt: totalBdt,
          });
          await tx.insert(bookPayments).values({
            orderId: ord.id,
            userId,
            gateway: 'STRIPE',
            mode: 'production',
            amountBdt: totalBdt,
            currency: 'BDT',
            status: 'processing',
            verifiedOnServer: false,
          });
          return ord;
        });

        const appUrl = getAppBaseUrl(req);
        const stripeParams = new URLSearchParams({
          mode: 'payment',
          success_url: `${appUrl}/?page=books-library&payment_verify={CHECKOUT_SESSION_ID}`,
          cancel_url: `${appUrl}/?page=books&order=${encodeURIComponent(orderRef)}&status=cancel`,
          'line_items[0][price_data][currency]': 'bdt',
          'line_items[0][price_data][unit_amount]': String(Math.max(100, totalBdt * 100)),
          'line_items[0][price_data][product_data][name]': `FAIZA BOOKS: ${bookRow.title}`.slice(0, 120),
          'line_items[0][quantity]': '1',
          client_reference_id: orderRef,
          customer_email: req.dbUser!.email,
        });

        const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${stripeSecretKey}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: stripeParams.toString(),
        });
        const stripeData = (await stripeRes.json()) as { id?: string; url?: string; error?: { message?: string } };
        if (!stripeRes.ok || !stripeData.id) {
          await rejectOrRefundBookOrderTx({
            orderId: createdStripeOrd.id,
            action: 'fail',
            adminNote: stripeData.error?.message || 'Stripe checkout initialization failed',
          });
          return res.status(502).json({
            error: stripeData.error?.message || 'Unable to initialize Stripe payment session.',
          });
        }

        await recordCentralPaymentForBookOrder({
          userId,
          orderId: createdStripeOrd.id,
          orderRef,
          productType: 'BOOK',
          productId: bookRow.id,
          productTitle: bookRow.title,
          amountBdt: totalBdt,
          currency: 'BDT',
          paymentMethod: 'STRIPE',
          paymentProvider: 'STRIPE',
          gatewayTransactionId: stripeData.id,
          paymentStatus: 'PENDING',
        });

        const [hydrated] = await hydrateOrders([createdStripeOrd]);
        return res.status(201).json({
          order: hydrated,
          redirectUrl: stripeData.url,
          checkoutUrl: stripeData.url,
          message: 'Stripe checkout initialized. Your book unlocks automatically after payment verification.',
        });
      }

      if (!matchedCentral && !isLegacyManual) {
        return res.status(400).json({
          error: `Payment method "${requestedMethod || normalizedCode}" is not enabled in Central Admin → Payments.`,
        });
      }

      const methodCode = matchedCentral ? matchedCentral.code.toUpperCase() : normalizedCode;
      const channelLabel = matchedCentral ? matchedCentral.label : normalizedCode;

      if (isManual) {
        if (senderNumber && senderNumber.length > 0 && senderNumber.length < 6) {
          return res.status(400).json({ error: 'Please enter a valid sender number or wallet reference.' });
        }
        if (!transactionId || transactionId.length < 5) {
          return res.status(400).json({ error: 'Please enter a valid payment Transaction ID (TrxID / TxHash).' });
        }
      }

      const orderRef = genOrderRef();
      const txCreate = await db.transaction(async (tx) => {
        if (isManual && transactionId) {
          await acquireTransactionIdLock(tx, transactionId);
          if (await checkGlobalDuplicateTransactionId(transactionId, tx)) {
            return { kind: 'duplicate' as const };
          }
        }
        const [ord] = await tx
          .insert(bookOrders)
          .values({
            orderRef,
            userId,
            orderType: 'book',
            subtotalBdt,
            discountBdt,
            totalBdt,
            couponCode: appliedCouponCode,
            currency: 'BDT',
            paymentMethod: methodCode,
            paymentChannelLabel: channelLabel,
            paymentStatus: 'pending',
            transactionId: transactionId || null,
            senderNumber: senderNumber || null,
            idempotencyKey: idempotencyKeyRaw || null,
          })
          .returning();

        await tx.insert(bookOrderItems).values({
          orderId: ord.id,
          bookId: bookRow.id,
          titleSnapshot: bookRow.title,
          unitPriceBdt: effective.originalPriceBdt,
          discountBdt: Math.max(0, effective.originalPriceBdt - totalBdt),
          finalPriceBdt: totalBdt,
        });

        await tx.insert(bookPayments).values({
          orderId: ord.id,
          userId,
          gateway: methodCode,
          mode: 'manual',
          amountBdt: totalBdt,
          currency: 'BDT',
          transactionId: transactionId || null,
          status: 'pending',
          verifiedOnServer: false,
        });

        return { kind: 'created' as const, ord };
      });
      if (txCreate.kind === 'duplicate') {
        return res.status(409).json({
          error: 'This Transaction ID has already been submitted. Please verify your TrxID.',
        });
      }
      const created = txCreate.ord;

      // Record into the SINGLE CENTRAL `payments` table so AI Plan Admin Payments approves/tracks everything in one place
      await recordCentralPaymentForBookOrder({
        userId,
        orderId: created.id,
        orderRef,
        productType: 'BOOK',
        productId: bookRow.id,
        productTitle: bookRow.title,
        amountBdt: totalBdt,
        currency: 'BDT',
        paymentMethod: methodCode,
        paymentProvider: 'FAIZA_DIRECT_VERIFIED',
        gatewayTransactionId: transactionId || null,
        senderNumber: senderNumber || null,
        paymentStatus: 'PENDING',
      });

      const [hydrated] = await hydrateOrders([created]);
      return res.status(201).json({
        order: hydrated,
        unlockedImmediately: false,
        message: `Order ${orderRef} submitted for server verification. Once approved in Admin → Payments, "${bookRow.title}" unlocks automatically in My Digital Library.`,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to create order.' });
    }
  });

  // SSLCommerz Server-to-Server Callback / IPN (never trusts redirect params alone)
  const handleSslCommerzVerify = async (req: Request, res: Response, isIpn: boolean) => {
    try {
      const payload = { ...(req.query || {}), ...(req.body || {}) } as Record<string, unknown>;
      const outcome = String(payload.outcome || '').toLowerCase();
      const tranId = String(payload.tran_id || '').trim();
      const valId = String(payload.val_id || '').trim();

      if (!tranId) {
        res.status(400).send('Missing tran_id');
        return;
      }

      const [ord] = await db.select().from(bookOrders).where(eq(bookOrders.orderRef, tranId)).limit(1);
      if (!ord) {
        res.status(404).send('Order not found');
        return;
      }

      if (outcome === 'fail' || outcome === 'cancel') {
        if (ord.paymentStatus !== 'paid') {
          await rejectOrRefundBookOrderTx({
            orderId: ord.id,
            action: outcome === 'cancel' ? 'cancel' : 'fail',
            adminNote: `SSLCommerz callback reported ${outcome}`,
          });
        }
        if (isIpn) return res.json({ ok: true, status: outcome });
        return res.redirect(`/?page=books&order=${encodeURIComponent(ord.orderRef)}&status=${outcome}`);
      }

      if (!valId) {
        if (isIpn) return res.status(400).json({ ok: false, error: 'Missing val_id' });
        return res.redirect(`/?page=books&order=${encodeURIComponent(ord.orderRef)}&status=failed`);
      }

      const [gwRow] = await db
        .select()
        .from(bookGatewaySettings)
        .where(eq(bookGatewaySettings.gateway, 'sslcommerz'))
        .limit(1);
      const creds = parseGatewayCredentials('sslcommerz', gwRow?.encryptedCredentials);
      const mode = gwRow?.mode === 'production' ? 'production' : 'sandbox';

      const verification = await verifySslCommerzPayment({
        mode,
        creds,
        valId,
        expectedOrderRef: ord.orderRef,
        expectedAmountBdt: ord.totalBdt,
      });

      if (!verification.verified) {
        if (ord.paymentStatus !== 'paid') {
          await rejectOrRefundBookOrderTx({
            orderId: ord.id,
            action: 'fail',
            adminNote: verification.reason || 'Server validation failed',
          });
        }
        if (isIpn) return res.status(400).json({ ok: false, reason: verification.reason });
        return res.redirect(`/?page=books&order=${encodeURIComponent(ord.orderRef)}&status=failed`);
      }

      await finalizeOrderPaidAndGrantAccess({
        orderId: ord.id,
        transactionId: verification.transactionId,
        gatewayPaymentId: valId,
        gatewayPayload: verification.raw,
        verifiedOnServer: true,
      });

      if (isIpn) return res.json({ ok: true, status: 'paid' });
      return res.redirect(`/?page=books-library&order=${encodeURIComponent(ord.orderRef)}&status=paid`);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Callback verification failed.' });
    }
  };

  router.post('/books/payments/sslcommerz/callback', (req, res) => void handleSslCommerzVerify(req, res, false));
  router.get('/books/payments/sslcommerz/callback', (req, res) => void handleSslCommerzVerify(req, res, false));
  router.post('/books/payments/sslcommerz/ipn', (req, res) => void handleSslCommerzVerify(req, res, true));

  // bKash Tokenized Checkout Server Callback
  router.get('/books/payments/bkash/callback', async (req: Request, res: Response) => {
    try {
      const orderRef = String(req.query.orderRef || '').trim();
      const paymentId = String(req.query.paymentID || '').trim();
      const status = String(req.query.status || '').toLowerCase();

      const [ord] = await db.select().from(bookOrders).where(eq(bookOrders.orderRef, orderRef)).limit(1);
      if (!ord) return res.redirect('/?page=books&status=failed');

      if (status !== 'success' || !paymentId) {
        if (ord.paymentStatus !== 'paid') {
          await rejectOrRefundBookOrderTx({
            orderId: ord.id,
            action: status === 'cancel' ? 'cancel' : 'fail',
            adminNote: `bKash callback reported ${status || 'failed'}`,
          });
        }
        return res.redirect(`/?page=books&order=${encodeURIComponent(ord.orderRef)}&status=${status || 'failed'}`);
      }

      const [gwRow] = await db
        .select()
        .from(bookGatewaySettings)
        .where(eq(bookGatewaySettings.gateway, 'bkash'))
        .limit(1);
      const creds = parseGatewayCredentials('bkash', gwRow?.encryptedCredentials);
      const mode = gwRow?.mode === 'production' ? 'production' : 'sandbox';

      const exec = await executeBkashPayment({
        mode,
        creds,
        paymentId,
        expectedOrderRef: ord.orderRef,
        expectedAmountBdt: ord.totalBdt,
      });

      if (!exec.verified) {
        if (ord.paymentStatus !== 'paid') {
          await rejectOrRefundBookOrderTx({
            orderId: ord.id,
            action: 'fail',
            adminNote: exec.reason || 'bKash verification failed',
          });
        }
        return res.redirect(`/?page=books&order=${encodeURIComponent(ord.orderRef)}&status=failed`);
      }

      await finalizeOrderPaidAndGrantAccess({
        orderId: ord.id,
        transactionId: exec.transactionId,
        gatewayPaymentId: paymentId,
        gatewayPayload: exec.raw,
        verifiedOnServer: true,
      });

      return res.redirect(`/?page=books-library&order=${encodeURIComponent(ord.orderRef)}&status=paid`);
    } catch (err) {
      console.warn('bKash callback error:', err instanceof Error ? err.message : err);
      return res.redirect('/?page=books&status=failed');
    }
  });

  // ========================================================================
  // SECURE SHORT-LIVED TOKEN & PRIVATE PDF STREAMING
  // ========================================================================

  router.post('/books/:id/access-token', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const bookId = String(req.params.id || '');
      const mode = req.body?.mode === 'download' ? 'download' : 'read';
      if (!UUID_RE.test(bookId)) return res.status(400).json({ error: 'Invalid book ID.' });
      if (!checkRateLimit(`books:token:${userId}`, 40, 60_000)) {
        return res.status(429).json({ error: 'Too many access requests. Please wait a moment.' });
      }

      const [bookRow] = await db.select().from(books).where(eq(books.id, bookId)).limit(1);
      if (!bookRow) return res.status(404).json({ error: 'Book not found.' });

      const [ent] = await db
        .select()
        .from(userBookEntitlements)
        .where(and(eq(userBookEntitlements.userId, userId), eq(userBookEntitlements.bookId, bookId)))
        .limit(1);

      const policy = (VALID_ACCESS_POLICIES.has(bookRow.accessPolicy as BookAccessPolicy)
        ? bookRow.accessPolicy
        : 'read_and_download') as BookAccessPolicy;

      const isAdmin = Boolean(req.adminRole);
      const freeBook = bookRow.isFree || bookRow.sellingPriceBdt === 0;
      const entitled = isAdmin || isEntitlementActive(ent) || (freeBook && bookRow.status === 'published');
      if (!entitled) {
        return res.status(403).json({
          error: 'You do not have active access to this book. Purchase it to unlock reading and downloads.',
        });
      }

      if (!isAdmin) {
        if (mode === 'read' && !canReadByPolicy(policy)) {
          return res.status(403).json({ error: 'This book is configured for download only.' });
        }
        if (mode === 'download' && !canDownloadByPolicy(policy)) {
          return res.status(403).json({ error: 'Online reading only — downloads are disabled for this book.' });
        }
      }

      const [fileRow] = await db
        .select()
        .from(bookFiles)
        .where(and(eq(bookFiles.bookId, bookId), eq(bookFiles.isPrimary, true)))
        .limit(1);
      if (!fileRow) {
        return res.status(404).json({
          error: 'Digital book file has not been uploaded yet.',
          code: 'BOOK_FILE_MISSING',
          bookTitle: bookRow.title,
        });
      }

      const asset = await ensureBookAssetLocal('file', fileRow.storageKey);
      if (!asset.exists) {
        return res.status(404).json({
          error: 'The PDF file for this book is missing on server storage. Your purchase is safe — please ask the administrator to re-upload the file.',
          code: 'BOOK_FILE_MISSING',
          bookTitle: bookRow.title,
          filename: fileRow.originalFilename,
        });
      }

      // Ensure free books accessed by user are added to their library automatically
      if (freeBook && !ent) {
        await db
          .insert(userBookEntitlements)
          .values({ userId, bookId, source: 'free_claim', isRevoked: false })
          .onConflictDoNothing();
        await db.insert(userBookLibrary).values({ userId, bookId }).onConflictDoNothing();
      }

      const token = signBookAccessToken(userId, bookId, mode, 600);
      const [settings] = await db
        .select()
        .from(bookStoreSettings)
        .where(eq(bookStoreSettings.id, 'default'))
        .limit(1);

      res.json({
        token,
        streamUrl: `/api/books/stream/${encodeURIComponent(token)}`,
        format: fileRow.format,
        filename: fileRow.originalFilename,
        expiresInSec: 600,
        watermark: settings?.watermarkEnabled
          ? {
              buyerName: req.dbUser?.displayName || req.dbUser?.email || 'FAIZA Reader',
              buyerEmail: req.dbUser?.email || '',
              reference: ent?.orderId ? ent.orderId.slice(0, 8).toUpperCase() : 'LIBRARY',
              date: (ent?.grantedAt || new Date()).toISOString().slice(0, 10),
            }
          : null,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to issue secure book link.' });
    }
  });

  router.get('/books/stream/:token', async (req: Request, res: Response) => {
    try {
      const token = String(req.params.token || '');
      const payload = verifyBookAccessToken(token);
      if (!payload) {
        return res.status(403).json({ error: 'Access link invalid or expired. Please reopen the book.' });
      }
      if (!checkRateLimit(`books:stream:${payload.userId}`, 30, 60_000)) {
        return res.status(429).json({ error: 'Download/read rate limit exceeded. Please try shortly.' });
      }

      const [bookRow] = await db.select().from(books).where(eq(books.id, payload.bookId)).limit(1);
      if (!bookRow) return res.status(404).json({ error: 'Book not found.' });

      const [ent] = await db
        .select()
        .from(userBookEntitlements)
        .where(
          and(
            eq(userBookEntitlements.userId, payload.userId),
            eq(userBookEntitlements.bookId, payload.bookId)
          )
        )
        .limit(1);

      const policy = (VALID_ACCESS_POLICIES.has(bookRow.accessPolicy as BookAccessPolicy)
        ? bookRow.accessPolicy
        : 'read_and_download') as BookAccessPolicy;
      let isVerifiedAdmin = false;
      const freeBook = bookRow.isFree || bookRow.sellingPriceBdt === 0;
      if (!isEntitlementActive(ent) && !(freeBook && bookRow.status === 'published')) {
        // Strictly block revoked/unentitled users; allow verified admin previews only.
        const header = req.headers.authorization;
        if (header && header.startsWith('Bearer ')) {
          try {
            const decoded = await adminAuth.verifyIdToken(header.slice(7).trim());
            const adminEmails = getEffectiveExtraAdminEmailsSync();
            if (decoded.email && adminEmails.includes(decoded.email.toLowerCase())) {
              isVerifiedAdmin = true;
            }
          } catch {
            isVerifiedAdmin = false;
          }
        }
        if (!isVerifiedAdmin) {
          return res.status(403).json({ error: 'Book access revoked or unauthorized.' });
        }
      }
      if (!isVerifiedAdmin) {
        if (payload.mode === 'read' && !canReadByPolicy(policy)) {
          return res.status(403).json({ error: 'This book is configured for download only.' });
        }
        if (payload.mode === 'download' && !canDownloadByPolicy(policy)) {
          return res.status(403).json({ error: 'Online reading only — downloads are disabled for this book.' });
        }
      }

      const [fileRow] = await db
        .select()
        .from(bookFiles)
        .where(and(eq(bookFiles.bookId, payload.bookId), eq(bookFiles.isPrimary, true)))
        .limit(1);
      if (!fileRow) {
        return res.status(404).json({
          error: 'Digital book file is unavailable.',
          code: 'BOOK_FILE_MISSING',
          bookTitle: bookRow.title,
        });
      }

      const asset = await ensureBookAssetLocal('file', fileRow.storageKey);
      if (!asset.exists) {
        return res.status(404).json({
          error: 'Stored book file is missing on server storage. Please contact the administrator to re-upload this PDF.',
          code: 'BOOK_FILE_MISSING',
          bookTitle: bookRow.title,
          filename: fileRow.originalFilename,
        });
      }

      const totalSize = asset.sizeBytes;
      const rangeResult = parseByteRange(
        typeof req.headers.range === 'string' ? req.headers.range : undefined,
        totalSize
      );
      if (rangeResult === 'invalid') {
        res.setHeader('Accept-Ranges', 'bytes');
        res.setHeader('Content-Range', `bytes */${totalSize}`);
        return res.status(416).json({ error: 'Requested byte range is not satisfiable.' });
      }

      const isHead = req.method === 'HEAD';
      const shouldLogAccess = !isHead && (!rangeResult || rangeResult.start === 0);
      if (shouldLogAccess) {
        if (payload.mode === 'download') {
          await db.insert(bookDownloadLogs).values({
            userId: payload.userId,
            bookId: payload.bookId,
            entitlementId: ent?.id || null,
            ipAddress: String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').slice(0, 64),
            watermarked: true,
          });
          await db
            .update(books)
            .set({ downloadsCount: sql`${books.downloadsCount} + 1` })
            .where(eq(books.id, payload.bookId));
          await db
            .update(userBookLibrary)
            .set({ downloadedAt: new Date() })
            .where(and(eq(userBookLibrary.userId, payload.userId), eq(userBookLibrary.bookId, payload.bookId)));
        } else {
          await db
            .update(userBookLibrary)
            .set({ lastOpenedAt: new Date() })
            .where(and(eq(userBookLibrary.userId, payload.userId), eq(userBookLibrary.bookId, payload.bookId)));
        }
      }

      res.setHeader('Content-Type', fileRow.mimeType || 'application/pdf');
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader(
        'Content-Disposition',
        safeContentDisposition(fileRow.originalFilename || `${bookRow.slug}.pdf`, payload.mode === 'read')
      );

      if (rangeResult) {
        const chunkLen = rangeResult.end - rangeResult.start + 1;
        res.status(206);
        res.setHeader('Content-Range', `bytes ${rangeResult.start}-${rangeResult.end}/${totalSize}`);
        res.setHeader('Content-Length', String(chunkLen));
        if (isHead) {
          res.end();
          return;
        }
        const stream = fs.createReadStream(asset.fullPath, {
          start: rangeResult.start,
          end: rangeResult.end,
        });
        req.on('close', () => {
          if (!stream.destroyed) stream.destroy();
        });
        stream.on('error', () => {
          if (!res.headersSent) {
            res.status(500).json({ error: 'Failed to stream secure book file.' });
          } else {
            res.destroy();
          }
        });
        stream.pipe(res);
        return;
      }

      res.status(200);
      res.setHeader('Content-Length', String(totalSize));
      if (isHead) {
        res.end();
        return;
      }
      const stream = fs.createReadStream(asset.fullPath);
      req.on('close', () => {
        if (!stream.destroyed) stream.destroy();
      });
      stream.on('error', () => {
        if (!res.headersSent) {
          res.status(500).json({ error: 'Failed to stream secure book file.' });
        } else {
          res.destroy();
        }
      });
      stream.pipe(res);
    } catch {
      if (!res.headersSent) {
        res.status(500).json({ error: 'Failed to stream secure book file.' });
      } else {
        res.destroy();
      }
    }
  });

  // ========================================================================
  // SINGLE BOOK DETAIL, WISHLIST, REVIEWS, PROGRESS, CLAIM FREE
  // ========================================================================

  router.get('/books/:idOrSlug', async (req: Request, res: Response) => {
    try {
      const idOrSlug = String(req.params.idOrSlug || '').trim();
      const userId = await resolveOptionalUserId(req);

      const whereCond = UUID_RE.test(idOrSlug) ? eq(books.id, idOrSlug) : eq(books.slug, idOrSlug);
      const [row] = await db.select().from(books).where(whereCond).limit(1);
      if (!row || row.status !== 'published') {
        return res.status(404).json({ error: 'Book not found.' });
      }

      void db
        .update(books)
        .set({ viewsCount: sql`${books.viewsCount} + 1` })
        .where(eq(books.id, row.id))
        .catch(() => undefined);

      const [hydrated] = await hydrateBooks([row], userId);
      const reviewRows = await db
        .select({
          id: bookReviews.id,
          userId: bookReviews.userId,
          rating: bookReviews.rating,
          comment: bookReviews.comment,
          createdAt: bookReviews.createdAt,
          userName: users.displayName,
          userEmail: users.email,
        })
        .from(bookReviews)
        .leftJoin(users, eq(bookReviews.userId, users.id))
        .where(eq(bookReviews.bookId, row.id))
        .orderBy(desc(bookReviews.createdAt))
        .limit(50);

      res.json({
        book: hydrated,
        reviews: reviewRows.map((r) => ({
          id: r.id,
          userId: r.userId,
          userName: r.userName || (r.userEmail ? r.userEmail.split('@')[0] : 'Reader'),
          rating: r.rating,
          comment: r.comment,
          createdAt: r.createdAt.toISOString(),
        })),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load book details.' });
    }
  });

  router.post('/books/:id/claim-free', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const bookId = String(req.params.id || '');
      if (!UUID_RE.test(bookId)) return res.status(400).json({ error: 'Invalid book ID.' });
      const [bookRow] = await db
        .select()
        .from(books)
        .where(and(eq(books.id, bookId), eq(books.status, 'published')))
        .limit(1);
      if (!bookRow) return res.status(404).json({ error: 'Book not found.' });
      const nowDate = new Date();
      const activeCamps = await db
        .select()
        .from(bookFlashSaleCampaigns)
        .where(
          and(
            eq(bookFlashSaleCampaigns.isActive, true),
            sql`${bookFlashSaleCampaigns.startsAt} <= ${nowDate}`,
            sql`${bookFlashSaleCampaigns.endsAt} >= ${nowDate}`
          )
        );
      const saleMatches: ActiveFlashSaleMatch[] = [];
      if (activeCamps.length > 0) {
        const cMap = new Map(activeCamps.map((c) => [c.id, c]));
        const sItems = await db
          .select()
          .from(bookFlashSaleItems)
          .where(
            and(
              eq(bookFlashSaleItems.bookId, bookRow.id),
              inArray(bookFlashSaleItems.campaignId, activeCamps.map((c) => c.id))
            )
          );
        for (const it of sItems) {
          if (it.stockLimit && it.stockLimit > 0 && it.soldCount >= it.stockLimit) continue;
          const c = cMap.get(it.campaignId);
          if (!c) continue;
          saleMatches.push({
            campaignId: c.id,
            campaignTitle: c.title,
            campaignType: c.campaignType === 'daily_deal' ? 'daily_deal' : 'flash_sale',
            endsAt: c.endsAt,
            priority: c.priority,
            discountPercent: it.discountPercent,
            fixedPriceBdt: it.fixedPriceBdt,
          });
        }
      }
      const eff = computeEffectivePriceWithSales(bookRow, saleMatches);
      if (!eff.isFree) {
        return res.status(400).json({ error: 'This is a premium book. Please purchase to unlock access.' });
      }
      await db
        .insert(userBookEntitlements)
        .values({ userId, bookId, source: 'free_claim', isRevoked: false })
        .onConflictDoUpdate({
          target: [userBookEntitlements.userId, userBookEntitlements.bookId],
          set: { isRevoked: false, revokedReason: null },
        });
      await db.insert(userBookLibrary).values({ userId, bookId }).onConflictDoNothing();
      res.json({ ok: true, message: `"${bookRow.title}" added to My Digital Library.` });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to claim free book.' });
    }
  });

  router.post('/books/:id/wishlist', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const bookId = String(req.params.id || '');
      if (!UUID_RE.test(bookId)) return res.status(400).json({ error: 'Invalid book ID.' });
      const [existing] = await db
        .select()
        .from(bookWishlists)
        .where(and(eq(bookWishlists.userId, userId), eq(bookWishlists.bookId, bookId)))
        .limit(1);
      if (existing) {
        await db.delete(bookWishlists).where(eq(bookWishlists.id, existing.id));
        return res.json({ wishlisted: false });
      }
      await db.insert(bookWishlists).values({ userId, bookId }).onConflictDoNothing();
      res.json({ wishlisted: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update wishlist.' });
    }
  });

  router.post('/books/:id/reviews', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const bookId = String(req.params.id || '');
      const rating = Math.min(5, Math.max(1, Math.round(Number(req.body?.rating) || 5)));
      const comment = String(req.body?.comment || '').trim().slice(0, 1000);
      if (!UUID_RE.test(bookId)) return res.status(400).json({ error: 'Invalid book ID.' });
      await db
        .insert(bookReviews)
        .values({ userId, bookId, rating, comment })
        .onConflictDoUpdate({
          target: [bookReviews.userId, bookReviews.bookId],
          set: { rating, comment },
        });
      const [{ avgVal, cntVal }] = await db
        .select({
          avgVal: sql<number>`coalesce(avg(${bookReviews.rating}), 0)`,
          cntVal: sql<number>`count(*)::int`,
        })
        .from(bookReviews)
        .where(eq(bookReviews.bookId, bookId));
      await db
        .update(books)
        .set({ ratingAvg: Math.round(Number(avgVal) * 10), ratingCount: Number(cntVal) })
        .where(eq(books.id, bookId));
      res.json({ ok: true, ratingAvg: Number(Number(avgVal).toFixed(1)), ratingCount: Number(cntVal) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save review.' });
    }
  });

  router.put('/books/:id/progress', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const userId = req.dbUser!.id;
      const bookId = String(req.params.id || '');
      if (!UUID_RE.test(bookId)) return res.status(400).json({ error: 'Invalid book ID.' });

      const currentPage = Math.max(1, Math.round(Number(req.body?.currentPage) || 1));
      const totalPages = Math.max(0, Math.round(Number(req.body?.totalPages) || 0));
      const progressPercent =
        totalPages > 0 ? Math.min(100, Math.max(0, Math.round((currentPage / totalPages) * 100))) : 0;
      const bookmarks = Array.isArray(req.body?.bookmarks)
        ? Array.from(new Set(req.body.bookmarks.map((n: unknown) => Math.max(1, Math.round(Number(n) || 1))))).slice(0, 100)
        : undefined;
      const readerTheme =
        req.body?.readerTheme === 'light' || req.body?.readerTheme === 'sepia'
          ? req.body.readerTheme
          : 'dark';

      const [existing] = await db
        .select()
        .from(bookReadingProgress)
        .where(and(eq(bookReadingProgress.userId, userId), eq(bookReadingProgress.bookId, bookId)))
        .limit(1);

      await db
        .insert(bookReadingProgress)
        .values({
          userId,
          bookId,
          currentPage,
          totalPages,
          progressPercent,
          bookmarksJson: bookmarks ?? (existing?.bookmarksJson || []),
          readerTheme,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [bookReadingProgress.userId, bookReadingProgress.bookId],
          set: {
            currentPage,
            totalPages,
            progressPercent,
            bookmarksJson: bookmarks ?? (existing?.bookmarksJson || []),
            readerTheme,
            updatedAt: new Date(),
          },
        });

      await db
        .update(userBookLibrary)
        .set({ lastOpenedAt: new Date() })
        .where(and(eq(userBookLibrary.userId, userId), eq(userBookLibrary.bookId, bookId)));

      res.json({ ok: true, currentPage, totalPages, progressPercent });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save reading progress.' });
    }
  });

  // ========================================================================
  // ADMIN CONTROL PANEL ROUTES (ALL REQUIRE AUTH + ADMIN ROLE)
  // ========================================================================

  const adminRouter = express.Router();
  adminRouter.use(requireAuth, requireAdmin);

  adminRouter.get('/analytics', async (_req: AuthRequest, res: Response) => {
    try {
      const [
        bookStatsRes,
        userCountRes,
        orderStatsRes,
        dailyRes,
        catSalesRes,
        topBooksRes,
        recentOrderRows,
      ] = await Promise.all([
        pool.query<{
          total_books: number;
          free_books: number;
          premium_books: number;
          published_books: number;
        }>(`
          SELECT
            COUNT(*)::int AS total_books,
            COUNT(*) FILTER (WHERE is_free = true)::int AS free_books,
            COUNT(*) FILTER (WHERE is_free = false)::int AS premium_books,
            COUNT(*) FILTER (WHERE status = 'published')::int AS published_books
          FROM books
        `),
        pool.query<{ cnt: number }>(`SELECT COUNT(*)::int AS cnt FROM users`),
        pool.query<{
          total_orders: number;
          total_revenue: number;
          today_sales: number;
          monthly_sales: number;
          pending_payments: number;
          successful_payments: number;
          failed_payments: number;
        }>(`
          SELECT
            COUNT(*)::int AS total_orders,
            COALESCE(SUM(total_bdt) FILTER (WHERE payment_status = 'paid'), 0)::int AS total_revenue,
            COALESCE(SUM(total_bdt) FILTER (WHERE payment_status = 'paid' AND paid_at >= CURRENT_DATE), 0)::int AS today_sales,
            COALESCE(SUM(total_bdt) FILTER (WHERE payment_status = 'paid' AND paid_at >= DATE_TRUNC('month', NOW())), 0)::int AS monthly_sales,
            COUNT(*) FILTER (WHERE payment_status IN ('pending', 'processing'))::int AS pending_payments,
            COUNT(*) FILTER (WHERE payment_status = 'paid')::int AS successful_payments,
            COUNT(*) FILTER (WHERE payment_status IN ('failed', 'cancelled'))::int AS failed_payments
          FROM book_orders
        `),
        pool.query<{ day: string; revenue: number; orders_count: number }>(`
          SELECT
            TO_CHAR(paid_at::date, 'YYYY-MM-DD') AS day,
            COALESCE(SUM(total_bdt), 0)::int AS revenue,
            COUNT(*)::int AS orders_count
          FROM book_orders
          WHERE payment_status = 'paid' AND paid_at >= NOW() - INTERVAL '14 days'
          GROUP BY paid_at::date
          ORDER BY paid_at::date ASC
        `),
        pool.query<{ category_name: string; revenue: number; books_sold: number }>(`
          SELECT
            COALESCE(c.name, 'Uncategorized') AS category_name,
            COALESCE(SUM(oi.final_price_bdt), 0)::int AS revenue,
            COUNT(oi.id)::int AS books_sold
          FROM book_order_items oi
          JOIN book_orders o ON o.id = oi.order_id AND o.payment_status = 'paid'
          JOIN books b ON b.id = oi.book_id
          LEFT JOIN book_categories c ON c.id = b.category_id
          GROUP BY c.name
          ORDER BY revenue DESC
          LIMIT 8
        `),
        pool.query<{ book_id: string; title: string; sales_count: number; revenue: number }>(`
          SELECT
            b.id AS book_id,
            b.title,
            b.sales_count::int AS sales_count,
            COALESCE(SUM(oi.final_price_bdt) FILTER (WHERE o.payment_status = 'paid'), 0)::int AS revenue
          FROM books b
          LEFT JOIN book_order_items oi ON oi.book_id = b.id
          LEFT JOIN book_orders o ON o.id = oi.order_id
          GROUP BY b.id, b.title, b.sales_count
          ORDER BY b.sales_count DESC, revenue DESC
          LIMIT 6
        `),
        db.select().from(bookOrders).orderBy(desc(bookOrders.createdAt)).limit(8),
      ]);

      const bs = bookStatsRes.rows[0] || {
        total_books: 0,
        free_books: 0,
        premium_books: 0,
        published_books: 0,
      };
      const os = orderStatsRes.rows[0] || {
        total_orders: 0,
        total_revenue: 0,
        today_sales: 0,
        monthly_sales: 0,
        pending_payments: 0,
        successful_payments: 0,
        failed_payments: 0,
      };

      res.json({
        overview: {
          totalBooks: bs.total_books,
          freeBooks: bs.free_books,
          premiumBooks: bs.premium_books,
          publishedBooks: bs.published_books,
          totalUsers: userCountRes.rows[0]?.cnt || 0,
          totalOrders: os.total_orders,
          totalRevenueBdt: os.total_revenue,
          todaySalesBdt: os.today_sales,
          monthlySalesBdt: os.monthly_sales,
          pendingPayments: os.pending_payments,
          successfulPayments: os.successful_payments,
          failedPayments: os.failed_payments,
          dailySeries: dailyRes.rows.map((r) => ({
            date: r.day,
            revenueBdt: r.revenue,
            ordersCount: r.orders_count,
          })),
          categorySales: catSalesRes.rows.map((r) => ({
            categoryName: r.category_name,
            revenueBdt: r.revenue,
            booksSold: r.books_sold,
          })),
          topBooks: topBooksRes.rows.map((r) => ({
            bookId: r.book_id,
            title: r.title,
            salesCount: r.sales_count,
            revenueBdt: r.revenue,
          })),
          recentOrders: await hydrateOrders(recentOrderRows),
        },
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load bookstore analytics.' });
    }
  });

  // Books CRUD
  adminRouter.get('/list', async (_req: AuthRequest, res: Response) => {
    try {
      const rows = await db.select().from(books).orderBy(desc(books.createdAt)).limit(300);
      res.json({ books: await hydrateBooks(rows, null) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to list books.' });
    }
  });

  adminRouter.post('/', async (req: AuthRequest, res: Response) => {
    try {
      const body = req.body || {};
      const title = String(body.title || '').trim();
      if (!title) return res.status(400).json({ error: 'Book title is required.' });

      const slug = await resolveUniqueSlug(String(body.slug || title), 'books');
      const isFree = Boolean(body.isFree);
      const originalPriceBdt = Math.max(0, Math.round(Number(body.originalPriceBdt) || 0));
      const sellingPriceBdt = isFree ? 0 : Math.max(0, Math.round(Number(body.sellingPriceBdt) || 0));
      const salePriceBdt =
        !isFree && body.salePriceBdt !== null && body.salePriceBdt !== '' && Number.isFinite(Number(body.salePriceBdt))
          ? Math.max(0, Math.round(Number(body.salePriceBdt)))
          : null;
      const accessPolicy: BookAccessPolicy = VALID_ACCESS_POLICIES.has(body.accessPolicy)
        ? body.accessPolicy
        : isFree
          ? 'free_reading'
          : 'read_and_download';
      const status: BookStatus = VALID_BOOK_STATUSES.has(body.status) ? body.status : 'draft';

      // Allow inline author/publisher creation when name string is sent
      let authorId = body.authorId && UUID_RE.test(String(body.authorId)) ? String(body.authorId) : null;
      if (!authorId && body.authorName && String(body.authorName).trim()) {
        const aName = String(body.authorName).trim();
        const aSlug = slugifyBookText(aName);
        const [found] = await db.select().from(bookAuthors).where(eq(bookAuthors.slug, aSlug)).limit(1);
        if (found) authorId = found.id;
        else {
          const [createdA] = await db.insert(bookAuthors).values({ name: aName, slug: aSlug }).returning();
          authorId = createdA.id;
        }
      }

      let publisherId = body.publisherId && UUID_RE.test(String(body.publisherId)) ? String(body.publisherId) : null;
      if (!publisherId && body.publisherName && String(body.publisherName).trim()) {
        const pName = String(body.publisherName).trim();
        const pSlug = slugifyBookText(pName);
        const [found] = await db.select().from(bookPublishers).where(eq(bookPublishers.slug, pSlug)).limit(1);
        if (found) publisherId = found.id;
        else {
          const [createdP] = await db.insert(bookPublishers).values({ name: pName, slug: pSlug }).returning();
          publisherId = createdP.id;
        }
      }

      const [inserted] = await db
        .insert(books)
        .values({
          title,
          subtitle: String(body.subtitle || '').trim(),
          slug,
          description: String(body.description || '').trim(),
          categoryId: body.categoryId && UUID_RE.test(String(body.categoryId)) ? String(body.categoryId) : null,
          authorId,
          publisherId,
          coverUrl: sanitizeSafeUrl(body.coverUrl),
          language: String(body.language || 'Bangla').trim(),
          pageCount: Math.max(0, Math.round(Number(body.pageCount) || 0)),
          publishedDate: body.publishedDate ? String(body.publishedDate).trim() : null,
          isbn: body.isbn ? String(body.isbn).trim() : null,
          tagsJson: Array.isArray(body.tags)
            ? body.tags.map((t: unknown) => String(t).trim()).filter(Boolean)
            : typeof body.tags === 'string'
              ? body.tags.split(',').map((t: string) => t.trim()).filter(Boolean)
              : [],
          seoTitle: String(body.seoTitle || title).trim(),
          seoDescription: String(body.seoDescription || '').trim(),
          isFree,
          originalPriceBdt,
          sellingPriceBdt,
          salePriceBdt,
          saleStartsAt: body.saleStartsAt ? new Date(String(body.saleStartsAt)) : null,
          saleEndsAt: body.saleEndsAt ? new Date(String(body.saleEndsAt)) : null,
          accessPolicy,
          accessDurationDays:
            body.accessDurationDays && Number(body.accessDurationDays) > 0
              ? Math.round(Number(body.accessDurationDays))
              : null,
          status,
          isFeatured: Boolean(body.isFeatured),
          isBestseller: Boolean(body.isBestseller),
          isTrending: Boolean(body.isTrending),
          isEditorsChoice: Boolean(body.isEditorsChoice),
        })
        .returning();

      await logBookAudit(req.dbUser!.id, 'CREATE_BOOK', 'book', inserted.id, { title, isFree, sellingPriceBdt, status });
      const [hydrated] = await hydrateBooks([inserted], null);
      res.status(201).json({ book: hydrated });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to create book.' });
    }
  });

  adminRouter.put('/:id', async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id || '');
      if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid book ID.' });
      const [existing] = await db.select().from(books).where(eq(books.id, id)).limit(1);
      if (!existing) return res.status(404).json({ error: 'Book not found.' });

      const body = req.body || {};
      const isFree = body.isFree !== undefined ? Boolean(body.isFree) : existing.isFree;
      const sellingPriceBdt = isFree
        ? 0
        : body.sellingPriceBdt !== undefined
          ? Math.max(0, Math.round(Number(body.sellingPriceBdt) || 0))
          : existing.sellingPriceBdt;

      const patch: Partial<typeof books.$inferInsert> = {
        updatedAt: new Date(),
        isFree,
        sellingPriceBdt,
      };
      if (typeof body.title === 'string' && body.title.trim()) patch.title = body.title.trim();
      if (typeof body.subtitle === 'string') patch.subtitle = body.subtitle.trim();
      if (typeof body.description === 'string') patch.description = body.description.trim();
      if (body.categoryId !== undefined) {
        patch.categoryId = body.categoryId && UUID_RE.test(String(body.categoryId)) ? String(body.categoryId) : null;
      }
      if (body.authorId !== undefined) {
        patch.authorId = body.authorId && UUID_RE.test(String(body.authorId)) ? String(body.authorId) : null;
      } else if (typeof body.authorName === 'string' && body.authorName.trim()) {
        const aName = body.authorName.trim();
        const aSlug = slugifyBookText(aName);
        const [found] = await db.select().from(bookAuthors).where(eq(bookAuthors.slug, aSlug)).limit(1);
        if (found) patch.authorId = found.id;
        else {
          const [createdA] = await db.insert(bookAuthors).values({ name: aName, slug: aSlug }).returning();
          patch.authorId = createdA.id;
        }
      }
      if (body.publisherId !== undefined) {
        patch.publisherId = body.publisherId && UUID_RE.test(String(body.publisherId)) ? String(body.publisherId) : null;
      } else if (typeof body.publisherName === 'string' && body.publisherName.trim()) {
        const pName = body.publisherName.trim();
        const pSlug = slugifyBookText(pName);
        const [found] = await db.select().from(bookPublishers).where(eq(bookPublishers.slug, pSlug)).limit(1);
        if (found) patch.publisherId = found.id;
        else {
          const [createdP] = await db.insert(bookPublishers).values({ name: pName, slug: pSlug }).returning();
          patch.publisherId = createdP.id;
        }
      }
      if (body.coverUrl !== undefined) patch.coverUrl = sanitizeSafeUrl(body.coverUrl);
      if (typeof body.language === 'string') patch.language = body.language.trim();
      if (body.pageCount !== undefined) patch.pageCount = Math.max(0, Math.round(Number(body.pageCount) || 0));
      if (body.publishedDate !== undefined) patch.publishedDate = body.publishedDate || null;
      if (body.isbn !== undefined) patch.isbn = body.isbn || null;
      if (body.originalPriceBdt !== undefined) patch.originalPriceBdt = Math.max(0, Math.round(Number(body.originalPriceBdt) || 0));
      if (body.salePriceBdt !== undefined) {
        patch.salePriceBdt =
          body.salePriceBdt === null || body.salePriceBdt === ''
            ? null
            : Math.max(0, Math.round(Number(body.salePriceBdt)));
      }
      if (body.saleStartsAt !== undefined) patch.saleStartsAt = body.saleStartsAt ? new Date(String(body.saleStartsAt)) : null;
      if (body.saleEndsAt !== undefined) patch.saleEndsAt = body.saleEndsAt ? new Date(String(body.saleEndsAt)) : null;
      if (body.accessPolicy && VALID_ACCESS_POLICIES.has(body.accessPolicy)) patch.accessPolicy = body.accessPolicy;
      if (body.accessDurationDays !== undefined) {
        patch.accessDurationDays =
          body.accessDurationDays && Number(body.accessDurationDays) > 0
            ? Math.round(Number(body.accessDurationDays))
            : null;
      }
      if (body.status && VALID_BOOK_STATUSES.has(body.status)) patch.status = body.status;
      if (body.isFeatured !== undefined) patch.isFeatured = Boolean(body.isFeatured);
      if (body.isBestseller !== undefined) patch.isBestseller = Boolean(body.isBestseller);
      if (body.isTrending !== undefined) patch.isTrending = Boolean(body.isTrending);
      if (body.isEditorsChoice !== undefined) patch.isEditorsChoice = Boolean(body.isEditorsChoice);
      if (typeof body.seoTitle === 'string') patch.seoTitle = body.seoTitle.trim();
      if (typeof body.seoDescription === 'string') patch.seoDescription = body.seoDescription.trim();
      if (body.tags !== undefined) {
        patch.tagsJson = Array.isArray(body.tags)
          ? body.tags.map((t: unknown) => String(t).trim()).filter(Boolean)
          : typeof body.tags === 'string'
            ? body.tags.split(',').map((t: string) => t.trim()).filter(Boolean)
            : [];
      }

      if (body.previewEnabled !== undefined) patch.previewEnabled = Boolean(body.previewEnabled);
      if (body.previewPageLimit !== undefined) {
        patch.previewPageLimit =
          body.previewPageLimit === null || body.previewPageLimit === ''
            ? null
            : Math.max(0, Math.round(Number(body.previewPageLimit)));
      }
      if (body.previewStartPage !== undefined) patch.previewStartPage = Math.max(1, Math.round(Number(body.previewStartPage) || 1));
      if (body.previewWatermark !== undefined) patch.previewWatermark = Boolean(body.previewWatermark);
      if (body.offlineAllowed !== undefined) patch.offlineAllowed = Boolean(body.offlineAllowed);
      if (body.offlineAccessDays !== undefined) {
        patch.offlineAccessDays =
          body.offlineAccessDays === null || body.offlineAccessDays === ''
            ? null
            : Math.max(1, Math.round(Number(body.offlineAccessDays)));
      }
      if (body.scheduledPublishAt !== undefined) {
        patch.scheduledPublishAt = body.scheduledPublishAt ? new Date(String(body.scheduledPublishAt)) : null;
      }
      if (typeof body.scheduledTimezone === 'string' && body.scheduledTimezone.trim()) {
        patch.scheduledTimezone = body.scheduledTimezone.trim().slice(0, 64);
      }
      if (body.membershipIncluded !== undefined) patch.membershipIncluded = Boolean(body.membershipIncluded);
      if (body.giftEnabled !== undefined) patch.giftEnabled = Boolean(body.giftEnabled);

      const oldEff = computeEffectivePrice(existing);
      const [updated] = await db.update(books).set(patch).where(eq(books.id, id)).returning();
      const newEff = computeEffectivePrice(updated);
      if (!updated.isFree && newEff.effectivePriceBdt < oldEff.effectivePriceBdt) {
        void notifyWishlistPriceDrop({
          bookId: updated.id,
          bookTitle: updated.title,
          oldPriceBdt: oldEff.effectivePriceBdt,
          newPriceBdt: newEff.effectivePriceBdt,
          alertType: 'price_drop',
        }).catch(() => undefined);
      }

      await logBookAudit(req.dbUser!.id, 'UPDATE_BOOK', 'book', id, { sellingPriceBdt, status: updated.status });
      const [hydrated] = await hydrateBooks([updated], null);
      res.json({ book: hydrated });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update book.' });
    }
  });

  adminRouter.delete('/:id', async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id || '');
      if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid book ID.' });
      const fileRows = await db.select().from(bookFiles).where(eq(bookFiles.bookId, id));
      for (const f of fileRows) await deleteBookAssetPersistent('file', f.storageKey);
      const [deleted] = await db.delete(books).where(eq(books.id, id)).returning();
      if (!deleted) return res.status(404).json({ error: 'Book not found.' });
      await logBookAudit(req.dbUser!.id, 'DELETE_BOOK', 'book', id, { title: deleted.title });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({
        error:
          err instanceof Error && /foreign key/i.test(err.message)
            ? 'Cannot delete a book with existing sales orders. Archive or unpublish it instead.'
            : err instanceof Error
              ? err.message
              : 'Failed to delete book.',
      });
    }
  });

  adminRouter.post('/:id/upload-file', uploadBookFile.single('file'), async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id || '');
      if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid book ID.' });
      const file = req.file;
      if (!file || !file.buffer?.length) return res.status(400).json({ error: 'Please select a PDF or EPUB file.' });

      const isPdf = isPdfMagicBytes(file.buffer);
      const isEpub = !isPdf && isEpubMagicBytes(file.buffer) && file.originalname.toLowerCase().endsWith('.epub');
      if (!isPdf && !isEpub) {
        return res.status(400).json({ error: 'Invalid file content. Only genuine PDF or EPUB files are allowed.' });
      }

      const [bookRow] = await db.select().from(books).where(eq(books.id, id)).limit(1);
      if (!bookRow) return res.status(404).json({ error: 'Book not found.' });

      const format = isPdf ? 'pdf' : 'epub';
      const mimeType = isPdf ? 'application/pdf' : 'application/epub+zip';
      const storageKey = generateBookStorageKey(isPdf ? '.pdf' : '.epub');
      const savedAsset = await saveBookAssetPersistent('file', storageKey, file.buffer, mimeType);

      const sha256 = crypto.createHash('sha256').update(file.buffer).digest('hex');

      // Demote older primary files (keep safe cleanup)
      const oldFiles = await db
        .select()
        .from(bookFiles)
        .where(and(eq(bookFiles.bookId, id), eq(bookFiles.isPrimary, true)));
      await db.update(bookFiles).set({ isPrimary: false }).where(eq(bookFiles.bookId, id));

      const [inserted] = await db
        .insert(bookFiles)
        .values({
          bookId: id,
          format,
          storageKey,
          originalFilename: file.originalname.slice(0, 140),
          mimeType,
          sizeBytes: file.buffer.length,
          sha256,
          isPrimary: true,
          uploadedByUserId: req.dbUser!.id,
        })
        .returning();

      for (const old of oldFiles) {
        if (old.storageKey !== storageKey) {
          await deleteBookAssetPersistent('file', old.storageKey);
        }
      }

      await logBookAudit(req.dbUser!.id, 'UPLOAD_BOOK_FILE', 'book', id, {
        format,
        sizeBytes: file.buffer.length,
        filename: file.originalname,
        storageBackend: savedAsset.backend,
      });

      res.status(201).json({
        file: {
          id: inserted.id,
          bookId: inserted.bookId,
          format: inserted.format,
          originalFilename: inserted.originalFilename,
          mimeType: inserted.mimeType,
          sizeBytes: inserted.sizeBytes,
          isPrimary: inserted.isPrimary,
          storageBackend: savedAsset.backend,
          createdAt: inserted.createdAt.toISOString(),
        },
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to upload book file.' });
    }
  });

  adminRouter.post('/:id/upload-cover', uploadCoverImage.single('cover'), async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id || '');
      if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid book ID.' });
      const file = req.file;
      if (!file || !file.buffer?.length) return res.status(400).json({ error: 'Please select a cover image.' });

      const ext = detectImageExtensionByMagic(file.buffer);
      if (!ext) {
        return res.status(400).json({ error: 'Unsupported cover image. Use JPEG, PNG, or WebP.' });
      }
      const key = generateBookStorageKey(ext);
      const extMime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
      await saveBookAssetPersistent('cover', key, file.buffer, extMime);
      const coverUrl = `/api/books/media/covers/${key}`;

      await db.update(books).set({ coverUrl, updatedAt: new Date() }).where(eq(books.id, id));
      await logBookAudit(req.dbUser!.id, 'UPLOAD_COVER', 'book', id, { coverUrl });
      res.json({ coverUrl });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to upload cover.' });
    }
  });

  // Categories CRUD
  adminRouter.get('/categories', async (_req, res) => {
    const rows = await db.select().from(bookCategories).orderBy(bookCategories.sortOrder, bookCategories.name);
    res.json({ categories: rows });
  });
  adminRouter.post('/categories', async (req: AuthRequest, res: Response) => {
    try {
      const name = String(req.body?.name || '').trim();
      if (!name) return res.status(400).json({ error: 'Category name required.' });
      const slug = await resolveUniqueSlug(name, 'categories');
      const [created] = await db
        .insert(bookCategories)
        .values({
          name,
          slug,
          description: String(req.body?.description || '').trim(),
          sortOrder: Math.round(Number(req.body?.sortOrder) || 0),
          isActive: req.body?.isActive !== false,
        })
        .returning();
      await logBookAudit(req.dbUser!.id, 'CREATE_CATEGORY', 'category', created.id, { name });
      res.status(201).json({ category: created });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to create category.' });
    }
  });
  adminRouter.put('/categories/:id', async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id || '');
      if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid ID.' });
      const patch: Partial<typeof bookCategories.$inferInsert> = { updatedAt: new Date() };
      if (typeof req.body?.name === 'string' && req.body.name.trim()) patch.name = req.body.name.trim();
      if (typeof req.body?.description === 'string') patch.description = req.body.description.trim();
      if (req.body?.sortOrder !== undefined) patch.sortOrder = Math.round(Number(req.body.sortOrder) || 0);
      if (req.body?.isActive !== undefined) patch.isActive = Boolean(req.body.isActive);
      const [updated] = await db.update(bookCategories).set(patch).where(eq(bookCategories.id, id)).returning();
      res.json({ category: updated });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update category.' });
    }
  });
  adminRouter.delete('/categories/:id', async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id || '');
    if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid ID.' });
    await db.delete(bookCategories).where(eq(bookCategories.id, id));
    await logBookAudit(req.dbUser!.id, 'DELETE_CATEGORY', 'category', id);
    res.json({ ok: true });
  });

  // Authors & Publishers CRUD
  adminRouter.get('/authors', async (_req, res) => {
    res.json({ authors: await db.select().from(bookAuthors).orderBy(bookAuthors.name) });
  });
  adminRouter.post('/authors', async (req: AuthRequest, res: Response) => {
    const name = String(req.body?.name || '').trim();
    if (!name) return res.status(400).json({ error: 'Author name required.' });
    const slug = await resolveUniqueSlug(name, 'authors');
    const [created] = await db.insert(bookAuthors).values({ name, slug, bio: String(req.body?.bio || '').trim() }).returning();
    res.status(201).json({ author: created });
  });
  adminRouter.delete('/authors/:id', async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id || '');
    if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid ID.' });
    await db.delete(bookAuthors).where(eq(bookAuthors.id, id));
    res.json({ ok: true });
  });

  adminRouter.get('/publishers', async (_req, res) => {
    res.json({ publishers: await db.select().from(bookPublishers).orderBy(bookPublishers.name) });
  });
  adminRouter.post('/publishers', async (req: AuthRequest, res: Response) => {
    const name = String(req.body?.name || '').trim();
    if (!name) return res.status(400).json({ error: 'Publisher name required.' });
    const slug = await resolveUniqueSlug(name, 'publishers');
    const [created] = await db
      .insert(bookPublishers)
      .values({ name, slug, description: String(req.body?.description || '').trim(), website: sanitizeSafeUrl(req.body?.website) })
      .returning();
    res.status(201).json({ publisher: created });
  });
  adminRouter.delete('/publishers/:id', async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id || '');
    if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid ID.' });
    await db.delete(bookPublishers).where(eq(bookPublishers.id, id));
    res.json({ ok: true });
  });

  // Coupons CRUD
  adminRouter.get('/coupons', async (_req, res) => {
    res.json({ coupons: await db.select().from(bookCoupons).orderBy(desc(bookCoupons.createdAt)) });
  });
  adminRouter.post('/coupons', async (req: AuthRequest, res: Response) => {
    try {
      const code = String(req.body?.code || '').trim().toUpperCase();
      if (!code || code.length < 3) return res.status(400).json({ error: 'Coupon code must be at least 3 characters.' });
      const discountType = req.body?.discountType === 'fixed' ? 'fixed' : 'percent';
      const discountValue = Math.max(1, Math.round(Number(req.body?.discountValue) || 10));
      const expiresRaw = req.body?.expiresAt ? new Date(String(req.body.expiresAt)) : null;
      if (expiresRaw && Number.isNaN(expiresRaw.getTime())) {
        return res.status(400).json({ error: 'Invalid coupon expiry date.' });
      }
      const [created] = await db
        .insert(bookCoupons)
        .values({
          code,
          discountType,
          discountValue: discountType === 'percent' ? Math.min(99, discountValue) : discountValue,
          minOrderBdt: Math.max(0, Math.round(Number(req.body?.minOrderBdt) || 0)),
          maxDiscountBdt: req.body?.maxDiscountBdt ? Math.max(0, Math.round(Number(req.body.maxDiscountBdt))) : null,
          usageLimit: req.body?.usageLimit ? Math.max(1, Math.round(Number(req.body.usageLimit))) : null,
          expiresAt: expiresRaw,
          isActive: req.body?.isActive !== false,
        })
        .returning();
      await logBookAudit(req.dbUser!.id, 'CREATE_COUPON', 'coupon', created.id, { code });
      res.status(201).json({ coupon: created });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to create coupon.';
      if (/unique|duplicate/i.test(msg)) {
        return res.status(409).json({ error: 'Coupon code already exists.' });
      }
      res.status(500).json({ error: msg });
    }
  });
  adminRouter.delete('/coupons/:id', async (req: AuthRequest, res: Response) => {
    const id = String(req.params.id || '');
    if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid ID.' });
    await db.delete(bookCoupons).where(eq(bookCoupons.id, id));
    res.json({ ok: true });
  });

  // Orders & CSV Export
  adminRouter.get('/orders', async (req: AuthRequest, res: Response) => {
    const statusFilter = String(req.query.status || 'all').trim();
    const conds = statusFilter !== 'all' ? [eq(bookOrders.paymentStatus, statusFilter)] : [];
    const rows = await db
      .select()
      .from(bookOrders)
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(bookOrders.createdAt))
      .limit(200);
    res.json({ orders: await hydrateOrders(rows) });
  });

  adminRouter.get('/orders/export-csv', async (_req: AuthRequest, res: Response) => {
    const rows = await db.select().from(bookOrders).orderBy(desc(bookOrders.createdAt)).limit(1000);
    const hydrated = await hydrateOrders(rows);
    const header = ['OrderRef', 'CustomerEmail', 'Books', 'SubtotalBDT', 'DiscountBDT', 'TotalBDT', 'Method', 'TransactionID', 'Status', 'Date'];
    const lines = [
      header.map(formatCsvCell).join(','),
      ...hydrated.map((o) =>
        [
          o.orderRef,
          o.userEmail || '',
          o.items.map((i) => i.titleSnapshot).join(' | '),
          o.subtotalBdt,
          o.discountBdt,
          o.totalBdt,
          o.paymentMethod,
          o.transactionId || '',
          o.paymentStatus,
          o.createdAt,
        ]
          .map(formatCsvCell)
          .join(',')
      ),
    ];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="faiza-books-orders.csv"');
    res.send(lines.join('\n'));
  });

  adminRouter.patch('/orders/:id', async (req: AuthRequest, res: Response) => {
    try {
      const id = String(req.params.id || '');
      const action = String(req.body?.action || '').trim().toLowerCase();
      const adminNote = String(req.body?.adminNote || '').trim().slice(0, 500);
      if (!UUID_RE.test(id)) return res.status(400).json({ error: 'Invalid order ID.' });

      if (action === 'approve' || action === 'paid') {
        const result = await finalizeOrderPaidAndGrantAccess({
          orderId: id,
          adminNote: adminNote || 'Verified by administrator',
          verifiedOnServer: true,
        });
        if (!result.order) return res.status(404).json({ error: 'Order not found.' });
        await logBookAudit(req.dbUser!.id, 'APPROVE_ORDER', 'order', id, { orderRef: result.order.orderRef, alreadyPaid: result.alreadyPaid });
        const [hydrated] = await hydrateOrders([result.order]);
        return res.json({ order: hydrated, alreadyPaid: result.alreadyPaid });
      }

      if (action === 'fail' || action === 'reject' || action === 'cancel' || action === 'refund') {
        const txResult = await rejectOrRefundBookOrderTx({
          orderId: id,
          action: action as 'fail' | 'reject' | 'cancel' | 'refund',
          adminNote,
        });

        if (txResult.kind === 'not_found') return res.status(404).json({ error: 'Order not found.' });
        if (txResult.kind === 'already_paid') {
          return res.status(409).json({ error: 'Paid orders cannot be rejected. Issue a refund instead.' });
        }
        if (txResult.kind === 'already_refunded') {
          const [hydrated] = await hydrateOrders([txResult.order]);
          return res.json({ order: hydrated, alreadyRefunded: true });
        }

        await logBookAudit(
          req.dbUser!.id,
          action === 'refund' ? 'REFUND_ORDER' : action === 'cancel' ? 'CANCEL_ORDER' : 'REJECT_ORDER',
          'order',
          id,
          { orderRef: txResult.order.orderRef }
        );
        const [hydrated] = await hydrateOrders([txResult.order]);
        return res.json({ order: hydrated });
      }

      res.status(400).json({ error: 'Unsupported action. Use approve, reject, or refund.' });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update order.' });
    }
  });

  // Payment Gateways (AES-256-GCM encrypted credentials; never leaks secret values back to client!)
  adminRouter.get('/gateways', async (_req: AuthRequest, res: Response) => {
    const rows = await db.select().from(bookGatewaySettings);
    res.json({
      gateways: rows.map((r) => {
        const gw = r.gateway as BookGatewayId;
        const creds = parseGatewayCredentials(gw, r.encryptedCredentials);
        return {
          gateway: gw,
          isEnabled: r.isEnabled,
          mode: r.mode === 'production' ? 'production' : 'sandbox',
          displayLabel: r.displayLabel,
          merchantNumber: r.merchantNumber,
          instructions: r.instructions,
          credentialsConfigured: gw === 'manual' ? Boolean(r.merchantNumber.trim()) : hasGatewayApiCredentials(gw, creds),
          configuredKeys: getConfiguredKeyNames(creds),
          updatedAt: r.updatedAt.toISOString(),
        };
      }),
    });
  });

  adminRouter.put('/gateways/:gateway', async (req: AuthRequest, res: Response) => {
    try {
      const gw = String(req.params.gateway || '') as BookGatewayId;
      if (!VALID_GATEWAYS.has(gw)) return res.status(400).json({ error: 'Invalid gateway.' });

      const [existing] = await db.select().from(bookGatewaySettings).where(eq(bookGatewaySettings.gateway, gw)).limit(1);
      let encryptedCredentials = existing?.encryptedCredentials || null;

      if (req.body?.credentials && typeof req.body.credentials === 'object') {
        const merged = { ...parseGatewayCredentials(gw, existing?.encryptedCredentials) };
        for (const [k, v] of Object.entries(req.body.credentials as Record<string, unknown>)) {
          if (typeof v === 'string' && v.trim()) {
            (merged as Record<string, string>)[k] = v.trim();
          }
        }
        encryptedCredentials = encryptApiKey(JSON.stringify(merged));
      }

      const [saved] = await db
        .insert(bookGatewaySettings)
        .values({
          gateway: gw,
          isEnabled: Boolean(req.body?.isEnabled),
          mode: req.body?.mode === 'production' ? 'production' : 'sandbox',
          displayLabel: String(req.body?.displayLabel || existing?.displayLabel || gw.toUpperCase()).trim(),
          merchantNumber: String(req.body?.merchantNumber ?? existing?.merchantNumber ?? '').trim(),
          instructions: String(req.body?.instructions ?? existing?.instructions ?? '').trim(),
          encryptedCredentials,
          updatedByUserId: req.dbUser!.id,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: bookGatewaySettings.gateway,
          set: {
            isEnabled: Boolean(req.body?.isEnabled),
            mode: req.body?.mode === 'production' ? 'production' : 'sandbox',
            displayLabel: String(req.body?.displayLabel || existing?.displayLabel || gw.toUpperCase()).trim(),
            merchantNumber: String(req.body?.merchantNumber ?? existing?.merchantNumber ?? '').trim(),
            instructions: String(req.body?.instructions ?? existing?.instructions ?? '').trim(),
            encryptedCredentials,
            updatedByUserId: req.dbUser!.id,
            updatedAt: new Date(),
          },
        })
        .returning();

      await logBookAudit(req.dbUser!.id, 'UPDATE_GATEWAY', 'gateway', gw, {
        isEnabled: saved.isEnabled,
        mode: saved.mode,
      });

      const creds = parseGatewayCredentials(gw, saved.encryptedCredentials);
      res.json({
        gateway: {
          gateway: gw,
          isEnabled: saved.isEnabled,
          mode: saved.mode,
          displayLabel: saved.displayLabel,
          merchantNumber: saved.merchantNumber,
          instructions: saved.instructions,
          credentialsConfigured: gw === 'manual' ? Boolean(saved.merchantNumber.trim()) : hasGatewayApiCredentials(gw, creds),
          configuredKeys: getConfiguredKeyNames(creds),
          updatedAt: saved.updatedAt.toISOString(),
        },
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save gateway config.' });
    }
  });

  // Payments log
  adminRouter.get('/payments', async (_req, res) => {
    const rows = await db
      .select({
        id: bookPayments.id,
        orderId: bookPayments.orderId,
        orderRef: bookOrders.orderRef,
        userId: bookPayments.userId,
        userEmail: users.email,
        gateway: bookPayments.gateway,
        mode: bookPayments.mode,
        amountBdt: bookPayments.amountBdt,
        currency: bookPayments.currency,
        transactionId: bookPayments.transactionId,
        status: bookPayments.status,
        verifiedOnServer: bookPayments.verifiedOnServer,
        createdAt: bookPayments.createdAt,
      })
      .from(bookPayments)
      .leftJoin(bookOrders, eq(bookPayments.orderId, bookOrders.id))
      .leftJoin(users, eq(bookPayments.userId, users.id))
      .orderBy(desc(bookPayments.createdAt))
      .limit(200);
    res.json({ payments: rows });
  });

  // Users Management & Entitlement Grant/Revoke
  adminRouter.get('/users', async (req: AuthRequest, res: Response) => {
    const search = String(req.query.q || '').trim();
    const resRows = await pool.query<{
      id: number;
      uid: string;
      email: string;
      display_name: string | null;
      account_status: string;
      orders_count: number;
      total_spent_bdt: number;
      owned_books_count: number;
      created_at: string;
    }>(
      `SELECT
        u.id, u.uid, u.email, u.display_name,
        COALESCE(up.account_status, 'ACTIVE') AS account_status,
        (SELECT COUNT(*)::int FROM book_orders o WHERE o.user_id = u.id) AS orders_count,
        (SELECT COALESCE(SUM(o.total_bdt), 0)::int FROM book_orders o WHERE o.user_id = u.id AND o.payment_status = 'paid') AS total_spent_bdt,
        (SELECT COUNT(*)::int FROM user_book_entitlements e WHERE e.user_id = u.id AND e.is_revoked = false) AS owned_books_count,
        u.created_at
      FROM users u
      LEFT JOIN user_profiles up ON up.user_id = u.id
      WHERE ($1 = '' OR u.email ILIKE $2 OR COALESCE(u.display_name, '') ILIKE $2)
      ORDER BY u.created_at DESC
      LIMIT 150`,
      [search, `%${search}%`]
    );
    res.json({
      users: resRows.rows.map((r) => ({
        id: r.id,
        uid: r.uid,
        email: r.email,
        displayName: r.display_name,
        accountStatus: r.account_status,
        ordersCount: r.orders_count,
        totalSpentBdt: r.total_spent_bdt,
        ownedBooksCount: r.owned_books_count,
        createdAt: r.created_at,
      })),
    });
  });

  adminRouter.post('/users/:userId/grant', async (req: AuthRequest, res: Response) => {
    const targetUid = Number(req.params.userId);
    const bookId = String(req.body?.bookId || '');
    if (!Number.isInteger(targetUid) || targetUid <= 0 || !UUID_RE.test(bookId)) {
      return res.status(400).json({ error: 'Valid userId and bookId required.' });
    }
    await db
      .insert(userBookEntitlements)
      .values({ userId: targetUid, bookId, source: 'admin_grant', isRevoked: false })
      .onConflictDoUpdate({
        target: [userBookEntitlements.userId, userBookEntitlements.bookId],
        set: { isRevoked: false, revokedReason: null, source: 'admin_grant' },
      });
    await db.insert(userBookLibrary).values({ userId: targetUid, bookId }).onConflictDoNothing();
    await logBookAudit(req.dbUser!.id, 'GRANT_ACCESS', 'user_book', `${targetUid}:${bookId}`);
    res.json({ ok: true });
  });

  adminRouter.post('/users/:userId/revoke', async (req: AuthRequest, res: Response) => {
    const targetUid = Number(req.params.userId);
    const bookId = String(req.body?.bookId || '');
    const reason = String(req.body?.reason || 'Revoked by administrator').slice(0, 240);
    if (!Number.isInteger(targetUid) || targetUid <= 0 || !UUID_RE.test(bookId)) {
      return res.status(400).json({ error: 'Valid userId and bookId required.' });
    }
    await db
      .update(userBookEntitlements)
      .set({ isRevoked: true, revokedReason: reason })
      .where(and(eq(userBookEntitlements.userId, targetUid), eq(userBookEntitlements.bookId, bookId)));
    await logBookAudit(req.dbUser!.id, 'REVOKE_ACCESS', 'user_book', `${targetUid}:${bookId}`, { reason });
    res.json({ ok: true });
  });

  // Store Settings
  adminRouter.get('/settings', async (_req, res) => {
    const [row] = await db.select().from(bookStoreSettings).where(eq(bookStoreSettings.id, 'default')).limit(1);
    res.json({ settings: row });
  });
  adminRouter.put('/settings', async (req: AuthRequest, res: Response) => {
    const allowedSchedules = ['manual', 'daily', 'weekly', 'monthly'];
    const rawSchedule = String(req.body?.backupSchedule || 'manual');
    const backupSchedule = allowedSchedules.includes(rawSchedule) ? rawSchedule : 'manual';
    const previewLimit = Math.max(0, Math.min(20, Math.floor(Number(req.body?.globalPreviewPageLimit ?? 2))));
    const retentionDays = Math.max(7, Math.min(365, Math.floor(Number(req.body?.backupRetentionDays ?? 30))));
    const [existing] = await db.select().from(bookStoreSettings).where(eq(bookStoreSettings.id, 'default')).limit(1);

    const payload = {
      storeName: String(req.body?.storeName ?? existing?.storeName ?? 'FAIZA BOOKS').trim().slice(0, 80),
      tagline: String(req.body?.tagline ?? existing?.tagline ?? '').trim().slice(0, 160),
      supportEmail: String(req.body?.supportEmail ?? existing?.supportEmail ?? '').trim().slice(0, 120),
      supportPhone: String(req.body?.supportPhone ?? existing?.supportPhone ?? '').trim().slice(0, 40),
      watermarkEnabled: typeof req.body?.watermarkEnabled === 'boolean' ? req.body.watermarkEnabled : (existing?.watermarkEnabled ?? true),
      allowGuestPreview: typeof req.body?.allowGuestPreview === 'boolean' ? req.body.allowGuestPreview : (existing?.allowGuestPreview ?? true),
      globalPreviewPageLimit: Number.isFinite(Number(req.body?.globalPreviewPageLimit)) ? previewLimit : (existing?.globalPreviewPageLimit ?? 2),
      recommendationsEnabled: typeof req.body?.recommendationsEnabled === 'boolean' ? req.body.recommendationsEnabled : (existing?.recommendationsEnabled ?? true),
      priceDropAlertsEnabled: typeof req.body?.priceDropAlertsEnabled === 'boolean' ? req.body.priceDropAlertsEnabled : (existing?.priceDropAlertsEnabled ?? true),
      emailAlertsEnabled: typeof req.body?.emailAlertsEnabled === 'boolean' ? req.body.emailAlertsEnabled : (existing?.emailAlertsEnabled ?? false),
      readingGoalsEnabled: typeof req.body?.readingGoalsEnabled === 'boolean' ? req.body.readingGoalsEnabled : (existing?.readingGoalsEnabled ?? true),
      offlineReadingEnabled: typeof req.body?.offlineReadingEnabled === 'boolean' ? req.body.offlineReadingEnabled : (existing?.offlineReadingEnabled ?? true),
      manualPaymentsOnly: typeof req.body?.manualPaymentsOnly === 'boolean' ? req.body.manualPaymentsOnly : (existing?.manualPaymentsOnly ?? true),
      manualPaymentGuide: String(req.body?.manualPaymentGuide ?? existing?.manualPaymentGuide ?? '').trim().slice(0, 2000),
      priceDropTemplate: String(req.body?.priceDropTemplate ?? existing?.priceDropTemplate ?? '').trim().slice(0, 600),
      refundPolicyText: String(req.body?.refundPolicyText ?? existing?.refundPolicyText ?? '').trim().slice(0, 2000),
      backupSchedule: req.body?.backupSchedule !== undefined ? backupSchedule : (existing?.backupSchedule ?? 'manual'),
      backupRetentionDays: Number.isFinite(Number(req.body?.backupRetentionDays)) ? retentionDays : (existing?.backupRetentionDays ?? 30),
      updatedAt: new Date(),
    };

    const [saved] = await db
      .insert(bookStoreSettings)
      .values({ id: 'default', ...payload })
      .onConflictDoUpdate({
        target: bookStoreSettings.id,
        set: payload,
      })
      .returning();
    await logBookAudit(req.dbUser!.id, 'UPDATE_SETTINGS', 'settings', 'default');
    res.json({ settings: saved });
  });

  // Audit logs
  adminRouter.get('/audit-logs', async (_req, res) => {
    const rows = await db
      .select({
        id: bookAdminAuditLogs.id,
        adminUserId: bookAdminAuditLogs.adminUserId,
        adminEmail: users.email,
        action: bookAdminAuditLogs.action,
        targetType: bookAdminAuditLogs.targetType,
        targetId: bookAdminAuditLogs.targetId,
        details: bookAdminAuditLogs.detailsJson,
        createdAt: bookAdminAuditLogs.createdAt,
      })
      .from(bookAdminAuditLogs)
      .leftJoin(users, eq(bookAdminAuditLogs.adminUserId, users.id))
      .orderBy(desc(bookAdminAuditLogs.createdAt))
      .limit(120);
    res.json({
      logs: rows.map((r) => ({
        id: r.id,
        adminUserId: r.adminUserId,
        adminEmail: r.adminEmail || 'admin',
        action: r.action,
        targetType: r.targetType,
        targetId: r.targetId,
        details: (r.details || {}) as Record<string, unknown>,
        createdAt: r.createdAt.toISOString(),
      })),
    });
  });

  adminRouter.use((err: unknown, _req: Request, res: Response, next: express.NextFunction) => {
    if (err instanceof multer.MulterError) {
      const msg =
        err.code === 'LIMIT_FILE_SIZE'
          ? 'Uploaded file exceeds the maximum allowed size (80 MB for books, 8 MB for covers).'
          : err.message;
      res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: msg });
      return;
    }
    next(err);
  });

  router.use('/admin/books', adminRouter);

  return router;
}
