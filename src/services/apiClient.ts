import { auth, getGmailAccessToken } from '../lib/firebase.ts';
import { getDeviceHeaders, syncDeviceRegistration } from './deviceClient.ts';
import { resolveApiUrl } from '../utils/nativeRuntime.ts';
import type {
  AccountStatus,
  ActionLogEntry,
  ActiveTradingContextPayload,
  AdminRoleType,
  AiAnalyticsDashboard,
  ApiFailoverLogItem,
  ApiKeyControlsSettings,
  ApiKeyProvider,
  ArcadeCompanionCommentResponse,
  ArcadeDailyChallengeHistoryItem,
  ArcadeDailyChallengeState,
  ArcadeLeaderboardResponse,
  ArcadePlayerProfileData,
  ArcadeSessionSubmitResponse,
  AssistantItem,
  AssistantRepeatRule,
  AutomationTaskRecord,
  BrowserBookmark,
  BrowserHistoryEntry,
  BrowserPageContent,
  BrowserSearchResponse,
  BrowserSettingsData,
  ChatAttachment,
  ChatMessage,
  ClientActionCommand,
  CompanionContextPayload,
  Conversation,
  DailyBriefingData,
  DeviceConnectionRecord,
  DiagnosticsStatus,
  EmotionSignal,
  FeatureFlagsConfig,
  FounderMemoryCategory,
  FounderMemoryRecord,
  FounderProfileData,
  JarvisState,
  LicenseRecord,
  ManagedApiKeyInfo,
  MarketDataConfigSettings,
  MarketDataLatestQuote,
  MarketDataProviderStatus,
  MarketDataSeriesResult,
  MarketSymbolSearchResult,
  MemoryItem,
  MessageFeedbackRating,
  MessageFeedbackRecord,
  ModelInfrastructureConfig,
  NotificationItem,
  PaymentMethodInfo,
  PaymentRecord,
  PaymentStatus,
  PermissionKey,
  PermissionRecordItem,
  PlanLimits,
  ProactiveSuggestion,
  PublicApiIntegrationGuide,
  PublicApiRecord,
  PublicApiSyncState,
  PublicApiTestResult,
  RedeemCodeStatus,
  RoutingTier,
  RuntimeSecretItemView,
  SavageAnalyticsSnapshot,
  SavageComebackResponse,
  SavageComebackVibe,
  SavageEngineAdminConfig,
  SavageRoastIntensity,
  SavageRoastStyle,
  ScreenCaptureMode,
  ScreenShareSessionRecord,
  ScreenVisionAnalysis,
  SubscriptionPlan,
  SystemAnnouncementRecord,
  SystemHealthStatus,
  SystemMonitoringSnapshot,
  TaskPriority,
  ToolExecutionRecord,
  OhlcvCandle,
  TradingChartAnalysis,
  TradingHistoryFilters,
  TradingHistoryRecord,
  TradingOutcome,
  TradingValidationReport,
  TradingVoiceCommandType,
  TwelveDataInterval,
  UserApiKeyStatus,
  UserEntitlement,
  UserPanelDashboardData,
  UserPreferences,
  UserProfile,
  UserShortcutItem,
  YouTubeVideoResult,
} from '../types/faiza.ts';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Authentication required. Please sign in to continue.');
  }
  let token: string;
  try {
    token = await user.getIdToken();
  } catch (err) {
    const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code || '') : '';
    const isNetwork =
      code === 'auth/network-request-failed' ||
      (err instanceof Error && err.message.toLowerCase().includes('network-request-failed'));
    if (!isNetwork || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      throw err;
    }
    await new Promise((resolve) => setTimeout(resolve, 600));
    token = await user.getIdToken();
  }
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    ...getDeviceHeaders(user.uid),
  };
}

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function apiRequest<T>(url: string, options: RequestInit = {}, requireSession = true): Promise<T> {
  const headers: Record<string, string> = requireSession
    ? await getAuthHeaders()
    : { 'Content-Type': 'application/json' };

  const res = await fetch(resolveApiUrl(url), {
    ...options,
    headers: {
      ...headers,
      ...(options.headers as Record<string, string> | undefined),
    },
  });

  if (!res.ok) {
    let errMsg = `Request failed (${res.status})`;
    let errCode: string | undefined;
    try {
      const data = await res.json();
      if (data?.error) errMsg = data.error;
      if (data?.code) errCode = data.code;
    } catch {
      // ignore json parse error
    }
    throw new ApiError(errMsg, res.status, errCode);
  }
  return res.json() as Promise<T>;
}

