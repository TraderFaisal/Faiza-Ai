import { auth } from '../../lib/firebase.ts';
import { getDeviceHeaders } from '../deviceClient.ts';
import { resolveApiUrl } from '../../utils/nativeRuntime.ts';
import { safeParseJsonResponse, safeReadErrorPayload } from '../../utils/safeJson.ts';
import type { AutoReplyLanguage, AutoReplyQuotaEntry } from '../../types/autoReply.ts';
import type {
  NotificationCategory,
  NotificationInboxFilter,
  NotificationIntelligenceSettings,
  NotificationPriority,
  NotificationRecord,
  NotificationReplyStatus,
  NotificationReplyStyle,
  NotificationRule,
  NotificationRuleLog,
  NotificationStats,
  NotificationSummary,
  NotificationSummaryWindow,
} from '../../types/notificationIntelligence.ts';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required for Notification Intelligence.');
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    ...getDeviceHeaders(user.uid),
  };
}

export interface QuotaSummaryPayload {
  hasHealthyProvider: boolean;
  activeProviders: AutoReplyQuotaEntry[];
  summary: string;
}

export const notificationIntelClient = {
  async getStats(): Promise<{
    stats: NotificationStats;
    quota: QuotaSummaryPayload;
    settings: NotificationIntelligenceSettings;
  }> {
    const headers = await getAuthHeaders();
    const res = await fetch(resolveApiUrl('/api/notification-intelligence/stats'), { headers });
    if (!res.ok) {
      const err = await safeReadErrorPayload(res);
      throw new Error(err?.error || err?.message || `HTTP ${res.status}`);
    }
    return safeParseJsonResponse<{
      stats: NotificationStats;
      quota: QuotaSummaryPayload;
      settings: NotificationIntelligenceSettings;
    }>(res, 'Notification Intelligence');
  },

  async getHistory(params?: {
    search?: string;
    filter?: NotificationInboxFilter;
    category?: NotificationCategory | 'all';
    priority?: NotificationPriority | 'all';
    replyStatus?: NotificationReplyStatus | 'all';
    appId?: string;
    unreadOnly?: boolean;
    includeArchived?: boolean;
    dateFrom?: string;
    dateTo?: string;
    sort?: 'newest' | 'oldest';
    page?: number;
    pageSize?: number;
  }): Promise<{ items: NotificationRecord[]; total: number; page: number; pageSize: number }> {
    const headers = await getAuthHeaders();
    const qs = new URLSearchParams();
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== '' && v !== null) qs.set(k, String(v));
      }
    }
    const res = await fetch(resolveApiUrl(`/api/notification-intelligence/history?${qs.toString()}`), {
      headers,
    });
    if (!res.ok) {
      const err = await safeReadErrorPayload(res);
      throw new Error(err?.error || err?.message || `HTTP ${res.status}`);
    }
    return safeParseJsonResponse<{ items: NotificationRecord[]; total: number; page: number; pageSize: number }>(
      res,
      'Notification Intelligence'
    );
  },

  async ingestNotification(payload: {
    externalKey?: string;
    packageName: string;
    appId?: string;
    appName?: string;
    sender: string;
    title?: string;
    messageText: string;
    isGroup?: boolean;
    isSilent?: boolean;
    supportsRemoteInput?: boolean;
    source?: 'android_listener' | 'user_input' | 'auto_reply_sync';
    receivedAtMs?: number;
  }): Promise<{
    record: NotificationRecord;
    deduplicated: boolean;
    matchedRules: Array<{ ruleId: string; ruleName: string; actions: string[] }>;
  }> {
    const headers = await getAuthHeaders();
    const res = await fetch(resolveApiUrl('/api/notification-intelligence/ingest'), {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await safeReadErrorPayload(res);
      throw new Error(err?.error || err?.message || `HTTP ${res.status}`);
    }
    return safeParseJsonResponse<{
      record: NotificationRecord;
      deduplicated: boolean;
      matchedRules: Array<{ ruleId: string; ruleName: string; actions: string[] }>;
    }>(res, 'Notification Intelligence');
  },

  async updateNotification(
    id: string,
    patch: Partial<{
      isRead: boolean;
      isArchived: boolean;
      isPriorityPinned: boolean;
      priority: NotificationPriority;
      replyStatus: NotificationReplyStatus;
      replyDraft: string;
      replySentText: string;
      replyError: string;
      replyProvider: string;
    }>
  ): Promise<{ record: NotificationRecord }> {
    const headers = await getAuthHeaders();
    const res = await fetch(resolveApiUrl(`/api/notification-intelligence/${encodeURIComponent(id)}`), {
      method: 'PATCH',
      headers,
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      const err = await safeReadErrorPayload(res);
      throw new Error(err?.error || err?.message || `HTTP ${res.status}`);
    }
    return safeParseJsonResponse<{ record: NotificationRecord }>(res, 'Notification Intelligence');
  },

  async deleteNotification(id: string): Promise<void> {
    const headers = await getAuthHeaders();
    const res = await fetch(resolveApiUrl(`/api/notification-intelligence/${encodeURIComponent(id)}`), {
      method: 'DELETE',
      headers,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  },

  async clearHistory(): Promise<void> {
    const headers = await getAuthHeaders();
    const res = await fetch(resolveApiUrl('/api/notification-intelligence/history'), {
      method: 'DELETE',
      headers,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  },

  async exportHistory(ids?: string[]): Promise<{ exportedAt: string; count: number; items: unknown[] }> {
    const headers = await getAuthHeaders();
    const qs = ids && ids.length > 0 ? `?ids=${encodeURIComponent(ids.join(','))}` : '';
    const res = await fetch(resolveApiUrl(`/api/notification-intelligence/export${qs}`), { headers });
    if (!res.ok) {
      const err = await safeReadErrorPayload(res);
      throw new Error(err?.error || err?.message || `HTTP ${res.status}`);
    }
    return safeParseJsonResponse<{ exportedAt: string; count: number; items: unknown[] }>(
      res,
      'Notification Intelligence'
    );
  },

  async analyzeNotification(notificationId: string): Promise<{ record: NotificationRecord; usedFallback: boolean }> {
    const headers = await getAuthHeaders();
    const res = await fetch(resolveApiUrl('/api/notification-intelligence/analyze'), {
      method: 'POST',
      headers,
      body: JSON.stringify({ notificationId }),
    });
    if (!res.ok) {
      const err = await safeReadErrorPayload(res);
      throw new Error(err?.error || err?.message || `HTTP ${res.status}`);
    }
    return safeParseJsonResponse<{ record: NotificationRecord; usedFallback: boolean }>(
      res,
      'Notification Intelligence'
    );
  },

  async generateReply(payload: {
    notificationId: string;
    style?: NotificationReplyStyle;
    customInstruction?: string;
    includeAttribution?: boolean;
    language?: AutoReplyLanguage;
  }): Promise<{
    ok: boolean;
    replyText?: string;
    provider?: string;
    model?: string;
    latencyMs?: number;
    reason?: string;
    record?: NotificationRecord;
  }> {
    const headers = await getAuthHeaders();
    const res = await fetch(resolveApiUrl('/api/notification-intelligence/generate-reply'), {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await safeReadErrorPayload(res);
      return { ok: false, reason: err?.reason || err?.error || `HTTP ${res.status}` };
    }
    return safeParseJsonResponse<{
      ok: boolean;
      replyText?: string;
      provider?: string;
      model?: string;
      latencyMs?: number;
      reason?: string;
      record?: NotificationRecord;
    }>(res, 'Notification Intelligence');
  },

  async generateSummary(payload: {
    window: NotificationSummaryWindow;
    fromIso?: string;
    toIso?: string;
    language: AutoReplyLanguage;
  }): Promise<{ summary: NotificationSummary }> {
    const headers = await getAuthHeaders();
    const res = await fetch(resolveApiUrl('/api/notification-intelligence/summary'), {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await safeReadErrorPayload(res);
      throw new Error(err?.error || err?.message || `HTTP ${res.status}`);
    }
    return safeParseJsonResponse<{ summary: NotificationSummary }>(res, 'Notification Intelligence');
  },

  async getSummaries(): Promise<{ summaries: NotificationSummary[] }> {
    const headers = await getAuthHeaders();
    const res = await fetch(resolveApiUrl('/api/notification-intelligence/summaries'), { headers });
    if (!res.ok) {
      const err = await safeReadErrorPayload(res);
      throw new Error(err?.error || err?.message || `HTTP ${res.status}`);
    }
    return safeParseJsonResponse<{ summaries: NotificationSummary[] }>(res, 'Notification Intelligence');
  },

  async clearSummaries(): Promise<void> {
    const headers = await getAuthHeaders();
    const res = await fetch(resolveApiUrl('/api/notification-intelligence/summaries'), {
      method: 'DELETE',
      headers,
    });
    if (!res.ok) {
      const err = await safeReadErrorPayload(res);
      throw new Error(err?.error || err?.message || `HTTP ${res.status}`);
    }
  },

  async getRules(): Promise<{ rules: NotificationRule[]; logs: NotificationRuleLog[] }> {
    const headers = await getAuthHeaders();
    const res = await fetch(resolveApiUrl('/api/notification-intelligence/rules'), { headers });
    if (!res.ok) {
      const err = await safeReadErrorPayload(res);
      throw new Error(err?.error || err?.message || `HTTP ${res.status}`);
    }
    return safeParseJsonResponse<{ rules: NotificationRule[]; logs: NotificationRuleLog[] }>(
      res,
      'Notification Intelligence'
    );
  },

  async createRule(rule: Partial<NotificationRule>): Promise<{ rule: NotificationRule }> {
    const headers = await getAuthHeaders();
    const res = await fetch(resolveApiUrl('/api/notification-intelligence/rules'), {
      method: 'POST',
      headers,
      body: JSON.stringify(rule),
    });
    if (!res.ok) {
      const err = await safeReadErrorPayload(res);
      throw new Error(err?.error || err?.message || `HTTP ${res.status}`);
    }
    return safeParseJsonResponse<{ rule: NotificationRule }>(res, 'Notification Intelligence');
  },

  async updateRule(id: string, patch: Partial<NotificationRule>): Promise<{ rule: NotificationRule }> {
    const headers = await getAuthHeaders();
    const res = await fetch(resolveApiUrl(`/api/notification-intelligence/rules/${encodeURIComponent(id)}`), {
      method: 'PUT',
      headers,
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      const err = await safeReadErrorPayload(res);
      throw new Error(err?.error || err?.message || `HTTP ${res.status}`);
    }
    return safeParseJsonResponse<{ rule: NotificationRule }>(res, 'Notification Intelligence');
  },

  async deleteRule(id: string): Promise<void> {
    const headers = await getAuthHeaders();
    const res = await fetch(resolveApiUrl(`/api/notification-intelligence/rules/${encodeURIComponent(id)}`), {
      method: 'DELETE',
      headers,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  },

  async testRule(
    id: string,
    sample: { appId?: string; appName?: string; packageName?: string; sender?: string; messageText?: string }
  ): Promise<{
    matched: boolean;
    reasons: string[];
    actionsTriggered: string[];
    classifiedCategory: NotificationCategory;
    confidence: number;
  }> {
    const headers = await getAuthHeaders();
    const res = await fetch(resolveApiUrl(`/api/notification-intelligence/rules/${encodeURIComponent(id)}/test`), {
      method: 'POST',
      headers,
      body: JSON.stringify(sample),
    });
    if (!res.ok) {
      const err = await safeReadErrorPayload(res);
      throw new Error(err?.error || err?.message || `HTTP ${res.status}`);
    }
    return safeParseJsonResponse<{
      matched: boolean;
      reasons: string[];
      actionsTriggered: string[];
      classifiedCategory: NotificationCategory;
      confidence: number;
    }>(res, 'Notification Intelligence');
  },

  async saveSettings(
    patch: Partial<NotificationIntelligenceSettings>
  ): Promise<{ settings: NotificationIntelligenceSettings }> {
    const headers = await getAuthHeaders();
    const res = await fetch(resolveApiUrl('/api/notification-intelligence/settings'), {
      method: 'PUT',
      headers,
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      const err = await safeReadErrorPayload(res);
      throw new Error(err?.error || err?.message || `HTTP ${res.status}`);
    }
    return safeParseJsonResponse<{ settings: NotificationIntelligenceSettings }>(
      res,
      'Notification Intelligence'
    );
  },

  async submitFeedback(notificationId: string, correctedCategory: NotificationCategory): Promise<{ record: NotificationRecord }> {
    const headers = await getAuthHeaders();
    const res = await fetch(resolveApiUrl('/api/notification-intelligence/feedback'), {
      method: 'POST',
      headers,
      body: JSON.stringify({ notificationId, correctedCategory }),
    });
    if (!res.ok) {
      const err = await safeReadErrorPayload(res);
      throw new Error(err?.error || err?.message || `HTTP ${res.status}`);
    }
    return safeParseJsonResponse<{ record: NotificationRecord }>(res, 'Notification Intelligence');
  },
};
