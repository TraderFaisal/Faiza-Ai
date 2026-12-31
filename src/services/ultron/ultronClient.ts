import { auth } from '../../lib/firebase.ts';
import { getDeviceHeaders } from '../deviceClient.ts';
import { resolveApiUrl } from '../../utils/nativeRuntime.ts';
import { safeParseJsonResponse, safeReadErrorPayload } from '../../utils/safeJson.ts';
import type {
  UltronConcreteProviderId,
  UltronKeyStatusEntry,
  UltronModeConfig,
  UltronProviderHealth,
  UltronProviderTestResult,
  UltronSecretProviderId,
  UltronStatusResponse,
  UltronStreamEvent,
  UltronToolAuditEntry,
  UltronToolId,
} from '../../types/ultron.ts';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in to use FAIZA Ultron Mode.');
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    ...getDeviceHeaders(user.uid),
  };
}

export const ultronClient = {
  async getStatus(): Promise<UltronStatusResponse> {
    const res = await fetch(resolveApiUrl('/api/ultron/status'), {
      headers: await getAuthHeaders(),
    });
    if (!res.ok) {
      const err = await safeReadErrorPayload(res);
      throw new Error(err?.error || 'Failed to load Ultron Mode status.');
    }
    return safeParseJsonResponse<UltronStatusResponse>(res, 'Ultron API');
  },

  async saveConfig(patch: Partial<UltronModeConfig>): Promise<UltronModeConfig> {
    const res = await fetch(resolveApiUrl('/api/ultron/config'), {
      method: 'PUT',
      headers: await getAuthHeaders(),
      body: JSON.stringify(patch),
    });
    const data = (await res.json().catch(() => ({}))) as {
      config?: UltronModeConfig;
      error?: string;
    };
    if (!res.ok || !data.config) {
      throw new Error(data.error || 'Failed to save Ultron settings.');
    }
    return data.config;
  },

  async saveProviderKey(
    provider: UltronSecretProviderId,
    apiKey: string
  ): Promise<{ keyStatuses: UltronKeyStatusEntry[]; providers: UltronProviderHealth[] }> {
    const res = await fetch(resolveApiUrl('/api/ultron/keys'), {
      method: 'PUT',
      headers: await getAuthHeaders(),
      body: JSON.stringify({ provider, apiKey }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      keyStatuses?: UltronKeyStatusEntry[];
      providers?: UltronProviderHealth[];
      error?: string;
    };
    if (!res.ok || !data.keyStatuses || !data.providers) {
      throw new Error(data.error || 'Failed to update provider key.');
    }
    return { keyStatuses: data.keyStatuses, providers: data.providers };
  },

  async testProviderConnection(params: {
    provider: UltronConcreteProviderId;
    model?: string;
    apiKey?: string;
  }): Promise<UltronProviderTestResult> {
    const res = await fetch(resolveApiUrl('/api/ultron/providers/test'), {
      method: 'POST',
      headers: await getAuthHeaders(),
      body: JSON.stringify(params),
    });
    const data = (await res.json().catch(() => ({}))) as UltronProviderTestResult & {
      error?: string;
    };
    if (!res.ok) {
      throw new Error(data.error || 'Connection test request failed.');
    }
    return data;
  },

  async getAuditLogs(limit = 25): Promise<UltronToolAuditEntry[]> {
    const res = await fetch(resolveApiUrl(`/api/ultron/audit?limit=${encodeURIComponent(String(limit))}`), {
      headers: await getAuthHeaders(),
    });
    if (!res.ok) return [];
    const data = (await res.json().catch(() => ({}))) as { entries?: UltronToolAuditEntry[] };
    return data.entries || [];
  },

  async executeTool(params: {
    toolId: UltronToolId;
    input: Record<string, unknown>;
    confirmed?: boolean;
  }): Promise<{
    ok: boolean;
    requiresConfirmation?: boolean;
    blocked?: boolean;
    summary: string;
    data?: unknown;
    error?: string;
    auditEntry: UltronToolAuditEntry;
  }> {
    const res = await fetch(resolveApiUrl('/api/ultron/tools/execute'), {
      method: 'POST',
      headers: await getAuthHeaders(),
      body: JSON.stringify(params),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      requiresConfirmation?: boolean;
      blocked?: boolean;
      summary?: string;
      data?: unknown;
      error?: string;
      auditEntry?: UltronToolAuditEntry;
    };
    if (!data.auditEntry) {
      throw new Error(data.error || data.summary || 'Tool execution failed.');
    }
    return {
      ok: Boolean(data.ok),
      requiresConfirmation: data.requiresConfirmation,
      blocked: data.blocked,
      summary: data.summary || data.error || '',
      data: data.data,
      error: data.error,
      auditEntry: data.auditEntry,
    };
  },

  async streamRun(params: {
    prompt: string;
    mode?: 'auto' | 'single' | 'multi_agent';
    imageDataUrl?: string;
    conversationContext?: string;
    signal?: AbortSignal;
    onEvent: (event: UltronStreamEvent) => void;
  }): Promise<void> {
    const res = await fetch(resolveApiUrl('/api/ultron/run'), {
      method: 'POST',
      headers: await getAuthHeaders(),
      body: JSON.stringify({
        prompt: params.prompt,
        mode: params.mode || 'auto',
        imageDataUrl: params.imageDataUrl,
        conversationContext: params.conversationContext,
      }),
      signal: params.signal,
    });

    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errData.error || `Ultron request failed (${res.status}).`);
    }

    if (!res.body) {
      throw new Error('Streaming response body unavailable.');
    }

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
        const lines = block.split('\n');
        for (const line of lines) {
          if (!line.startsWith('data:')) continue;
          const jsonText = line.slice(5).trim();
          if (!jsonText) continue;
          try {
            const event = JSON.parse(jsonText) as UltronStreamEvent;
            params.onEvent(event);
          } catch {
            // ignore malformed event fragment
          }
        }
      }
    }
  },

  async cancelRun(runId: string): Promise<boolean> {
    const res = await fetch(resolveApiUrl(`/api/ultron/runs/${encodeURIComponent(runId)}/cancel`), {
      method: 'POST',
      headers: await getAuthHeaders(),
    });
    if (!res.ok) return false;
    const data = (await res.json().catch(() => ({}))) as { cancelled?: boolean };
    return Boolean(data.cancelled);
  },

  async confirmTool(runId: string, confirmationId: string, approved: boolean): Promise<boolean> {
    const res = await fetch(resolveApiUrl(`/api/ultron/runs/${encodeURIComponent(runId)}/confirm`), {
      method: 'POST',
      headers: await getAuthHeaders(),
      body: JSON.stringify({ confirmationId, approved }),
    });
    if (!res.ok) return false;
    const data = (await res.json().catch(() => ({}))) as { resolved?: boolean };
    return Boolean(data.resolved);
  },
};
