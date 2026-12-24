import { auth } from '../../lib/firebase.ts';
import { getDeviceHeaders } from '../deviceClient.ts';
import { resolveApiUrl } from '../../utils/nativeRuntime.ts';
import type {
  ItachiResearchSettings,
  ResearchErrorPayload,
  ResearchImageItem,
  ResearchReport,
  SavedResearchReportSummary,
} from '../../types/research.ts';

export class ResearchClientError extends Error {
  code?: string;
  status?: number;
  exhaustedProviders?: string[];
  searchStatus?: string;
  aiStatus?: string;
  retryAfterSec?: number;

  constructor(payload: ResearchErrorPayload, status?: number) {
    super(payload.error);
    this.name = 'ResearchClientError';
    this.status = status;
    this.code = payload.code;
    this.exhaustedProviders = payload.exhaustedProviders;
    this.searchStatus = payload.searchStatus;
    this.aiStatus = payload.aiStatus;
    this.retryAfterSec = payload.retryAfterSec;
  }

  toPayload(): ResearchErrorPayload {
    return {
      error: this.message,
      code: this.code,
      exhaustedProviders: this.exhaustedProviders,
      searchStatus: this.searchStatus,
      aiStatus: this.aiStatus,
      retryAfterSec: this.retryAfterSec,
    };
  }
}

export interface ResearchProviderHealthItem {
  id: string;
  label: string;
  scope: 'web_search' | 'ai_model';
  healthy: boolean;
  status: 'HEALTHY' | 'RATE_LIMITED' | 'QUOTA_EXHAUSTED' | 'AUTH_INVALID' | 'DEGRADED';
  cooldownUntilMs: number | null;
  cooldownRemainingSec: number;
  lastError: string | null;
  lastCheckedAt: string;
  failureCount: number;
  successCount: number;
}

export interface ResearchProviderStatusResponse {
  webSearch: ResearchProviderHealthItem[];
  aiModels: ResearchProviderHealthItem[];
  configuredProviders: Array<{
    id: string;
    label: string;
    configured: boolean;
    source: string;
  }>;
  cachedReportsCount: number;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in to use FAIZA Research Intelligence.');
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    ...getDeviceHeaders(user.uid),
  };
}

