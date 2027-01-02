import { initializeApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  signInWithCredential,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { getNativeServerUrl, isCapacitorNative } from '../utils/nativeRuntime.ts';

export const GMAIL_BASELINE_SCOPES: string[] = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.compose',
  'https://www.googleapis.com/auth/gmail.send',
];

export const GMAIL_MODIFY_SCOPE = 'https://www.googleapis.com/auth/gmail.modify';

export const GMAIL_SCOPES: string[] = [...GMAIL_BASELINE_SCOPES, GMAIL_MODIFY_SCOPE];

const app = initializeApp(firebaseConfig);

function createFirestoreInstance(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        experimentalAutoDetectLongPolling: true,
        ignoreUndefinedProperties: true,
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db: Firestore = createFirestoreInstance();
export const auth = getAuth(app);

// Keep initial Google Sign-In scoped to identity only so restricted Gmail scopes
// never block basic FAIZA authentication. Gmail scopes are requested on demand via connectGmailAccount().
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.addScope('email');
googleAuthProvider.addScope('profile');
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let onlineRetryAttached = false;
let connectionRetryTimer: ReturnType<typeof setTimeout> | null = null;
let connectionCheckPromise: Promise<boolean> | null = null;
let inflightTokenPromise: Promise<string | null> | null = null;
let pendingProfileSyncUser: User | null = null;
let profileSyncOnlineListenerAttached = false;
let profileSyncRetryTimer: ReturnType<typeof setTimeout> | null = null;

export function isTransientNetworkOrAuthError(err: unknown): boolean {
  const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code || '').toLowerCase() : '';
  const msg = (err instanceof Error ? err.message : String(err || '')).toLowerCase();

  if (
    code === 'permission-denied' ||
    code === 'unauthenticated' ||
    code === 'invalid-argument' ||
    code === 'failed-precondition' ||
    msg.includes('missing or insufficient permissions') ||
    msg.includes('permission-denied')
  ) {
    return false;
  }

  return (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    code === 'auth/network-request-failed' ||
    msg.includes('client is offline') ||
    msg.includes('unavailable') ||
    msg.includes('auth/network-request-failed') ||
    msg.includes('fetching auth token failed') ||
    msg.includes('network-request-failed') ||
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('fetch failed')
  );
}

async function waitForAuthReady(timeoutMs = 3000): Promise<void> {
  if (typeof auth.authStateReady !== 'function') return;
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    await Promise.race([
      auth.authStateReady(),
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, timeoutMs);
      }),
    ]);
  } catch {
    // Proceed even if authStateReady rejects transiently
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function verifyFirestoreConfigViaRest(): Promise<'ok' | 'config_error' | 'network_error'> {
  if (typeof fetch !== 'function') return 'network_error';
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseConfig.projectId
    )}/databases/${encodeURIComponent(
      firebaseConfig.firestoreDatabaseId
    )}/documents/test/connection?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
    const res = await fetch(url, { method: 'GET', signal: controller.signal });
    if (res.ok) return 'ok';
    const bodyText = await res.text().catch(() => '');
    // A 404 for the missing probe document confirms the database itself exists and rules allow reads.
    if (res.status === 404 && bodyText.includes('/documents/test/connection')) {
      return 'ok';
    }
    if (res.status === 400 || res.status === 403 || res.status === 404) {
      return 'config_error';
    }
    return 'network_error';
  } catch {
    return 'network_error';
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Deduplicates concurrent getIdToken() calls on boot so testConnection(),
 * syncUserAccountToFirestore(), and apiClient don't stampede securetoken.googleapis.com
 * simultaneously and trigger auth/network-request-failed inside the Firestore SDK.
 */
export async function getCoordinatedIdToken(
  user: User | null = auth.currentUser,
  maxAttempts = 2
): Promise<string | null> {
  if (!user) return null;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return null;
  }
  if (inflightTokenPromise) {
    return inflightTokenPromise;
  }
  inflightTokenPromise = (async () => {
    const delays = maxAttempts <= 1 ? [0] : [0, 750, 1800].slice(0, maxAttempts);
    for (const delayMs of delays) {
      if (delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return null;
      }
      try {
        return await user.getIdToken(false);
      } catch (err) {
        if (!isTransientNetworkOrAuthError(err)) {
          return null;
        }
      }
    }
    return null;
  })().finally(() => {
    inflightTokenPromise = null;
  });
  return inflightTokenPromise;
}

