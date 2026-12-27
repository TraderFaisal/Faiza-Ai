export type AutoReplyLanguage = 'bangla' | 'banglish' | 'english';

export type AutoReplyPersonality =
  | 'normal'
  | 'friendly'
  | 'professional'
  | 'girlfriend'
  | 'savage'
  | 'business_assistant';

export type AppSupportTier = 'remote_input_supported' | 'notification_detection_only';

export type ReplyFailureCategory =
  | 'notification_access_disabled'
  | 'notification_content_hidden'
  | 'no_reply_action'
  | 'app_unsupported'
  | 'rate_limit_reached'
  | 'quota_exhausted'
  | 'network_unavailable'
  | 'ai_generation_failed'
  | 'reply_action_expired'
  | 'send_rejected'
  | 'permission_missing'
  | 'contact_excluded'
  | 'auto_reply_disabled'
  | 'cooldown_active'
  | 'sensitive_message_blocked'
  | 'spam_or_loop_blocked'
  | 'group_chat_ignored'
  | 'outside_working_hours'
  | 'unknown_contact_ignored'
  | 'max_replies_reached'
  | 'manual_approval_required';

export type AutoReplyLogStatus = 'replied' | 'pending' | 'failed' | 'ignored';

export interface MessagingAppCapability {
  id: string;
  name: string;
  packages: string[];
  primaryPackage: string;
  supportTier: AppSupportTier;
  canDetectNotifications: boolean;
  canSendInlineReply: boolean;
  mechanismLabel: string;
  limitationNote: string;
  defaultEnabled: boolean;
}

export interface AutoReplyContactRule {
  id: string;
  contactName: string;
  appId: string; // 'all' or MessagingAppCapability.id
  mode: 'allow' | 'block';
  preferredLanguage?: AutoReplyLanguage;
  preferredPersonality?: AutoReplyPersonality;
  customReply?: string;
}

export interface AutoReplyKeywordRule {
  id: string;
  keyword: string;
  matchType: 'contains' | 'exact';
  appId: string; // 'all' or MessagingAppCapability.id
  action: 'custom_reply' | 'ignore' | 'ai_reply';
  replyText?: string;
  enabled: boolean;
}

export interface WorkingHoursConfig {
  enabled: boolean;
  startHour: number; // 0-23
  startMinute: number; // 0-59
  endHour: number; // 0-23
  endMinute: number; // 0-59
  days: number[]; // 0=Sun .. 6=Sat
}

export type AutoReplyReplyLength = 'short' | 'medium' | 'detailed';

export type SafetyRiskLevel = 'safe' | 'caution' | 'high_risk' | 'blocked';

export type AutoReplyPipelineStage =
  | 'notification_received'
  | 'app_identified'
  | 'sender_resolved'
  | 'conversation_resolved'
  | 'duplicate_checked'
  | 'rules_evaluated'
  | 'context_analyzed'
  | 'ai_generated'
  | 'safety_classified'
  | 'approval_checked'
  | 'reply_dispatched'
  | 'dispatch_verified'
  | 'logged';

export interface SafetyClassificationResult {
  level: SafetyRiskLevel;
  categories: string[];
  reasons: string[];
  requiresApproval: boolean;
  hardBlock: boolean;
}

export interface PerAppAutoReplyOverride {
  enabled?: boolean;
  cooldownSeconds?: number;
  maxRepliesPerConversation?: number;
  manualApprovalMode?: boolean;
  replyDelaySeconds?: number;
  preferredLanguage?: AutoReplyLanguage;
  preferredPersonality?: AutoReplyPersonality;
}

export const DEFAULT_SIGNATURE_TEXT = 'Replied by Fᴀɪᴢᴀ ᴀɪ࿐';

