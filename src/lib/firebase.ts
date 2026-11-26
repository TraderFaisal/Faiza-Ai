import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const GMAIL_SCOPES: string[] = [
  'https://mail.google.com/',
  'https://www.googleapis.com/auth/gmail.addons.current.action.compose',
  'https://www.googleapis.com/auth/gmail.addons.current.message.action',
  'https://www.googleapis.com/auth/gmail.addons.current.message.metadata',
  'https://www.googleapis.com/auth/gmail.addons.current.message.readonly',
  'https://www.googleapis.com/auth/gmail.compose',
  'https://www.googleapis.com/auth/gmail.insert',
  'https://www.googleapis.com/auth/gmail.labels',
  'https://www.googleapis.com/auth/gmail.metadata',
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.settings.basic',
  'https://www.googleapis.com/auth/gmail.settings.sharing',
];

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

export const googleAuthProvider = new GoogleAuthProvider();
for (const scope of GMAIL_SCOPES) {
  googleAuthProvider.addScope(scope);
}
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

// In-memory only cache for Google OAuth access token (never persisted in localStorage/sessionStorage)
let cachedGmailAccessToken: string | null = null;
const tokenListeners = new Set<(connected: boolean) => void>();

function notifyTokenListeners() {
  const connected = Boolean(cachedGmailAccessToken);
  for (const cb of tokenListeners) {
    cb(connected);
  }
}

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

export function getGmailAccessToken(): string | null {
  return cachedGmailAccessToken;
}

export function clearGmailAccessToken(): void {
  cachedGmailAccessToken = null;
  notifyTokenListeners();
}

export async function signInWithGooglePopup(): Promise<{ user: User; accessToken: string | null }> {
  const result = await signInWithPopup(auth, googleAuthProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (credential?.accessToken) {
    cachedGmailAccessToken = credential.accessToken;
    notifyTokenListeners();
  }
  return { user: result.user, accessToken: credential?.accessToken ?? null };
}

export async function connectGmailAccount(): Promise<string> {
  const currentUser = auth.currentUser;
  const gmailProvider = new GoogleAuthProvider();
  for (const scope of GMAIL_SCOPES) {
    gmailProvider.addScope(scope);
  }
  gmailProvider.setCustomParameters({
    prompt: 'consent select_account',
    ...(currentUser?.email ? { login_hint: currentUser.email } : {}),
  });

  const result = currentUser
    ? await reauthenticateWithPopup(currentUser, gmailProvider)
    : await signInWithPopup(auth, gmailProvider);

  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error('Google did not return a Gmail access token. Please allow Gmail permissions and try again.');
  }

  cachedGmailAccessToken = credential.accessToken;
  notifyTokenListeners();
  return credential.accessToken;
}
