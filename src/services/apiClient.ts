import { auth, getGmailAccessToken } from '../lib/firebase.ts';
import { getDeviceHeaders, syncDeviceRegistration } from './deviceClient.ts';
import { resolveApiUrl } from '../utils/nativeRuntime.ts';
import type {
  AccountStatus,
  ActionLogEntry,
  AdminRoleType,
  ApiKeyControlsSettings,
  ApiKeyProvider,
  AssistantItem,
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
  DeviceConnectionRecord,
  EmotionSignal,
  JarvisState,
  LicenseRecord,
  ManagedApiKeyInfo,
  MemoryItem,
  NotificationItem,
  PaymentMethodInfo,
  PaymentRecord,
  PaymentStatus,
  PermissionKey,
  PermissionRecordItem,
  PlanLimits,
  PublicApiIntegrationGuide,
  PublicApiRecord,
  PublicApiSyncState,
  PublicApiTestResult,
  RedeemCodeStatus,
  RoutingTier,
  ScreenCaptureMode,
  ScreenShareSessionRecord,
  ScreenVisionAnalysis,
  SubscriptionPlan,
  SystemHealthStatus,
  TaskPriority,
  ToolExecutionRecord,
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
  const token = await user.getIdToken();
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

  listConversations: (query = '') =>
    apiRequest<Conversation[]>(
      query ? `/api/conversations?q=${encodeURIComponent(query)}` : '/api/conversations'
    ),

  createConversation: (title = 'New Conversation') =>
    apiRequest<Conversation>('/api/conversations', {
      method: 'POST',
      body: JSON.stringify({ title }),
    }),

  updateConversation: (id: string, patch: { title?: string; isPinned?: boolean }) =>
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
    }
  ) =>
    apiRequest<AssistantItem>(`/api/assistant-items/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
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

  transcribeAudio: (audioBase64: string, mimeType: string) =>
    apiRequest<{ transcript: string }>('/api/voice/transcribe', {
      method: 'POST',
      body: JSON.stringify({ audioBase64, mimeType }),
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
    }>('/api/admin/api-keys'),

  createAdminApiKey: (payload: {
    label: string;
    provider: ApiKeyProvider;
    apiKey: string;
    priority?: number;
    isActive?: boolean;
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

  // ---------------- USER PANEL, SHORTCUTS & PERSONAL API KEY ----------------
  getUserPanelDashboard: () => apiRequest<UserPanelDashboardData>('/api/user/panel'),

  updateUserProfile: (displayName: string) =>
    apiRequest<UserProfile>('/api/user/profile', {
      method: 'PATCH',
      body: JSON.stringify({ displayName }),
    }),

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
};

