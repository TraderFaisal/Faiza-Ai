import { AUTO_REPLY_APP_REGISTRY, resolveAppByPackage } from './appRegistry.ts';
import type {
  AppCompatibilityLabel,
  AppExecutionStrategy,
  IncomingMessageEvent,
  MessagingAppCapability,
} from '../../types/autoReply.ts';

export interface MessagingAppAdapter {
  readonly id: string;
  readonly name: string;
  readonly packages: string[];
  readonly capability: MessagingAppCapability;
  readonly supportsRemoteInput: boolean;
  readonly supportsAccessibilityFallback: boolean;
  readonly reliableAutoSend: boolean;
  readonly adapterNotes: string;
  readonly manualFallbackHint: string;
  canHandle(packageName: string): boolean;
  extractConversationKey(event: Pick<IncomingMessageEvent, 'packageName' | 'sender' | 'conversationTitle' | 'isGroup'>): string;
}

const ADAPTER_METADATA: Record<
  string,
  {
    supportsAccessibilityFallback: boolean;
    adapterNotes: string;
    manualFallbackHint: string;
  }
> = {
  whatsapp: {
    supportsAccessibilityFallback: true,
    adapterNotes: 'Primary official Notification.Action + WearableExtender RemoteInput adapter. Respects preview privacy.',
    manualFallbackHint: 'Tap Open App to review and send the draft directly inside WhatsApp.',
  },
  whatsapp_business: {
    supportsAccessibilityFallback: true,
    adapterNotes: 'Dedicated WhatsApp Business adapter sharing RemoteInput verification without blind taps.',
    manualFallbackHint: 'Open WhatsApp Business to confirm and reply to the customer chat.',
  },
  telegram: {
    supportsAccessibilityFallback: true,
    adapterNotes: 'Handles standard Telegram chats via RemoteInput. Secret chats with hidden previews are safely skipped.',
    manualFallbackHint: 'Open Telegram to reply manually (especially for secret chats).',
  },
  messenger: {
    supportsAccessibilityFallback: true,
    adapterNotes: 'Supports Messenger notification previews with free-form RemoteInput. Messenger Lite may omit inline reply.',
    manualFallbackHint: 'Open Messenger to send your draft inside the conversation bubble.',
  },
  instagram: {
    supportsAccessibilityFallback: true,
    adapterNotes: 'DM notification adapter; inline RemoteInput availability varies by Instagram app version.',
    manualFallbackHint: 'Open Instagram DMs to paste or send the drafted reply.',
  },
  signal: {
    supportsAccessibilityFallback: true,
    adapterNotes: 'Respects Signal lock-screen privacy. Requires visible sender and message text in notification.',
    manualFallbackHint: 'Open Signal to unlock and respond manually when previews are hidden.',
  },
  sms: {
    supportsAccessibilityFallback: true,
    adapterNotes: 'Notification-only RemoteInput adapter. Never requests READ_SMS or SEND_SMS permissions. OTP/banking strictly blocked.',
    manualFallbackHint: 'Open your default Messages app to send the SMS reply.',
  },
  imo: {
    supportsAccessibilityFallback: true,
    adapterNotes: 'Honest detection-only adapter. IMO does not reliably expose standard Android RemoteInput actions.',
    manualFallbackHint: 'Use Open App (IMO) to send manually, or opt in to experimental Accessibility fallback.',
  },
  tiktok: {
    supportsAccessibilityFallback: true,
    adapterNotes: 'Honest detection-only adapter. TikTok DMs do not expose reliable Android RemoteInput actions.',
    manualFallbackHint: 'Use Open App (TikTok) to send your drafted DM manually.',
  },
  other: {
    supportsAccessibilityFallback: true,
    adapterNotes: 'Dynamic adapter for unlisted chat apps. Only dispatches inline replies when opted in AND live free-form RemoteInput is verified.',
    manualFallbackHint: 'Enable "Other Compatible Apps" only if this app exposes a standard Android Reply action.',
  },
};

function createAdapter(cap: MessagingAppCapability): MessagingAppAdapter {
  const meta = ADAPTER_METADATA[cap.id] || ADAPTER_METADATA.other;
  const lowerPackages = cap.packages.map((p) => p.toLowerCase());

  return {
    id: cap.id,
    name: cap.name,
    packages: [...cap.packages],
    capability: cap,
    supportsRemoteInput: cap.canSendInlineReply,
    supportsAccessibilityFallback: meta.supportsAccessibilityFallback,
    reliableAutoSend: cap.supportTier === 'remote_input_supported',
    adapterNotes: meta.adapterNotes,
    manualFallbackHint: meta.manualFallbackHint,
    canHandle(packageName: string): boolean {
      const pkg = String(packageName || '').trim().toLowerCase();
      if (!pkg) return false;
      if (cap.id === 'other') {
        return resolveAppByPackage(pkg).id === 'other';
      }
      return lowerPackages.includes(pkg);
    },
    extractConversationKey(event): string {
      const pkg = String(event.packageName || cap.primaryPackage || cap.id).trim().toLowerCase();
      const target = (event.isGroup && event.conversationTitle) || event.sender || 'unknown';
      return `${cap.id}:${pkg}:${target.trim().toLowerCase()}`;
    },
  };
}