function attachOnlineRetryForConnection(retryAfterMs = 15000): void {
  if (typeof window === 'undefined') return;
  if (!onlineRetryAttached) {
    onlineRetryAttached = true;
    window.addEventListener(
      'online',
      () => {
        onlineRetryAttached = false;
        if (connectionRetryTimer) {
          clearTimeout(connectionRetryTimer);
          connectionRetryTimer = null;
        }
        void testConnection();
      },
      { once: true }
    );
  }
  if (!connectionRetryTimer) {
    connectionRetryTimer = setTimeout(() => {
      connectionRetryTimer = null;
      if (typeof navigator === 'undefined' || navigator.onLine !== false) {
        void testConnection();
      }
    }, retryAfterMs);
  }
}

export async function testConnection(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    attachOnlineRetryForConnection(20000);
    return false;
  }
  if (connectionCheckPromise) {
    return connectionCheckPromise;
  }

  connectionCheckPromise = (async () => {
    await waitForAuthReady(3000);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      attachOnlineRetryForConnection(20000);
      return false;
    }

    // If a signed-in session is restored from IndexedDB, confirm its ID token can be read
    // BEFORE invoking getDocFromServer(). Otherwise Firestore logs "Fetching auth token failed:
    // auth/network-request-failed" when securetoken.googleapis.com hiccups on initial load.
    if (auth.currentUser) {
      const token = await getCoordinatedIdToken(auth.currentUser, 2);
      if (!token) {
        const restStatus = await verifyFirestoreConfigViaRest();
        if (restStatus === 'config_error') {
          console.error('Please check your Firebase configuration (Firestore database or API key rejected).');
        }
        attachOnlineRetryForConnection(15000);
        return false;
      }
    }

    const probe = () => getDocFromServer(doc(db, 'test', 'connection'));
    const retryDelays = [0, 1500, 3500];

    let lastError: unknown = null;
    for (const delayMs of retryDelays) {
      if (delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        attachOnlineRetryForConnection(20000);
        return false;
      }
      try {
        await probe();
        return true;
      } catch (err) {
        lastError = err;
        if (!isTransientNetworkOrAuthError(err)) {
          return false;
        }
      }
    }

    if (
      lastError &&
      isTransientNetworkOrAuthError(lastError) &&
      (typeof navigator === 'undefined' || navigator.onLine !== false)
    ) {
      const restStatus = await verifyFirestoreConfigViaRest();
      if (restStatus === 'config_error') {
        console.error('Please check your Firebase configuration (Firestore database or API key rejected).');
      } else if (restStatus === 'ok') {
        console.warn(
          'Firestore real-time transport is temporarily unavailable, but Firebase configuration is valid. The app will retry automatically.'
        );
      } else {
        console.warn(
          'Firestore backend is currently unreachable from this network. Operating in offline fallback until connectivity returns.'
        );
      }
      attachOnlineRetryForConnection(25000);
    }
    return false;
  })().finally(() => {
    connectionCheckPromise = null;
  });

  return connectionCheckPromise;
}

if (typeof window !== 'undefined') {
  window.setTimeout(() => {
    void testConnection();
  }, 1500);
}

// In-memory only cache for Google OAuth access token (never persisted in localStorage/sessionStorage)
let cachedGmailAccessToken: string | null = null;
let cachedGmailExpiresAt: number | null = null;
let cachedGmailHasModifyScope = false;
const DEFAULT_GMAIL_TOKEN_TTL_MS = 55 * 60 * 1000;
const tokenListeners = new Set<(connected: boolean) => void>();
let lastRedirectErrorMessage: string | null = null;
const redirectErrorListeners = new Set<(msg: string | null) => void>();

function notifyTokenListeners() {
  const connected = Boolean(cachedGmailAccessToken);
  for (const cb of tokenListeners) {
    cb(connected);
  }
}

