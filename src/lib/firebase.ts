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
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { getNativeServerUrl, isCapacitorNative } from '../utils/nativeRuntime.ts';

export const GMAIL_SCOPES: string[] = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.compose',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.modify',
];

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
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

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration (Firestore client is offline).');
    }
    return false;
  }
}

void testConnection();

// In-memory only cache for Google OAuth access token (never persisted in localStorage/sessionStorage)
let cachedGmailAccessToken: string | null = null;
const tokenListeners = new Set<(connected: boolean) => void>();
let lastRedirectErrorMessage: string | null = null;
const redirectErrorListeners = new Set<(msg: string | null) => void>();

function notifyTokenListeners() {
  const connected = Boolean(cachedGmailAccessToken);
  for (const cb of tokenListeners) {
    cb(connected);
  }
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
      if (raw.includes('invalid_scope')) {
        return 'Google OAuth rejected one or more requested Gmail scopes. Reconnect Gmail and allow the requested permissions.';
      }
      if (raw.includes('access_denied')) {
        return 'Gmail access was denied on the Google consent screen. Please allow Gmail permissions to connect your inbox.';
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
      cachedGmailAccessToken = credential.accessToken;
      notifyTokenListeners();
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
    cachedGmailAccessToken = null;
    notifyTokenListeners();
  }
});

export function subscribeGmailTokenState(listener: (connected: boolean) => void): () => void {
  tokenListeners.add(listener);
  listener(Boolean(cachedGmailAccessToken));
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
  return cachedGmailAccessToken;
}

export function clearGmailAccessToken(): void {
  cachedGmailAccessToken = null;
  notifyTokenListeners();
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
    return {
      idToken: params.get('id_token') || null,
      accessToken: params.get('access_token') || null,
      error: params.get('error') || null,
    };
  } catch {
    return { idToken: null, accessToken: null, error: 'Invalid mobile auth callback payload.' };
  }
}

async function applyNativeAuthCallbackUrl(rawUrl: string): Promise<{
  user: User;
  accessToken: string | null;
}> {
  const { idToken, accessToken, error } = parseNativeAuthUrl(rawUrl);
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
    cachedGmailAccessToken = accessToken;
    notifyTokenListeners();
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
  loginHint?: string | null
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
      void applyNativeAuthCallbackUrl(rawUrl).then(resolve).catch((err) => {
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
      cachedGmailAccessToken = credential.accessToken;
      notifyTokenListeners();
    }
    return { user: result.user, accessToken: credential?.accessToken ?? null };
  } catch (err) {
    throw new Error(formatFirebaseAuthError(err));
  }
}

export async function connectGmailAccount(): Promise<string> {
  const currentUser = auth.currentUser;
  const loginHint =
    currentUser?.email && !currentUser.email.endsWith('.local') ? currentUser.email : null;

  if (isCapacitorNative()) {
    const res = await signInViaNativeCustomTab('gmail', loginHint);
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
  for (const scope of GMAIL_SCOPES) {
    gmailProvider.addScope(scope);
  }
  gmailProvider.setCustomParameters({
    prompt: 'consent select_account',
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

    cachedGmailAccessToken = credential.accessToken;
    notifyTokenListeners();
    return credential.accessToken;
  } catch (err) {
    throw new Error(formatFirebaseAuthError(err));
  }
}

// Defensive Firestore user profile sync synchronized with firebase-blueprint.json & firestore.rules
export async function syncUserAccountToFirestore(user: User): Promise<void> {
  if (!user.uid || !user.email || !user.emailVerified) return;
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(user.uid)) return;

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
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('client is offline') || msg.includes('unavailable')) {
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
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('client is offline') || msg.includes('unavailable')) {
      return;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
