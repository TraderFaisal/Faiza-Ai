import { auth } from '../../lib/firebase.ts';
import { getDeviceHeaders } from '../deviceClient.ts';
import { resolveApiUrl } from '../../utils/nativeRuntime.ts';
import { safeParseJsonResponse, safeReadErrorPayload } from '../../utils/safeJson.ts';
import type {
  DoctorBootstrapResponse,
  DoctorHealthProfile,
  DoctorImageAnalysis,
  DoctorLanguage,
  DoctorMedicalResearchReport,
  DoctorMedicineInfoExtended,
  DoctorPrescriptionAnalysis,
  DoctorPrescriptionComparison,
  DoctorPrescriptionRow,
  DoctorReminderItem,
  DoctorReportAnalysis,
  DoctorReportSummaryRecord,
  DoctorSettings,
  DoctorStreamEvent,
  DoctorSymptomAnalysis,
  DoctorSymptomPayload,
} from '../../types/doctor.ts';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in to use FAIZA Doctor Mode.');
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    ...getDeviceHeaders(user.uid),
  };
}

export const doctorClient = {
  async bootstrap(): Promise<DoctorBootstrapResponse> {
    const res = await fetch(resolveApiUrl('/api/doctor/bootstrap'), {
      headers: await getAuthHeaders(),
    });
    if (!res.ok) {
      const err = await safeReadErrorPayload(res);
      throw new Error(err?.error || 'Failed to load Doctor Mode data.');
    }
    return safeParseJsonResponse<DoctorBootstrapResponse>(res, 'Doctor Mode API');
  },

  async saveSettings(patch: Partial<DoctorSettings>): Promise<DoctorSettings> {
    const res = await fetch(resolveApiUrl('/api/doctor/settings'), {
      method: 'PUT',
      headers: await getAuthHeaders(),
      body: JSON.stringify(patch),
    });
    const data = (await res.json().catch(() => ({}))) as { settings?: DoctorSettings; error?: string };
    if (!res.ok || !data.settings) {
      throw new Error(data.error || 'Failed to save Doctor Mode settings.');
    }
    return data.settings;
  },

  async saveProfile(profile: DoctorHealthProfile): Promise<DoctorHealthProfile> {
    const res = await fetch(resolveApiUrl('/api/doctor/profile'), {
      method: 'PUT',
      headers: await getAuthHeaders(),
      body: JSON.stringify(profile),
    });
    const data = (await res.json().catch(() => ({}))) as { profile?: DoctorHealthProfile; error?: string };
    if (!res.ok || !data.profile) {
      throw new Error(data.error || 'Failed to save health profile.');
    }
    return data.profile;
  },

  async deleteProfile(): Promise<void> {
    const res = await fetch(resolveApiUrl('/api/doctor/profile'), {
      method: 'DELETE',
      headers: await getAuthHeaders(),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(data.error || 'Failed to delete health profile.');
    }
  },

  async deleteSession(sessionId: string): Promise<void> {
    const res = await fetch(resolveApiUrl(`/api/doctor/history/${encodeURIComponent(sessionId)}`), {
      method: 'DELETE',
      headers: await getAuthHeaders(),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(data.error || 'Failed to delete consultation.');
    }
  },

  async clearHistory(): Promise<void> {
    const res = await fetch(resolveApiUrl('/api/doctor/history'), {
      method: 'DELETE',
      headers: await getAuthHeaders(),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(data.error || 'Failed to clear consultation history.');
    }
  },

  async deleteAllDoctorData(): Promise<void> {
    const res = await fetch(resolveApiUrl('/api/doctor/data'), {
      method: 'DELETE',
      headers: await getAuthHeaders(),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(data.error || 'Failed to delete Doctor Mode data.');
    }
  },

  async streamConsult(params: {
    sessionId?: string;
    message: string;
    language?: DoctorLanguage;
    contextSummary?: string;
    attachment?: { fileName: string; mimeType: string; base64Data: string };
    history?: Array<{ role: 'user' | 'assistant'; content: string }>;
    signal?: AbortSignal;
    onEvent: (event: DoctorStreamEvent) => void;
  }): Promise<void> {
    const res = await fetch(resolveApiUrl('/api/doctor/consult'), {
      method: 'POST',
      headers: await getAuthHeaders(),
      body: JSON.stringify({
        sessionId: params.sessionId,
        message: params.message,
        language: params.language,
        contextSummary: params.contextSummary,
        attachment: params.attachment,
        history: params.history,
      }),
      signal: params.signal,
    });

    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errData.error || `Consultation request failed (${res.status}).`);
    }
    if (!res.body) throw new Error('Streaming response body unavailable.');

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split('\n\n');
      buffer = blocks.pop() || '';
      for (const block of blocks) {
        for (const line of block.split('\n')) {
          if (!line.startsWith('data:')) continue;
          const raw = line.slice(5).trim();
          if (!raw) continue;
          try {
            params.onEvent(JSON.parse(raw) as DoctorStreamEvent);
          } catch {
            // ignore malformed frame
          }
        }
      }
    }
  },

  async analyzeSymptoms(payload: DoctorSymptomPayload): Promise<DoctorSymptomAnalysis> {
    const res = await fetch(resolveApiUrl('/api/doctor/symptoms'), {
      method: 'POST',
      headers: await getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => ({}))) as DoctorSymptomAnalysis & { error?: string };
    if (!res.ok) {
      throw new Error(data.error || 'Failed to analyze symptoms.');
    }
    return data;
  },

  async analyzeReport(params: {
    fileName: string;
    mimeType: string;
    base64Data: string;
    language?: DoctorLanguage;
  }): Promise<DoctorReportAnalysis> {
    const res = await fetch(resolveApiUrl('/api/doctor/report/analyze'), {
      method: 'POST',
      headers: await getAuthHeaders(),
      body: JSON.stringify(params),
    });
    const data = (await res.json().catch(() => ({}))) as DoctorReportAnalysis & { error?: string };
    if (!res.ok) {
      throw new Error(data.error || 'Failed to analyze health report.');
    }
    return data;
  },

  async analyzePrescription(params: {
    fileName: string;
    mimeType: string;
    base64Data: string;
    language?: DoctorLanguage;
  }): Promise<DoctorPrescriptionAnalysis> {
    const res = await fetch(resolveApiUrl('/api/doctor/prescription/analyze'), {
      method: 'POST',
      headers: await getAuthHeaders(),
      body: JSON.stringify(params),
    });
    const data = (await res.json().catch(() => ({}))) as DoctorPrescriptionAnalysis & { error?: string };
    if (!res.ok) {
      throw new Error(data.error || 'Failed to read prescription.');
    }
    return data;
  },

  async comparePrescriptions(params: {
    leftLabel?: string;
    rightLabel?: string;
    leftFile?: { fileName: string; mimeType: string; base64Data: string };
    rightFile?: { fileName: string; mimeType: string; base64Data: string };
    leftRows?: DoctorPrescriptionRow[];
    rightRows?: DoctorPrescriptionRow[];
    language?: DoctorLanguage;
  }): Promise<DoctorPrescriptionComparison> {
    const res = await fetch(resolveApiUrl('/api/doctor/prescription/compare'), {
      method: 'POST',
      headers: await getAuthHeaders(),
      body: JSON.stringify(params),
    });
    const data = (await res.json().catch(() => ({}))) as DoctorPrescriptionComparison & { error?: string };
    if (!res.ok) {
      throw new Error(data.error || 'Failed to compare prescriptions.');
    }
    return data;
  },

  async researchMedicalTopic(params: {
    query: string;
    language?: DoctorLanguage;
  }): Promise<DoctorMedicalResearchReport> {
    const res = await fetch(resolveApiUrl('/api/doctor/research'), {
      method: 'POST',
      headers: await getAuthHeaders(),
      body: JSON.stringify(params),
    });
    const data = (await res.json().catch(() => ({}))) as DoctorMedicalResearchReport & { error?: string };
    if (!res.ok) {
      throw new Error(data.error || 'Failed to complete medical research.');
    }
    return data;
  },

  async lookupMedicine(params: {
    query: string;
    labelText?: string;
    language?: DoctorLanguage;
  }): Promise<DoctorMedicineInfoExtended> {
    const res = await fetch(resolveApiUrl('/api/doctor/medicine/info'), {
      method: 'POST',
      headers: await getAuthHeaders(),
      body: JSON.stringify(params),
    });
    const data = (await res.json().catch(() => ({}))) as DoctorMedicineInfoExtended & { error?: string };
    if (!res.ok) {
      throw new Error(data.error || 'Failed to look up medicine information.');
    }
    return data;
  },

  async analyzeImage(params: {
    fileName: string;
    mimeType: string;
    base64Data: string;
    question?: string;
    language?: DoctorLanguage;
  }): Promise<DoctorImageAnalysis> {
    const res = await fetch(resolveApiUrl('/api/doctor/image/analyze'), {
      method: 'POST',
      headers: await getAuthHeaders(),
      body: JSON.stringify(params),
    });
    const data = (await res.json().catch(() => ({}))) as DoctorImageAnalysis & { error?: string };
    if (!res.ok) {
      throw new Error(data.error || 'Failed to analyze medical image.');
    }
    return data;
  },

  async listReports(): Promise<DoctorReportSummaryRecord[]> {
    const res = await fetch(resolveApiUrl('/api/doctor/reports'), {
      headers: await getAuthHeaders(),
    });
    const data = (await res.json().catch(() => ({}))) as { reports?: DoctorReportSummaryRecord[]; error?: string };
    if (!res.ok) throw new Error(data.error || 'Failed to load saved reports.');
    return Array.isArray(data.reports) ? data.reports : [];
  },

  async saveReportSummary(record: {
    id?: string;
    fileName: string;
    documentType: string;
    summary: string;
    abnormalCount?: number;
    kind?: 'lab_report' | 'prescription' | 'research';
  }): Promise<DoctorReportSummaryRecord[]> {
    const res = await fetch(resolveApiUrl('/api/doctor/reports'), {
      method: 'POST',
      headers: await getAuthHeaders(),
      body: JSON.stringify(record),
    });
    const data = (await res.json().catch(() => ({}))) as { reports?: DoctorReportSummaryRecord[]; error?: string };
    if (!res.ok) throw new Error(data.error || 'Failed to save report summary.');
    return Array.isArray(data.reports) ? data.reports : [];
  },

  async deleteReportSummary(reportId: string): Promise<DoctorReportSummaryRecord[]> {
    const res = await fetch(resolveApiUrl(`/api/doctor/reports/${encodeURIComponent(reportId)}`), {
      method: 'DELETE',
      headers: await getAuthHeaders(),
    });
    const data = (await res.json().catch(() => ({}))) as { reports?: DoctorReportSummaryRecord[]; error?: string };
    if (!res.ok) throw new Error(data.error || 'Failed to delete saved report.');
    return Array.isArray(data.reports) ? data.reports : [];
  },

  async listReminders(): Promise<DoctorReminderItem[]> {
    const res = await fetch(resolveApiUrl('/api/doctor/reminders'), {
      headers: await getAuthHeaders(),
    });
    const data = (await res.json().catch(() => ({}))) as { reminders?: DoctorReminderItem[]; error?: string };
    if (!res.ok) throw new Error(data.error || 'Failed to load medicine reminders.');
    return Array.isArray(data.reminders) ? data.reminders : [];
  },

  async saveReminder(payload: {
    medicineName: string;
    strength?: string;
    writtenInstruction?: string;
    scheduleNote?: string;
    confirmedByUser: boolean;
    uncertain: boolean;
  }): Promise<DoctorReminderItem[]> {
    const res = await fetch(resolveApiUrl('/api/doctor/reminders'), {
      method: 'POST',
      headers: await getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => ({}))) as { reminders?: DoctorReminderItem[]; error?: string };
    if (!res.ok) throw new Error(data.error || 'Failed to save medicine reminder.');
    return Array.isArray(data.reminders) ? data.reminders : [];
  },

  async deleteReminder(reminderId: string): Promise<DoctorReminderItem[]> {
    const res = await fetch(resolveApiUrl(`/api/doctor/reminders/${encodeURIComponent(reminderId)}`), {
      method: 'DELETE',
      headers: await getAuthHeaders(),
    });
    const data = (await res.json().catch(() => ({}))) as { reminders?: DoctorReminderItem[]; error?: string };
    if (!res.ok) throw new Error(data.error || 'Failed to delete medicine reminder.');
    return Array.isArray(data.reminders) ? data.reminders : [];
  },
};