function setGmailTokenCache(
  token: string | null,
  options?: { expiresInSec?: number; hasModifyScope?: boolean }
) {
  if (!token) {
    cachedGmailAccessToken = null;
    cachedGmailExpiresAt = null;
    cachedGmailHasModifyScope = false;
  } else {
    cachedGmailAccessToken = token;
    const ttlMs =
      options?.expiresInSec && options.expiresInSec > 60
        ? (options.expiresInSec - 60) * 1000
        : DEFAULT_GMAIL_TOKEN_TTL_MS;
    cachedGmailExpiresAt = Date.now() + ttlMs;
    cachedGmailHasModifyScope = Boolean(options?.hasModifyScope);
  }
  notifyTokenListeners();
}

function notifyRedirectError(msg: string | null) {
  lastRedirectErrorMessage = msg;
  for (const cb of redirectErrorListeners) {
    cb(msg);
  }
}

export function formatFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  const raw = err instanceof Error ? err.message : String(err);

  switch (code) {
    case 'auth/unauthorized-domain': {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      return `Domain "${host}" is not authorized in Firebase Authentication. Open Firebase Console > Authentication > Settings > Authorized domains and add "${host}", or open the deployed Cloud Run URL.`;
    }
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Allow popups for this site and try again.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in window was closed before completing Google authentication. Please try again.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in popup was already open. Please try again.';
    case 'auth/network-request-failed':
      return 'Network error while contacting Firebase Authentication. Check your internet connection and retry.';
    case 'auth/operation-not-allowed':
      return 'Google Sign-In is disabled in Firebase Console. Enable the Google provider under Authentication > Sign-in method.';
    case 'auth/operation-not-supported-in-this-environment':
      return 'Popup sign-in is not supported in this embedded context. Please open FAIZA in a standard browser tab.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email under a different sign-in provider.';
    case 'auth/user-mismatch':
      return 'The selected Google account does not match your current session. Please choose the same Google account or sign in again.';
    case 'auth/requires-recent-login':
      return 'Your sign-in session needs a fresh Google confirmation. Please click Connect Gmail again.';
    case 'auth/credential-already-in-use':
    case 'auth/provider-already-linked':
      return 'This Google account is already connected. Please retry Gmail authorization.';
    case 'auth/invalid-api-key':
      return 'Firebase API key in firebase-applet-config.json is invalid or restricted.';
    case 'auth/internal-error':
      return 'Firebase Authentication encountered an internal error. Verify authorized domains and Gmail OAuth consent, then try again.';
    case 'auth/unauthorized-continue-uri':
    case 'auth/bad-request':
    case 'auth/invalid-action-code': {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      return `Firebase rejected the sign-in request ("The requested action is invalid.") for "${host}". Ensure this domain is in Firebase Console > Authentication > Settings > Authorized domains, or re-publish your FAIZA server for mobile Chrome Custom Tab login.`;
    }
    default:
      if (raw.includes('admin_policy_enforced')) {
        return 'Your Google Workspace administrator restricts third-party access to Gmail scopes (admin_policy_enforced). Use a personal Gmail account or allowlist FAIZA in Google Workspace Admin.';
      }
      if (raw.includes('org_internal')) {
        return 'Google OAuth client is restricted to internal organization users (org_internal). Switch OAuth User Type to External in Google Cloud Console.';
      }
      if (raw.includes('invalid_scope')) {
        return 'Google OAuth rejected one or more requested Gmail scopes. Reconnect Gmail and allow the requested permissions.';
      }
      if (raw.includes('access_denied') || raw.includes('403')) {
        return 'Google blocked Gmail authorization (403 / access_denied). Ensure your Google account is listed under Test Users in Google Cloud Console > OAuth consent screen while in Testing mode, or complete consent permissions.';
      }
      if (raw.includes('The requested action is invalid')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        return `Firebase rejected the sign-in request ("The requested action is invalid.") for "${host}". Ensure your domain is authorized or update the connected FAIZA server for mobile Chrome login.`;
      }
      if (raw.includes('Redirecting to')) return raw;
      return raw || 'Google Sign-In failed.';
  }
}

