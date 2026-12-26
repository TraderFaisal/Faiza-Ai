import { DeviceAutomationBridge } from './DeviceAutomationBridge.ts';
import type { ScreenSnapshot } from './types.ts';

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const TaskVerifier = {
  async waitForForegroundPackage(
    expectedPackages: string[],
    timeoutMs = 3500,
    signal?: AbortSignal
  ): Promise<{ verified: boolean; packageName: string; appName: string }> {
    const deadline = Date.now() + timeoutMs;
    const targets = expectedPackages.map((p) => p.toLowerCase());
    let lastPkg = '';
    let lastApp = '';

    while (Date.now() < deadline && !signal?.aborted) {
      const fg = await DeviceAutomationBridge.getForegroundApp();
      lastPkg = fg.packageName || '';
      lastApp = fg.appName || '';
      const lower = lastPkg.toLowerCase();
      if (lower && targets.some((t) => lower === t || lower.includes(t))) {
        return { verified: true, packageName: lastPkg, appName: lastApp };
      }
      await sleep(220);
    }

    return { verified: false, packageName: lastPkg, appName: lastApp };
  },

  async verifyWhatsAppChatOpened(
    recipientName: string,
    phoneDigits?: string,
    timeoutMs = 4500,
    signal?: AbortSignal
  ): Promise<{
    verified: boolean;
    hasComposeBox: boolean;
    matchedRecipient: boolean;
    snapshot: ScreenSnapshot | null;
    reason?: string;
  }> {
    const deadline = Date.now() + timeoutMs;
    const nameTokens = recipientName
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length >= 2);
    const cleanDigits = (phoneDigits || '').replace(/[^0-9]/g, '');
    const tailDigits = cleanDigits.length >= 6 ? cleanDigits.slice(-6) : cleanDigits;

    let lastSnap: ScreenSnapshot | null = null;
    while (Date.now() < deadline && !signal?.aborted) {
      const snap = await DeviceAutomationBridge.getScreenSnapshot(false);
      lastSnap = snap;
      if (snap && snap.packageName.toLowerCase().includes('whatsapp')) {
        const hasComposeBox = snap.elements.some(
          (el) =>
            el.editable ||
            el.viewId.toLowerCase().includes(':id/entry') ||
            el.text.toLowerCase().includes('message') ||
            el.contentDescription.toLowerCase().includes('type a message')
        );

        const allText = snap.elements
          .map((e) => `${e.text} ${e.contentDescription}`.toLowerCase())
          .join(' | ');

        const matchedName =
          nameTokens.length > 0 && nameTokens.some((tok) => allText.includes(tok));
        const matchedPhone = tailDigits.length >= 4 && allText.includes(tailDigits);
        const hasIdentityConstraint = nameTokens.length > 0 || tailDigits.length >= 4;

        if (hasComposeBox && (matchedName || matchedPhone)) {
          return {
            verified: true,
            hasComposeBox: true,
            matchedRecipient: true,
            snapshot: snap,
          };
        }

        if (hasComposeBox && !hasIdentityConstraint) {
          return {
            verified: true,
            hasComposeBox: true,
            matchedRecipient: false,
            snapshot: snap,
          };
        }

        if (hasComposeBox && hasIdentityConstraint) {
          return {
            verified: false,
            hasComposeBox: true,
            matchedRecipient: false,
            snapshot: snap,
            reason: `A WhatsApp chat opened, but it could not be verified as "${recipientName}". Refusing to send to prevent messaging the wrong recipient.`,
          };
        }
      }
      await sleep(320);
    }

    return {
      verified: false,
      hasComposeBox: false,
      matchedRecipient: false,
      snapshot: lastSnap,
      reason: 'Could not verify an active WhatsApp chat compose screen.',
    };
  },

  async verifyMessageSentInChat(
    sentText: string,
    timeoutMs = 3000,
    signal?: AbortSignal
  ): Promise<{ verified: boolean; reason: string }> {
    const deadline = Date.now() + timeoutMs;
    const targetLower = sentText.trim().toLowerCase();

    while (Date.now() < deadline && !signal?.aborted) {
      await sleep(350);
      const snap = await DeviceAutomationBridge.getScreenSnapshot(false);
      if (!snap || !snap.packageName.toLowerCase().includes('whatsapp')) {
        continue;
      }

      const composeBox = snap.elements.find(
        (el) => el.editable || el.viewId.toLowerCase().endsWith(':id/entry')
      );
      const composeVal = (composeBox?.text || '').trim().toLowerCase();
      const composePlaceholder =
        !composeVal || composeVal === 'message' || composeVal === 'type a message';

      const messageInList = snap.elements.some(
        (el) =>
          !el.editable &&
          el.text.trim().toLowerCase() === targetLower
      );

      if (messageInList && composeBox && composePlaceholder) {
        return {
          verified: true,
          reason: 'Verified outgoing message visible in WhatsApp chat.',
        };
      }
      if (composeBox && composePlaceholder && !composeBox.text?.trim()) {
        return {
          verified: true,
          reason: 'Verified WhatsApp message composer cleared after tapping Send.',
        };
      }
    }

    return {
      verified: false,
      reason: 'WhatsApp chat remained open, but message delivery could not be verified in the UI.',
    };
  },
};
