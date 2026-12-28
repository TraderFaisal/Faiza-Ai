import type {
  AutoReplyLanguage,
  AutoReplyPersonality,
  SafetyRiskLevel,
} from './autoReply.ts';

export type NotificationCategory =
  | 'urgent'
  | 'important'
  | 'personal'
  | 'business'
  | 'normal'
  | 'promotional'
  | 'security'
  | 'financial'
  | 'spam_like'
  | 'uncertain';

export type NotificationInboxFilter =
  | 'all'
  | 'important'
  | 'urgent'
  | 'personal'
  | 'business'
  | 'messages'
  | 'social'
  | 'otp_security'
  | 'financial'
  | 'silent'
  | 'ai_filtered';

export type NotificationPriority = 'urgent' | 'high' | 'normal' | 'low' | 'silent';

export type NotificationReplyStatus =
  | 'none'
  | 'reply_generated'
  | 'awaiting_approval'
  | 'sending'
  | 'sent'
  | 'failed'
  | 'unsupported'
  | 'expired';

export type NotificationReplyStyle =
  | 'natural'
  | 'friendly'
  | 'professional'
  | 'casual'
  | 'short'
  | 'detailed'
  | 'business'
  | 'bangla'
  | 'banglish'
  | 'english'
  | 'custom';

export type NotificationSummaryWindow =
  | '15m'
  | '30m'
  | '1h'
  | '3h'
  | 'today'
  | 'custom';

export interface NotificationAiAnalysis {
  intent: string;
  contextSummary: string;
  tone: string;
  urgencyScore: number; // 0-100 derived deterministically or by AI
  businessRelevance: 'none' | 'low' | 'medium' | 'high';
  actionRequired: boolean;
  suggestedAction: string;
  replyNecessary: boolean;
  isDuplicate: boolean;
  sensitiveDetected: boolean;
  sensitiveCategories: string[];
  providerUsed?: string;
  modelUsed?: string;
  analyzedBy: 'local_filter' | 'ai_model';
  analyzedAt: string;
}

export interface NotificationRecord {
  id: string;
  externalKey: string;
  packageName: string;
  appId: string;
  appName: string;
  sender: string;
  title: string;
  messagePreview: string; // Masked if sensitive
  wasMasked: boolean;
  isGroup: boolean;
  timestamp: string;
  receivedAtMs: number;
  category: NotificationCategory;
  confidence: number; // 0-1
  priority: NotificationPriority;
  safetyLevel: SafetyRiskLevel;
  isRead: boolean;
  isArchived: boolean;
  isPriorityPinned: boolean;
  isSilent: boolean;
  supportsRemoteInput: boolean;
  replyStatus: NotificationReplyStatus;
  replyDraft?: string;
  replySentText?: string;
  replyError?: string;
  replyProvider?: string;
  replyUpdatedAt?: string;
  fingerprint: string;
  analysis?: NotificationAiAnalysis;
  userCorrectedCategory?: NotificationCategory;
  source: 'android_listener' | 'user_input' | 'auto_reply_sync';
}

export type NotificationRuleActionType =
  | 'generate_ai_reply'
  | 'send_reply_if_permitted'
  | 'speak_notification'
  | 'mark_priority'
  | 'create_reminder'
  | 'save_notification'
  | 'ignore_notification'
  | 'request_approval';

export interface NotificationRuleConditions {
  appIds: string[]; // empty = any
  contactQuery: string; // substring/exact match, empty = any
  keywords: string[]; // empty = any
  categories: NotificationCategory[]; // empty = any
  priorities: NotificationPriority[]; // empty = any
  timeRangeEnabled: boolean;
  startHour: number;
  startMinute: number;
  endHour: number;
  endMinute: number;
  language?: AutoReplyLanguage | 'any';
  personality?: AutoReplyPersonality | 'any';
}

