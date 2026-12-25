import type { MessagingAppCapability } from '../../types/autoReply.ts';

/**
 * Honest App Compatibility Registry for FAIZA Universal Smart Auto Reply Agent.
 *
 * CRITICAL: We only mark `canSendInlineReply: true` for messaging apps that
 * commonly expose official Android Notification.Action + RemoteInput free-form
 * reply actions. Even for those apps, sending depends on Notification Access,
 * non-redacted notification text, and the app exposing a live reply intent.
 * IMO, TikTok, and generic apps without RemoteInput are strictly marked
 * `notification_detection_only` with draft fallback.
 */
export const AUTO_REPLY_APP_REGISTRY: MessagingAppCapability[] = [
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    packages: ['com.whatsapp'],
    primaryPackage: 'com.whatsapp',
    supportTier: 'remote_input_supported',
    canDetectNotifications: true,
    canSendInlineReply: true,
    mechanismLabel: 'Inline RemoteInput Reply',
    limitationNote: 'Works when WhatsApp notification preview is visible and exposes a Reply action.',
    defaultEnabled: true,
  },
  {
    id: 'whatsapp_business',
    name: 'WhatsApp Business',
    packages: ['com.whatsapp.w4b'],
    primaryPackage: 'com.whatsapp.w4b',
    supportTier: 'remote_input_supported',
    canDetectNotifications: true,
    canSendInlineReply: true,
    mechanismLabel: 'Inline RemoteInput Reply',
    limitationNote: 'Uses official notification reply action when available; falls back to draft if hidden.',
    defaultEnabled: true,
  },
  {
    id: 'telegram',
    name: 'Telegram',
    packages: ['org.telegram.messenger', 'org.telegram.plus'],
    primaryPackage: 'org.telegram.messenger',
    supportTier: 'remote_input_supported',
    canDetectNotifications: true,
    canSendInlineReply: true,
    mechanismLabel: 'Inline RemoteInput Reply',
    limitationNote: 'Secret chats with hidden previews cannot be auto-replied and are saved as skipped/draft.',
    defaultEnabled: true,
  },
  {
    id: 'messenger',
    name: 'Facebook Messenger',
    packages: ['com.facebook.orca', 'com.facebook.mlite'],
    primaryPackage: 'com.facebook.orca',
    supportTier: 'remote_input_supported',
    canDetectNotifications: true,
    canSendInlineReply: true,
    mechanismLabel: 'Inline RemoteInput Reply',
    limitationNote: 'Requires Messenger message previews enabled. Lite versions may omit RemoteInput.',
    defaultEnabled: true,
  },
  {
    id: 'instagram',
    name: 'Instagram',
    packages: ['com.instagram.android'],
    primaryPackage: 'com.instagram.android',
    supportTier: 'remote_input_supported',
    canDetectNotifications: true,
    canSendInlineReply: true,
    mechanismLabel: 'Inline RemoteInput Reply',
    limitationNote: 'DM notifications only; availability of inline reply varies by Instagram version.',
    defaultEnabled: false,
  },
  {
    id: 'signal',
    name: 'Signal',
    packages: ['org.thoughtcrime.securesms'],
    primaryPackage: 'org.thoughtcrime.securesms',
    supportTier: 'remote_input_supported',
    canDetectNotifications: true,
    canSendInlineReply: true,
    mechanismLabel: 'Inline RemoteInput Reply',
    limitationNote: 'Works when Signal notification preview displays sender & message (not "No name or message").',
    defaultEnabled: true,
  },
  {
    id: 'sms',
    name: 'SMS / Messages',
    packages: ['com.google.android.apps.messaging', 'com.samsung.android.messaging', 'com.android.mms'],
    primaryPackage: 'com.google.android.apps.messaging',
    supportTier: 'remote_input_supported',
    canDetectNotifications: true,
    canSendInlineReply: true,
    mechanismLabel: 'Inline RemoteInput Reply',
    limitationNote: 'OTP, bank, and verification SMS are always blocked. Direct READ_SMS/SEND_SMS are not required.',
    defaultEnabled: true,
  },
  {
    id: 'imo',
    name: 'IMO',
    packages: ['com.imo.android.imoim'],
    primaryPackage: 'com.imo.android.imoim',
    supportTier: 'notification_detection_only',
    canDetectNotifications: true,
    canSendInlineReply: false,
    mechanismLabel: 'Notification Detection Only (Draft)',
    limitationNote: 'IMO does not reliably expose standard RemoteInput actions; FAIZA prepares a draft and offers Open App.',
    defaultEnabled: false,
  },
  {
    id: 'tiktok',
    name: 'TikTok',
    packages: ['com.zhiliaoapp.musically', 'com.ss.android.ugc.trill'],
    primaryPackage: 'com.zhiliaoapp.musically',
    supportTier: 'notification_detection_only',
    canDetectNotifications: true,
    canSendInlineReply: false,
    mechanismLabel: 'Notification Detection Only (Draft)',
    limitationNote: 'TikTok DMs do not expose reliable Android inline replies; replies are saved as drafts only.',
    defaultEnabled: false,
  },
  {
    id: 'other',
    name: 'Other Compatible Apps',
    packages: [],
    primaryPackage: '',
    supportTier: 'notification_detection_only',
    canDetectNotifications: true,
    canSendInlineReply: false,
    mechanismLabel: 'Detection / Dynamic RemoteInput',
    limitationNote: 'Unlisted messaging apps are never assumed compatible; when opted in, FAIZA replies only if a free-form RemoteInput action is detected live.',
    defaultEnabled: false,
  },
];

export function resolveAppByPackage(packageName: string): MessagingAppCapability {
  const pkg = String(packageName || '').trim().toLowerCase();
  for (const app of AUTO_REPLY_APP_REGISTRY) {
    if (app.packages.some((p) => p.toLowerCase() === pkg)) {
      return app;
    }
  }
  return AUTO_REPLY_APP_REGISTRY[AUTO_REPLY_APP_REGISTRY.length - 1];
}

export function getPackagesForEnabledAppIds(enabledAppIds: string[]): string[] {
  const enabledSet = new Set(enabledAppIds);
  const out: string[] = [];
  for (const app of AUTO_REPLY_APP_REGISTRY) {
    if (enabledSet.has(app.id)) {
      for (const pkg of app.packages) {
        if (!out.includes(pkg)) out.push(pkg);
      }
    }
  }
  return out;
}

export function getAppById(appId: string): MessagingAppCapability | undefined {
  return AUTO_REPLY_APP_REGISTRY.find((a) => a.id === appId);
}
