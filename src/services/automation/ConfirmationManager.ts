import type { ContactCandidate, PendingConfirmationRequest } from './types.ts';

export type ConfirmationDecision =
  | { outcome: 'confirmed'; editedMessage?: string }
  | { outcome: 'cancelled' }
  | { outcome: 'contact_selected'; contact: ContactCandidate }
  | { outcome: 'permission_retry' };

export type VoiceConfirmationIntent = 'confirm' | 'cancel' | 'ambiguous';

export function parseVoiceConfirmation(transcript: string): VoiceConfirmationIntent {
  const clean = transcript.trim().toLowerCase();
  if (!clean) return 'ambiguous';

  if (
    /\b(no|nope|cancel|stop|abort|don'?t send|do not send|nevermind|never mind)\b/i.test(clean) ||
    /^(na|না|বাদ দাও|থাক|ক্যানসেল|পাঠাবে না)\b/i.test(clean) ||
    /(পাঠাবে না|বাদ দাও|ক্যানসেল করো)/.test(clean)
  ) {
    return 'cancel';
  }

  if (
    /\b(yes|yeah|yep|confirm|send|send it|ok send|okay send|go ahead|do it|sure|haan|ha)\b/i.test(
      clean
    ) ||
    /\b(pathao|pathiye dao|thik ache|ok pathao)\b/i.test(clean) ||
    /(হ্যাঁ|পাঠাও|পাঠিয়ে দাও|পাঠিয়ে দাও|ঠিক আছে|কনফার্ম)/.test(clean)
  ) {
    return 'confirm';
  }

  return 'ambiguous';
}

export class ConfirmationManager {
  private resolver: ((decision: ConfirmationDecision) => void) | null = null;
  private activeRequest: PendingConfirmationRequest | null = null;

  getPending(): PendingConfirmationRequest | null {
    return this.activeRequest;
  }

  waitForConfirmation(
    request: PendingConfirmationRequest,
    signal?: AbortSignal
  ): Promise<ConfirmationDecision> {
    this.cancelPending();
    this.activeRequest = request;

    return new Promise<ConfirmationDecision>((resolve) => {
      const onAbort = () => {
        if (this.resolver) {
          const r = this.resolver;
          this.resolver = null;
          this.activeRequest = null;
          r({ outcome: 'cancelled' });
        }
      };

      if (signal?.aborted) {
        this.activeRequest = null;
        resolve({ outcome: 'cancelled' });
        return;
      }

      signal?.addEventListener('abort', onAbort, { once: true });

      this.resolver = (decision) => {
        signal?.removeEventListener('abort', onAbort);
        this.resolver = null;
        this.activeRequest = null;
        resolve(decision);
      };
    });
  }

  confirm(editedMessage?: string): boolean {
    if (!this.resolver) return false;
    this.resolver({ outcome: 'confirmed', editedMessage });
    return true;
  }

  selectContact(contact: ContactCandidate): boolean {
    if (!this.resolver) return false;
    this.resolver({ outcome: 'contact_selected', contact });
    return true;
  }

  retryPermission(): boolean {
    if (!this.resolver) return false;
    this.resolver({ outcome: 'permission_retry' });
    return true;
  }

  cancelPending(): boolean {
    if (!this.resolver) {
      this.activeRequest = null;
      return false;
    }
    this.resolver({ outcome: 'cancelled' });
    return true;
  }
}