export interface NotificationRule {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  conditions: NotificationRuleConditions;
  actions: NotificationRuleActionType[];
  replyStyle: NotificationReplyStyle;
  customReplyTemplate?: string;
  lastTriggeredAt?: string;
  triggerCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationRuleLog {
  id: string;
  ruleId: string;
  ruleName: string;
  notificationId?: string;
  sender?: string;
  appName?: string;
  matched: boolean;
  isDryRun: boolean;
  actionsTriggered: string[];
  outcome: string;
  createdAt: string;
}

export interface NotificationSummary {
  id: string;
  window: NotificationSummaryWindow;
  fromIso: string;
  toIso: string;
  language: AutoReplyLanguage;
  headline: string;
  importantMessages: string[];
  unreadCount: number;
  businessMessages: string[];
  pendingReplies: string[];
  urgentAlerts: string[];
  repeatedNotifications: string[];
  suggestedActions: string[];
  totalAnalyzed: number;
  generatedBy: 'ai_model' | 'local_digest';
  providerUsed?: string;
  createdAt: string;
}

export interface AppNotificationControl {
  appId: string;
  appName: string;
  packageName: string;
  supportsRemoteInput: boolean;
  aiAnalysisEnabled: boolean;
  autoReplyEnabled: boolean;
  voiceAlertEnabled: boolean;
  priority: NotificationPriority;
  preferredPersonality: AutoReplyPersonality;
  preferredLanguage: AutoReplyLanguage;
  maskSensitiveContent: boolean;
  lastNotificationAt?: string;
  notificationCount: number;
}

export interface NotificationIntelligenceSettings {
  masterEnabled: boolean;
  aiAnalysisEnabled: boolean;
  autoReplyEnabled: boolean; // Default OFF
  autoReplyConsentAccepted: boolean;
  approvalMode: 'always_ask' | 'sensitive_only' | 'trusted_only';
  voiceAlertsEnabled: boolean;
  speakSensitiveContent: boolean; // Default FALSE
  voiceSpeed: number; // 0.75 - 1.75
  voiceLanguage: AutoReplyLanguage;
  voiceId: string;
  privacyMode: boolean; // Local-only filtering when true
  maskSensitiveContent: boolean; // Default TRUE
  retentionDays: number; // 1 - 90
  confidenceThreshold: number; // 0.45 - 0.95
  quietHoursEnabled: boolean;
  quietStartHour: number;
  quietStartMinute: number;
  quietEndHour: number;
  quietEndMinute: number;
  dndRespectEnabled: boolean;
  mutePromotional: boolean;
  replyAttributionEnabled: boolean;
  replyAttributionText: string;
  preferredProvider: string;
  fallbackEnabled: boolean;
  defaultSummaryLanguage: AutoReplyLanguage;
  debugLogsEnabled: boolean;
  appControls: Record<string, Partial<AppNotificationControl>>;
}

export interface NotificationStats {
  total: number;
  todayTotal: number;
  unread: number;
  important: number;
  urgent: number;
  aiRepliesSent: number;
  analyzed: number;
  aiModelAnalyzed: number;
  pendingActions: number;
  sensitiveBlocked: number;
  spamFiltered: number;
  priorityDistribution: Array<{ priority: NotificationPriority; count: number }>;
  categoryDistribution: Array<{ category: NotificationCategory; count: number }>;
  appBreakdown: Array<{ appId: string; appName: string; count: number; unread: number; repliesSent: number }>;
  hourlyActivity: Array<{ hour: number; label: string; count: number }>;
}

export interface NotificationVoiceCommandResult {
  matched: boolean;
  action:
    | 'read_notifications'
    | 'summarize_notifications'
    | 'read_important'
    | 'reply_latest_whatsapp'
    | 'mute_promotional'
    | 'show_unread'
    | 'pause_intelligence'
    | 'resume_intelligence'
    | 'unknown';
  description: string;
}

export const DEFAULT_ATTRIBUTION_TEXT = 'Replied by Fᴀɪᴢᴀ ᴀɪ࿐';

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationIntelligenceSettings = {
  masterEnabled: true,
  aiAnalysisEnabled: true,
  autoReplyEnabled: false, // STRICTLY OFF by default
  autoReplyConsentAccepted: false,
  approvalMode: 'always_ask',
  voiceAlertsEnabled: false,
  speakSensitiveContent: false, // NEVER speak sensitive contents aloud by default
  voiceSpeed: 1.0,
  voiceLanguage: 'english',
  voiceId: 'Kore',
  privacyMode: false,
  maskSensitiveContent: true,
  retentionDays: 14,
  confidenceThreshold: 0.65,
  quietHoursEnabled: false,
  quietStartHour: 23,
  quietStartMinute: 0,
  quietEndHour: 7,
  quietEndMinute: 0,
  dndRespectEnabled: true,
  mutePromotional: false,
  replyAttributionEnabled: false,
  replyAttributionText: DEFAULT_ATTRIBUTION_TEXT,
  preferredProvider: 'gemini',
  fallbackEnabled: true,
  defaultSummaryLanguage: 'english',
  debugLogsEnabled: false,
  appControls: {},
};

export function normalizeNotificationSettings(
  input: Partial<NotificationIntelligenceSettings> | null | undefined
): NotificationIntelligenceSettings {
  const s = input && typeof input === 'object' ? input : {};
  const clamp = (v: unknown, min: number, max: number, fb: number) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fb;
    return Math.max(min, Math.min(max, n));
  };
  const validLang = (l: unknown, fb: AutoReplyLanguage): AutoReplyLanguage =>
    l === 'bangla' || l === 'banglish' || l === 'english' ? l : fb;