export interface AutoReplyRules {
  masterEnabled: boolean;
  masterKillSwitch: boolean;
  globalAutomationPaused: boolean; // Pauses automation & auto-reply without disengaging consent
  manualApprovalMode: boolean;
  enabledAppIds: string[];
  language: AutoReplyLanguage;
  autoMatchLanguage: boolean; // Auto-detect Bangla / Banglish / English per incoming message
  personality: AutoReplyPersonality;
  allowSavageMode: boolean; // Disabled by default
  replyMode: 'ai' | 'custom_only';
  replyLength: AutoReplyReplyLength; // short | medium | detailed
  signatureEnabled: boolean; // Disabled by default
  signatureText: string; // Default: "Replied by Fᴀɪᴢᴀ ᴀɪ࿐"
  defaultCustomReply: string;
  workingHours: WorkingHoursConfig;
  quietHours: WorkingHoursConfig; // Separate quiet hours window (UTC+6)
  cooldownSeconds: number;
  maxRepliesPerConversation: number;
  ignoreUnknownContacts: boolean;
  ignoreGroupChats: boolean; // Default true
  ignoreOtpAndSecurity: boolean; // Strictly recommended true
  ignoreSpamAndSuspicious: boolean; // Default true
  preventAutomatedLoops: boolean; // Default true
  preventDuplicateReplies: boolean; // Guard against duplicate inbound/outbound replies
  retentionDays: number;
  maxTaskSteps: number; // Configurable autonomous step limit (default 25)
  contactRules: AutoReplyContactRule[];
  keywordRules: AutoReplyKeywordRule[];
  knownContacts: string[]; // Optional allowlist for unknown-contact filtering
  perAppSettings: Record<string, PerAppAutoReplyOverride>;
  consentAccepted: boolean; // Explicit user consent required before unattended auto-replies
  consentAcceptedAt?: number;
  replyDelaySeconds: number; // Delay before dispatching inline reply (0-120s)
  customPersonalityPrompt: string; // Optional custom AI tone instructions
  preserveActiveFaizaPersonality: boolean; // Inherit active FAIZA personality tone
  allowOtherCompatibleApps: boolean; // Opt-in dynamic RemoteInput detection for unlisted chat apps
  enableAccessibilityFallback: boolean; // Opt-in Accessibility UI fallback for non-RemoteInput apps (IMO, TikTok)
}

export interface DetectedAppReplyCapability {
  packageName: string;
  notificationCount: number;
  hasRemoteInput: boolean;
  allowFreeFormInput: boolean;
  isKnownMessagingApp: boolean;
  hasGroupConversation: boolean;
  hasSensitiveNotification: boolean;
}

export interface DetectedAppCapabilitiesResponse {
  notificationAccess: boolean;
  listenerConnected: boolean;
  apps: DetectedAppReplyCapability[];
  inspectedAt?: number;
  note?: string;
}

export interface IncomingContextMessage {
  sender: string;
  text: string;
  timestamp: number;
}

export interface IncomingMessageEvent {
  notificationKey: string;
  packageName: string;
  sender: string;
  conversationTitle?: string;
  messagePreview: string;
  contextMessages?: IncomingContextMessage[];
  timestamp: number;
  hasReplyAction: boolean;
  replyMechanism: 'REMOTE_INPUT' | 'NONE';
  isGroup: boolean;
  contentHidden: boolean;
  isSensitive: boolean;
  isSuspicious: boolean;
  cooldownActive: boolean;
}

export interface AutoReplyLogEntry {
  id: string;
  timestamp: string;
  appId: string;
  appName: string;
  packageName: string;
  sender: string;
  messagePreview: string; // Redacted for sensitive/hidden messages
  replyDraft: string;
  status: AutoReplyLogStatus;
  failureCategory?: ReplyFailureCategory;
  reason: string;
  technicalDetails?: string;
  retryEligible: boolean;
  notificationKey?: string;
  mechanism?: 'REMOTE_INPUT' | 'ACCESSIBILITY_FALLBACK' | 'DRAFT_ONLY';
  providerUsed?: string;
  modelUsed?: string;
  dismissed?: boolean;
  isGroup?: boolean;
  detectedLanguage?: AutoReplyLanguage;
  safetyLevel?: SafetyRiskLevel;
  safetyCategories?: string[];
  pipelineStage?: AutoReplyPipelineStage;
  messageFingerprint?: string;
}

export interface AutoReplyQuotaEntry {
  provider: string;
  label: string;
  enabled: boolean;
  healthyKeys: number;
  rateLimitedOrCooldownKeys: number;
  invalidKeys: number;
  hasEnvKey: boolean;
}

export interface AutoReplyStatusResponse {
  rules: AutoReplyRules;
  quota: {
    hasHealthyProvider: boolean;
    activeProviders: AutoReplyQuotaEntry[];
    summary: string;
  };
  stats: {
    replied: number;
    pending: number;
    failed: number;
    ignored: number;
  };
}

export interface GenerateSmartReplyRequest {
  appId: string;
  appName: string;
  packageName: string;
  sender: string;
  messageText: string;
  contextMessages?: IncomingContextMessage[];
  isGroup?: boolean;
  language: AutoReplyLanguage;
  personality: AutoReplyPersonality;
  allowSavageMode?: boolean;
  autoMatchLanguage?: boolean;
  replyLength?: AutoReplyReplyLength;
  signatureEnabled?: boolean;
  signatureText?: string;
  customInstruction?: string;
  preferredProvider?: 'gemini' | 'arena' | 'groq' | 'xai' | 'openrouter' | 'openai_compatible';
}

