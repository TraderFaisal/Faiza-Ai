import { auth } from '../../lib/firebase.ts';
import { getDeviceHeaders } from '../deviceClient.ts';
import { resolveApiUrl } from '../../utils/nativeRuntime.ts';
import { safeParseJsonResponse } from '../../utils/safeJson.ts';
import type { TemplateStudioKind } from './templatePricing.ts';

export interface TemplatePurchaseRecord {
  id: string;
  userId?: number;
  userEmail?: string | null;
  studio: TemplateStudioKind;
  templateId: string;
  templateName: string;
  planTier: string;
  amountBdt: number;
  paymentMethod: string;
  senderNumber: string | null;
  transactionId: string;
  paymentReference: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  adminNote: string | null;
  createdAt: string;
  reviewedAt: string | null;
}

export interface MyTemplatePurchasesResponse {
  unlockedIds: string[];
  pendingIds: string[];
  purchases: TemplatePurchaseRecord[];
}

const CACHE_KEY = 'faiza_template_purchases_cache_v1';

async function buildAuthHeaders(extra?: Record<string, string>): Promise<Record<string, string> | null> {
  const user = auth.currentUser;
  if (!user) return null;
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    ...getDeviceHeaders(user.uid),
    ...(extra || {}),
  };
}

export function readCachedTemplatePurchases(): MyTemplatePurchasesResponse {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return { unlockedIds: [], pendingIds: [], purchases: [] };
    const parsed = JSON.parse(raw) as Partial<MyTemplatePurchasesResponse>;
    return {
      unlockedIds: Array.isArray(parsed.unlockedIds) ? parsed.unlockedIds : [],
      pendingIds: Array.isArray(parsed.pendingIds) ? parsed.pendingIds : [],
      purchases: Array.isArray(parsed.purchases) ? parsed.purchases : [],
    };
  } catch {
    return { unlockedIds: [], pendingIds: [], purchases: [] };
  }
}

function writeCachedTemplatePurchases(data: MyTemplatePurchasesResponse) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota
  }
}

export async function fetchMyTemplatePurchases(): Promise<MyTemplatePurchasesResponse> {
  const headers = await buildAuthHeaders();
  if (!headers) return { unlockedIds: [], pendingIds: [], purchases: [] };
  const res = await fetch(resolveApiUrl('/api/template-purchases/mine'), {
    headers,
    credentials: 'include',
  });
  if (!res.ok) {
    if (res.status === 401) return { unlockedIds: [], pendingIds: [], purchases: [] };
    return readCachedTemplatePurchases();
  }
  const data = await safeParseJsonResponse<MyTemplatePurchasesResponse>(
    res,
    'Template Purchases API'
  );
  writeCachedTemplatePurchases(data);
  return data;
}

export async function submitSingleTemplateOrder(payload: {
  studio: TemplateStudioKind;
  templateId: string;
  templateName: string;
  paymentMethod: string;
  senderNumber: string;
  transactionId: string;
}): Promise<{ purchase: TemplatePurchaseRecord; message: string }> {
  const headers = await buildAuthHeaders();
  if (!headers) {
    throw new Error('Please sign in first to submit a payment order.');
  }
  const res = await fetch(resolveApiUrl('/api/template-purchases/order'), {
    method: 'POST',
    headers,
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => ({}))) as {
    purchase?: TemplatePurchaseRecord;
    message?: string;
    error?: string;
  };
  if (!res.ok || !data.purchase) {
    throw new Error(data.error || 'Could not submit your manual payment order.');
  }
  return { purchase: data.purchase, message: data.message || 'Order submitted for verification.' };
}

export async function fetchAdminTemplatePurchases(status = 'ALL'): Promise<TemplatePurchaseRecord[]> {
  const headers = await buildAuthHeaders();
  if (!headers) {
    throw new Error('Admin authentication required.');
  }
  const q = status && status !== 'ALL' ? `?status=${encodeURIComponent(status)}` : '';
  const res = await fetch(resolveApiUrl(`/api/admin/template-purchases${q}`), {
    headers,
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error('Failed to load template purchase orders.');
  }
  const data = await safeParseJsonResponse<{ purchases?: TemplatePurchaseRecord[] }>(
    res,
    'Admin Template Purchases API'
  );
  return Array.isArray(data.purchases) ? data.purchases : [];
}

export async function reviewAdminTemplatePurchase(
  id: string,
  status: 'APPROVED' | 'REJECTED',
  adminNote = ''
): Promise<TemplatePurchaseRecord> {
  const headers = await buildAuthHeaders();
  if (!headers) {
    throw new Error('Admin authentication required.');
  }
  const res = await fetch(resolveApiUrl(`/api/admin/template-purchases/${encodeURIComponent(id)}`), {
    method: 'PATCH',
    headers,
    credentials: 'include',
    body: JSON.stringify({ status, adminNote }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    purchase?: TemplatePurchaseRecord;
    error?: string;
  };
  if (!res.ok || !data.purchase) {
    throw new Error(data.error || 'Failed to update template purchase status.');
  }
  return data.purchase;
}