export const apiClient = {
  getHealth: () => apiRequest<SystemHealthStatus>('/api/health', {}, false),

  registerDevice: async () => {
    const user = auth.currentUser;
    if (!user) return null;
    const token = await user.getIdToken();
    return syncDeviceRegistration(token, user.uid);
  },

  getMe: () =>
    apiRequest<{
      user: UserProfile;
      preferences: UserPreferences;
      entitlement: UserEntitlement;
      unreadNotificationsCount: number;
    }>('/api/me'),

  updatePreferences: (patch: Partial<UserPreferences>) =>
    apiRequest<UserPreferences>('/api/preferences', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  listConversations: (query = '', archived: 'false' | 'true' | 'all' = 'false') => {
    const qs = new URLSearchParams();
    if (query) qs.set('q', query);
    if (archived && archived !== 'false') qs.set('archived', archived);
    return apiRequest<Conversation[]>(
      `/api/conversations${qs.toString() ? `?${qs.toString()}` : ''}`
    );
  },

  createConversation: (title = 'New Conversation') =>
    apiRequest<Conversation>('/api/conversations', {
      method: 'POST',
      body: JSON.stringify({ title }),
    }),

  updateConversation: (
    id: string,
    patch: { title?: string; isPinned?: boolean; isArchived?: boolean }
  ) =>
    apiRequest<Conversation>(`/api/conversations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteConversation: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/api/conversations/${id}`, {
      method: 'DELETE',
    }),

  listMessages: (conversationId: string, before?: string) =>
    apiRequest<{ messages: ChatMessage[]; hasMore: boolean }>(
      `/api/conversations/${conversationId}/messages${
        before ? `?before=${encodeURIComponent(before)}` : ''
      }`
    ),

  deleteMessage: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/api/messages/${id}`, {
      method: 'DELETE',
    }),

  previewPersonality: (preferences: Partial<UserPreferences>, samplePrompt: string) =>
    apiRequest<{ preview: string }>('/api/personality/preview', {
      method: 'POST',
      body: JSON.stringify({ preferences, samplePrompt }),
    }),

  listMemories: (category = 'ALL', query = '') => {
    const params = new URLSearchParams();
    if (category && category !== 'ALL') params.set('category', category);
    if (query) params.set('q', query);
    const qs = params.toString();
    return apiRequest<MemoryItem[]>(`/api/memories${qs ? `?${qs}` : ''}`);
  },

  createMemory: (payload: {
    title: string;
    memoryType: string;
    memoryContent: string;
    importance: number;
    isPinned: boolean;
  }) =>
    apiRequest<MemoryItem>('/api/memories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateMemory: (id: string, patch: Partial<MemoryItem>) =>
    apiRequest<MemoryItem>(`/api/memories/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteMemory: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/api/memories/${id}`, {
      method: 'DELETE',
    }),

  clearAllMemories: () =>
    apiRequest<{ cleared: boolean }>('/api/memories', {
      method: 'DELETE',
    }),

  listAssistantItems: () => apiRequest<AssistantItem[]>('/api/assistant-items'),

  createAssistantItem: (payload: {
    itemType: 'task' | 'note' | 'reminder';
    title: string;
    content?: string;
    priority?: TaskPriority;
    category?: string;
    dueAt?: string | null;
    repeatRule?: AssistantRepeatRule;
    snoozedUntil?: string | null;
  }) =>
    apiRequest<AssistantItem>('/api/assistant-items', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAssistantItem: (
    id: string,
    patch: {
      completed?: boolean;
      title?: string;
      content?: string;
      priority?: TaskPriority;
      category?: string;
      dueAt?: string | null;
      repeatRule?: AssistantRepeatRule;
      snoozedUntil?: string | null;
    }
  ) =>
    apiRequest<AssistantItem>(`/api/assistant-items/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  snoozeAssistantItem: (id: string, minutes = 15) =>
    apiRequest<AssistantItem>(`/api/assistant-items/${id}/snooze`, {
      method: 'POST',
      body: JSON.stringify({ minutes }),
    }),

  deleteAssistantItem: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/api/assistant-items/${id}`, {
      method: 'DELETE',
    }),

  requestProactiveCallPrompt: (conversationId?: string | null) =>
    apiRequest<{ shouldSpeak: boolean; text: string }>('/api/call/proactive-prompt', {
      method: 'POST',
      body: JSON.stringify({ conversationId: conversationId || undefined }),
    }),

  searchYouTube: (query: string) =>
    apiRequest<{
      success: boolean;
      query: string;
      searchUrl: string;
      videos: YouTubeVideoResult[];
      error?: string;
    }>(`/api/youtube/search?q=${encodeURIComponent(query)}`),

  speakText: (text: string, voiceId?: string, style?: string, emotion?: string, intensity?: number) =>
    apiRequest<{ audioBase64: string; mimeType: string; voiceName: string }>('/api/voice/speak', {
      method: 'POST',
      body: JSON.stringify({ text, voiceId, style, emotion, intensity }),
    }),

  speakTextStream: async (params: {
    text: string;
    voiceId?: string;
    style?: string;
    emotion?: string;
    intensity?: number;
    signal?: AbortSignal;
    onPcmChunk: (pcmBase64: string, sampleRate: number) => void;
  }): Promise<boolean> => {
    const headers = await getAuthHeaders();
    const res = await fetch(resolveApiUrl('/api/voice/speak-stream'), {
      method: 'POST',
      headers,
      signal: params.signal,
      body: JSON.stringify({
        text: params.text,
        voiceId: params.voiceId,
        style: params.style,
        emotion: params.emotion,
        intensity: params.intensity,
      }),
    });

    if (!res.ok) {
      let message = `Voice stream failed (${res.status})`;
      try {
        const errJson = (await res.json()) as { error?: string };
        if (errJson?.error) message = errJson.error;
      } catch {
        // ignore parse failure
      }
      throw new ApiError(message, res.status);
    }

    if (!res.body) return false;

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let receivedAny = false;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) continue;
        try {
          const parsed = JSON.parse(line) as {
            pcm?: string;
            sampleRate?: number;
            error?: string;
          };
          if (parsed.error) {
            throw new Error(parsed.error);
          }
          if (parsed.pcm) {
            receivedAny = true;
            params.onPcmChunk(parsed.pcm, parsed.sampleRate || 24000);
          }
        } catch (err) {
          if (err instanceof Error && !/JSON/.test(err.message)) {
            throw err;
          }
        }
      }
    }

    const tail = buffer.trim();
    if (tail) {
      try {
        const parsed = JSON.parse(tail) as { pcm?: string; sampleRate?: number; error?: string };
        if (parsed.error) throw new Error(parsed.error);
        if (parsed.pcm) {
          receivedAny = true;
          params.onPcmChunk(parsed.pcm, parsed.sampleRate || 24000);
        }
      } catch (err) {
        if (err instanceof Error && !/JSON/.test(err.message)) {
          throw err;
        }
      }
    }

    return receivedAny;
  },

  transcribeAudio: (audioBase64: string, mimeType: string, language?: string) =>
    apiRequest<{ transcript: string }>('/api/voice/transcribe', {
      method: 'POST',
      body: JSON.stringify({ audioBase64, mimeType, language }),
    }),

  clearChatHistory: () =>
    apiRequest<{ cleared: boolean }>('/api/account/history', {
      method: 'DELETE',
    }),

  exportAllData: () => apiRequest<Record<string, unknown>>('/api/export'),

  getAdminOverview: () =>
    apiRequest<{
      appVersion: string;
      configStatus: {
        geminiConfigured: boolean;
        databaseConfigured: boolean;
        databaseConnected: boolean;
        activeDefaultModel: string;
        ttsModel: string;
        transcribeModel: string;
      };
      metrics: { totalRequests: number; errorCount: number; avgLatencyMs: number };
      modelBreakdown: Array<{ model: string; count: number }>;
      recentErrors: Array<{
        id: number;
        model: string;
        endpoint: string;
        errorMessage: string | null;
        latencyMs: number;
        createdAt: string;
      }>;
    }>('/api/admin/overview'),

  // ---------------- PLANS, LICENSING, CHECKOUT, NOTIFICATIONS ----------------
  listPublicPlans: () => apiRequest<SubscriptionPlan[]>('/api/plans'),

  getLicenseDashboard: () =>
    apiRequest<{
      entitlement: UserEntitlement;
      licenses: LicenseRecord[];
      payments: PaymentRecord[];
      activations: Array<{
        id: string;
        planCode: string | null;
        planName: string | null;
        codeMasked: string | null;
        deviceId: string | null;
        deviceName: string | null;
        status: string;
        details: string | null;
        createdAt: string;
      }>;
      notifications: NotificationItem[];
    }>('/api/license/dashboard'),

  redeemCode: (code: string) =>
    apiRequest<{
      message: string;
      licenseNumber: string;
      planCode: string;
      planName: string;
      isLifetime: boolean;
      entitlement: UserEntitlement;
    }>('/api/license/redeem', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),

  listPublicPaymentMethods: () => apiRequest<PaymentMethodInfo[]>('/api/payment-methods'),

  createCheckout: (payload: {
    planId: string;
    paymentMethod: string;
    gatewayTransactionId?: string;
  }) =>
    apiRequest<{
      payment: PaymentRecord;
      checkoutUrl?: string;
      message: string;
    }>('/api/payments/checkout', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  verifyPayment: (paymentId: string) =>
    apiRequest<{ verified: boolean; payment: PaymentRecord; paymentStatus?: PaymentStatus }>(
      `/api/payments/${paymentId}/verify`,
      { method: 'POST' }
    ),

  listNotifications: () => apiRequest<NotificationItem[]>('/api/notifications'),
  markNotificationRead: (id: string) =>
    apiRequest<{ ok: boolean }>(`/api/notifications/${id}/read`, { method: 'PATCH' }),
  markAllNotificationsRead: () =>
    apiRequest<{ ok: boolean }>('/api/notifications/read-all', { method: 'POST' }),

  // ---------------- ADMIN SAAS CONTROL SYSTEM ----------------
  getAdminDashboard: () =>
    apiRequest<{
      users: {
        total_users: number;
        active_users: number;
        suspended_users: number;
        banned_users: number;
      };
      planDistribution: Array<{
        plan_code: string;
        plan_name: string;
        color: string | null;
        count: number;
      }>;
      licenses: {
        total_licenses: number;
        lifetime_licenses: number;
        active_licenses: number;
        revoked_licenses: number;
      };
      codes: {
        total_codes: number;
        available_codes: number;
        redeemed_codes: number;
        disabled_codes: number;
        expired_codes: number;
        revoked_codes: number;
      };
      revenue: {
        total_revenue_cents: number;
        paid_count: number;
        pending_count: number;
      };
      devicesByPlatform: Array<{ platform: string; count: number; active_count: number }>;
      recentActivations: Array<{
        id: string;
        userEmail: string | null;
        userName: string | null;
        planCode: string | null;
        codeMasked: string | null;
        deviceId: string | null;
        devicePlatform: string | null;
        createdAt: string;
      }>;
      recentTransactions: Array<{
        id: string;
        userEmail: string | null;
        planCode: string | null;
        amountCents: number;
        currency: string;
        paymentMethod: string;
        paymentStatus: PaymentStatus;
        paymentReference: string;
        paymentDate: string;
      }>;
      recentRegistrations: Array<{
        id: number;
        email: string;
        displayName: string | null;
        createdAt: string;
      }>;
      recentLogs: Array<{
        id: string;
        adminEmail: string;
        action: string;
        targetUserId: number | null;
        ipAddress: string | null;
        details: Record<string, unknown>;
        createdAt: string;
      }>;
    }>('/api/admin/dashboard'),

  listAdminUsers: (params?: { q?: string; plan?: string; status?: string; page?: number; limit?: number }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.plan) qs.set('plan', params.plan);
    if (params?.status) qs.set('status', params.status);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    return apiRequest<{
      users: Array<{
        id: number;
        uid: string;
        email: string;
        display_name: string | null;
        created_at: string;
        account_status: AccountStatus;
        suspension_reason: string | null;
        last_seen_at: string | null;
        last_ip: string | null;
        plan_id: string | null;
        plan_code: string;
        plan_name: string;
        admin_role: AdminRoleType | null;
        active_license_number: string | null;
        is_lifetime: boolean | null;
        bound_device_id: string | null;
        device_count: number;
      }>;
      total: number;
      page: number;
      limit: number;
    }>(`/api/admin/users${qs.toString() ? `?${qs.toString()}` : ''}`);
  },

  getAdminUserDetail: (id: number) =>
    apiRequest<{
      user: { id: number; uid: string; email: string; displayName: string | null; createdAt: string };
      profile: {
        accountStatus: AccountStatus;
        suspensionReason: string | null;
        lastSeenAt: string | null;
        lastIp: string | null;
      };
      adminRole: { role: AdminRoleType; isActive: boolean } | null;
      licenses: LicenseRecord[];
      devices: Array<{
        id: string;
        deviceId: string;
        deviceName: string;
        devicePlatform: string;
        status: string;
        lastActivityAt: string;
        lastIp: string | null;
      }>;
      payments: PaymentRecord[];
      activations: Array<{
        id: string;
        codeMasked: string | null;
        planCode: string | null;
        deviceId: string | null;
        deviceName: string | null;
        ipAddress: string | null;
        createdAt: string;
      }>;
      activityLogs: Array<{
        id: string;
        action: string;
        deviceId: string | null;
        ipAddress: string | null;
        createdAt: string;
      }>;
    }>(`/api/admin/users/${id}`),

  updateAdminUserPlan: (
    userId: number,
    payload: { planId?: string; isLifetime?: boolean; action?: 'GRANT' | 'REMOVE'; reason?: string }
  ) =>
    apiRequest<{ ok: boolean; license?: LicenseRecord }>(`/api/admin/users/${userId}/plan`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAdminUserStatus: (userId: number, payload: { accountStatus: AccountStatus; reason?: string }) =>
    apiRequest<Record<string, unknown>>(`/api/admin/users/${userId}/status`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  forceLogoutAdminUser: (userId: number) =>
    apiRequest<{ ok: boolean }>(`/api/admin/users/${userId}/force-logout`, { method: 'POST' }),

  resetAdminUserDevice: (userId: number, licenseId?: string) =>
    apiRequest<{ resetCount: number }>(`/api/admin/users/${userId}/reset-device`, {
      method: 'POST',
      body: JSON.stringify({ licenseId }),
    }),

  updateAdminUserRole: (userId: number, role: AdminRoleType | 'NONE') =>
    apiRequest<{ ok: boolean }>(`/api/admin/users/${userId}/role`, {
      method: 'POST',
      body: JSON.stringify({ role }),
    }),

  listAdminPlans: () => apiRequest<SubscriptionPlan[]>('/api/admin/plans'),

  createAdminPlan: (payload: {
    code: string;
    name: string;
    description: string;
    priceCents: number;
    currency?: string;
    badge?: string;
    color?: string;
    displayOrder?: number;
    isActive?: boolean;
    isPublic?: boolean;
    lifetimeAvailable?: boolean;
    limits: PlanLimits;
    features: Array<{ featureKey?: string; label: string; enabled: boolean }>;
  }) =>
    apiRequest<SubscriptionPlan>('/api/admin/plans', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAdminPlan: (
    id: string,
    payload: Partial<SubscriptionPlan> & {
      features?: Array<{ featureKey?: string; label: string; enabled: boolean }>;
    }
  ) =>
    apiRequest<SubscriptionPlan>(`/api/admin/plans/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteAdminPlan: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/api/admin/plans/${id}`, { method: 'DELETE' }),

  listAdminRedeemCodes: (params?: {
    status?: string;
    planId?: string;
    q?: string;
    page?: number;
    limit?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.planId) qs.set('planId', params.planId);
    if (params?.q) qs.set('q', params.q);
    if (params?.page) qs.set('page', String(params.page));
    if (params?.limit) qs.set('limit', String(params.limit));
    return apiRequest<{
      codes: Array<{
        id: string;
        code_masked: string;
        plan_id: string;
        plan_code: string;
        plan_name: string;
        is_lifetime: boolean;
        status: RedeemCodeStatus;
        expires_at: string | null;
        activation_deadline: string | null;
        assigned_email: string | null;
        notes: string | null;
        bound_device_id?: string | null;
        device_name?: string | null;
        device_platform?: string | null;
        license_number?: string | null;
        created_by_email: string | null;
        redeemed_by_email: string | null;
        redeemed_by_name: string | null;
        redeemed_at: string | null;
        created_at: string;
      }>;
      total: number;
      page: number;
      limit: number;
      activationHistory: Array<{
        id: string;
        codeMasked: string | null;
        planCode: string | null;
        userEmail: string | null;
        licenseNumber: string | null;
        deviceId: string | null;
        deviceName: string | null;
        devicePlatform: string | null;
        ipAddress: string | null;
        status: string;
        createdAt: string;
      }>;
    }>(`/api/admin/redeem-codes${qs.toString() ? `?${qs.toString()}` : ''}`);
  },

  generateRedeemCodes: (payload: {
    planId: string;
    quantity: number;
    prefix?: string;
    isLifetime?: boolean;
    expiresAt?: string | null;
    activationDeadline?: string | null;
    assignedUserId?: number | null;
    assignedEmail?: string | null;
    useCustomCodes?: boolean;
    customCodes?: string[];
    notes?: string;
  }) =>
    apiRequest<{
      codes: Array<{ id: string; code: string; codeMasked: string; masked?: string; planCode: string }>;
      count: number;
    }>('/api/admin/redeem-codes/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateRedeemCodeStatus: (id: string, status: 'AVAILABLE' | 'DISABLED' | 'REVOKED', reason?: string) =>
    apiRequest<{ ok: boolean }>(`/api/admin/redeem-codes/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reason }),
    }),

  deleteRedeemCode: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/api/admin/redeem-codes/${id}`, { method: 'DELETE' }),

  listAdminLicenses: () => apiRequest<Array<LicenseRecord & { userEmail?: string; userName?: string }>>('/api/admin/licenses'),

  revokeAdminLicense: (id: string, reason?: string) =>
    apiRequest<LicenseRecord>(`/api/admin/licenses/${id}/revoke`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  restoreAdminLicense: (id: string) =>
    apiRequest<LicenseRecord>(`/api/admin/licenses/${id}/restore`, { method: 'POST' }),

  resetAdminLicenseDevice: (id: string) =>
    apiRequest<{ resetCount: number }>(`/api/admin/licenses/${id}/reset-device`, { method: 'POST' }),

  listAdminPayments: () => apiRequest<PaymentRecord[]>('/api/admin/payments'),

  updateAdminPaymentStatus: (id: string, paymentStatus: PaymentStatus, gatewayTransactionId?: string) =>
    apiRequest<PaymentRecord>(`/api/admin/payments/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ paymentStatus, gatewayTransactionId }),
    }),

  listAdminPaymentMethods: () => apiRequest<PaymentMethodInfo[]>('/api/admin/payment-methods'),

  createAdminPaymentMethod: (payload: {
    code: string;
    label: string;
    accountValue: string;
    accountType: string;
    instructions: string;
    accentColor: string;
    isActive?: boolean;
    displayOrder?: number;
  }) =>
    apiRequest<PaymentMethodInfo>('/api/admin/payment-methods', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAdminPaymentMethod: (id: string, payload: Partial<PaymentMethodInfo>) =>
    apiRequest<PaymentMethodInfo>(`/api/admin/payment-methods/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteAdminPaymentMethod: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/api/admin/payment-methods/${id}`, { method: 'DELETE' }),

  sendAdminNotification: (payload: {
    scope: 'ALL' | 'PLAN' | 'USER';
    userId?: number;
    targetPlanCode?: string;
    title: string;
    message: string;
    category?: 'LICENSE' | 'PLAN' | 'SECURITY' | 'ANNOUNCEMENT' | 'SYSTEM';
  }) =>
    apiRequest<NotificationItem>('/api/admin/notifications', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listAdminLogs: (action = 'ALL') =>
    apiRequest<
      Array<{
        id: string;
        adminUserId: number;
        adminEmail: string;
        action: string;
        targetUserId: number | null;
        targetLicenseId: string | null;
        targetCodeId: string | null;
        ipAddress: string | null;
        details: Record<string, unknown>;
        createdAt: string;
      }>
    >(`/api/admin/logs${action && action !== 'ALL' ? `?action=${encodeURIComponent(action)}` : ''}`),

  // ---------------- ADMIN API KEY VAULT & CONTROLS ----------------
  listAdminApiKeys: () =>
    apiRequest<{
      keys: ManagedApiKeyInfo[];
      controls: ApiKeyControlsSettings;
      envStatus: { configured: boolean; masked: string | null };
      twelveDataEnvStatus?: { configured: boolean; masked: string | null };
    }>('/api/admin/api-keys'),

  getAdminMarketDataConfig: () =>
    apiRequest<{ status: MarketDataProviderStatus }>('/api/admin/market-data/config'),

  updateAdminMarketDataConfig: (patch: Partial<MarketDataConfigSettings>) =>
    apiRequest<{ config: MarketDataConfigSettings; status: MarketDataProviderStatus }>(
      '/api/admin/market-data/config',
      {
        method: 'PUT',
        body: JSON.stringify(patch),
      }
    ),

  createAdminApiKey: (payload: {
    label: string;
    provider: ApiKeyProvider;
    apiKey: string;
    priority?: number;
    isActive?: boolean;
    maxRetries?: number;
    modelOverride?: string | null;
    dailyQuotaLimit?: number | null;
    notes?: string;
  }) =>
    apiRequest<ManagedApiKeyInfo>('/api/admin/api-keys', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAdminApiKey: (
    id: string,
    payload: {
      label?: string;
      provider?: ApiKeyProvider;
      apiKey?: string;
      isActive?: boolean;
      priority?: number;
      maxRetries?: number;
      modelOverride?: string | null;
      dailyQuotaLimit?: number | null;
      notes?: string;
    }
  ) =>
    apiRequest<ManagedApiKeyInfo>(`/api/admin/api-keys/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  testAdminApiKey: (id: string) =>
    apiRequest<{
      key: ManagedApiKeyInfo;
      testResult: { status: string; latencyMs: number; message: string };
    }>(`/api/admin/api-keys/${id}/test`, { method: 'POST' }),

  resetAdminApiKeyUsage: (id: string) =>
    apiRequest<ManagedApiKeyInfo>(`/api/admin/api-keys/${id}/reset-usage`, { method: 'POST' }),

  deleteAdminApiKey: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/api/admin/api-keys/${id}`, { method: 'DELETE' }),

  updateAdminApiKeyControls: (patch: Partial<ApiKeyControlsSettings>) =>
    apiRequest<ApiKeyControlsSettings>('/api/admin/api-keys/controls', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  getAdminApiProviderStatus: () =>
    apiRequest<{
      providers: Array<{
        provider: ApiKeyProvider;
        label: string;
        enabled: boolean;
        totalKeys: number;
        healthyKeys: number;
        rateLimitedOrCooldownKeys: number;
        invalidKeys: number;
        hasEnvKey: boolean;
        defaultEndpoint: string;
      }>;
    }>('/api/admin/api-keys/provider-status'),

  testAllAdminApiKeys: () =>
    apiRequest<{
      keys: ManagedApiKeyInfo[];
      summary: { total: number; valid: number; rateLimited: number; invalid: number };
    }>('/api/admin/api-keys/test-all', { method: 'POST' }),

  listAdminRuntimeSecrets: () =>
    apiRequest<{
      items: RuntimeSecretItemView[];
      controls: ApiKeyControlsSettings;
    }>('/api/admin/runtime-secrets'),

  updateAdminRuntimeSecret: (
    id: string,
    patch: {
      enabled?: boolean;
      secretValue?: string;
      clearSecret?: boolean;
      plainValue?: string;
      baseUrl?: string | null;
      defaultModel?: string | null;
    }
  ) =>
    apiRequest<{
      item: RuntimeSecretItemView;
      controls: ApiKeyControlsSettings;
    }>(`/api/admin/runtime-secrets/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  testAdminRuntimeSecret: (id: string, secretValue?: string) =>
    apiRequest<{
      id: string;
      status: string;
      latencyMs: number;
      message: string;
    }>(`/api/admin/runtime-secrets/${encodeURIComponent(id)}/test`, {
      method: 'POST',
      body: JSON.stringify(secretValue ? { secretValue } : {}),
    }),

  // ---------------- USER PANEL, SHORTCUTS & PERSONAL API KEY ----------------
  getUserPanelDashboard: () => apiRequest<UserPanelDashboardData>('/api/user/panel'),

  updateUserProfile: (displayName: string) =>
    apiRequest<UserProfile>('/api/user/profile', {
      method: 'PATCH',
      body: JSON.stringify({ displayName }),
    }),

  getMyDeviceResetStatus: () =>
    apiRequest<{
      cooldownDays: number;
      canReset: boolean;
      lastResetAt: string | null;
      nextEligibleAt: string | null;
      remainingMs: number;
      remainingDays: number;
      remainingHours: number;
      resetCount: number;
      activeDevicesCount: number;
      currentDeviceId: string | null;
      devices: Array<{
        id: string;
        deviceId: string;
        deviceName: string | null;
        devicePlatform: string | null;
        status: 'ACTIVE' | 'RESET' | 'BLOCKED';
        lastActivityAt: string;
        createdAt: string;
      }>;
    }>('/api/devices/reset-status'),

  resetMyDevicesSelf: () =>
    apiRequest<{
      ok: boolean;
      resetLicenses: number;
      resetDevices: number;
      message: string;
      status: {
        cooldownDays: number;
        canReset: boolean;
        lastResetAt: string | null;
        nextEligibleAt: string | null;
        remainingMs: number;
        remainingDays: number;
        remainingHours: number;
        resetCount: number;
        activeDevicesCount: number;
        devices: Array<{
          id: string;
          deviceId: string;
          deviceName: string | null;
          devicePlatform: string | null;
          status: 'ACTIVE' | 'RESET' | 'BLOCKED';
          lastActivityAt: string;
          createdAt: string;
        }>;
      };
    }>('/api/devices/reset-self', { method: 'POST' }),

  createUserShortcut: (payload: {
    title: string;
    prompt: string;
    category?: string;
    useVoice?: boolean;
    isPinned?: boolean;
  }) =>
    apiRequest<UserShortcutItem>('/api/user/shortcuts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateUserShortcut: (
    id: string,
    patch: {
      title?: string;
      prompt?: string;
      category?: string;
      useVoice?: boolean;
      isPinned?: boolean;
      incrementUsage?: boolean;
    }
  ) =>
    apiRequest<UserShortcutItem>(`/api/user/shortcuts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteUserShortcut: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/api/user/shortcuts/${id}`, { method: 'DELETE' }),

  getUserApiKeyStatus: () => apiRequest<UserApiKeyStatus>('/api/user/api-key'),

  saveUserApiKey: (label: string, apiKey: string) =>
    apiRequest<UserApiKeyStatus>('/api/user/api-key', {
      method: 'POST',
      body: JSON.stringify({ label, apiKey }),
    }),

  toggleUserApiKey: (isActive: boolean) =>
    apiRequest<UserApiKeyStatus>('/api/user/api-key', {
      method: 'PATCH',
      body: JSON.stringify({ isActive }),
    }),

  deleteUserApiKey: () =>
    apiRequest<UserApiKeyStatus>('/api/user/api-key', { method: 'DELETE' }),

  generateAiEmailDraft: (payload: {
    instruction: string;
    recipient?: string;
    tone?: string;
    replyToSubject?: string;
    replyToFrom?: string;
    replyToBody?: string;
  }) =>
    apiRequest<{ subject: string; body: string }>('/api/gmail/ai-draft', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  async streamChat(params: {
    conversationId?: string;
    message: string;
    attachments?: ChatAttachment[];
    useWebSearch?: boolean;
    isVoiceOrCallMode?: boolean;
    regenerateFromMessageId?: string;
    editMessageId?: string;
    activeBrowserContext?: { url: string; title: string; excerpt: string };
    activeTradingContext?: ActiveTradingContextPayload | null;
    companionContext?: CompanionContextPayload;
    signal?: AbortSignal;
    onConversation?: (conv: Conversation) => void;
    onUserMessage?: (msg: ChatMessage) => void;
    onStatus?: (state: JarvisState) => void;
    onEmotion?: (emotion: EmotionSignal) => void;
    onChunk: (text: string) => void;
    onTool?: (tool: ToolExecutionRecord) => void;
    onAction?: (action: ClientActionCommand) => void;
    onDone: (payload: {
      message?: ChatMessage;
      conversationId: string;
      emotion?: EmotionSignal;
      routingTier?: RoutingTier;
      aborted?: boolean;
    }) => void;
    onError: (message: string) => void;
  }) {
    const headers = await getAuthHeaders();
    const gmailToken = getGmailAccessToken();
    if (gmailToken) {
      headers['X-Gmail-Access-Token'] = gmailToken;
    }
    const response = await fetch(resolveApiUrl('/api/chat/stream'), {
      method: 'POST',
      headers,
      signal: params.signal,
      body: JSON.stringify({
        conversationId: params.conversationId,
        message: params.message,
        attachments: params.attachments,
        useWebSearch: params.useWebSearch,
        isVoiceOrCallMode: params.isVoiceOrCallMode,
        regenerateFromMessageId: params.regenerateFromMessageId,
        editMessageId: params.editMessageId,
        activeBrowserContext: params.activeBrowserContext,
        activeTradingContext: params.activeTradingContext,
        companionContext: params.companionContext,
      }),
    });

    if (!response.ok || !response.body) {
      let errMsg = `Stream error (${response.status})`;
      try {
        const data = await response.json();
        if (data?.error) errMsg = data.error;
      } catch {
        // ignore
      }
      params.onError(errMsg);
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const parts = buffer.split('\n\n');
      buffer = parts.pop() || '';

      for (const block of parts) {
        const lines = block.split('\n');
        let eventName = 'message';
        let dataLine = '';
        for (const line of lines) {
          if (line.startsWith('event:')) eventName = line.slice(6).trim();
          else if (line.startsWith('data:')) dataLine += line.slice(5).trim();
        }
        if (!dataLine) continue;
        try {
          const parsed = JSON.parse(dataLine);
          if (eventName === 'conversation') params.onConversation?.(parsed);
          else if (eventName === 'user_message') params.onUserMessage?.(parsed);
          else if (eventName === 'status') params.onStatus?.(parsed.state);
          else if (eventName === 'emotion') params.onEmotion?.(parsed);
          else if (eventName === 'chunk') params.onChunk(parsed.text || '');
          else if (eventName === 'tool') params.onTool?.(parsed);
          else if (eventName === 'action') params.onAction?.(parsed as ClientActionCommand);
          else if (eventName === 'done') params.onDone(parsed);
          else if (eventName === 'error') params.onError(parsed.error || 'Unknown streaming error');
        } catch {
          // ignore malformed partial frame
        }
      }
    }
  },

  // ---------------- PUBLIC APIS INTELLIGENCE ----------------
  listPublicApis: (params: {
    q?: string;
    category?: string;
    auth?: string;
    https?: 'all' | 'true' | 'false';
    cors?: string;
    limit?: number;
    offset?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.category && params.category !== 'ALL') qs.set('category', params.category);
    if (params.auth && params.auth !== 'ALL') qs.set('auth', params.auth);
    if (params.https && params.https !== 'all') qs.set('https', params.https);
    if (params.cors && params.cors !== 'ALL') qs.set('cors', params.cors);
    if (params.limit) qs.set('limit', String(params.limit));
    if (params.offset) qs.set('offset', String(params.offset));
    return apiRequest<{
      apis: PublicApiRecord[];
      total: number;
      syncState: PublicApiSyncState | null;
    }>(`/api/public-apis/catalog${qs.toString() ? `?${qs.toString()}` : ''}`);
  },

  listPublicApiCategories: () =>
    apiRequest<{
      categories: Array<{ category: string; count: number }>;
      syncState: PublicApiSyncState | null;
    }>('/api/public-apis/categories'),

  syncPublicApisCatalog: (force = true) =>
    apiRequest<{
      synced: boolean;
      fromCache: boolean;
      totalApis: number;
      totalCategories: number;
      syncState: PublicApiSyncState | null;
      warning?: string;
    }>('/api/public-apis/sync', {
      method: 'POST',
      body: JSON.stringify({ force }),
    }),

  getPublicApiDetails: (id: string) =>
    apiRequest<{ api: PublicApiRecord }>(`/api/public-apis/${encodeURIComponent(id)}`),

  fetchPublicApiDocs: (id: string) =>
    apiRequest<{
      success: boolean;
      api?: PublicApiRecord;
      docTitle?: string;
      discoveredEndpoints?: string[];
      rateLimitHint?: string | null;
      authNotes?: string | null;
      summaryText?: string;
      error?: string;
    }>(`/api/public-apis/${encodeURIComponent(id)}/docs`, {
      method: 'POST',
      body: JSON.stringify({}),
    }),

  testPublicApi: (
    id: string,
    payload?: {
      url?: string;
      method?: string;
      headers?: Record<string, string>;
      body?: string;
      confirmed?: boolean;
    }
  ) =>
    apiRequest<PublicApiTestResult>(`/api/public-apis/${encodeURIComponent(id)}/test`, {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    }),

  getPublicApiIntegrationGuide: (id: string, stack = 'typescript') =>
    apiRequest<PublicApiIntegrationGuide>(`/api/public-apis/${encodeURIComponent(id)}/integrate`, {
      method: 'POST',
      body: JSON.stringify({ stack }),
    }),

  comparePublicApis: (ids: string[]) =>
    apiRequest<{ apis: PublicApiRecord[] }>('/api/public-apis/compare', {
      method: 'POST',
      body: JSON.stringify({ ids }),
    }),

  // ---------------- MODULE 1: INBUILT BROWSER ----------------
  browserSearch: (query: string) =>
    apiRequest<BrowserSearchResponse>(`/api/browser/search?q=${encodeURIComponent(query)}`),

  browserFetchPage: (url: string, recordHistory = true) =>
    apiRequest<{ page: BrowserPageContent }>('/api/browser/fetch', {
      method: 'POST',
      body: JSON.stringify({ url, recordHistory }),
    }),

  browserAskAi: (payload: {
    mode: 'summarize' | 'translate' | 'explain' | 'extract' | 'qa' | 'compare';
    url?: string;
    title?: string;
    textContent?: string;
    question?: string;
    targetLanguage?: string;
    comparePages?: Array<{ title: string; url: string; textContent: string }>;
  }) =>
    apiRequest<{ success: boolean; answer: string; error?: string }>('/api/browser/ai', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listBrowserBookmarks: () =>
    apiRequest<{ bookmarks: BrowserBookmark[] }>('/api/browser/bookmarks'),

  addBrowserBookmark: (payload: { url: string; title: string; folder?: string }) =>
    apiRequest<{ bookmark: BrowserBookmark }>('/api/browser/bookmarks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteBrowserBookmark: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/api/browser/bookmarks/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  listBrowserHistory: (limit = 60) =>
    apiRequest<{ history: BrowserHistoryEntry[] }>(`/api/browser/history?limit=${limit}`),

  clearBrowserHistory: () =>
    apiRequest<{ cleared: boolean }>('/api/browser/history', { method: 'DELETE' }),

  getBrowserSettings: () =>
    apiRequest<{ settings: BrowserSettingsData }>('/api/browser/settings'),

  updateBrowserSettings: (patch: Partial<BrowserSettingsData>) =>
    apiRequest<{ settings: BrowserSettingsData }>('/api/browser/settings', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  // ---------------- MODULE 2: SCREEN VISION ----------------
  listScreenSessions: () =>
    apiRequest<{ sessions: ScreenShareSessionRecord[] }>('/api/vision/sessions'),

  startScreenSession: (payload: {
    captureSource?: string;
    captureMode?: ScreenCaptureMode;
    intervalSec?: number;
  }) =>
    apiRequest<{ session: ScreenShareSessionRecord }>('/api/vision/sessions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateScreenSession: (
    id: string,
    patch: {
      status?: 'ACTIVE' | 'PAUSED' | 'STOPPED';
      captureMode?: ScreenCaptureMode;
      intervalSec?: number;
    }
  ) =>
    apiRequest<{ session: ScreenShareSessionRecord }>(
      `/api/vision/sessions/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }
    ),

  analyzeScreenFrame: (payload: {
    imageBase64: string;
    mimeType?: string;
    prompt?: string;
    sessionId?: string;
  }) =>
    apiRequest<{ analysis: ScreenVisionAnalysis }>('/api/vision/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  analyzeTradingChart: (payload: {
    imageBase64: string;
    mimeType?: string;
    prompt?: string;
    sessionId?: string;
    candlesInput?: string | OhlcvCandle[];
    htfCandlesInput?: string | OhlcvCandle[];
    htfTimeframe?: string;
    mtfCandlesInput?: string | OhlcvCandle[];
    mtfTimeframe?: string;
    contractStyle?: 'CONVENTIONAL' | 'BINARY';
    payoutPct?: number;
    focusMode?: TradingVoiceCommandType | string;
    saveSnapshot?: boolean;
    liveSymbol?: string;
    liveInterval?: string;
    liveExchange?: string;
    useLiveMarketFeed?: boolean;
  }) =>
    apiRequest<{ analysis: TradingChartAnalysis; historyRecord?: TradingHistoryRecord }>(
      '/api/vision/trading-chart',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  // ---------------- TWELVE DATA MARKET DATA ROUTES ----------------
  getMarketDataStatus: (probe = false) =>
    apiRequest<{ status: MarketDataProviderStatus }>(
      `/api/trading/market-data/status${probe ? '?probe=true' : ''}`
    ),

  searchMarketSymbols: (params: { query: string; type?: string; exchange?: string; limit?: number }) => {
    const qs = new URLSearchParams({ query: params.query });
    if (params.type) qs.set('type', params.type);
    if (params.exchange) qs.set('exchange', params.exchange);
    if (params.limit) qs.set('limit', String(params.limit));
    return apiRequest<{ results: MarketSymbolSearchResult[] }>(
      `/api/trading/market-data/symbol-search?${qs.toString()}`
    );
  },

  getMarketDataLatest: (params: {
    symbol: string;
    interval?: TwelveDataInterval | string;
    exchange?: string;
    fresh?: boolean;
  }) => {
    const qs = new URLSearchParams({ symbol: params.symbol });
    if (params.interval) qs.set('interval', params.interval);
    if (params.exchange) qs.set('exchange', params.exchange);
    if (params.fresh) qs.set('fresh', 'true');
    return apiRequest<{ quote: MarketDataLatestQuote }>(
      `/api/trading/market-data/latest?${qs.toString()}`
    );
  },

  getMarketDataSeries: (params: {
    symbol: string;
    interval: TwelveDataInterval | string;
    outputsize?: number;
    exchange?: string;
    startDate?: string;
    endDate?: string;
    fresh?: boolean;
  }) => {
    const qs = new URLSearchParams({
      symbol: params.symbol,
      interval: params.interval,
    });
    if (params.outputsize) qs.set('outputsize', String(params.outputsize));
    if (params.exchange) qs.set('exchange', params.exchange);
    if (params.startDate) qs.set('start_date', params.startDate);
    if (params.endDate) qs.set('end_date', params.endDate);
    if (params.fresh) qs.set('fresh', 'true');
    return apiRequest<{ marketData: MarketDataSeriesResult }>(
      `/api/trading/market-data?${qs.toString()}`
    );
  },

  analyzeLiveMarket: (payload: {
    symbol: string;
    interval: TwelveDataInterval | string;
    outputsize?: number;
    exchange?: string;
    includeHtf?: boolean;
    contractStyle?: 'CONVENTIONAL' | 'BINARY';
    payoutPct?: number;
    saveToHistory?: boolean;
  }) =>
    apiRequest<{
      analysis: TradingChartAnalysis;
      historyRecord?: TradingHistoryRecord;
      marketData?: {
        symbol: string;
        interval: TwelveDataInterval;
        exchange?: string | null;
        marketClassification: string;
        deliveryMode: string;
        feedState: string;
        cached: boolean;
        dataAgeSec: number;
        candleStatus: string;
        latestPrice: number | null;
        dataTimestamp: string;
        candleCount: number;
      };
    }>('/api/trading/analyze-live', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  analyzeTradingOhlcv: (payload: {
    asset?: string;
    marketType?: 'Forex' | 'OTC' | 'Crypto' | 'Stocks' | 'Indices' | 'Commodities' | 'Unknown';
    brokerOrProvider?: string;
    timeframe?: string;
    candlesInput: string | OhlcvCandle[];
    candleState?: 'FORMING' | 'CLOSED';
    htfCandlesInput?: string | OhlcvCandle[];
    htfTimeframe?: string;
    mtfCandlesInput?: string | OhlcvCandle[];
    mtfTimeframe?: string;
    contractStyle?: 'CONVENTIONAL' | 'BINARY';
    payoutPct?: number;
    saveToHistory?: boolean;
  }) =>
    apiRequest<{ analysis: TradingChartAnalysis; historyRecord?: TradingHistoryRecord }>(
      '/api/trading/analyze-ohlcv',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  listTradingHistory: (filters?: TradingHistoryFilters) => {
    const qs = new URLSearchParams();
    if (filters?.asset?.trim()) qs.set('asset', filters.asset.trim());
    if (filters?.strategy?.trim()) qs.set('strategy', filters.strategy.trim());
    if (filters?.timeframe?.trim()) qs.set('timeframe', filters.timeframe.trim());
    if (filters?.outcome && filters.outcome !== 'ALL') qs.set('outcome', filters.outcome);
    if (filters?.fromDate) qs.set('from', filters.fromDate);
    if (filters?.toDate) qs.set('to', filters.toDate);
    return apiRequest<{ records: TradingHistoryRecord[] }>(
      `/api/trading/history${qs.toString() ? `?${qs.toString()}` : ''}`
    );
  },

  verifyTradingOutcome: (id: string, outcome: TradingOutcome, outcomeNotes?: string) =>
    apiRequest<{ record: TradingHistoryRecord }>(
      `/api/trading/history/${encodeURIComponent(id)}/outcome`,
      {
        method: 'PATCH',
        body: JSON.stringify({ outcome, outcomeNotes }),
      }
    ),

  deleteTradingHistoryRecord: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/api/trading/history/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  runTradingValidation: (payload: {
    sourceMode?: 'benchmark' | 'custom' | 'twelvedata';
    datasetId?:
      | 'multi-regime-eurusd-1m'
      | 'trending-up-btc-15m'
      | 'choppy-range-xauusd-5m'
      | 'breakout-retest-nas100-5m';
    symbol?: string;
    interval?: TwelveDataInterval | string;
    outputsize?: number;
    exchange?: string;
    startDate?: string;
    endDate?: string;
    datasetName?: string;
    candlesInput?: string | OhlcvCandle[];
    horizonBars?: number;
    spreadBps?: number;
    slippageBps?: number;
    commissionBps?: number;
    binaryPayoutPct?: number | null;
  }) =>
    apiRequest<{ report: TradingValidationReport }>('/api/trading/validate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // ---------------- MODULE 3-5: DEVICE CONTROL, PERMISSIONS & AUTOMATION ----------------
  listDevicePermissions: () =>
    apiRequest<{ permissions: PermissionRecordItem[] }>('/api/device-control/permissions'),

  updateDevicePermission: (
    key: PermissionKey,
    patch: { granted?: boolean; requiresConfirmation?: boolean }
  ) =>
    apiRequest<{ permission: PermissionRecordItem }>(
      `/api/device-control/permissions/${encodeURIComponent(key)}`,
      {
        method: 'PUT',
        body: JSON.stringify(patch),
      }
    ),

  listDeviceConnections: () =>
    apiRequest<{ devices: DeviceConnectionRecord[] }>('/api/device-control/devices'),

  pairNativeAgent: (payload: {
    name: string;
    platform: 'WINDOWS' | 'ANDROID' | 'MACOS' | 'LINUX';
  }) =>
    apiRequest<{ device: DeviceConnectionRecord; pairingToken: string }>(
      '/api/device-control/devices/pair',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  revokeDeviceConnection: (id: string) =>
    apiRequest<{ revoked: boolean }>(`/api/device-control/devices/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  listAutomationTasks: () =>
    apiRequest<{ tasks: AutomationTaskRecord[] }>('/api/device-control/tasks'),

  createAutomationTask: (payload: {
    title: string;
    goal: string;
    steps: Array<{ actionType: string; target?: string; payload?: Record<string, unknown> }>;
  }) =>
    apiRequest<{ task: AutomationTaskRecord }>('/api/device-control/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  executeAutomationTask: (id: string, confirmed = false) =>
    apiRequest<{
      task: AutomationTaskRecord;
      clientActions: ClientActionCommand[];
      blockedReason?: string;
      requiresConfirmation?: boolean;
    }>(`/api/device-control/tasks/${encodeURIComponent(id)}/execute`, {
      method: 'POST',
      body: JSON.stringify({ confirmed }),
    }),

  emergencyStopAll: (reason = 'User triggered Emergency Stop') =>
    apiRequest<{
      stopped: boolean;
      cancelledTasksCount: number;
      stoppedScreenSessionsCount: number;
      reason: string;
    }>('/api/device-control/emergency-stop', {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  listActionLogs: (limit = 60) =>
    apiRequest<{ logs: ActionLogEntry[] }>(`/api/device-control/logs?limit=${limit}`),

  planAutomationCommand: (payload: {
    command: string;
    foregroundApp?: { packageName?: string; appName?: string };
    installedApps?: Array<{ appName: string; packageName: string }>;
    screenElements?: Array<{
      nodePath?: string;
      text?: string;
      contentDescription?: string;
      viewId?: string;
      clickable?: boolean;
      editable?: boolean;
    }>;
  }) =>
    apiRequest<{
      plan: {
        isDeviceTask: boolean;
        intentType: string;
        taskTitle: string;
        targetApp: string;
        spokenAck: string;
        requiresConfirmation: boolean;
        contactQuery?: string;
        messageText?: string;
        searchQuery?: string;
        mathExpression?: string;
        scrollDirection?: 'up' | 'down' | 'left' | 'right';
        systemAction?:
          | 'back'
          | 'home'
          | 'recents'
          | 'notifications'
          | 'wifi'
          | 'bluetooth'
          | 'display'
          | 'accessibility'
          | 'sound';
        elementTarget?: string;
        screenQuestion?: string;
        steps: Array<{
          actionType: string;
          description: string;
          target: string;
          requiresConfirmation: boolean;
        }>;
      };
    }>('/api/automation/plan', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  decideAutomationNextStep: (payload: {
    goal: string;
    stepIndex: number;
    previousActions: string[];
    foregroundApp?: { packageName?: string; appName?: string };
    elements: Array<{
      nodePath: string;
      text?: string;
      contentDescription?: string;
      viewId?: string;
      className?: string;
      clickable?: boolean;
      editable?: boolean;
      scrollable?: boolean;
      focused?: boolean;
    }>;
    screenshotBase64?: string;
  }) =>
    apiRequest<{
      decision: {
        action:
          | 'tap_element'
          | 'tap_coordinates'
          | 'long_press'
          | 'double_tap'
          | 'drag'
          | 'type_text'
          | 'scroll'
          | 'press_back'
          | 'press_home'
          | 'open_recents'
          | 'open_notifications'
          | 'launch_app'
          | 'wait'
          | 'ask_confirmation'
          | 'complete'
          | 'fail';
        selector?: {
          nodePath?: string;
          text?: string;
          contentDescription?: string;
          viewId?: string;
        };
        normalizedX?: number;
        normalizedY?: number;
        endNormalizedX?: number;
        endNormalizedY?: number;
        appToLaunch?: string;
        textToType?: string;
        submitAfterType?: boolean;
        direction?: 'up' | 'down' | 'left' | 'right';
        reason: string;
        verificationNote: string;
      };
    }>('/api/automation/next-step', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getQuickWeather: (params?: { lat?: number; lon?: number; city?: string }) => {
    const qs = new URLSearchParams();
    if (typeof params?.lat === 'number' && typeof params?.lon === 'number') {
      qs.set('lat', String(params.lat));
      qs.set('lon', String(params.lon));
    } else if (params?.city) {
      qs.set('city', params.city);
    }
    return apiRequest<{
      location: string;
      temperatureC: number;
      feelsLikeC: number;
      humidity: number;
      windKmh: number;
      condition: string;
    }>(`/api/weather/current${qs.toString() ? `?${qs.toString()}` : ''}`);
  },

  runOverlayTurn: (payload: {
    message: string;
    conversationId?: string;
    source?: string;
    screenSummary?: string;
    companionContext?: CompanionContextPayload;
  }) =>
    apiRequest<{
      conversationId: string;
      userMessageId: string;
      assistantMessageId: string;
      reply: string;
      emotion: EmotionSignal;
      model: string;
      toolCalls: ToolExecutionRecord[];
      clientActions: ClientActionCommand[];
    }>('/api/companion/overlay-turn', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  assistKeyboardText: (payload: {
    text: string;
    action: 'grammar' | 'rewrite_friendly' | 'rewrite_formal' | 'translate_bn' | 'translate_en' | 'reply_suggestion' | 'custom';
    instruction?: string;
  }) =>
    apiRequest<{ suggestion: string; action: string }>('/api/companion/keyboard-assist', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getProactiveSuggestions: () =>
    apiRequest<{
      suppressed: boolean;
      reason?: string;
      suggestions: ProactiveSuggestion[];
    }>('/api/companion/proactive'),

  getDailyBriefing: () =>
    apiRequest<DailyBriefingData>('/api/companion/daily-briefing'),

  getServerDiagnostics: () => {
    const gmailToken = getGmailAccessToken();
    return apiRequest<{
      checkedAt: string;
      database: { status: DiagnosticsStatus; detail: string };
      geminiApi: { status: DiagnosticsStatus; detail: string };
      memoryService: { status: DiagnosticsStatus; detail: string };
      gmailApi: { status: DiagnosticsStatus; detail: string };
      notificationService: { status: DiagnosticsStatus; detail: string };
    }>('/api/diagnostics', {
      headers: gmailToken ? { 'X-Gmail-Access-Token': gmailToken } : undefined,
    });
  },

  revokeGmailToken: (token: string) =>
    apiRequest<{ revoked: boolean; status?: number }>('/api/auth/revoke-gmail', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),

  // ---------------- V3 INFRASTRUCTURE, FEEDBACK, SEARCH, MONITORING & FOUNDER BRAIN ----------------
  searchConversationsAndMessages: (query: string, archived = false) => {
    const qs = new URLSearchParams({ q: query });
    if (archived) qs.set('archived', 'true');
    return apiRequest<{
      results: Array<{
        conversation: Conversation;
        snippet: string | null;
        matchCount: number;
      }>;
    }>(`/api/conversations/search?${qs.toString()}`);
  },

  listConversationFeedback: (conversationId: string) =>
    apiRequest<{ feedback: MessageFeedbackRecord[] }>(
      `/api/conversations/${encodeURIComponent(conversationId)}/feedback`
    ),

  submitMessageFeedback: (
    messageId: string,
    rating: MessageFeedbackRating,
    reason?: string | null
  ) =>
    apiRequest<MessageFeedbackRecord>(`/api/messages/${encodeURIComponent(messageId)}/feedback`, {
      method: 'POST',
      body: JSON.stringify({ rating, reason: reason ?? null }),
    }),

  reorderAdminApiKeys: (orderedIds: string[]) =>
    apiRequest<{ keys: ManagedApiKeyInfo[] }>('/api/admin/api-keys/reorder', {
      method: 'PUT',
      body: JSON.stringify({ orderedIds }),
    }),

  getAdminModelConfig: () =>
    apiRequest<{ config: ModelInfrastructureConfig }>('/api/admin/ai-models'),

  updateAdminModelConfig: (patch: Partial<ModelInfrastructureConfig>) =>
    apiRequest<{ config: ModelInfrastructureConfig }>('/api/admin/ai-models', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  getAdminAiAnalytics: (days = 7, keyId?: string | null) => {
    const qs = new URLSearchParams({ days: String(days) });
    if (keyId) qs.set('keyId', keyId);
    return apiRequest<AiAnalyticsDashboard>(`/api/admin/ai-analytics?${qs.toString()}`);
  },

  listAdminFailoverLogs: (limit = 50) =>
    apiRequest<{ logs: ApiFailoverLogItem[] }>(`/api/admin/api-failover-logs?limit=${limit}`),

  getFeatureFlags: () => apiRequest<FeatureFlagsConfig>('/api/features'),

  getSavageConfig: () =>
    apiRequest<{ config: SavageEngineAdminConfig }>('/api/savage/config'),

  clearSavageComedyMemory: () =>
    apiRequest<{ cleared: boolean; count: number }>('/api/savage/comedy-memory', {
      method: 'DELETE',
    }),

  generateSavageComebacks: (payload: {
    incomingText: string;
    vibe?: SavageComebackVibe;
    intensity?: SavageRoastIntensity;
    style?: SavageRoastStyle;
  }) =>
    apiRequest<SavageComebackResponse>('/api/savage/comeback', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getAdminFeatureFlags: () =>
    apiRequest<{ flags: FeatureFlagsConfig }>('/api/admin/features'),

  updateAdminFeatureFlags: (patch: Partial<FeatureFlagsConfig>) =>
    apiRequest<{ flags: FeatureFlagsConfig }>('/api/admin/features', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  getAdminSavageEngine: (days = 7) =>
    apiRequest<{ config: SavageEngineAdminConfig; analytics: SavageAnalyticsSnapshot }>(
      `/api/admin/savage-engine?days=${days}`
    ),

  updateAdminSavageEngine: (patch: Partial<SavageEngineAdminConfig>) =>
    apiRequest<{ config: SavageEngineAdminConfig }>('/api/admin/savage-engine', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  getAdminMonitoring: () =>
    apiRequest<SystemMonitoringSnapshot>('/api/admin/monitoring'),

  listAdminAnnouncements: () =>
    apiRequest<{ announcements: SystemAnnouncementRecord[] }>('/api/admin/announcements'),

  createAdminAnnouncement: (payload: {
    title: string;
    message: string;
    category?: 'ANNOUNCEMENT' | 'SYSTEM' | 'SECURITY' | 'PLAN';
    scope?: 'ALL' | 'PLAN';
    targetPlanCode?: string | null;
    scheduledAt?: string | null;
    publishNow?: boolean;
  }) =>
    apiRequest<{ announcement: SystemAnnouncementRecord }>('/api/admin/announcements', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAdminAnnouncement: (
    id: string,
    patch: Partial<{
      title: string;
      message: string;
      category: 'ANNOUNCEMENT' | 'SYSTEM' | 'SECURITY' | 'PLAN';
      scope: 'ALL' | 'PLAN';
      targetPlanCode: string | null;
      status: 'DRAFT' | 'SCHEDULED' | 'PUBLISHED' | 'ARCHIVED';
      scheduledAt: string | null;
    }>
  ) =>
    apiRequest<{ announcement: SystemAnnouncementRecord }>(
      `/api/admin/announcements/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }
    ),

  publishAdminAnnouncement: (id: string) =>
    apiRequest<{ announcement: SystemAnnouncementRecord }>(
      `/api/admin/announcements/${encodeURIComponent(id)}/publish`,
      { method: 'POST' }
    ),

  deleteAdminAnnouncement: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/api/admin/announcements/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getFounderBrain: () =>
    apiRequest<{ profile: FounderProfileData; memories: FounderMemoryRecord[] }>(
      '/api/founder/profile'
    ),

  updateFounderProfile: (patch: Partial<FounderProfileData>) =>
    apiRequest<{ profile: FounderProfileData }>('/api/founder/profile', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  createFounderMemory: (payload: {
    category: FounderMemoryCategory;
    title: string;
    content: string;
    projectKey?: string | null;
    approved?: boolean;
    isEnabled?: boolean;
  }) =>
    apiRequest<{ memory: FounderMemoryRecord }>('/api/founder/memories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateFounderMemory: (
    id: string,
    patch: Partial<{
      category: FounderMemoryCategory;
      title: string;
      content: string;
      projectKey: string | null;
      approved: boolean;
      isEnabled: boolean;
      confidence: number;
    }>
  ) =>
    apiRequest<{ memory: FounderMemoryRecord }>(
      `/api/founder/memories/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }
    ),

  deleteFounderMemory: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/api/founder/memories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // ---------------- NOKIA RETRO ARCADE ADVANCED ECOSYSTEM ----------------
  getArcadeProfile: () =>
    apiRequest<{ profile: ArcadePlayerProfileData }>('/api/arcade/profile'),

  updateArcadeProfile: (
    patch: Partial<{
      username: string;
      favoriteGameId: string | null;
      companionEnabled: boolean;
      companionFrequency: 'low' | 'normal' | 'high';
      companionLanguage: string;
    }>
  ) =>
    apiRequest<{ profile: ArcadePlayerProfileData }>('/api/arcade/profile', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  getArcadeLeaderboard: (params: {
    period?: 'all' | 'weekly' | 'monthly';
    gameId?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params.period) qs.set('period', params.period);
    if (params.gameId) qs.set('gameId', params.gameId);
    if (params.search) qs.set('search', params.search);
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    return apiRequest<ArcadeLeaderboardResponse>(
      `/api/arcade/leaderboard${qs.toString() ? `?${qs.toString()}` : ''}`
    );
  },

  startArcadeSession: (payload: {
    gameId: string;
    difficulty: 'easy' | 'normal' | 'hard';
    mode?: 'solo' | 'multiplayer';
  }) =>
    apiRequest<{ sessionId: string; sessionToken: string; startedAt: string; expiresAt: string }>(
      '/api/arcade/session/start',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  submitArcadeSession: (payload: {
    sessionToken: string | null;
    gameId: string;
    difficulty: 'easy' | 'normal' | 'hard';
    score: number;
    won: boolean;
    durationSec: number;
    livesRemaining?: number | null;
    levelsCleared?: number;
  }) =>
    apiRequest<ArcadeSessionSubmitResponse>('/api/arcade/session/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getArcadeDailyChallenges: () =>
    apiRequest<
      ArcadeDailyChallengeState & {
        dailyStreak: number;
        longestStreak: number;
        completedTotal: number;
        history: ArcadeDailyChallengeHistoryItem[];
      }
    >('/api/arcade/daily-challenges'),

  getArcadeCompanionComment: (payload: {
    gameId: string;
    trigger: string;
    score: number;
    lives?: number | null;
    level?: number | null;
    difficulty: 'easy' | 'normal' | 'hard';
    playerMessage?: string;
    language?: string;
  }) =>
    apiRequest<ArcadeCompanionCommentResponse>('/api/arcade/companion/comment', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getArcadeMultiplayerSnapshot: () =>
    apiRequest<{
      onlinePlayers: Array<{
        userId: number;
        username: string;
        avatarUrl: string | null;
        level: number;
        inRoomCode: string | null;
      }>;
      openRooms: unknown[];
      totalOnline: number;
    }>('/api/arcade/multiplayer/snapshot'),
};
