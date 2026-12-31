import { decryptApiKey } from '../gemini/apiKeyManager.ts';
import type { BookGatewayId } from '../../types/books.ts';
import { safeParseJsonResponse } from '../../utils/safeJson.ts';

export interface GatewayCredentials {
  storeId?: string;
  storePassword?: string;
  appKey?: string;
  appSecret?: string;
  username?: string;
  password?: string;
  merchantId?: string;
  publicKey?: string;
  privateKey?: string;
}

export function parseGatewayCredentials(
  gateway: BookGatewayId,
  encryptedCredentials: string | null | undefined
): GatewayCredentials {
  let dbCreds: GatewayCredentials = {};
  if (encryptedCredentials) {
    try {
      const json = decryptApiKey(encryptedCredentials);
      const parsed = JSON.parse(json) as GatewayCredentials;
      if (parsed && typeof parsed === 'object') dbCreds = parsed;
    } catch {
      dbCreds = {};
    }
  }

  // Merge server env fallbacks (env vars never exposed to frontend)
  if (gateway === 'sslcommerz') {
    return {
      storeId: dbCreds.storeId || process.env.SSLCOMMERZ_STORE_ID || '',
      storePassword: dbCreds.storePassword || process.env.SSLCOMMERZ_STORE_PASSWD || '',
    };
  }
  if (gateway === 'bkash') {
    return {
      appKey: dbCreds.appKey || process.env.BKASH_APP_KEY || '',
      appSecret: dbCreds.appSecret || process.env.BKASH_APP_SECRET || '',
      username: dbCreds.username || process.env.BKASH_USERNAME || '',
      password: dbCreds.password || process.env.BKASH_PASSWORD || '',
    };
  }
  if (gateway === 'nagad') {
    return {
      merchantId: dbCreds.merchantId || process.env.NAGAD_MERCHANT_ID || '',
      publicKey: dbCreds.publicKey || process.env.NAGAD_PUBLIC_KEY || '',
      privateKey: dbCreds.privateKey || process.env.NAGAD_PRIVATE_KEY || '',
    };
  }
  return dbCreds;
}

export function hasGatewayApiCredentials(gateway: BookGatewayId, creds: GatewayCredentials): boolean {
  if (gateway === 'sslcommerz') return Boolean(creds.storeId && creds.storePassword);
  if (gateway === 'bkash') return Boolean(creds.appKey && creds.appSecret && creds.username && creds.password);
  if (gateway === 'nagad') return Boolean(creds.merchantId && creds.publicKey && creds.privateKey);
  return false;
}

export function getConfiguredKeyNames(creds: GatewayCredentials): string[] {
  return Object.entries(creds)
    .filter(([, val]) => typeof val === 'string' && val.trim().length > 0)
    .map(([k]) => k);
}

/**
 * Initiates a real SSLCommerz v4 hosted checkout session.
 * Throws honestly if gateway credentials are missing or API returns failure.
 */
export async function initSslCommerzSession(params: {
  mode: 'sandbox' | 'production';
  creds: GatewayCredentials;
  orderRef: string;
  amountBdt: number;
  customerName: string;
  customerEmail: string;
  productTitle: string;
  appBaseUrl: string;
}): Promise<{ gatewayPageUrl: string; sessionKey: string }> {
  if (!params.creds.storeId || !params.creds.storePassword) {
    throw new Error('SSLCommerz credentials are not configured yet.');
  }
  const endpoint =
    params.mode === 'production'
      ? 'https://securepay.sslcommerz.com/gwprocess/v4/api.php'
      : 'https://sandbox.sslcommerz.com/gwprocess/v4/api.php';

  const body = new URLSearchParams({
    store_id: params.creds.storeId,
    store_passwd: params.creds.storePassword,
    total_amount: String(params.amountBdt),
    currency: 'BDT',
    tran_id: params.orderRef,
    success_url: `${params.appBaseUrl}/api/books/payments/sslcommerz/callback?outcome=success`,
    fail_url: `${params.appBaseUrl}/api/books/payments/sslcommerz/callback?outcome=fail`,
    cancel_url: `${params.appBaseUrl}/api/books/payments/sslcommerz/callback?outcome=cancel`,
    ipn_url: `${params.appBaseUrl}/api/books/payments/sslcommerz/ipn`,
    shipping_method: 'NO',
    product_name: params.productTitle.slice(0, 120),
    product_category: 'Digital Books',
    product_profile: 'non-physical-goods',
    cus_name: params.customerName || 'FAIZA Reader',
    cus_email: params.customerEmail,
    cus_add1: 'Dhaka',
    cus_city: 'Dhaka',
    cus_country: 'Bangladesh',
    cus_phone: '01700000000',
  });

  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  const data = await safeParseJsonResponse<{
    status?: string;
    GatewayPageURL?: string;
    sessionkey?: string;
    failedreason?: string;
  }>(resp, 'SSLCommerz checkout API');
  if (data.status !== 'SUCCESS' || !data.GatewayPageURL) {
    throw new Error(data.failedreason || 'SSLCommerz could not start checkout session.');
  }
  return { gatewayPageUrl: data.GatewayPageURL, sessionKey: data.sessionkey || '' };
}

/**
 * Server-side SSLCommerz validation API call (never trusts redirect params alone).
 */
