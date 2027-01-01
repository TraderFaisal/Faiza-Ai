import { auth } from '../lib/firebase.ts';
import { getDeviceHeaders } from './deviceClient.ts';
import { resolveApiUrl } from '../utils/nativeRuntime.ts';
import { extractHttpErrorDetail, fetchWithRetry, safeParseJsonResponse } from '../utils/safeJson.ts';
import type {
  BookBackupRecordItem,
  BookBannerItem,
  BookBulkImportJobItem,
  BookBundleItem,
  BookFavoriteQuoteItem,
  BookFlashSaleCampaign,
  BookGiftItem,
  BookHomepageSectionItem,
  BookItem,
  BookOrderRecord,
  BookPriceAlertItem,
  BookReadingStats,
  BookRecommendationSection,
  BookRefundRequestItem,
  BookSeoSettingsItem,
  BookSubscriptionItem,
  BookSubscriptionPlanItem,
  BookVersionItem,
} from '../types/books.ts';

async function authHeaders(required = true, isFormData = false): Promise<Record<string, string>> {
  const user = auth.currentUser;
  const headers: Record<string, string> = {};
  if (!isFormData) headers['Content-Type'] = 'application/json';
  if (user) {
    const token = await user.getIdToken();
    headers.Authorization = `Bearer ${token}`;
    Object.assign(headers, getDeviceHeaders(user.uid));
  } else if (required) {
    throw new Error('Please sign in to continue.');
  }
  return headers;
}

async function reqJson<T>(path: string, init: RequestInit = {}, requireLogin = true): Promise<T> {
  const isFormData = init.body instanceof FormData;
  const headers = await authHeaders(requireLogin, isFormData);
  const res = await fetchWithRetry(resolveApiUrl(path), {
    ...init,
    headers: { ...headers, ...(init.headers || {}) },
  });
  if (!res.ok) {
    const detail = await extractHttpErrorDetail(res, `Books V2 API (${path})`);
    throw new Error(detail.message);
  }
  return safeParseJsonResponse<T>(res, `Books V2 API (${path})`);
}

async function downloadAuthFile(path: string, fallbackName: string): Promise<void> {
  const headers = await authHeaders(true, true);
  const res = await fetchWithRetry(resolveApiUrl(path), { headers });
  if (!res.ok) {
    const detail = await extractHttpErrorDetail(res, `Books V2 Download (${path})`);
    throw new Error(detail.message);
  }
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (ct.includes('text/html') || ct.includes('application/xhtml')) {
    await safeParseJsonResponse(res, `Books V2 Download (${path})`);
  }
  const blob = await res.blob();
  const disp = res.headers.get('content-disposition') || '';
  const match = disp.match(/filename="?([^"]+)"?/i);
  const filename = match?.[1] || fallbackName;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export interface HomepageV2Payload {
  sections: BookHomepageSectionItem[];
  banners: BookBannerItem[];
  recommendationsEnabled: boolean;
  readingGoalsEnabled: boolean;
  offlineReadingEnabled: boolean;
  manualPaymentsOnly: boolean;
  manualPaymentGuide: string;
  globalPreviewPageLimit: number;
  refundPolicyText: string;
  seo: BookSeoSettingsItem | null;
}

export interface ManualOrderFields {
  paymentMethod?: string;
  senderNumber: string;
  transactionId: string;
  paymentChannelLabel: string;
}