void getRedirectResult(auth)
  .then((result) => {
    if (!result) return;
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (credential?.accessToken) {
      setGmailTokenCache(credential.accessToken, { hasModifyScope: false });
    }
    notifyRedirectError(null);
  })
  .catch((err: unknown) => {
    const code = (err as { code?: string })?.code || '';
    // Ignore benign missing-redirect states; surface genuine Auth failures
    if (code && code !== 'auth/no-auth-event') {
      notifyRedirectError(formatFirebaseAuthError(err));
    }
  });

onAuthStateChanged(auth, (user: User | null) => {
  if (!user) {
    setGmailTokenCache(null);
  }
});

export function subscribeGmailTokenState(listener: (connected: boolean) => void): () => void {
  tokenListeners.add(listener);
  listener(Boolean(getGmailAccessToken()));
  return () => {
    tokenListeners.delete(listener);
  };
}

export function subscribeAuthRedirectError(listener: (msg: string | null) => void): () => void {
  redirectErrorListeners.add(listener);
  if (lastRedirectErrorMessage) listener(lastRedirectErrorMessage);
  return () => {
    redirectErrorListeners.delete(listener);
  };
}

export function getGmailAccessToken(): string | null {
  if (cachedGmailAccessToken && cachedGmailExpiresAt && Date.now() > cachedGmailExpiresAt) {
    setGmailTokenCache(null);
    return null;
  }
  return cachedGmailAccessToken;
}

export function hasGmailModifyScope(): boolean {
  return Boolean(getGmailAccessToken() && cachedGmailHasModifyScope);
}

export function getGmailConnectionInfo(): {
  connected: boolean;
  expiresAt: number | null;
  hasModifyScope: boolean;
} {
  const token = getGmailAccessToken();
  return {
    connected: Boolean(token),
    expiresAt: token ? cachedGmailExpiresAt : null,
    hasModifyScope: Boolean(token && cachedGmailHasModifyScope),
  };
}

export function clearGmailAccessToken(): void {
  setGmailTokenCache(null);
}

interface FaizaNativeAuthBridge {
  openAuthUrl?: (url: string) => void;
  consumePendingAuthUrl?: () => string;
  probeServerStatus?: (baseUrl: string) => string;
}

function getNativeAuthBridge(): FaizaNativeAuthBridge | null {
  if (typeof window === 'undefined') return null;
  return (window as unknown as { FaizaNativeAuth?: FaizaNativeAuthBridge }).FaizaNativeAuth || null;
}

function parseNativeAuthUrl(rawUrl: string): {
  idToken: string | null;
  accessToken: string | null;
  expiresInSec: number | undefined;
  scope: string | null;
  error: string | null;
} {
  try {
    const hashIdx = rawUrl.indexOf('#');
    const queryIdx = rawUrl.indexOf('?');
    const paramStr =
      hashIdx >= 0
        ? rawUrl.slice(hashIdx + 1)
        : queryIdx >= 0
          ? rawUrl.slice(queryIdx + 1)
          : '';
    const params = new URLSearchParams(paramStr);
    const expiresRaw = Number(params.get('expires_in'));
    return {
      idToken: params.get('id_token') || null,
      accessToken: params.get('access_token') || null,
      expiresInSec: Number.isFinite(expiresRaw) && expiresRaw > 0 ? expiresRaw : undefined,
      scope: params.get('scope') || null,
      error: params.get('error') || null,
    };
  } catch {
    return {
      idToken: null,
      accessToken: null,
      expiresInSec: undefined,
      scope: null,
      error: 'Invalid mobile auth callback payload.',
    };
  }
}

async function applyNativeAuthCallbackUrl(
  rawUrl: string,
  includeModify = false
): Promise<{
  user: User;
  accessToken: string | null;
}> {
  const { idToken, accessToken, expiresInSec, scope, error } = parseNativeAuthUrl(rawUrl);
  if (error) {
    throw new Error(error);
  }
  if (!idToken) {
    throw new Error('Google sign-in did not return an ID token. Please try again.');
  }

  const credential = GoogleAuthProvider.credential(idToken, accessToken || undefined);
  const current = auth.currentUser;
  const result = current
    ? await reauthenticateWithCredential(current, credential)
    : await signInWithCredential(auth, credential);

  if (accessToken) {
    setGmailTokenCache(accessToken, {
      expiresInSec,
      hasModifyScope: Boolean(includeModify || scope?.includes('gmail.modify')),
    });
  }
  return { user: result.user, accessToken: accessToken ?? null };
}

