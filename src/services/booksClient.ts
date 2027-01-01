import { auth } from '../lib/firebase.ts';
import { getDeviceHeaders } from './deviceClient.ts';
import { resolveApiUrl } from '../utils/nativeRuntime.ts';
import { extractHttpErrorDetail, fetchWithRetry, safeParseJsonResponse } from '../utils/safeJson.ts';
import type {
  BookAdminUserSummary,
  BookAnalyticsOverview,
  BookAuditLogEntry,
  BookAuthorItem,
  BookCategoryItem,
  BookCouponItem,
  BookGatewayId,
  BookGatewayPublicConfig,
  BookItem,
  BookLibraryEntry,
  BookOrderRecord,
  BookPaymentMethod,
  BookPublisherItem,
  BookReviewItem,
  BookStoreSettings,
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
    const detail = await extractHttpErrorDetail(res, `Books API (${path})`);
    const err = new Error(detail.message) as Error & { code?: string; status?: number };
    err.code = detail.code;
    err.status = res.status;
    throw err;
  }
  return safeParseJsonResponse<T>(res, `Books API (${path})`);
}

async function uploadWithProgress<T>(
  path: string,
  formData: FormData,
  onProgress?: (pct: number) => void
): Promise<T> {
  const headers = await authHeaders(true, true);
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', resolveApiUrl(path));
    for (const [k, v] of Object.entries(headers)) {
      xhr.setRequestHeader(k, v);
    }
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && onProgress) {
        onProgress(Math.min(100, Math.round((ev.loaded / ev.total) * 100)));
      }
    };
    xhr.onload = () => {
      const raw = (xhr.responseText || '').trim();
      const head = raw.slice(0, 128).toLowerCase();
      if (head.startsWith('<!doctype') || head.startsWith('<html')) {
        reject(
          new Error(
            'Books upload received an HTML page instead of JSON. Reload the page to refresh your session and retry.'
          )
        );
        return;
      }
      try {
        const json = JSON.parse(raw || '{}') as T & { error?: string };
        if (xhr.status >= 200 && xhr.status < 300) resolve(json);
        else reject(new Error(json.error || `Upload failed (${xhr.status})`));
      } catch {
        reject(new Error(`Upload failed (${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error('Network error during upload.'));
    xhr.send(formData);
  });
}

export const booksClient = {
  // Storefront
  getSettings: () => reqJson<{ settings: BookStoreSettings }>('/api/books/settings', {}, false),
  getCategories: () => reqJson<{ categories: BookCategoryItem[] }>('/api/books/categories', {}, false),
  getAuthors: () => reqJson<{ authors: BookAuthorItem[] }>('/api/books/authors', {}, false),
  getPublishers: () => reqJson<{ publishers: BookPublisherItem[] }>('/api/books/publishers', {}, false),
  getPaymentMethods: () =>
    reqJson<{
      source?: string;
      centralMethods?: Array<{
        id: string;
        code: string;
        label: string;
        accountValue: string;
        accountType: string;
        instructions: string;
        accentColor: string;
        isActive: boolean;
        displayOrder: number;
      }>;
      stripeEnabled?: boolean;
      methods: Array<Omit<BookGatewayPublicConfig, 'configuredKeys' | 'updatedAt'>>;
    }>('/api/books/payment-methods', {}, false),
  getCatalog: (params: {
    q?: string;
    category?: string;
    collection?: string;
    language?: string;
    sort?: string;
    page?: number;
    limit?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.category) qs.set('category', params.category);
    if (params.collection) qs.set('collection', params.collection);
    if (params.language) qs.set('language', params.language);
    if (params.sort) qs.set('sort', params.sort);
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    return reqJson<{ books: BookItem[]; total: number; page: number; limit: number }>(
      `/api/books/catalog?${qs.toString()}`,
      {},
      false
    );
  },
  getBookDetail: (idOrSlug: string) =>
    reqJson<{ book: BookItem; reviews: BookReviewItem[] }>(
      `/api/books/${encodeURIComponent(idOrSlug)}`,
      {},
      false
    ),

  // Customer actions
  claimFreeBook: (bookId: string) =>
    reqJson<{ ok: boolean; message: string }>(`/api/books/${encodeURIComponent(bookId)}/claim-free`, {
      method: 'POST',
    }),
  toggleWishlist: (bookId: string) =>
    reqJson<{ wishlisted: boolean }>(`/api/books/${encodeURIComponent(bookId)}/wishlist`, {
      method: 'POST',
    }),
  getWishlist: () => reqJson<{ books: BookItem[] }>('/api/books/user/wishlist'),
  submitReview: (bookId: string, rating: number, comment: string) =>
    reqJson<{ ok: boolean; ratingAvg: number; ratingCount: number }>(
      `/api/books/${encodeURIComponent(bookId)}/reviews`,
      { method: 'POST', body: JSON.stringify({ rating, comment }) }
    ),
  validateCoupon: (code: string, subtotalBdt: number) =>
    reqJson<{ valid: boolean; code: string; discountBdt: number; finalTotalBdt: number }>(
      '/api/books/coupons/validate',
      { method: 'POST', body: JSON.stringify({ code, subtotalBdt }) }
    ),
  createOrder: (payload: {
    bookId: string;
    paymentMethod: BookPaymentMethod;
    couponCode?: string;
    senderNumber?: string;
    transactionId?: string;
    idempotencyKey?: string;
  }) =>
    reqJson<{
      order: BookOrderRecord;
      unlockedImmediately?: boolean;
      redirectUrl?: string;
      message?: string;
      duplicate?: boolean;
    }>('/api/books/orders', { method: 'POST', body: JSON.stringify(payload) }),
  getMyOrders: () => reqJson<{ orders: BookOrderRecord[] }>('/api/books/orders/mine'),

  // Library & Secure Reader
  getLibrary: () => reqJson<{ entries: BookLibraryEntry[] }>('/api/books/user/library'),
  toggleFavorite: (bookId: string, isFavorite: boolean) =>
    reqJson<{ ok: boolean; isFavorite: boolean }>(`/api/books/user/library/${encodeURIComponent(bookId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ isFavorite }),
    }),
  saveProgress: (
    bookId: string,
    payload: {
      currentPage: number;
      totalPages: number;
      bookmarks?: number[];
      readerTheme?: 'light' | 'dark' | 'sepia';
    }
  ) =>
    reqJson<{ ok: boolean; currentPage: number; totalPages: number; progressPercent: number }>(
      `/api/books/${encodeURIComponent(bookId)}/progress`,
      { method: 'PUT', body: JSON.stringify(payload) }
    ),
  issueAccessToken: (bookId: string, mode: 'read' | 'download') =>
    reqJson<{
      token: string;
      streamUrl: string;
      format: 'pdf' | 'epub';
      filename: string;
      expiresInSec: number;
      watermark: {
        buyerName: string;
        buyerEmail: string;
        reference: string;
        date: string;
      } | null;
    }>(`/api/books/${encodeURIComponent(bookId)}/access-token`, {
      method: 'POST',
      body: JSON.stringify({ mode }),
    }),

  // Admin
  adminGetAnalytics: () =>
    reqJson<{ overview: BookAnalyticsOverview }>('/api/admin/books/analytics'),
  adminListBooks: () => reqJson<{ books: BookItem[] }>('/api/admin/books/list'),
  adminCreateBook: (payload: Record<string, unknown>) =>
    reqJson<{ book: BookItem }>('/api/admin/books', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminUpdateBook: (id: string, payload: Record<string, unknown>) =>
    reqJson<{ book: BookItem }>(`/api/admin/books/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  adminDeleteBook: (id: string) =>
    reqJson<{ ok: boolean }>(`/api/admin/books/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  adminUploadFile: (id: string, file: File, onProgress?: (pct: number) => void) => {
    const fd = new FormData();
    fd.append('file', file);
    return uploadWithProgress<{ file: { id: string; format: string; sizeBytes: number; originalFilename: string } }>(
      `/api/admin/books/${encodeURIComponent(id)}/upload-file`,
      fd,
      onProgress
    );
  },
  adminUploadCover: (id: string, file: File, onProgress?: (pct: number) => void) => {
    const fd = new FormData();
    fd.append('cover', file);
    return uploadWithProgress<{ coverUrl: string }>(
      `/api/admin/books/${encodeURIComponent(id)}/upload-cover`,
      fd,
      onProgress
    );
  },

  adminGetCategories: () => reqJson<{ categories: BookCategoryItem[] }>('/api/admin/books/categories'),
  adminCreateCategory: (payload: { name: string; description?: string; sortOrder?: number; isActive?: boolean }) =>
    reqJson<{ category: BookCategoryItem }>('/api/admin/books/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminUpdateCategory: (id: string, payload: Partial<BookCategoryItem>) =>
    reqJson<{ category: BookCategoryItem }>(`/api/admin/books/categories/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  adminDeleteCategory: (id: string) =>
    reqJson<{ ok: boolean }>(`/api/admin/books/categories/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  adminGetAuthors: () => reqJson<{ authors: BookAuthorItem[] }>('/api/admin/books/authors'),
  adminCreateAuthor: (payload: { name: string; bio?: string }) =>
    reqJson<{ author: BookAuthorItem }>('/api/admin/books/authors', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminDeleteAuthor: (id: string) =>
    reqJson<{ ok: boolean }>(`/api/admin/books/authors/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  adminGetPublishers: () => reqJson<{ publishers: BookPublisherItem[] }>('/api/admin/books/publishers'),
  adminCreatePublisher: (payload: { name: string; description?: string; website?: string }) =>
    reqJson<{ publisher: BookPublisherItem }>('/api/admin/books/publishers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminDeletePublisher: (id: string) =>
    reqJson<{ ok: boolean }>(`/api/admin/books/publishers/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  adminGetCoupons: () => reqJson<{ coupons: BookCouponItem[] }>('/api/admin/books/coupons'),
  adminCreateCoupon: (payload: {
    code: string;
    discountType: 'percent' | 'fixed';
    discountValue: number;
    minOrderBdt?: number;
    maxDiscountBdt?: number | null;
    usageLimit?: number | null;
    expiresAt?: string | null;
  }) =>
    reqJson<{ coupon: BookCouponItem }>('/api/admin/books/coupons', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminDeleteCoupon: (id: string) =>
    reqJson<{ ok: boolean }>(`/api/admin/books/coupons/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  adminGetOrders: (status = 'all') =>
    reqJson<{ orders: BookOrderRecord[] }>(`/api/admin/books/orders?status=${encodeURIComponent(status)}`),
  adminUpdateOrder: (id: string, action: 'approve' | 'reject' | 'refund', adminNote?: string) =>
    reqJson<{ order: BookOrderRecord; alreadyPaid?: boolean }>(
      `/api/admin/books/orders/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify({ action, adminNote }) }
    ),
  adminExportOrdersCsv: async () => {
    const headers = await authHeaders(true, false);
    const res = await fetchWithRetry(resolveApiUrl('/api/admin/books/orders/export-csv'), { headers });
    if (!res.ok) {
      const detail = await extractHttpErrorDetail(res, 'Books Orders CSV Export');
      throw new Error(detail.message);
    }
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (ct.includes('text/html') || ct.includes('application/xhtml')) {
      await safeParseJsonResponse(res, 'Books Orders CSV Export');
    }
    return res.blob();
  },

  adminGetGateways: () =>
    reqJson<{ gateways: BookGatewayPublicConfig[] }>('/api/admin/books/gateways'),
  adminSaveGateway: (
    gateway: BookGatewayId,
    payload: {
      isEnabled: boolean;
      mode: 'sandbox' | 'production';
      displayLabel?: string;
      merchantNumber?: string;
      instructions?: string;
      credentials?: Record<string, string>;
    }
  ) =>
    reqJson<{ gateway: BookGatewayPublicConfig }>(`/api/admin/books/gateways/${gateway}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  adminGetPayments: () =>
    reqJson<{
      payments: Array<{
        id: string;
        orderId: string;
        orderRef: string;
        userEmail: string;
        gateway: string;
        mode: string;
        amountBdt: number;
        transactionId: string | null;
        status: string;
        verifiedOnServer: boolean;
        createdAt: string;
      }>;
    }>('/api/admin/books/payments'),

  adminGetUsers: (q = '') =>
    reqJson<{ users: BookAdminUserSummary[] }>(`/api/admin/books/users?q=${encodeURIComponent(q)}`),
  adminGrantBookAccess: (userId: number, bookId: string) =>
    reqJson<{ ok: boolean }>(`/api/admin/books/users/${userId}/grant`, {
      method: 'POST',
      body: JSON.stringify({ bookId }),
    }),
  adminRevokeBookAccess: (userId: number, bookId: string, reason?: string) =>
    reqJson<{ ok: boolean }>(`/api/admin/books/users/${userId}/revoke`, {
      method: 'POST',
      body: JSON.stringify({ bookId, reason }),
    }),

  adminGetSettings: () => reqJson<{ settings: BookStoreSettings }>('/api/admin/books/settings'),
  adminSaveSettings: (payload: Partial<BookStoreSettings>) =>
    reqJson<{ settings: BookStoreSettings }>('/api/admin/books/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  adminGetAuditLogs: () => reqJson<{ logs: BookAuditLogEntry[] }>('/api/admin/books/audit-logs'),
};
