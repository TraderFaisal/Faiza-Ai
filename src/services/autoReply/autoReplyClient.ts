import { auth } from '../../lib/firebase.ts';
import { getDeviceHeaders } from '../deviceClient.ts';
import { resolveApiUrl } from '../../utils/nativeRuntime.ts';
import { safeParseJsonResponse } from '../../utils/safeJson.ts';
import type {
  AutoReplyLanguage,
  AutoReplyLogEntry,
  AutoReplyLogStatus,
  AutoReplyRules,
  AutoReplyStatusResponse,
  DiagnosticTestResponse,
  GenerateSmartReplyRequest,
  GenerateSmartReplyResponse,
  SafetyClassificationResult,
} from '../../types/autoReply.ts';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required for FAIZA Universal Auto Reply sync.');
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    ...getDeviceHeaders(user.uid),
  };
}

export const autoReplyClient = {
  async getStatus(): Promise<AutoReplyStatusResponse> {
    const headers = await getAuthHeaders();
    const res = await fetch(resolveApiUrl('/api/auto-reply/status'), { headers });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return safeParseJsonResponse<AutoReplyStatusResponse>(res, 'Auto Reply status API');
  },

  async saveRules(rules: Partial<AutoReplyRules>): Promise<{ rules: AutoReplyRules }> {
    const headers = await getAuthHeaders();
    const res = await fetch(resolveApiUrl('/api/auto-reply/rules'), {
      method: 'PUT',
      headers,
      body: JSON.stringify(rules),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return safeParseJsonResponse<{ rules: AutoReplyRules }>(res, 'Auto Reply rules API');
  },

  async generateReply(payload: GenerateSmartReplyRequest): Promise<GenerateSmartReplyResponse> {
    const headers = await getAuthHeaders();
    const res = await fetch(resolveApiUrl('/api/auto-reply/generate'), {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => ({}))) as GenerateSmartReplyResponse;
    if (!res.ok && !data.failureCategory) {
      return {
        ok: false,
        failureCategory: res.status === 429 ? 'rate_limit_reached' : 'ai_generation_failed',
        reason: data.reason || `Backend returned HTTP ${res.status}.`,
        retryEligible: true,
      };
    }
    return data;
  },

  async getHistory(filters?: {
    appId?: string;
    status?: AutoReplyLogStatus | 'all';
    dateFrom?: string;
    dateTo?: string;
  }): Promise<{
    entries: AutoReplyLogEntry[];
    stats: AutoReplyStatusResponse['stats'];
  }> {
    const headers = await getAuthHeaders();
    const qs = new URLSearchParams();
    if (filters?.appId) qs.set('appId', filters.appId);
    if (filters?.status) qs.set('status', filters.status);
    if (filters?.dateFrom) qs.set('dateFrom', filters.dateFrom);
    if (filters?.dateTo) qs.set('dateTo', filters.dateTo);
    const res = await fetch(resolveApiUrl(`/api/auto-reply/history?${qs.toString()}`), { headers });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return safeParseJsonResponse<{
      entries: AutoReplyLogEntry[];
      stats: AutoReplyStatusResponse['stats'];
    }>(res, 'Auto Reply history API');
  },

  async recordHistory(entry: AutoReplyLogEntry): Promise<void> {
    const headers = await getAuthHeaders();
    await fetch(resolveApiUrl('/api/auto-reply/history'), {
      method: 'POST',
      headers,
      body: JSON.stringify(entry),
    });
  },

  async dismissEntry(id: string): Promise<void> {
    const headers = await getAuthHeaders();
    await fetch(resolveApiUrl(`/api/auto-reply/history/${encodeURIComponent(id)}/dismiss`), {
      method: 'POST',
      headers,
    });
  },

  async clearHistory(): Promise<void> {
    const headers = await getAuthHeaders();
    await fetch(resolveApiUrl('/api/auto-reply/history'), {
      method: 'DELETE',
      headers,
    });
  },

  async classifySafety(input: {
    sender?: string;
    messageText: string;
  }): Promise<{ safety: SafetyClassificationResult; detectedLanguage: AutoReplyLanguage }> {
    const headers = await getAuthHeaders();
    const res = await fetch(resolveApiUrl('/api/auto-reply/safety/classify'), {
      method: 'POST',
      headers,
      body: JSON.stringify(input),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return safeParseJsonResponse<{
      safety: SafetyClassificationResult;
      detectedLanguage: AutoReplyLanguage;
    }>(res, 'Auto Reply safety API');
  },

  async getAutomationTasks(): Promise<{ tasks: unknown[] }> {
    const headers = await getAuthHeaders();
    const res = await fetch(resolveApiUrl('/api/auto-reply/automation/tasks'), { headers });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return safeParseJsonResponse<{ tasks: unknown[] }>(res, 'Auto Reply tasks API');
  },

  async saveAutomationTasks(tasks: unknown[]): Promise<void> {
    const headers = await getAuthHeaders();
    await fetch(resolveApiUrl('/api/auto-reply/automation/tasks'), {
      method: 'PUT',
      headers,
      body: JSON.stringify({ tasks }),
    });
  },

  async clearAutomationTasks(): Promise<void> {
    const headers = await getAuthHeaders();
    await fetch(resolveApiUrl('/api/auto-reply/automation/tasks'), {
      method: 'DELETE',
      headers,
    });
  },

  async runDiagnosticTest(): Promise<DiagnosticTestResponse> {
    const headers = await getAuthHeaders();
    const res = await fetch(resolveApiUrl('/api/auto-reply/diagnostics/test'), {
      method: 'POST',
      headers,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return safeParseJsonResponse<DiagnosticTestResponse>(res, 'Auto Reply diagnostics API');
  },
};