export interface GenerateSmartReplyResponse {
  ok: boolean;
  replyText?: string;
  provider?: string;
  model?: string;
  latencyMs?: number;
  detectedLanguage?: AutoReplyLanguage;
  safetyClassification?: SafetyClassificationResult;
  failureCategory?: ReplyFailureCategory;
  reason?: string;
  technicalDetails?: string;
  retryEligible?: boolean;
}

export const FAILURE_CATEGORY_META: Record<
  ReplyFailureCategory,
  { label: string; description: string; defaultRetryEligible: boolean }
> = {
  notification_access_disabled: {
    label: 'Notification Access Disabled',
    description: 'Android Notification Access is turned off or disconnected.',
    defaultRetryEligible: true,
  },
  notification_content_hidden: {
    label: 'Notification Content Hidden',
    description: 'Lock-screen or app privacy settings redacted the message text.',
    defaultRetryEligible: false,
  },
  no_reply_action: {
    label: 'No Inline Reply Action',
    description: 'This notification did not include an Android RemoteInput reply button.',
    defaultRetryEligible: false,
  },
  app_unsupported: {
    label: 'App Detection Only',
    description: 'Automatic inline sending is not reliably supported for this app; reply saved as draft.',
    defaultRetryEligible: false,
  },
  rate_limit_reached: {
    label: 'API Rate Limit Reached',
    description: 'The AI provider returned HTTP 429 or temporary rate limiting.',
    defaultRetryEligible: true,
  },
  quota_exhausted: {
    label: 'AI Quota Exhausted',
    description: 'Configured AI providers have exhausted their quota or credits.',
    defaultRetryEligible: true,
  },
  network_unavailable: {
    label: 'Network Unavailable',
    description: 'Could not reach the FAIZA AI backend due to connectivity loss.',
    defaultRetryEligible: true,
  },
  ai_generation_failed: {
    label: 'AI Generation Failed',
    description: 'The AI model did not return a valid reply for this message.',
    defaultRetryEligible: true,
  },
  reply_action_expired: {
    label: 'Reply Action Expired',
    description: 'The original notification was dismissed or its reply intent expired.',
    defaultRetryEligible: false,
  },
  send_rejected: {
    label: 'Send Rejected by App',
    description: 'The messaging app rejected the inline reply action.',
    defaultRetryEligible: false,
  },
  permission_missing: {
    label: 'Permission Missing',
    description: 'A required Android permission for Universal Auto Reply is missing.',
    defaultRetryEligible: true,
  },
  contact_excluded: {
    label: 'Contact Excluded',
    description: 'This sender is blocked or excluded by your contact rules.',
    defaultRetryEligible: false,
  },
  auto_reply_disabled: {
    label: 'Auto Reply Disabled',
    description: 'Auto reply is turned off globally or for this app.',
    defaultRetryEligible: false,
  },
  cooldown_active: {
    label: 'Cooldown Active',
    description: 'Skipped to respect the per-contact reply cooldown timer.',
    defaultRetryEligible: false,
  },
  sensitive_message_blocked: {
    label: 'OTP / Security Blocked',
    description: 'Automatically skipped to protect OTP, banking, password, or verification codes.',
    defaultRetryEligible: false,
  },
  spam_or_loop_blocked: {
    label: 'Spam / Loop Guard',
    description: 'Skipped because the message looks suspicious or like an automated reply loop.',
    defaultRetryEligible: false,
  },
  group_chat_ignored: {
    label: 'Group Chat Ignored',
    description: 'Group conversations are ignored by default to avoid noisy replies.',
    defaultRetryEligible: false,
  },
  outside_working_hours: {
    label: 'Outside Working Hours',
    description: 'Skipped because the current time is outside your configured schedule.',
    defaultRetryEligible: false,
  },
  unknown_contact_ignored: {
    label: 'Unknown Contact Ignored',
    description: 'Sender is not in your allowed contact list.',
    defaultRetryEligible: false,
  },
  max_replies_reached: {
    label: 'Conversation Cap Reached',
    description: 'Maximum automatic replies for this conversation has been reached.',
    defaultRetryEligible: false,
  },
  manual_approval_required: {
    label: 'Awaiting Approval',
    description: 'Manual approval mode saved this reply draft for your review.',
    defaultRetryEligible: true,
  },
};