export async function checkMobileBridgeAvailable(serverOrigin: string): Promise<{
  ok: boolean;
  reason?: string;
}> {
  const bridge = getNativeAuthBridge();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const resp = await fetch(`${serverOrigin}/api/auth/mobile-status`, {
      method: 'GET',
      signal: controller.signal,
    });
    if (!resp.ok) {
      return {
        ok: false,
        reason:
          resp.status === 404
            ? `HTTP 404 — App is not published/running at ${serverOrigin} yet. Click "Share" / Deploy in Google AI Studio to activate this URL.`
            : `HTTP ${resp.status} from ${serverOrigin}/api/auth/mobile-status`,
      };
    }
    const contentType = resp.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        ok: false,
        reason: `Server at ${serverOrigin} returned non-JSON HTML (AI Studio preview auth gate or fallback). Use your published ais-pre-... URL.`,
      };
    }
    const data = (await resp.json().catch(() => ({}))) as { mobileBridge?: boolean };
    if (data.mobileBridge === true) {
      return { ok: true };
    }
    return { ok: false, reason: `Mobile auth bridge flag missing from ${serverOrigin}` };
  } catch (err) {
    // WebView fetch() throws "Failed to fetch" when Cloud Run / Google Frontend returns 404 or 302 without CORS headers.
    // Probe directly from native Java HttpURLConnection to report the exact HTTP status.
    if (bridge?.probeServerStatus) {
      try {
        const raw = bridge.probeServerStatus(serverOrigin);
        const probe = JSON.parse(raw) as {
          ok?: boolean;
          status?: number;
          error?: string;
          contentType?: string;
        };
        if (probe.status === 404) {
          return {
            ok: false,
            reason: `HTTP 404 — App is not published/deployed at ${serverOrigin} yet. In Google AI Studio, click "Share app" / Deploy so the live server starts at this URL.`,
          };
        }
        if (probe.status === 301 || probe.status === 302 || probe.status === 401 || probe.status === 403) {
          return {
            ok: false,
            reason: `HTTP ${probe.status} — ${serverOrigin} is a private preview gate requiring browser cookies. Publish/Share the app in AI Studio so the public ais-pre-... URL is live.`,
          };
        }
        if (probe.ok) {
          return {
            ok: false,
            reason: `Server answered HTTP 200 natively, but WebView CORS blocked origin ${window.location.origin}. Re-publish the updated server.`,
          };
        }
        if (probe.status && probe.status > 0) {
          return {
            ok: false,
            reason: `Server returned HTTP ${probe.status} (${probe.contentType || 'unknown'}) at ${serverOrigin}`,
          };
        }
        if (probe.error) {
          return {
            ok: false,
            reason: `Cannot reach ${serverOrigin} (${probe.error})`,
          };
        }
      } catch {
        // fall through to browser fetch message
      }
    }
    const msg = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      reason: msg.toLowerCase().includes('abort')
        ? `Connection to ${serverOrigin} timed out`
        : `Cannot reach ${serverOrigin} (${msg})`,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function signInViaNativeCustomTab(
  mode: 'signin' | 'gmail',
  loginHint?: string | null,
  includeModify = false
): Promise<{ user: User; accessToken: string | null }> {
  const bridge = getNativeAuthBridge();
  const serverOrigin = getNativeServerUrl();

  const bridgeStatus = await checkMobileBridgeAvailable(serverOrigin);
  if (!bridgeStatus.ok) {
    throw new Error(
      `FAIZA Server unreachable (${bridgeStatus.reason}). Ensure the web app is published/running at ${serverOrigin} or update Server Endpoint below.`
    );
  }
  if (!bridge?.openAuthUrl) {
    throw new Error('Native browser launcher is unavailable on this APK build.');
  }

  // Clear any stale callback URL before launching a fresh login flow
  bridge.consumePendingAuthUrl?.();

  const authUrl = new URL(`${serverOrigin}/auth/mobile-google`);
  authUrl.searchParams.set('mode', mode);
  if (mode === 'gmail' && includeModify) {
    authUrl.searchParams.set('elevated', '1');
  }
  if (loginHint) authUrl.searchParams.set('login_hint', loginHint);

  return new Promise<{ user: User; accessToken: string | null }>((resolve, reject) => {
    let settled = false;
    let cancelTimer: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      window.removeEventListener('faiza-native-auth-callback', onCallback as EventListener);
      window.removeEventListener('focus', onAppFocus);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (cancelTimer) clearTimeout(cancelTimer);
    };

    const finishFromUrl = (rawUrl: string) => {
      if (settled || !rawUrl) return;
      settled = true;
      cleanup();
      void applyNativeAuthCallbackUrl(rawUrl, includeModify).then(resolve).catch((err) => {
        reject(new Error(formatFirebaseAuthError(err)));
      });
    };

    const onCallback = (ev: CustomEvent<{ url?: string }>) => {
      const url = ev?.detail?.url || bridge.consumePendingAuthUrl?.() || '';
      if (url) finishFromUrl(url);
    };

    const checkPendingOrCancel = () => {
      if (settled || document.hidden) return;
      const pending = bridge.consumePendingAuthUrl?.() || '';
      if (pending) {
        finishFromUrl(pending);
        return;
      }
      if (cancelTimer) clearTimeout(cancelTimer);
      cancelTimer = setTimeout(() => {
        if (settled) return;
        const latePending = bridge.consumePendingAuthUrl?.() || '';
        if (latePending) {
          finishFromUrl(latePending);
          return;
        }
        settled = true;
        cleanup();
        reject(new Error('Google Sign-In was cancelled before completion. Please try again.'));
      }, 1400);
    };

    const onAppFocus = () => checkPendingOrCancel();
    const onVisibilityChange = () => {
      if (!document.hidden) checkPendingOrCancel();
    };

    window.addEventListener('faiza-native-auth-callback', onCallback as EventListener);
    window.addEventListener('focus', onAppFocus);
    document.addEventListener('visibilitychange', onVisibilityChange);

    try {
      bridge.openAuthUrl!(authUrl.toString());
    } catch (err) {
      settled = true;
      cleanup();
      reject(new Error(err instanceof Error ? err.message : 'Could not open system browser for Google Sign-In.'));
    }
  });
}