export async function verifySslCommerzPayment(params: {
  mode: 'sandbox' | 'production';
  creds: GatewayCredentials;
  valId: string;
  expectedOrderRef: string;
  expectedAmountBdt: number;
}): Promise<{ verified: boolean; transactionId: string; raw: Record<string, unknown>; reason?: string }> {
  if (!params.creds.storeId || !params.creds.storePassword) {
    return { verified: false, transactionId: '', raw: {}, reason: 'SSLCommerz credentials missing.' };
  }
  const base =
    params.mode === 'production'
      ? 'https://securepay.sslcommerz.com/validator/api/validationserverAPI.php'
      : 'https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php';
  const url = `${base}?val_id=${encodeURIComponent(params.valId)}&store_id=${encodeURIComponent(
    params.creds.storeId
  )}&store_passwd=${encodeURIComponent(params.creds.storePassword)}&format=json`;

  const resp = await fetch(url);
  const raw = await safeParseJsonResponse<Record<string, unknown>>(resp, 'SSLCommerz validator API');
  const status = String(raw.status || '').toUpperCase();
  const tranId = String(raw.tran_id || '');
  const currency = String(raw.currency || '').toUpperCase();
  const amount = Number(raw.amount ?? 0);
  const bankTranId = String(raw.bank_tran_id || raw.val_id || '');

  const ok =
    (status === 'VALID' || status === 'VALIDATED') &&
    tranId === params.expectedOrderRef &&
    currency === 'BDT' &&
    Math.abs(amount - params.expectedAmountBdt) < 0.5;

  return {
    verified: ok,
    transactionId: bankTranId,
    raw,
    reason: ok ? undefined : `Validation mismatch (status=${status}, tran_id=${tranId}, amount=${amount})`,
  };
}

/**
 * Real bKash Tokenized Checkout grant + create flow.
 */
async function getBkashToken(mode: 'sandbox' | 'production', creds: GatewayCredentials): Promise<string> {
  const base =
    mode === 'production'
      ? 'https://tokenized.pay.bka.sh/v1.2.0-beta'
      : 'https://tokenized.sandbox.bka.sh/v1.2.0-beta';
  const resp = await fetch(`${base}/tokenized/checkout/token/grant`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      username: creds.username || '',
      password: creds.password || '',
    },
    body: JSON.stringify({
      app_key: creds.appKey,
      app_secret: creds.appSecret,
    }),
  });
  const data = await safeParseJsonResponse<{ id_token?: string; statusMessage?: string }>(
    resp,
    'bKash token API'
  );
  if (!data.id_token) {
    throw new Error(data.statusMessage || 'bKash token grant failed.');
  }
  return data.id_token;
}

export async function initBkashCheckout(params: {
  mode: 'sandbox' | 'production';
  creds: GatewayCredentials;
  orderRef: string;
  amountBdt: number;
  appBaseUrl: string;
}): Promise<{ bkashUrl: string; paymentId: string }> {
  if (!hasGatewayApiCredentials('bkash', params.creds)) {
    throw new Error('bKash API credentials are not configured yet.');
  }
  const base =
    params.mode === 'production'
      ? 'https://tokenized.pay.bka.sh/v1.2.0-beta'
      : 'https://tokenized.sandbox.bka.sh/v1.2.0-beta';
  const token = await getBkashToken(params.mode, params.creds);

  const resp = await fetch(`${base}/tokenized/checkout/create`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      authorization: token,
      'x-app-key': params.creds.appKey || '',
    },
    body: JSON.stringify({
      mode: '0011',
      payerReference: params.orderRef,
      callbackURL: `${params.appBaseUrl}/api/books/payments/bkash/callback?orderRef=${encodeURIComponent(
        params.orderRef
      )}`,
      amount: String(params.amountBdt),
      currency: 'BDT',
      intent: 'sale',
      merchantInvoiceNumber: params.orderRef,
    }),
  });
  const data = await safeParseJsonResponse<{
    bkashURL?: string;
    paymentID?: string;
    statusMessage?: string;
  }>(resp, 'bKash checkout API');
  if (!data.bkashURL || !data.paymentID) {
    throw new Error(data.statusMessage || 'bKash payment session failed.');
  }
  return { bkashUrl: data.bkashURL, paymentId: data.paymentID };
}

export async function executeBkashPayment(params: {
  mode: 'sandbox' | 'production';
  creds: GatewayCredentials;
  paymentId: string;
  expectedOrderRef: string;
  expectedAmountBdt: number;
}): Promise<{ verified: boolean; transactionId: string; raw: Record<string, unknown>; reason?: string }> {
  if (!hasGatewayApiCredentials('bkash', params.creds)) {
    return { verified: false, transactionId: '', raw: {}, reason: 'bKash credentials missing.' };
  }
  const base =
    params.mode === 'production'
      ? 'https://tokenized.pay.bka.sh/v1.2.0-beta'
      : 'https://tokenized.sandbox.bka.sh/v1.2.0-beta';
  const token = await getBkashToken(params.mode, params.creds);
  const resp = await fetch(`${base}/tokenized/checkout/execute`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      authorization: token,
      'x-app-key': params.creds.appKey || '',
    },
    body: JSON.stringify({ paymentID: params.paymentId }),
  });
  const raw = await safeParseJsonResponse<Record<string, unknown>>(resp, 'bKash execute API');
  const txStatus = String(raw.transactionStatus || '');
  const amount = Number(raw.amount ?? 0);
  const invoice = String(raw.merchantInvoiceNumber || '');
  const trxId = String(raw.trxID || '');

  const ok =
    txStatus === 'Completed' &&
    invoice === params.expectedOrderRef &&
    Math.abs(amount - params.expectedAmountBdt) < 0.5 &&
    Boolean(trxId);

  return {
    verified: ok,
    transactionId: trxId,
    raw,
    reason: ok ? undefined : `bKash execution mismatch (status=${txStatus}, invoice=${invoice}, amount=${amount})`,
  };
}