export const DEFAULT_AUTO_REPLY_RULES: AutoReplyRules = {
  masterEnabled: false,
  masterKillSwitch: false,
  globalAutomationPaused: false,
  manualApprovalMode: true,
  enabledAppIds: ['whatsapp', 'whatsapp_business', 'telegram', 'messenger', 'instagram', 'signal', 'sms'],
  language: 'banglish',
  autoMatchLanguage: true,
  personality: 'normal',
  allowSavageMode: false,
  replyMode: 'ai',
  replyLength: 'short',
  signatureEnabled: false,
  signatureText: DEFAULT_SIGNATURE_TEXT,
  defaultCustomReply: 'Thanks for your message! I am currently away and will reply soon.',
  workingHours: {
    enabled: false,
    startHour: 9,
    startMinute: 0,
    endHour: 22,
    endMinute: 0,
    days: [0, 1, 2, 3, 4, 5, 6],
  },
  quietHours: {
    enabled: false,
    startHour: 23,
    startMinute: 0,
    endHour: 7,
    endMinute: 0,
    days: [0, 1, 2, 3, 4, 5, 6],
  },
  cooldownSeconds: 20,
  maxRepliesPerConversation: 5,
  ignoreUnknownContacts: false,
  ignoreGroupChats: true,
  ignoreOtpAndSecurity: true,
  ignoreSpamAndSuspicious: true,
  preventAutomatedLoops: true,
  preventDuplicateReplies: true,
  retentionDays: 7,
  maxTaskSteps: 25,
  contactRules: [],
  keywordRules: [],
  knownContacts: [],
  perAppSettings: {},
  consentAccepted: false,
  replyDelaySeconds: 2,
  customPersonalityPrompt: '',
  preserveActiveFaizaPersonality: true,
  allowOtherCompatibleApps: false,
  enableAccessibilityFallback: false,
};

