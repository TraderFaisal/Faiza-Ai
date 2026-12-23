import { auth } from '../../lib/firebase.ts';
import { getDeviceHeaders } from '../deviceClient.ts';
import { resolveApiUrl } from '../../utils/nativeRuntime.ts';
import type {
  ItachiResearchSettings,
  ResearchImageItem,
  ResearchReport,
  SavedResearchReportSummary,
} from '../../types/research.ts';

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
  async runResearch(topic: string): Promise<ResearchReport> {
    const res = await fetch(resolveApiUrl('/api/research/query'), {
      method: 'POST',
      headers: await getAuthHeaders(),
      body: JSON.stringify({ topic }),
    });
    const data = (await res.json().catch(() => ({}))) as { report?: ResearchReport; error?: string };
    if (!res.ok || !data.report) {
      throw new Error(data.error || 'Could not complete live research right now.');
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
  }): Promise<{ answer: string; sources: ResearchReport['sources'] }> {
    const res = await fetch(resolveApiUrl('/api/research/followup'), {
      method: 'POST',
      headers: await getAuthHeaders(),
      body: JSON.stringify(params),
    });
    const data = (await res.json().catch(() => ({}))) as {
      answer?: string;
      sources?: ResearchReport['sources'];
      error?: string;
    };
    if (!res.ok || !data.answer) {
      throw new Error(data.error || 'Follow-up research failed.');
    }
    return {
      answer: data.answer,
      sources: Array.isArray(data.sources) ? data.sources : [],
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
