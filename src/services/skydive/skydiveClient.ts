import { auth } from '../../lib/firebase.ts';
import { getDeviceHeaders } from '../deviceClient.ts';
import { resolveApiUrl } from '../../utils/nativeRuntime.ts';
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
  async bootstrap(): Promise<SkydiveBootstrapResponse> {
    const res = await fetch(resolveApiUrl('/api/skydive/bootstrap'), {
      headers: await getAuthHeaders(),
    });
    const data = (await res.json().catch(() => ({}))) as SkydiveBootstrapResponse & { error?: string };
    if (!res.ok) throw new Error(data.error || 'Could not load Skydive status.');
    return data;
  },

  async saveSettings(patch: Partial<SkydiveSettings>): Promise<SkydiveSettings> {
    const res = await fetch(resolveApiUrl('/api/skydive/settings'), {
      method: 'PUT',
      headers: await getAuthHeaders(),
      body: JSON.stringify(patch),
    });
    const data = (await res.json().catch(() => ({}))) as { settings?: SkydiveSettings; error?: string };
    if (!res.ok || !data.settings) throw new Error(data.error || 'Could not save settings.');
    return data.settings;
  },

  async startPairing(): Promise<SkydivePairingSessionPublic> {
    const res = await fetch(resolveApiUrl('/api/skydive/pair/start'), {
      method: 'POST',
      headers: await getAuthHeaders(),
    });
    const data = (await res.json().catch(() => ({}))) as {
      pairing?: SkydivePairingSessionPublic;
      error?: string;
    };
    if (!res.ok || !data.pairing) throw new Error(data.error || 'Could not generate pairing code.');
    return data.pairing;
  },

  async revokeCompanion(companionId: string): Promise<void> {
    const res = await fetch(resolveApiUrl(`/api/skydive/companions/${encodeURIComponent(companionId)}`), {
      method: 'DELETE',
      headers: await getAuthHeaders(),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(data.error || 'Could not revoke companion.');
    }
  },

  async runTask(params: {
    prompt: string;
    mode?: SkydiveMode;
    boundAppName?: string;
  }): Promise<SkydiveTask> {
    const res = await fetch(resolveApiUrl('/api/skydive/tasks'), {
      method: 'POST',
      headers: await getAuthHeaders(),
      body: JSON.stringify(params),
    });
    const data = (await res.json().catch(() => ({}))) as { task?: SkydiveTask; error?: string };
    if (!res.ok || !data.task) throw new Error(data.error || 'Could not start Skydive task.');
    return data.task;
  },

  async controlTask(
    taskId: string,
    action: 'pause' | 'resume' | 'stop' | 'emergency_stop'
  ): Promise<SkydiveTask | null> {
    const res = await fetch(
      resolveApiUrl(`/api/skydive/tasks/${encodeURIComponent(taskId)}/control`),
      {
        method: 'POST',
        headers: await getAuthHeaders(),
        body: JSON.stringify({ action }),
      }
    );
    const data = (await res.json().catch(() => ({}))) as { task?: SkydiveTask | null; error?: string };
    if (!res.ok) throw new Error(data.error || 'Could not send control signal.');
    return data.task ?? null;
  },

  async emergencyStop(): Promise<void> {
    const res = await fetch(resolveApiUrl('/api/skydive/emergency-stop'), {
      method: 'POST',
      headers: await getAuthHeaders(),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(data.error || 'Emergency stop failed.');
    }
  },

  async confirmAction(taskId: string, approved: boolean): Promise<void> {
    const res = await fetch(
      resolveApiUrl(`/api/skydive/tasks/${encodeURIComponent(taskId)}/confirm`),
      {
        method: 'POST',
        headers: await getAuthHeaders(),
        body: JSON.stringify({ approved }),
      }
    );
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(data.error || 'Could not send confirmation decision.');
    }
  },

  async clearAuditLogs(): Promise<void> {
    const res = await fetch(resolveApiUrl('/api/skydive/audit'), {
      method: 'DELETE',
      headers: await getAuthHeaders(),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(data.error || 'Could not clear audit logs.');
    }
  },
};