export const booksV2Client = {
  // Public
  getHomepage: () => reqJson<HomepageV2Payload>('/api/books/v2/homepage', {}, false),
  trackBannerEvent: (id: string, eventType: 'impression' | 'click') =>
    reqJson<{ ok: boolean }>(
      `/api/books/v2/banners/${encodeURIComponent(id)}/event`,
      { method: 'POST', body: JSON.stringify({ eventType }) },
      false
    ).catch(() => ({ ok: false })),
  getFlashSales: () =>
    reqJson<{ campaigns: BookFlashSaleCampaign[]; serverNow: string }>('/api/books/v2/flash-sales', {}, false),
  getRecommendations: (bookId?: string) => {
    const qs = bookId ? `?bookId=${encodeURIComponent(bookId)}` : '';
    return reqJson<{ sections: BookRecommendationSection[]; enabled: boolean }>(
      `/api/books/v2/recommendations${qs}`,
      {},
      false
    );
  },
  dismissRecommendation: (bookId: string) =>
    reqJson<{ ok: boolean }>('/api/books/v2/recommendations/dismiss', {
      method: 'POST',
      body: JSON.stringify({ bookId }),
    }),
  getPreviewPdfUrl: (bookId: string) => resolveApiUrl(`/api/books/v2/${encodeURIComponent(bookId)}/preview-pdf`),
  getBundles: () => reqJson<{ bundles: BookBundleItem[] }>('/api/books/v2/bundles', {}, false),
  getMembershipPlans: () =>
    reqJson<{ plans: BookSubscriptionPlanItem[]; manualPaymentsOnly: boolean; scopeNote?: string }>(
      '/api/books/v2/membership-plans',
      {},
      false
    ),

  // Alerts
  getAlerts: () => reqJson<{ alerts: BookPriceAlertItem[]; unreadCount: number }>('/api/books/v2/alerts'),
  markAlertsRead: () => reqJson<{ ok: boolean }>('/api/books/v2/alerts/mark-read', { method: 'POST' }),

  // Reading stats, streak, goals, sync
  getReadingStats: () => reqJson<BookReadingStats>('/api/books/v2/reading-stats'),
  updateReadingGoals: (payload: {
    monthlyBookGoal: number;
    dailyMinutesGoal: number;
    timezone: string;
    remindersEnabled: boolean;
  }) => reqJson<{ ok: boolean }>('/api/books/v2/reading-goals', { method: 'PUT', body: JSON.stringify(payload) }),
  recordReadingActivity: (payload: { bookId: string; secondsDelta: number; pagesDelta: number }) =>
    reqJson<{ ok: boolean; currentStreak?: number; longestStreak?: number; qualifiesStreak?: boolean }>(
      '/api/books/v2/reading-activity',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  syncOfflineProgress: (
    items: Array<{
      bookId: string;
      currentPage: number;
      totalPages: number;
      progressPercent: number;
      bookmarks?: number[];
      readerTheme?: 'light' | 'dark' | 'sepia';
      clientUpdatedAt: string;
    }>,
    deviceId: string
  ) =>
    reqJson<{ synced: number; results?: Array<{ bookId: string; status: string }> }>('/api/books/v2/sync/progress', {
      method: 'POST',
      body: JSON.stringify({ items, deviceId }),
    }),

  // Quotes
  getQuotes: (bookId?: string) => {
    const qs = bookId ? `?bookId=${encodeURIComponent(bookId)}` : '';
    return reqJson<{ quotes: BookFavoriteQuoteItem[] }>(`/api/books/v2/quotes${qs}`);
  },
  createQuote: (payload: {
    bookId?: string | null;
    bookTitle: string;
    authorName?: string;
    pageNumber?: number;
    quoteText: string;
    personalNote?: string;
    themeKey?: string;
  }) =>
    reqJson<{ quote: BookFavoriteQuoteItem }>('/api/books/v2/quotes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateQuote: (id: string, payload: { personalNote?: string; themeKey?: string }) =>
    reqJson<{ quote: BookFavoriteQuoteItem }>(`/api/books/v2/quotes/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteQuote: (id: string) =>
    reqJson<{ ok: boolean }>(`/api/books/v2/quotes/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Offline Authorization
  authorizeOffline: (bookId: string, deviceId: string) =>
    reqJson<{
      allowed: boolean;
      downloadUrl?: string;
      streamUrl?: string;
      expiresAt?: string | null;
      disclaimer: string;
    }>('/api/books/v2/offline/authorize', {
      method: 'POST',
      body: JSON.stringify({ bookId, deviceId }),
    }),

  // Refunds
  getMyRefunds: () => reqJson<{ refunds: BookRefundRequestItem[] }>('/api/books/v2/refunds/mine'),
  requestRefund: (payload: { orderId: string; reason: string; details?: string }) =>
    reqJson<{ refund: BookRefundRequestItem }>('/api/books/v2/refunds', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Gifts
  getMyGifts: () => reqJson<{ sent: BookGiftItem[]; received: BookGiftItem[] }>('/api/books/v2/gifts/mine'),
  orderGift: (payload: { bookId: string; recipientEmail: string; message?: string } & ManualOrderFields) =>
    reqJson<{ gift: BookGiftItem; order: BookOrderRecord }>('/api/books/v2/gifts/order', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  claimGift: (giftCode: string) =>
    reqJson<{ ok: boolean; bookId: string; bookTitle: string }>('/api/books/v2/gifts/claim', {
      method: 'POST',
      body: JSON.stringify({ giftCode }),
    }),

  // Bundles
  orderBundle: (bundleId: string, payload: ManualOrderFields) =>
    reqJson<{ order: BookOrderRecord }>(`/api/books/v2/bundles/${encodeURIComponent(bundleId)}/order`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Bookstore-Only Membership
  getMyMembership: () =>
    reqJson<{
      active: BookSubscriptionItem | null;
      history: BookSubscriptionItem[];
      scopeNote?: string;
    }>('/api/books/v2/membership/mine'),
  orderMembership: (planId: string, payload: ManualOrderFields) =>
    reqJson<{ order: BookOrderRecord; subscription: BookSubscriptionItem }>(
      `/api/books/v2/membership/${encodeURIComponent(planId)}/order`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  // =========================================================================
  // ADMIN V2
  // =========================================================================
  admin: {
    // Flash sales
    getFlashSales: () => reqJson<{ campaigns: BookFlashSaleCampaign[] }>('/api/admin/books/v2/flash-sales'),
    createFlashSale: (payload: {
      title: string;
      subtitle?: string;
      campaignType: 'flash_sale' | 'daily_deal';
      startsAt: string;
      endsAt: string;
      priority?: number;
      maxPurchasesPerUser?: number | null;
      isActive?: boolean;
      items: Array<{ bookId: string; discountPercent?: number | null; fixedPriceBdt?: number | null; stockLimit?: number | null }>;
    }) =>
      reqJson<{ campaign: BookFlashSaleCampaign }>('/api/admin/books/v2/flash-sales', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    toggleFlashSale: (id: string, isActive: boolean) =>
      reqJson<{ campaign: BookFlashSaleCampaign }>(`/api/admin/books/v2/flash-sales/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive }),
      }),
    deleteFlashSale: (id: string) =>
      reqJson<{ ok: boolean }>(`/api/admin/books/v2/flash-sales/${encodeURIComponent(id)}`, { method: 'DELETE' }),

    // Refunds
    getRefunds: () => reqJson<{ refunds: BookRefundRequestItem[] }>('/api/admin/books/v2/refunds'),
    updateRefund: (
      id: string,
      payload: { status: BookRefundRequestItem['status']; refundTxId?: string; internalNote?: string; customerNote?: string }
    ) =>
      reqJson<{ refund: BookRefundRequestItem }>(`/api/admin/books/v2/refunds/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),

    // Versions & PDF Replacement
    getBookVersions: (bookId: string) =>
      reqJson<{ versions: BookVersionItem[] }>(`/api/admin/books/v2/books/${encodeURIComponent(bookId)}/versions`),
    replaceBookPdf: (bookId: string, file: File, note: string) => {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('note', note);
      return reqJson<{ version: BookVersionItem }>(
        `/api/admin/books/v2/books/${encodeURIComponent(bookId)}/replace-pdf`,
        { method: 'POST', body: fd }
      );
    },
    restoreBookVersion: (bookId: string, versionId: string) =>
      reqJson<{ ok: boolean }>(
        `/api/admin/books/v2/books/${encodeURIComponent(bookId)}/versions/${encodeURIComponent(versionId)}/restore`,
        { method: 'POST' }
      ),

    // Bulk Imports
    getBulkImports: () => reqJson<{ jobs: BookBulkImportJobItem[] }>('/api/admin/books/v2/bulk-imports'),
    uploadBulkImport: (file: File) => {
      const fd = new FormData();
      fd.append('file', file);
      return reqJson<{ job: BookBulkImportJobItem }>('/api/admin/books/v2/bulk-imports', {
        method: 'POST',
        body: fd,
      });
    },

    // Encrypted Backups
    getBackups: () => reqJson<{ backups: BookBackupRecordItem[] }>('/api/admin/books/v2/backups'),
    createBackup: () => reqJson<{ backup: BookBackupRecordItem }>('/api/admin/books/v2/backups', { method: 'POST' }),
    downloadBackup: (id: string, filename: string) =>
      downloadAuthFile(`/api/admin/books/v2/backups/${encodeURIComponent(id)}/download`, filename),
    restoreBackup: (id: string) =>
      reqJson<{ ok: boolean; preRestoreBackupId?: string }>(`/api/admin/books/v2/backups/${encodeURIComponent(id)}/restore`, {
        method: 'POST',
        body: JSON.stringify({ confirm: true }),
      }),
    deleteBackup: (id: string) =>
      reqJson<{ ok: boolean }>(`/api/admin/books/v2/backups/${encodeURIComponent(id)}`, { method: 'DELETE' }),

    // Homepage Sections
    getHomepageSections: () => reqJson<{ sections: BookHomepageSectionItem[] }>('/api/admin/books/v2/homepage-sections'),
    updateHomepageSection: (id: string, payload: Partial<BookHomepageSectionItem>) =>
      reqJson<{ section: BookHomepageSectionItem }>(`/api/admin/books/v2/homepage-sections/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),

    // Banners
    getBanners: () => reqJson<{ banners: BookBannerItem[] }>('/api/admin/books/v2/banners'),
    createBanner: (payload: {
      title: string;
      subtitle?: string;
      imageUrl?: string;
      ctaText?: string;
      destinationUrl?: string;
      targetCollection?: string;
      bannerType?: string;
      priority?: number;
      startsAt?: string;
      endsAt?: string;
      isEnabled?: boolean;
      imageFile?: File | null;
    }) => {
      const fd = new FormData();
      fd.append('title', payload.title);
      if (payload.subtitle) fd.append('subtitle', payload.subtitle);
      if (payload.imageUrl) fd.append('imageUrl', payload.imageUrl);
      if (payload.ctaText) fd.append('ctaText', payload.ctaText);
      if (payload.destinationUrl) fd.append('destinationUrl', payload.destinationUrl);
      if (payload.targetCollection) fd.append('targetCollection', payload.targetCollection);
      if (payload.bannerType) fd.append('bannerType', payload.bannerType);
      if (payload.priority !== undefined) fd.append('priority', String(payload.priority));
      if (payload.startsAt) fd.append('startsAt', payload.startsAt);
      if (payload.endsAt) fd.append('endsAt', payload.endsAt);
      fd.append('isEnabled', String(payload.isEnabled !== false));
      if (payload.imageFile) fd.append('image', payload.imageFile);
      return reqJson<{ banner: BookBannerItem }>('/api/admin/books/v2/banners', { method: 'POST', body: fd });
    },
    deleteBanner: (id: string) =>
      reqJson<{ ok: boolean }>(`/api/admin/books/v2/banners/${encodeURIComponent(id)}`, { method: 'DELETE' }),

    // SEO
    getSeo: () => reqJson<{ seo: BookSeoSettingsItem }>('/api/admin/books/v2/seo'),
    updateSeo: (payload: BookSeoSettingsItem) =>
      reqJson<{ seo: BookSeoSettingsItem }>('/api/admin/books/v2/seo', {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),

    // Recommendations
    getRecommendations: () =>
      reqJson<{
        configs: Array<{
          sectionKey: string;
          title: string;
          sourceType: string;
          isEnabled: boolean;
          sortOrder: number;
          pinnedBookIdsJson: string[];
        }>;
      }>('/api/admin/books/v2/recommendations'),
    updateRecommendation: (
      sectionKey: string,
      payload: { title: string; sourceType: string; isEnabled: boolean; pinnedBookIds: string[] }
    ) =>
      reqJson<{ config: unknown }>(`/api/admin/books/v2/recommendations/${encodeURIComponent(sectionKey)}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),

    // Price Alert Logs
    getPriceAlerts: () =>
      reqJson<{
        logs: Array<{
          id: string;
          bookTitle: string | null;
          userEmail: string | null;
          alertType: string;
          oldPriceBdt: number;
          newPriceBdt: number;
          channel: string;
          deliveryStatus: string;
          createdAt: string;
        }>;
      }>('/api/admin/books/v2/price-alerts'),

    // Memberships
    getMemberships: () =>
      reqJson<{ plans: BookSubscriptionPlanItem[]; subscriptions: BookSubscriptionItem[] }>(
        '/api/admin/books/v2/memberships'
      ),
    updateMembershipPlan: (
      id: string,
      payload: {
        name: string;
        priceBdt: number;
        originalPriceBdt: number;
        description: string;
        memberDiscountPercent: number;
        benefits: string[];
        isEnabled: boolean;
      }
    ) =>
      reqJson<{ plan: BookSubscriptionPlanItem }>(
        `/api/admin/books/v2/membership-plans/${encodeURIComponent(id)}`,
        { method: 'PUT', body: JSON.stringify(payload) }
      ),

    // Gifts
    getGifts: () => reqJson<{ gifts: BookGiftItem[] }>('/api/admin/books/v2/gifts'),

    // Bundles
    getBundles: () =>
      reqJson<{ bundles: Array<BookBundleItem & { bookIds: string[] }> }>('/api/admin/books/v2/bundles'),
    createBundle: (payload: {
      title: string;
      description?: string;
      bookIds: string[];
      bundlePriceBdt: number;
      reduceForOwned?: boolean;
      isFeatured?: boolean;
      isEnabled?: boolean;
    }) =>
      reqJson<{ bundle: BookBundleItem }>('/api/admin/books/v2/bundles', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    deleteBundle: (id: string) =>
      reqJson<{ ok: boolean }>(`/api/admin/books/v2/bundles/${encodeURIComponent(id)}`, { method: 'DELETE' }),

    // Reports Export
    exportReportCsv: (type: 'orders' | 'books' | 'users' | 'logs') =>
      downloadAuthFile(`/api/admin/books/v2/reports/export?type=${type}`, `faiza-books-${type}-report.csv`),
  },
};

export type { BookItem };