// Consume any pending deep-link auth callback delivered on cold start
if (typeof window !== 'undefined' && isCapacitorNative()) {
  const pendingUrl = getNativeAuthBridge()?.consumePendingAuthUrl?.();
  if (pendingUrl) {
    void applyNativeAuthCallbackUrl(pendingUrl).catch((err) => {
      notifyRedirectError(formatFirebaseAuthError(err));
    });
  }
}

export async function signInWithGooglePopup(): Promise<{ user: User; accessToken: string | null }> {
  notifyRedirectError(null);
  if (isCapacitorNative()) {
    return signInViaNativeCustomTab('signin');
  }
  try {
    const result = await signInWithPopup(auth, googleAuthProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (credential?.accessToken) {
      setGmailTokenCache(credential.accessToken, { hasModifyScope: false });
    }
    return { user: result.user, accessToken: credential?.accessToken ?? null };
  } catch (err) {
    throw new Error(formatFirebaseAuthError(err));
  }
}

export async function connectGmailAccount(options?: {
  includeModify?: boolean;
}): Promise<string> {
  const includeModify = Boolean(options?.includeModify);
  const currentUser = auth.currentUser;
  const loginHint =
    currentUser?.email && !currentUser.email.endsWith('.local') ? currentUser.email : null;

  if (isCapacitorNative()) {
    const res = await signInViaNativeCustomTab('gmail', loginHint, includeModify);
    if (!res.accessToken) {
      throw new Error(
        'Google did not return a Gmail access token. Please allow Gmail permissions and try again.'
      );
    }
    return res.accessToken;
  }

  const gmailProvider = new GoogleAuthProvider();
  gmailProvider.addScope('email');
  gmailProvider.addScope('profile');
  for (const scope of GMAIL_BASELINE_SCOPES) {
    gmailProvider.addScope(scope);
  }
  if (includeModify) {
    gmailProvider.addScope(GMAIL_MODIFY_SCOPE);
  }
  gmailProvider.setCustomParameters({
    prompt: 'consent select_account',
    include_granted_scopes: 'true',
    ...(loginHint ? { login_hint: loginHint } : {}),
  });

  try {
    const result = await signInWithPopup(auth, gmailProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error(
        'Google did not return a Gmail access token. Please allow Gmail permissions on the consent screen and try again.'
      );
    }

    setGmailTokenCache(credential.accessToken, {
      hasModifyScope: includeModify || cachedGmailHasModifyScope,
    });
    return credential.accessToken;
  } catch (err) {
    throw new Error(formatFirebaseAuthError(err));
  }
}

function scheduleUserSyncOnReconnect(user: User): void {
  pendingProfileSyncUser = user;
  if (typeof window === 'undefined') return;
  if (!profileSyncOnlineListenerAttached) {
    profileSyncOnlineListenerAttached = true;
    window.addEventListener(
      'online',
      () => {
        profileSyncOnlineListenerAttached = false;
        if (profileSyncRetryTimer) {
          clearTimeout(profileSyncRetryTimer);
          profileSyncRetryTimer = null;
        }
        const userToSync = pendingProfileSyncUser;
        pendingProfileSyncUser = null;
        if (userToSync && auth.currentUser?.uid === userToSync.uid) {
          void syncUserAccountToFirestore(userToSync);
        }
      },
      { once: true }
    );
  }
  if (!profileSyncRetryTimer) {
    profileSyncRetryTimer = setTimeout(() => {
      profileSyncRetryTimer = null;
      const userToSync = pendingProfileSyncUser;
      pendingProfileSyncUser = null;
      if (
        userToSync &&
        auth.currentUser?.uid === userToSync.uid &&
        (typeof navigator === 'undefined' || navigator.onLine !== false)
      ) {
        void syncUserAccountToFirestore(userToSync);
      }
    }, 12000);
  }
}

// Defensive Firestore user profile sync synchronized with firebase-blueprint.json & firestore.rules
export async function syncUserAccountToFirestore(user: User): Promise<void> {
  if (!user.uid || !user.email || !user.emailVerified) return;
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(user.uid)) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    scheduleUserSyncOnReconnect(user);
    return;
  }

  await waitForAuthReady(3000);
  if (auth.currentUser?.uid !== user.uid) return;

  // Verify auth token is obtainable before opening a Firestore read/write stream
  const token = await getCoordinatedIdToken(user, 2);
  if (!token) {
    scheduleUserSyncOnReconnect(user);
    return;
  }

  const cleanEmail = user.email.trim().slice(0, 254);
  const cleanDisplayName = (user.displayName || cleanEmail.split('@')[0] || 'FAIZA User')
    .trim()
    .slice(0, 120);
  const cleanPhotoUrl = user.photoURL ? user.photoURL.trim().slice(0, 1000) : '';
  const path = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(userRef);
  } catch (error) {
    if (isTransientNetworkOrAuthError(error)) {
      scheduleUserSyncOnReconnect(user);
      return;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }

  try {
    if (!existingSnap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        email: cleanEmail,
        displayName: cleanDisplayName,
        ...(cleanPhotoUrl ? { photoUrl: cleanPhotoUrl } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingData = existingSnap.data();
      const existingPhoto =
        typeof existingData.photoUrl === 'string' ? existingData.photoUrl : '';
      if (existingData.displayName === cleanDisplayName && existingPhoto === cleanPhotoUrl) {
        return;
      }
      await updateDoc(userRef, {
        displayName: cleanDisplayName,
        ...(cleanPhotoUrl ? { photoUrl: cleanPhotoUrl } : {}),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    if (isTransientNetworkOrAuthError(error)) {
      scheduleUserSyncOnReconnect(user);
      return;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
