export type AutoReplyLanguage = 'bangla' | 'banglish' | 'english';

export type AutoReplyPersonality =
  | 'normal'
  | 'friendly'
  | 'professional'
  | 'girlfriend'
  | 'savage'
  | 'business_assistant';

export type AppSupportTier = 'remote_input_supported' | 'notification_detection_only';

export type AutoReplyMode =
  | 'OFF'
  | 'MANUAL_APPROVAL'
  | 'SMART_AUTO_REPLY'
  | 'CUSTOM_RULES';

export type AppExecutionStrategy =
  | 'official_api'
  | 'remote_input'
  | 'accessibility'
  | 'manual_fallback';

export type AppCompatibilityLabel =
  | 'FULL SUPPORT'
  | 'PARTIAL SUPPORT'
  | 'LIMITED SUPPORT'
  | 'UNSUPPORTED'
  | 'PERMISSION REQUIRED';

export type AutomationTaskPriority = 'low' | 'normal' | 'high';

export type AutomationProviderId =
  | 'gemini'
  | 'deepseek'
  | 'groq'
  | 'openrouter'
  | 'xai'
  | 'openai_compatible'
  | 'arena';

export type AutomationRateLimitHandling = 'cooldown_failover' | 'backoff_retry' | 'draft_fallback';
export type AutomationErrorHandling = 'fallback_then_draft' | 'retry_then_fail' | 'manual_review';
export type AutomationApprovalMode = 'always_ask' | 'sensitive_only' | 'trusted_only';

export interface AutomationTaskSettings {
  maxSteps: number; // default 25
  maxRetries: number; // default 3
  retryDelayMs: number; // default 1000
  taskTimeoutMs: number; // default 60000
  defaultPriority: AutomationTaskPriority; // default 'normal'
  queueLimit: number; // default 40
  executionVerification: boolean; // default true
  selfHealingRecovery: boolean; // default true
  screenshotAnalysis: boolean; // default false
  aiPlanning: boolean; // default true
  pauseBetweenStepsMs: number; // default 350
  waitForUiStability: boolean; // default true
  stopOnFailure: boolean; // default false
  resumeRecoverableTasks: boolean; // default true
}

export interface AutomationProviderSettings {
  primaryProvider: AutomationProviderId;
  secondaryProvider: AutomationProviderId;
  fallbackChain: AutomationProviderId[];
  timeoutMs: number;
  retryAttempts: number;
  rateLimitHandling: AutomationRateLimitHandling;
  errorHandling: AutomationErrorHandling;
}

export interface DiagnosticTestCheck {
  id: string;
  label: string;
  ok: boolean;
  detail: string;
  latencyMs: number;
}

export interface DiagnosticTestResponse {
  ok: boolean;
  testedAt: string;
  checks: DiagnosticTestCheck[];
  hasHealthyProvider: boolean;
  summary: string;
}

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
  avatarUrl?: string;
  appId: string; // 'all' or MessagingAppCapability.id
  mode: 'allow' | 'block';
  autoReplyEnabled?: boolean;
  preferredLanguage?: AutoReplyLanguage;
  preferredPersonality?: AutoReplyPersonality;
  tone?: string;
  customReply?: string;
  customInstructions?: string;
  replyDelaySeconds?: number;
  cooldownSeconds?: number;
  maxReplies?: number;
  allowlisted?: boolean;
  requireApproval?: boolean;
  blockAutomation?: boolean;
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
  appAutomationEnabled?: boolean;
  autoReplyEnabled?: boolean;
  aiReplyEnabled?: boolean;
  contactRulesEnabled?: boolean;
  groupReplyEnabled?: boolean;
  contextMemoryEnabled?: boolean;
  smartDelayEnabled?: boolean;
  replyVerificationEnabled?: boolean;
  automationRecoveryEnabled?: boolean;
  personalityPreservationEnabled?: boolean;
  executionStrategy?: AppExecutionStrategy;
  cooldownSeconds?: number;
  maxRepliesPerConversation?: number;
  manualApprovalMode?: boolean;
  replyDelaySeconds?: number;
  preferredLanguage?: AutoReplyLanguage;
  preferredPersonality?: AutoReplyPersonality;
  lastSuccessAt?: number;
  failureCount?: number;
}

export const DEFAULT_SIGNATURE_TEXT = 'Replied by Fᴀɪᴢᴀ ᴀɪ࿐';