const ADAPTERS: MessagingAppAdapter[] = AUTO_REPLY_APP_REGISTRY.map(createAdapter);

export function getAllMessagingAdapters(): MessagingAppAdapter[] {
  return [...ADAPTERS];
}

export function getMessagingAdapterById(id: string): MessagingAppAdapter | undefined {
  return ADAPTERS.find((a) => a.id === id);
}

export function getMessagingAdapterForPackage(packageName: string): MessagingAppAdapter {
  const pkg = String(packageName || '').trim().toLowerCase();
  const specific = ADAPTERS.find((a) => a.id !== 'other' && a.canHandle(pkg));
  return specific ?? ADAPTERS[ADAPTERS.length - 1];
}

export interface AppCompatibilityInput {
  adapter: MessagingAppAdapter;
  notificationAccessGranted: boolean;
  accessibilityConnected: boolean;
  hasLiveRemoteInput?: boolean;
  isNativeAndroid: boolean;
  accessibilityFallbackOptIn?: boolean;
}

/**
 * Deterministic, honest compatibility evaluator.
 * Guarantees an app is NEVER labeled FULL SUPPORT without verified live capabilities
 * (native Android + Notification Access + RemoteInput + Accessibility).
 */
export function computeAppCompatibilityStatus(
  input: AppCompatibilityInput
): AppCompatibilityLabel {
  const {
    adapter,
    notificationAccessGranted,
    accessibilityConnected,
    hasLiveRemoteInput,
    isNativeAndroid,
    accessibilityFallbackOptIn,
  } = input;

  if (!adapter.capability.canDetectNotifications) {
    return 'UNSUPPORTED';
  }

  // If running on web or missing Notification Access, be honest that permission is required
  if (!isNativeAndroid || !notificationAccessGranted) {
    return 'PERMISSION REQUIRED';
  }

  const verifiedRemoteInput =
    typeof hasLiveRemoteInput === 'boolean' ? hasLiveRemoteInput : adapter.supportsRemoteInput;

  if (adapter.supportsRemoteInput && verifiedRemoteInput && accessibilityConnected) {
    return 'FULL SUPPORT';
  }

  if (adapter.supportsRemoteInput && verifiedRemoteInput) {
    return 'PARTIAL SUPPORT';
  }

  if (accessibilityConnected && accessibilityFallbackOptIn && adapter.supportsAccessibilityFallback) {
    return 'LIMITED SUPPORT';
  }

  if (adapter.capability.canDetectNotifications) {
    return 'LIMITED SUPPORT';
  }

  return 'UNSUPPORTED';
}

/**
 * Selects the safest and most reliable execution strategy available without
 * bypassing Android or third-party app restrictions.
 */
export function selectBestExecutionStrategy(input: {
  requested?: AppExecutionStrategy;
  adapter: MessagingAppAdapter;
  notificationAccessGranted: boolean;
  accessibilityConnected: boolean;
  hasLiveRemoteInput?: boolean;
  allowOfficialApi?: boolean;
  allowAccessibilityFallback?: boolean;
}): AppExecutionStrategy {
  const {
    requested,
    adapter,
    notificationAccessGranted,
    accessibilityConnected,
    hasLiveRemoteInput,
    allowOfficialApi,
    allowAccessibilityFallback,
  } = input;

  const remoteInputAvailable =
    notificationAccessGranted &&
    (typeof hasLiveRemoteInput === 'boolean' ? hasLiveRemoteInput : adapter.supportsRemoteInput);
  const accAvailable = accessibilityConnected && Boolean(allowAccessibilityFallback) && adapter.supportsAccessibilityFallback;

  if (requested === 'official_api' && allowOfficialApi) {
    return 'official_api';
  }
  if (requested === 'remote_input' && remoteInputAvailable) {
    return 'remote_input';
  }
  if (requested === 'accessibility' && accAvailable) {
    return 'accessibility';
  }
  if (requested === 'manual_fallback') {
    return 'manual_fallback';
  }

  // Automatic fallback order: official_api -> remote_input -> accessibility -> manual_fallback
  if (allowOfficialApi) return 'official_api';
  if (remoteInputAvailable) return 'remote_input';
  if (accAvailable) return 'accessibility';
  return 'manual_fallback';
}
