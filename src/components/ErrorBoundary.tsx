import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  firestoreDetails: {
    operationType?: string;
    path?: string | null;
    error?: string;
  } | null;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      firestoreDetails: null,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let firestoreDetails: ErrorBoundaryState['firestoreDetails'] = null;
    let displayMessage = error?.message || 'An unexpected application error occurred.';

    try {
      const parsed = JSON.parse(displayMessage) as {
        error?: string;
        operationType?: string;
        path?: string | null;
      };
      if (parsed && typeof parsed.error === 'string' && parsed.operationType) {
        firestoreDetails = parsed;
        displayMessage = parsed.error;
      }
    } catch {
      // standard non-JSON error
    }

    return {
      hasError: true,
      errorMessage: displayMessage,
      firestoreDetails,
    };
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isQuotaError = this.state.errorMessage.includes(
      "Quota exceeded for quota metric 'Free daily read units per project (free tier database)'"
    );
    const upgradeUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data?openUpgradeDialog=true`;

    return (
      <div className="min-h-dvh h-[var(--app-height,100dvh)] bg-[#070911] text-[#EAF0FA] flex items-center justify-center p-6 overflow-y-auto overscroll-contain">
        <div className="max-w-lg w-full rounded-2xl border border-rose-500/35 bg-[#0C1220] p-6 space-y-4 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/35 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5 text-rose-400" />
            </div>
            <div>
              <h1 className="font-display text-lg font-semibold text-white">
                Something Went Wrong
              </h1>
              <p className="text-xs text-[#8E9BB2]">
                FAIZA encountered a recoverable runtime error.
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[#070911] border border-white/10 text-xs text-rose-300 break-words space-y-1.5">
            <p>{this.state.errorMessage}</p>
            {this.state.firestoreDetails && (
              <p className="font-mono text-[11px] text-[#8E9BB2]">
                Operation: {this.state.firestoreDetails.operationType} · Path:{' '}
                {this.state.firestoreDetails.path || 'unknown'}
              </p>
            )}
          </div>

          {isQuotaError && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/35 text-xs text-amber-200 space-y-1.5">
              <p>
                Daily Firestore free-tier read quota has been reached. Quota resets tomorrow, or you can upgrade in Firebase Console:
              </p>
              <a
                href={upgradeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block underline text-[#77DDF7]"
              >
                Open Firebase Database Quota Settings
              </a>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-[#77DDF7] text-[#070911] hover:opacity-90"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reload FAIZA</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
