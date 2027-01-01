import { auth } from '../../lib/firebase.ts';
import { getDeviceHeaders } from '../deviceClient.ts';
import { resolveApiUrl } from '../../utils/nativeRuntime.ts';
import { extractHttpErrorDetail, fetchWithRetry, safeParseJsonResponse } from '../../utils/safeJson.ts';
import type {
  SkydiveBootstrapResponse,
  SkydiveMode,
  SkydivePairingSessionPublic,
  SkydiveSettings,
  SkydiveTask,
} from '../../types/skydive.ts';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in to use FAIZA SKYDIVE MODE.');
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    ...getDeviceHeaders(user.uid),
  };
}

async function reqJson<T>(path: string, init: RequestInit = {}, context = 'Skydive API'): Promise<T> {
  const headers = await getAuthHeaders();
  const res = await fetchWithRetry(resolveApiUrl(path), {
    ...init,
    headers: { ...headers, ...(init.headers as Record<string, string> | undefined) },
  });
  if (!res.ok) {
    const detail = await extractHttpErrorDetail(res, context);
    throw new Error(detail.message);
  }
  return safeParseJsonResponse<T>(res, context);
}

export async function getSkydiveWsUrl(): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in first.');
  const token = await user.getIdToken();
  const baseHttp = resolveApiUrl('/ws/skydive');
  let url: URL;
  if (baseHttp.startsWith('http://') || baseHttp.startsWith('https://')) {
    url = new URL(baseHttp);
  } else {
    url = new URL(baseHttp, window.location.origin);
  }
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.searchParams.set('role', 'ui');
  url.searchParams.set('token', token);
  return url.toString();
}

export const skydiveClient = {
  bootstrap: (): Promise<SkydiveBootstrapResponse> =>
    reqJson<SkydiveBootstrapResponse>('/api/skydive/bootstrap', {}, 'Skydive Bootstrap'),

  async saveSettings(patch: Partial<SkydiveSettings>): Promise<SkydiveSettings> {
    const data = await reqJson<{ settings?: SkydiveSettings }>(
      '/api/skydive/settings',
      { method: 'PUT', body: JSON.stringify(patch) },
      'Skydive Settings'
    );
    if (!data.settings) throw new Error('Could not save settings.');
    return data.settings;
  },

  async startPairing(): Promise<SkydivePairingSessionPublic> {
    const data = await reqJson<{ pairing?: SkydivePairingSessionPublic }>(
      '/api/skydive/pair/start',
      { method: 'POST' },
      'Skydive Pairing'
    );
    if (!data.pairing) throw new Error('Could not generate pairing code.');
    return data.pairing;
  },

  async revokeCompanion(companionId: string): Promise<void> {
    await reqJson(
      `/api/skydive/companions/${encodeURIComponent(companionId)}`,
      { method: 'DELETE' },
      'Skydive Revoke Companion'
    );
  },

  async runTask(params: {
    prompt: string;
    mode?: SkydiveMode;
    boundAppName?: string;
  }): Promise<SkydiveTask> {
    const data = await reqJson<{ task?: SkydiveTask }>(
      '/api/skydive/tasks',
      { method: 'POST', body: JSON.stringify(params) },
      'Skydive Task'
    );
    if (!data.task) throw new Error('Could not start Skydive task.');
    return data.task;
  },

  async controlTask(
    taskId: string,
    action: 'pause' | 'resume' | 'stop' | 'emergency_stop'
  ): Promise<SkydiveTask | null> {
    const data = await reqJson<{ task?: SkydiveTask | null }>(
      `/api/skydive/tasks/${encodeURIComponent(taskId)}/control`,
      { method: 'POST', body: JSON.stringify({ action }) },
      'Skydive Task Control'
    );
    return data.task ?? null;
  },

  async emergencyStop(): Promise<void> {
    await reqJson('/api/skydive/emergency-stop', { method: 'POST' }, 'Skydive Emergency Stop');
  },

  async confirmAction(taskId: string, approved: boolean): Promise<void> {
    await reqJson(
      `/api/skydive/tasks/${encodeURIComponent(taskId)}/confirm`,
      { method: 'POST', body: JSON.stringify({ approved }) },
      'Skydive Confirmation'
    );
  },

  async clearAuditLogs(): Promise<void> {
    await reqJson('/api/skydive/audit', { method: 'DELETE' }, 'Skydive Clear Audit');
  },
};