export function normalizeAutoReplyRules(input: Partial<AutoReplyRules> | null | undefined): AutoReplyRules {
  const src = input && typeof input === 'object' ? input : {};
  const validLangs: AutoReplyLanguage[] = ['bangla', 'banglish', 'english'];
  const validPersonalities: AutoReplyPersonality[] = [
    'normal',
    'friendly',
    'professional',
    'girlfriend',
    'savage',
    'business_assistant',
  ];
  const allowSavageMode = Boolean(src.allowSavageMode);
  const rawPersonality = validPersonalities.includes(src.personality as AutoReplyPersonality)
    ? (src.personality as AutoReplyPersonality)
    : 'normal';
  const personality: AutoReplyPersonality =
    rawPersonality === 'savage' && !allowSavageMode ? 'normal' : rawPersonality;

  const wh = src.workingHours && typeof src.workingHours === 'object' ? src.workingHours : DEFAULT_AUTO_REPLY_RULES.workingHours;
  const qh = src.quietHours && typeof src.quietHours === 'object' ? src.quietHours : DEFAULT_AUTO_REPLY_RULES.quietHours;
  const validReplyLengths: AutoReplyReplyLength[] = ['short', 'medium', 'detailed'];
  const clamp = (n: unknown, min: number, max: number, fallback: number) => {
    const num = Number(n);
    if (!Number.isFinite(num)) return fallback;
    return Math.max(min, Math.min(max, Math.round(num)));
  };

  const normalizedPerApp: Record<string, PerAppAutoReplyOverride> = {};
  if (src.perAppSettings && typeof src.perAppSettings === 'object') {
    for (const [appIdRaw, ov] of Object.entries(src.perAppSettings)) {
      const appId = String(appIdRaw || '').trim().slice(0, 48);
      if (!appId || !ov || typeof ov !== 'object') continue;
      normalizedPerApp[appId] = {
        enabled: typeof ov.enabled === 'boolean' ? ov.enabled : undefined,
        cooldownSeconds: ov.cooldownSeconds !== undefined ? clamp(ov.cooldownSeconds, 5, 3600, 20) : undefined,
        maxRepliesPerConversation:
          ov.maxRepliesPerConversation !== undefined ? clamp(ov.maxRepliesPerConversation, 1, 50, 5) : undefined,
        manualApprovalMode: typeof ov.manualApprovalMode === 'boolean' ? ov.manualApprovalMode : undefined,
        replyDelaySeconds: ov.replyDelaySeconds !== undefined ? clamp(ov.replyDelaySeconds, 0, 120, 2) : undefined,
        preferredLanguage: validLangs.includes(ov.preferredLanguage as AutoReplyLanguage)
          ? (ov.preferredLanguage as AutoReplyLanguage)
          : undefined,
        preferredPersonality: validPersonalities.includes(ov.preferredPersonality as AutoReplyPersonality)
          ? (ov.preferredPersonality === 'savage' && !allowSavageMode ? 'normal' : ov.preferredPersonality)
          : undefined,
      };
    }
  }

  return {
    masterEnabled: Boolean(src.masterEnabled),
    masterKillSwitch: Boolean(src.masterKillSwitch),
    globalAutomationPaused: Boolean(src.globalAutomationPaused),
    manualApprovalMode: src.manualApprovalMode !== false,
    enabledAppIds: Array.isArray(src.enabledAppIds)
      ? Array.from(new Set(src.enabledAppIds.map((id) => String(id || '').trim()).filter(Boolean)))
      : [...DEFAULT_AUTO_REPLY_RULES.enabledAppIds],
    language: validLangs.includes(src.language as AutoReplyLanguage)
      ? (src.language as AutoReplyLanguage)
      : 'banglish',
    autoMatchLanguage: src.autoMatchLanguage !== false,
    personality,
    allowSavageMode,
    replyMode: src.replyMode === 'custom_only' ? 'custom_only' : 'ai',
    replyLength: validReplyLengths.includes(src.replyLength as AutoReplyReplyLength)
      ? (src.replyLength as AutoReplyReplyLength)
      : 'short',
    signatureEnabled: Boolean(src.signatureEnabled),
    signatureText: String(src.signatureText ?? DEFAULT_SIGNATURE_TEXT).trim().slice(0, 80) || DEFAULT_SIGNATURE_TEXT,
    defaultCustomReply: String(src.defaultCustomReply ?? DEFAULT_AUTO_REPLY_RULES.defaultCustomReply)
      .trim()
      .slice(0, 400),
    workingHours: {
      enabled: Boolean(wh.enabled),
      startHour: clamp(wh.startHour, 0, 23, 9),
      startMinute: clamp(wh.startMinute, 0, 59, 0),
      endHour: clamp(wh.endHour, 0, 23, 22),
      endMinute: clamp(wh.endMinute, 0, 59, 0),
      days: Array.isArray(wh.days)
        ? Array.from(new Set(wh.days.map((d) => clamp(d, 0, 6, 0))))
        : [0, 1, 2, 3, 4, 5, 6],
    },
    quietHours: {
      enabled: Boolean(qh.enabled),
      startHour: clamp(qh.startHour, 0, 23, 23),
      startMinute: clamp(qh.startMinute, 0, 59, 0),
      endHour: clamp(qh.endHour, 0, 23, 7),
      endMinute: clamp(qh.endMinute, 0, 59, 0),
      days: Array.isArray(qh.days)
        ? Array.from(new Set(qh.days.map((d) => clamp(d, 0, 6, 0))))
        : [0, 1, 2, 3, 4, 5, 6],
    },
    cooldownSeconds: clamp(src.cooldownSeconds, 5, 3600, 20),
    maxRepliesPerConversation: clamp(src.maxRepliesPerConversation, 1, 50, 5),
    ignoreUnknownContacts: Boolean(src.ignoreUnknownContacts),
    ignoreGroupChats: src.ignoreGroupChats !== false,
    ignoreOtpAndSecurity: src.ignoreOtpAndSecurity !== false,
    ignoreSpamAndSuspicious: src.ignoreSpamAndSuspicious !== false,
    preventAutomatedLoops: src.preventAutomatedLoops !== false,
    preventDuplicateReplies: src.preventDuplicateReplies !== false,
    retentionDays: clamp(src.retentionDays, 1, 90, 7),
    maxTaskSteps: clamp(src.maxTaskSteps, 1, 50, 25),
    contactRules: Array.isArray(src.contactRules) ? src.contactRules.slice(0, 200) : [],
    keywordRules: Array.isArray(src.keywordRules) ? src.keywordRules.slice(0, 100) : [],
    knownContacts: Array.isArray(src.knownContacts)
      ? Array.from(new Set(src.knownContacts.map((c) => String(c || '').trim()).filter(Boolean))).slice(0, 500)
      : [],
    perAppSettings: normalizedPerApp,
    consentAccepted: Boolean(src.consentAccepted),
    consentAcceptedAt:
      typeof src.consentAcceptedAt === 'number' && Number.isFinite(src.consentAcceptedAt)
        ? src.consentAcceptedAt
        : undefined,
    replyDelaySeconds: clamp(src.replyDelaySeconds, 0, 120, 2),
    customPersonalityPrompt: String(src.customPersonalityPrompt ?? '').trim().slice(0, 400),
    preserveActiveFaizaPersonality: src.preserveActiveFaizaPersonality !== false,
    allowOtherCompatibleApps: Boolean(src.allowOtherCompatibleApps),
    enableAccessibilityFallback: Boolean(src.enableAccessibilityFallback),
  };
}