export interface AutoReplyRules {
  masterEnabled: boolean;
  masterAppAutomationEnabled: boolean; // Independent toggle for Universal App Automation
  masterKillSwitch: boolean;
  globalAutomationPaused: boolean; // Pauses automation & auto-reply without disengaging consent
  manualApprovalMode: boolean;
  autoReplyMode: AutoReplyMode; // OFF | MANUAL_APPROVAL | SMART_AUTO_REPLY | CUSTOM_RULES
  enabledAppIds: string[];
  language: AutoReplyLanguage;
  autoMatchLanguage: boolean; // Auto-detect Bangla / Banglish / English per incoming message
  personality: AutoReplyPersonality;
  replyTone: string; // natural | warm | concise | formal | playful
  allowSavageMode: boolean; // Disabled by default
  replyMode: 'ai' | 'custom_only';
  replyLength: AutoReplyReplyLength; // short | medium | detailed
  contextWindowSize: number; // Recent context messages (0-12, default 4)
  smartDelayEnabled: boolean; // Human-paced smart delay
  sensitiveMessageApproval: boolean; // Require manual approval on sensitive/high-risk messages
  financialProtectionEnabled: boolean; // Extra guard for banking / bKash / Nagad / transfer messages
  aiFallbackEnabled: boolean; // Failover to secondary/fallback providers automatically
  localEncryptionEnabled: boolean; // Obfuscated/local-sandboxed storage flag (honest disclosure)
  automationApprovalMode: AutomationApprovalMode;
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
  taskSettings: AutomationTaskSettings;
  providerSettings: AutomationProviderSettings;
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
  contextWindowSize?: number;
  isGroup?: boolean;
  language: AutoReplyLanguage;
  personality: AutoReplyPersonality;
  replyTone?: string;
  allowSavageMode?: boolean;
  autoMatchLanguage?: boolean;
  replyLength?: AutoReplyReplyLength;
  signatureEnabled?: boolean;
  signatureText?: string;
  customInstruction?: string;
  preferredProvider?: AutomationProviderId;
  secondaryProvider?: AutomationProviderId;
  fallbackChain?: AutomationProviderId[];
  aiFallbackEnabled?: boolean;
  timeoutMs?: number;
  retryAttempts?: number;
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

export const DEFAULT_AUTOMATION_TASK_SETTINGS: AutomationTaskSettings = {
  maxSteps: 25,
  maxRetries: 3,
  retryDelayMs: 1000,
  taskTimeoutMs: 60000,
  defaultPriority: 'normal',
  queueLimit: 40,
  executionVerification: true,
  selfHealingRecovery: true,
  screenshotAnalysis: false,
  aiPlanning: true,
  pauseBetweenStepsMs: 350,
  waitForUiStability: true,
  stopOnFailure: false,
  resumeRecoverableTasks: true,
};

export const DEFAULT_AUTOMATION_PROVIDER_SETTINGS: AutomationProviderSettings = {
  primaryProvider: 'gemini',
  secondaryProvider: 'deepseek',
  fallbackChain: ['gemini', 'deepseek', 'groq', 'openrouter', 'xai', 'openai_compatible'],
  timeoutMs: 18000,
  retryAttempts: 2,
  rateLimitHandling: 'cooldown_failover',
  errorHandling: 'fallback_then_draft',
};

export const VALID_AUTOMATION_PROVIDERS: AutomationProviderId[] = [
  'gemini',
  'deepseek',
  'groq',
  'openrouter',
  'xai',
  'openai_compatible',
  'arena',
];

export const DEFAULT_AUTO_REPLY_RULES: AutoReplyRules = {
  masterEnabled: false,
  masterAppAutomationEnabled: true,
  masterKillSwitch: false,
  globalAutomationPaused: false,
  manualApprovalMode: true,
  autoReplyMode: 'MANUAL_APPROVAL',
  enabledAppIds: ['whatsapp', 'whatsapp_business', 'telegram', 'messenger', 'instagram', 'signal', 'sms'],
  language: 'banglish',
  autoMatchLanguage: true,
  personality: 'normal',
  replyTone: 'natural',
  allowSavageMode: false,
  replyMode: 'ai',
  replyLength: 'short',
  contextWindowSize: 4,
  smartDelayEnabled: true,
  sensitiveMessageApproval: true,
  financialProtectionEnabled: true,
  aiFallbackEnabled: true,
  localEncryptionEnabled: true,
  automationApprovalMode: 'sensitive_only',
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
  taskSettings: { ...DEFAULT_AUTOMATION_TASK_SETTINGS },
  providerSettings: {
    ...DEFAULT_AUTOMATION_PROVIDER_SETTINGS,
    fallbackChain: [...DEFAULT_AUTOMATION_PROVIDER_SETTINGS.fallbackChain],
  },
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
  const validModes: AutoReplyMode[] = [
    'OFF',
    'MANUAL_APPROVAL',
    'SMART_AUTO_REPLY',
    'CUSTOM_RULES',
  ];
  const validStrategies: AppExecutionStrategy[] = [
    'official_api',
    'remote_input',
    'accessibility',
    'manual_fallback',
  ];
  const validPriorities: AutomationTaskPriority[] = ['low', 'normal', 'high'];
  const validRateLimits: AutomationRateLimitHandling[] = ['cooldown_failover', 'backoff_retry', 'draft_fallback'];
  const validErrorHandlings: AutomationErrorHandling[] = ['fallback_then_draft', 'retry_then_fail', 'manual_review'];
  const validApprovalModes: AutomationApprovalMode[] = ['always_ask', 'sensitive_only', 'trusted_only'];
  const allowSavageMode = Boolean(src.allowSavageMode);
  const rawPersonality = validPersonalities.includes(src.personality as AutoReplyPersonality)
    ? (src.personality as AutoReplyPersonality)
    : 'normal';
  const personality: AutoReplyPersonality =
    rawPersonality === 'savage' && !allowSavageMode ? 'normal' : rawPersonality;

  const wh = src.workingHours && typeof src.workingHours === 'object' ? src.workingHours : DEFAULT_AUTO_REPLY_RULES.workingHours;
  const qh = src.quietHours && typeof src.quietHours === 'object' ? src.quietHours : DEFAULT_AUTO_REPLY_RULES.quietHours;
  const ts = src.taskSettings && typeof src.taskSettings === 'object' ? src.taskSettings : DEFAULT_AUTOMATION_TASK_SETTINGS;
  const ps = src.providerSettings && typeof src.providerSettings === 'object' ? src.providerSettings : DEFAULT_AUTOMATION_PROVIDER_SETTINGS;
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
        appAutomationEnabled: typeof ov.appAutomationEnabled === 'boolean' ? ov.appAutomationEnabled : undefined,
        autoReplyEnabled: typeof ov.autoReplyEnabled === 'boolean' ? ov.autoReplyEnabled : undefined,
        aiReplyEnabled: typeof ov.aiReplyEnabled === 'boolean' ? ov.aiReplyEnabled : undefined,
        contactRulesEnabled: typeof ov.contactRulesEnabled === 'boolean' ? ov.contactRulesEnabled : undefined,
        groupReplyEnabled: typeof ov.groupReplyEnabled === 'boolean' ? ov.groupReplyEnabled : undefined,
        contextMemoryEnabled: typeof ov.contextMemoryEnabled === 'boolean' ? ov.contextMemoryEnabled : undefined,
        smartDelayEnabled: typeof ov.smartDelayEnabled === 'boolean' ? ov.smartDelayEnabled : undefined,
        replyVerificationEnabled: typeof ov.replyVerificationEnabled === 'boolean' ? ov.replyVerificationEnabled : undefined,
        automationRecoveryEnabled: typeof ov.automationRecoveryEnabled === 'boolean' ? ov.automationRecoveryEnabled : undefined,
        personalityPreservationEnabled:
          typeof ov.personalityPreservationEnabled === 'boolean' ? ov.personalityPreservationEnabled : undefined,
        executionStrategy: validStrategies.includes(ov.executionStrategy as AppExecutionStrategy)
          ? (ov.executionStrategy as AppExecutionStrategy)
          : undefined,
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
        lastSuccessAt:
          typeof ov.lastSuccessAt === 'number' && Number.isFinite(ov.lastSuccessAt) ? ov.lastSuccessAt : undefined,
        failureCount: ov.failureCount !== undefined ? clamp(ov.failureCount, 0, 99999, 0) : undefined,
      };
    }
  }

  const normalizedContactRules: AutoReplyContactRule[] = Array.isArray(src.contactRules)
    ? src.contactRules
        .slice(0, 200)
        .filter((cr) => cr && typeof cr === 'object' && String(cr.contactName || '').trim().length > 0)
        .map((cr) => ({
          id: String(cr.id || `cr_${Date.now()}`).slice(0, 64),
          contactName: String(cr.contactName || '').trim().slice(0, 80),
          avatarUrl: cr.avatarUrl ? String(cr.avatarUrl).trim().slice(0, 240) : undefined,
          appId: String(cr.appId || 'all').trim().slice(0, 48),
          mode: cr.mode === 'block' ? 'block' : 'allow',
          autoReplyEnabled: typeof cr.autoReplyEnabled === 'boolean' ? cr.autoReplyEnabled : cr.mode !== 'block',
          preferredLanguage: validLangs.includes(cr.preferredLanguage as AutoReplyLanguage)
            ? (cr.preferredLanguage as AutoReplyLanguage)
            : undefined,
          preferredPersonality: validPersonalities.includes(cr.preferredPersonality as AutoReplyPersonality)
            ? (cr.preferredPersonality === 'savage' && !allowSavageMode ? 'normal' : cr.preferredPersonality)
            : undefined,
          tone: cr.tone ? String(cr.tone).trim().slice(0, 40) : undefined,
          customReply: cr.customReply ? String(cr.customReply).trim().slice(0, 400) : undefined,
          customInstructions: cr.customInstructions ? String(cr.customInstructions).trim().slice(0, 400) : undefined,
          replyDelaySeconds:
            cr.replyDelaySeconds !== undefined ? clamp(cr.replyDelaySeconds, 0, 120, 2) : undefined,
          cooldownSeconds:
            cr.cooldownSeconds !== undefined ? clamp(cr.cooldownSeconds, 5, 3600, 20) : undefined,
          maxReplies: cr.maxReplies !== undefined ? clamp(cr.maxReplies, 1, 100, 5) : undefined,
          allowlisted: typeof cr.allowlisted === 'boolean' ? cr.allowlisted : cr.mode === 'allow',
          requireApproval: typeof cr.requireApproval === 'boolean' ? cr.requireApproval : undefined,
          blockAutomation: Boolean(cr.blockAutomation),
        }))
    : [];

  const manualApprovalMode = src.manualApprovalMode !== false;
  const replyMode: 'ai' | 'custom_only' = src.replyMode === 'custom_only' ? 'custom_only' : 'ai';
  const masterEnabled = Boolean(src.masterEnabled);

  const autoReplyMode: AutoReplyMode = validModes.includes(src.autoReplyMode as AutoReplyMode)
    ? (src.autoReplyMode as AutoReplyMode)
    : !masterEnabled
      ? 'MANUAL_APPROVAL'
      : replyMode === 'custom_only'
        ? 'CUSTOM_RULES'
        : manualApprovalMode
          ? 'MANUAL_APPROVAL'
          : 'SMART_AUTO_REPLY';

  const maxTaskSteps = clamp(
    src.taskSettings?.maxSteps ?? src.maxTaskSteps,
    1,
    50,
    DEFAULT_AUTOMATION_TASK_SETTINGS.maxSteps
  );

  const primaryProvider: AutomationProviderId = VALID_AUTOMATION_PROVIDERS.includes(
    ps.primaryProvider as AutomationProviderId
  )
    ? (ps.primaryProvider as AutomationProviderId)
    : DEFAULT_AUTOMATION_PROVIDER_SETTINGS.primaryProvider;

  const secondaryProvider: AutomationProviderId = VALID_AUTOMATION_PROVIDERS.includes(
    ps.secondaryProvider as AutomationProviderId
  )
    ? (ps.secondaryProvider as AutomationProviderId)
    : DEFAULT_AUTOMATION_PROVIDER_SETTINGS.secondaryProvider;

  const rawChain = Array.isArray(ps.fallbackChain)
    ? ps.fallbackChain.filter((p): p is AutomationProviderId =>
        VALID_AUTOMATION_PROVIDERS.includes(p as AutomationProviderId)
      )
    : DEFAULT_AUTOMATION_PROVIDER_SETTINGS.fallbackChain;
  const fallbackChain = Array.from(
    new Set<AutomationProviderId>([primaryProvider, secondaryProvider, ...rawChain])
  );

  return {
    masterEnabled,
    masterAppAutomationEnabled: src.masterAppAutomationEnabled !== false,
    masterKillSwitch: Boolean(src.masterKillSwitch),
    globalAutomationPaused: Boolean(src.globalAutomationPaused),
    manualApprovalMode,
    autoReplyMode,
    enabledAppIds: Array.isArray(src.enabledAppIds)
      ? Array.from(new Set(src.enabledAppIds.map((id) => String(id || '').trim()).filter(Boolean)))
      : [...DEFAULT_AUTO_REPLY_RULES.enabledAppIds],
    language: validLangs.includes(src.language as AutoReplyLanguage)
      ? (src.language as AutoReplyLanguage)
      : 'banglish',
    autoMatchLanguage: src.autoMatchLanguage !== false,
    personality,
    replyTone: String(src.replyTone ?? 'natural').trim().slice(0, 40) || 'natural',
    allowSavageMode,
    replyMode,
    replyLength: validReplyLengths.includes(src.replyLength as AutoReplyReplyLength)
      ? (src.replyLength as AutoReplyReplyLength)
      : 'short',
    contextWindowSize: clamp(src.contextWindowSize, 0, 12, 4),
    smartDelayEnabled: src.smartDelayEnabled !== false,
    sensitiveMessageApproval: src.sensitiveMessageApproval !== false,
    financialProtectionEnabled: src.financialProtectionEnabled !== false,
    aiFallbackEnabled: src.aiFallbackEnabled !== false,
    localEncryptionEnabled: src.localEncryptionEnabled !== false,
    automationApprovalMode: validApprovalModes.includes(src.automationApprovalMode as AutomationApprovalMode)
      ? (src.automationApprovalMode as AutomationApprovalMode)
      : 'sensitive_only',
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
    maxTaskSteps,
    taskSettings: {
      maxSteps: maxTaskSteps,
      maxRetries: clamp(ts.maxRetries, 0, 10, DEFAULT_AUTOMATION_TASK_SETTINGS.maxRetries),
      retryDelayMs: clamp(ts.retryDelayMs, 200, 30000, DEFAULT_AUTOMATION_TASK_SETTINGS.retryDelayMs),
      taskTimeoutMs: clamp(ts.taskTimeoutMs, 5000, 300000, DEFAULT_AUTOMATION_TASK_SETTINGS.taskTimeoutMs),
      defaultPriority: validPriorities.includes(ts.defaultPriority as AutomationTaskPriority)
        ? (ts.defaultPriority as AutomationTaskPriority)
        : DEFAULT_AUTOMATION_TASK_SETTINGS.defaultPriority,
      queueLimit: clamp(ts.queueLimit, 5, 200, DEFAULT_AUTOMATION_TASK_SETTINGS.queueLimit),
      executionVerification: ts.executionVerification !== false,
      selfHealingRecovery: ts.selfHealingRecovery !== false,
      screenshotAnalysis: Boolean(ts.screenshotAnalysis),
      aiPlanning: ts.aiPlanning !== false,
      pauseBetweenStepsMs: clamp(
        ts.pauseBetweenStepsMs,
        0,
        5000,
        DEFAULT_AUTOMATION_TASK_SETTINGS.pauseBetweenStepsMs
      ),
      waitForUiStability: ts.waitForUiStability !== false,
      stopOnFailure: Boolean(ts.stopOnFailure),
      resumeRecoverableTasks: ts.resumeRecoverableTasks !== false,
    },
    providerSettings: {
      primaryProvider,
      secondaryProvider,
      fallbackChain,
      timeoutMs: clamp(ps.timeoutMs, 3000, 60000, DEFAULT_AUTOMATION_PROVIDER_SETTINGS.timeoutMs),
      retryAttempts: clamp(ps.retryAttempts, 0, 5, DEFAULT_AUTOMATION_PROVIDER_SETTINGS.retryAttempts),
      rateLimitHandling: validRateLimits.includes(ps.rateLimitHandling as AutomationRateLimitHandling)
        ? (ps.rateLimitHandling as AutomationRateLimitHandling)
        : DEFAULT_AUTOMATION_PROVIDER_SETTINGS.rateLimitHandling,
      errorHandling: validErrorHandlings.includes(ps.errorHandling as AutomationErrorHandling)
        ? (ps.errorHandling as AutomationErrorHandling)
        : DEFAULT_AUTOMATION_PROVIDER_SETTINGS.errorHandling,
    },
    contactRules: normalizedContactRules,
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
