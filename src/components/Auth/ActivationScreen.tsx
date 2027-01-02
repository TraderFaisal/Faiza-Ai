import React, { useEffect, useState } from 'react';
import { FaizaCore } from '../AIOrb/FaizaCore.tsx';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { checkMobileBridgeAvailable } from '../../lib/firebase.ts';
import { GoogleSignInButton } from './GoogleSignInButton.tsx';
import {
  getNativeServerUrl,
  isCapacitorNative,
  setNativeServerUrl,
  validateServerOrigin,
  VERIFIED_PRODUCTION_SERVER_URL,
} from '../../utils/nativeRuntime.ts';

export const ActivationScreen: React.FC = () => {
  const { signInWithGoogle, authError, health, refreshHealth } = useFaiza();
  const isNative = isCapacitorNative();
  const [serverUrl, setServerUrl] = useState(() => getNativeServerUrl());
  const [savedNotice, setSavedNotice] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [serverCheckNote, setServerCheckNote] = useState<string | null>(null);
  const [serverReachable, setServerReachable] = useState<boolean | null>(null);

  const probeServer = async (urlToTest: string) => {
    if (!isNative) return;
    setServerCheckNote('Checking server...');
    const res = await checkMobileBridgeAvailable(urlToTest.replace(/\/+$/, ''));
    if (res.ok) {
      setServerReachable(true);
      setServerCheckNote('Connected to FAIZA server');
    } else {
      setServerReachable(false);
      setServerCheckNote(res.reason || 'Server unreachable — publish backend or update URL');
    }
  };

  useEffect(() => {
    if (isNative) {
      void probeServer(serverUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNative]);

  const handleSaveServer = () => {
    const check = validateServerOrigin(serverUrl, { allowLocalhost: false });
    if (!check.ok) {
      setServerReachable(false);
      setServerCheckNote(check.error || 'Enter a valid HTTPS backend URL.');
      return;
    }
    const next = setNativeServerUrl(check.origin);
    setServerUrl(next);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
    void refreshHealth();
    void probeServer(next);
  };

  const handleGoogleLogin = async () => {
    if (signingIn) return;
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="h-[var(--app-height,100%)] min-h-0 bg-[#070911] text-[#EAF0FA] flex flex-col items-center p-6 relative overflow-y-auto overscroll-contain">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 40%, rgba(23, 17, 42, 0.85) 0%, rgba(12, 18, 32, 0.4) 50%, rgba(7, 9, 17, 1) 85%)',
        }}
      />

      <div className="relative z-10 my-auto max-w-md w-full flex flex-col items-center text-center space-y-6">
        <FaizaCore state="READY" size="lg" accentColor="violet" />

        <div className="space-y-2">
          <h1 className="font-display text-4xl font-semibold tracking-[0.22em] text-[#EAF0FA]">
            FAIZA
          </h1>
          <p className="text-sm text-[#8E9BB2] leading-relaxed">
            Your personal futuristic AI companion with persistent memory, feminine voice, Gmail assistant, and natural English, Bangla &amp; Banglish intelligence.
          </p>
        </div>

        <div className="flex items-center justify-center gap-2 text-xs font-mono text-[#77DDF7]">
          <span>AI CORE {health?.aiCore || 'READY'}</span>
          <span aria-hidden="true">·</span>
          <span>DATABASE {health?.database || 'UNCONNECTED'}</span>
        </div>

        {authError && (
          <div className="w-full p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 text-left break-words">
            {authError}
          </div>
        )}

        <GoogleSignInButton
          onClick={() => void handleGoogleLogin()}
          disabled={signingIn}
          label={signingIn ? 'Connecting to Google...' : 'Sign in with Google'}
          className="w-full py-3"
        />

        {isNative && (
          <div className="w-full p-3 rounded-xl bg-[#0C1220]/90 border border-white/10 text-left space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-[11px] font-mono text-[#8E9BB2]">
                SERVER ENDPOINT
              </label>
              <span
                className={`text-[10px] font-mono ${
                  health?.aiCore === 'ACTIVE' || serverReachable === true
                    ? 'text-emerald-400'
                    : serverReachable === false
                      ? 'text-amber-400'
                      : 'text-[#77DDF7]'
                }`}
              >
                {health?.aiCore === 'ACTIVE' || serverReachable === true
                  ? 'ONLINE'
                  : serverReachable === false
                    ? 'NOT CONNECTED'
                    : 'CHECKING...'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="url"
                value={serverUrl}
                onChange={(e) => setServerUrl(e.target.value)}
                placeholder={VERIFIED_PRODUCTION_SERVER_URL}
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#070911] border border-white/15 text-xs text-[#EAF0FA] focus:outline-none focus:border-[#77DDF7]"
              />
              <button
                type="button"
                onClick={handleSaveServer}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#17112A] border border-[#77DDF7]/50 text-[#77DDF7] shrink-0"
              >
                {savedNotice ? 'Saved' : 'Connect'}
              </button>
            </div>
            <p className="text-[10px] text-[#8E9BB2] leading-snug break-words">
              {serverCheckNote && serverReachable === false
                ? serverCheckNote
                : `Connected endpoint for FAIZA AI backend & Google Sign-In (default: ${VERIFIED_PRODUCTION_SERVER_URL}).`}
            </p>
          </div>
        )}

        <p className="text-[11px] text-[#8E9BB2]">
          Your conversations, memories, and Gmail permissions are tied securely to your Google account.
        </p>
      </div>
    </div>
  );
};