  const autoReplyConsentAccepted = Boolean(s.autoReplyConsentAccepted);
  // Enforce consent gate: unattended auto-reply cannot be active without explicit consent
  const autoReplyEnabled = Boolean(s.autoReplyEnabled) && autoReplyConsentAccepted;

  return {
    masterEnabled: s.masterEnabled !== false,
    aiAnalysisEnabled: s.aiAnalysisEnabled !== false,
    autoReplyEnabled,
    autoReplyConsentAccepted,
    approvalMode:
      s.approvalMode === 'sensitive_only' || s.approvalMode === 'trusted_only'
        ? s.approvalMode
        : 'always_ask',
    voiceAlertsEnabled: Boolean(s.voiceAlertsEnabled),
    speakSensitiveContent: Boolean(s.speakSensitiveContent),
    voiceSpeed: Math.round(clamp(s.voiceSpeed, 0.75, 1.75, 1.0) * 100) / 100,
    voiceLanguage: validLang(s.voiceLanguage, 'english'),
    voiceId: typeof s.voiceId === 'string' && s.voiceId.trim() ? s.voiceId.trim().slice(0, 40) : 'Kore',
    privacyMode: Boolean(s.privacyMode),
    maskSensitiveContent: s.maskSensitiveContent !== false,
    retentionDays: Math.round(clamp(s.retentionDays, 1, 90, 14)),
    confidenceThreshold: Math.round(clamp(s.confidenceThreshold, 0.45, 0.95, 0.65) * 100) / 100,
    quietHoursEnabled: Boolean(s.quietHoursEnabled),
    quietStartHour: Math.round(clamp(s.quietStartHour, 0, 23, 23)),
    quietStartMinute: Math.round(clamp(s.quietStartMinute, 0, 59, 0)),
    quietEndHour: Math.round(clamp(s.quietEndHour, 0, 23, 7)),
    quietEndMinute: Math.round(clamp(s.quietEndMinute, 0, 59, 0)),
    dndRespectEnabled: s.dndRespectEnabled !== false,
    mutePromotional: Boolean(s.mutePromotional),
    replyAttributionEnabled: Boolean(s.replyAttributionEnabled),
    replyAttributionText:
      typeof s.replyAttributionText === 'string' && s.replyAttributionText.trim()
        ? s.replyAttributionText.trim().slice(0, 80)
        : DEFAULT_ATTRIBUTION_TEXT,
    preferredProvider:
      typeof s.preferredProvider === 'string' && s.preferredProvider.trim()
        ? s.preferredProvider.trim().slice(0, 40)
        : 'gemini',
    fallbackEnabled: s.fallbackEnabled !== false,
    defaultSummaryLanguage: validLang(s.defaultSummaryLanguage, 'english'),
    debugLogsEnabled: Boolean(s.debugLogsEnabled),
    appControls: s.appControls && typeof s.appControls === 'object' ? s.appControls : {},
  };
}

export const NOTIFICATION_CATEGORY_LABELS: Record<NotificationCategory, string> = {
  urgent: 'Urgent',
  important: 'Important',
  personal: 'Personal',
  business: 'Business',
  normal: 'Normal',
  promotional: 'Promotional',
  security: 'OTP & Security',
  financial: 'Financial',
  spam_like: 'Spam-like',
  uncertain: 'Uncertain',
};

export const REPLY_STATUS_LABELS: Record<NotificationReplyStatus, string> = {
  none: 'No reply',
  reply_generated: 'Reply Generated',
  awaiting_approval: 'Awaiting Approval',
  sending: 'Sending',
  sent: 'Sent',
  failed: 'Failed',
  unsupported: 'Unsupported',
  expired: 'Expired',
};

export const SOCIAL_APP_IDS = new Set(['instagram', 'facebook', 'messenger', 'tiktok', 'twitter', 'x', 'snapchat']);
export const MESSAGE_APP_IDS = new Set(['whatsapp', 'whatsapp_business', 'telegram', 'messenger', 'imo', 'signal', 'sms', 'viber', 'line', 'discord']);