export const researchClient = {
  async getStatus(): Promise<ResearchProviderStatusResponse | null> {
    const res = await fetch(resolveApiUrl('/api/research/status'), {
      headers: await getAuthHeaders(),
    });
    if (!res.ok) return null;
    return (await res.json().catch(() => null)) as ResearchProviderStatusResponse | null;
  },

  async runResearch(
    topic: string,
    options?: { forceRefresh?: boolean; depth?: 'quick' | 'standard' | 'deep'; signal?: AbortSignal }
  ): Promise<ResearchReport> {
    const res = await fetch(resolveApiUrl('/api/research/query'), {
      method: 'POST',
      headers: await getAuthHeaders(),
      signal: options?.signal,
      body: JSON.stringify({
        topic,
        forceRefresh: Boolean(options?.forceRefresh),
        depth: options?.depth || 'standard',
      }),
    });
    const data = (await res.json().catch(() => ({}))) as ResearchErrorPayload & {
      report?: ResearchReport;
    };
    if (!res.ok || !data.report) {
      throw new ResearchClientError(
        {
          error: data.error || 'Could not complete live research right now.',
          code: data.code,
          exhaustedProviders: Array.isArray(data.exhaustedProviders)
            ? data.exhaustedProviders
            : undefined,
          searchStatus: data.searchStatus,
          aiStatus: data.aiStatus,
          retryAfterSec: typeof data.retryAfterSec === 'number' ? data.retryAfterSec : undefined,
        },
        res.status
      );
    }
    return data.report;
  },

  async searchImages(topic: string, limit = 8): Promise<ResearchImageItem[]> {
    const url = resolveApiUrl(
      `/api/research/images?q=${encodeURIComponent(topic)}&limit=${encodeURIComponent(String(limit))}`
    );
    const res = await fetch(url, { headers: await getAuthHeaders() });
    const data = (await res.json().catch(() => ({}))) as {
      images?: ResearchImageItem[];
      error?: string;
    };
    if (!res.ok) {
      throw new Error(data.error || 'Image search failed.');
    }
    return Array.isArray(data.images) ? data.images : [];
  },

  async askFollowUp(params: {
    topic: string;
    question: string;
    summary: string;
    overview: string;
    keyFindings?: Array<{ label: string; value: string; detail: string }>;
    signal?: AbortSignal;
  }): Promise<{
    answer: string;
    sources: ResearchReport['sources'];
    providerLabel?: string;
    fallbackUsed?: boolean;
  }> {
    const { signal, ...body } = params;
    const res = await fetch(resolveApiUrl('/api/research/followup'), {
      method: 'POST',
      headers: await getAuthHeaders(),
      signal,
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as ResearchErrorPayload & {
      answer?: string;
      sources?: ResearchReport['sources'];
      providerLabel?: string;
      fallbackUsed?: boolean;
    };
    if (!res.ok || !data.answer) {
      throw new ResearchClientError(
        {
          error: data.error || 'Follow-up research failed.',
          code: data.code,
          exhaustedProviders: Array.isArray(data.exhaustedProviders)
            ? data.exhaustedProviders
            : undefined,
        },
        res.status
      );
    }
    return {
      answer: data.answer,
      sources: Array.isArray(data.sources) ? data.sources : [],
      providerLabel: data.providerLabel,
      fallbackUsed: data.fallbackUsed,
    };
  },

  async listSavedReports(): Promise<SavedResearchReportSummary[]> {
    const res = await fetch(resolveApiUrl('/api/research/reports'), {
      headers: await getAuthHeaders(),
    });
    const data = (await res.json().catch(() => ({}))) as {
      reports?: SavedResearchReportSummary[];
      error?: string;
    };
    if (!res.ok) {
      throw new Error(data.error || 'Failed to load saved reports.');
    }
    return Array.isArray(data.reports) ? data.reports : [];
  },

  async saveReport(report: ResearchReport): Promise<SavedResearchReportSummary[]> {
    const res = await fetch(resolveApiUrl('/api/research/reports'), {
      method: 'POST',
      headers: await getAuthHeaders(),
      body: JSON.stringify({ report }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      reports?: SavedResearchReportSummary[];
      error?: string;
    };
    if (!res.ok || !Array.isArray(data.reports)) {
      throw new Error(data.error || 'Failed to save research report.');
    }
    return data.reports;
  },

  async deleteReport(id: string): Promise<SavedResearchReportSummary[]> {
    const res = await fetch(resolveApiUrl(`/api/research/reports/${encodeURIComponent(id)}`), {
      method: 'DELETE',
      headers: await getAuthHeaders(),
    });
    const data = (await res.json().catch(() => ({}))) as {
      reports?: SavedResearchReportSummary[];
      error?: string;
    };
    if (!res.ok || !Array.isArray(data.reports)) {
      throw new Error(data.error || 'Failed to remove saved report.');
    }
    return data.reports;
  },

  async getSettings(): Promise<ItachiResearchSettings | null> {
    const res = await fetch(resolveApiUrl('/api/research/settings'), {
      headers: await getAuthHeaders(),
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => ({}))) as { settings?: ItachiResearchSettings };
    return data.settings || null;
  },

  async saveSettings(settings: Partial<ItachiResearchSettings>): Promise<ItachiResearchSettings> {
    const res = await fetch(resolveApiUrl('/api/research/settings'), {
      method: 'PUT',
      headers: await getAuthHeaders(),
      body: JSON.stringify(settings),
    });
    const data = (await res.json().catch(() => ({}))) as {
      settings?: ItachiResearchSettings;
      error?: string;
    };
    if (!res.ok || !data.settings) {
      throw new Error(data.error || 'Failed to save appearance settings.');
    }
    return data.settings;
  },
};
