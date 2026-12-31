import { auth } from '../../lib/firebase.ts';
import { getDeviceHeaders } from '../deviceClient.ts';
import { resolveApiUrl, resolveWsUrl } from '../../utils/nativeRuntime.ts';
import { safeParseJsonResponse } from '../../utils/safeJson.ts';
import type { FaizaPersonalityMode } from '../../types/faiza.ts';
import type {
  AgentRoleDefinition,
  MultiAgentBudgetConfig,
  MultiAgentDispatchMode,
  MultiAgentRunSnapshot,
  MultiAgentWsEvent,
  ProviderAvailabilityInfo,
} from '../../types/multiAgent.ts';

async function getHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in to use Multi-Agent Mode.');
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    ...getDeviceHeaders(user.uid),
  };
}

export interface AgentCatalogResponse {
  agents: Array<Omit<AgentRoleDefinition, 'systemInstruction'>>;
  providers: ProviderAvailabilityInfo[];
  defaultBudget: MultiAgentBudgetConfig;
}

export interface AgentUsageSummary {
  totalRuns: number;
  completedRuns: number;
  totalRequests: number;
  totalTokens: number;
  estimatedCostUsd: number;
  avgDurationMs: number;
}

export const multiAgentClient = {
  async getCatalog(): Promise<AgentCatalogResponse> {
    const res = await fetch(resolveApiUrl('/api/agents/catalog'), {
      headers: await getHeaders(),
    });
    if (!res.ok) throw new Error('Failed to load multi-agent catalog.');
    return safeParseJsonResponse<AgentCatalogResponse>(res, 'Multi-Agent catalog API');
  },

  async getUsage(): Promise<AgentUsageSummary> {
    const res = await fetch(resolveApiUrl('/api/agents/usage'), {
      headers: await getHeaders(),
    });
    if (!res.ok) throw new Error('Failed to load multi-agent usage.');
    const data = await safeParseJsonResponse<{ summary: AgentUsageSummary }>(res, 'Multi-Agent usage API');
    return data.summary;
  },

  async listRuns(limit = 20): Promise<MultiAgentRunSnapshot[]> {
    const res = await fetch(resolveApiUrl(`/api/agents/runs?limit=${limit}`), {
      headers: await getHeaders(),
    });
    if (!res.ok) throw new Error('Failed to load run history.');
    const data = await safeParseJsonResponse<{ runs: MultiAgentRunSnapshot[] }>(res, 'Multi-Agent runs API');
    return data.runs || [];
  },

  async getRun(runId: string): Promise<MultiAgentRunSnapshot> {
    const res = await fetch(resolveApiUrl(`/api/agents/runs/${encodeURIComponent(runId)}`), {
      headers: await getHeaders(),
    });
    if (!res.ok) throw new Error('Failed to load run details.');
    const data = await safeParseJsonResponse<{ run: MultiAgentRunSnapshot }>(res, 'Multi-Agent run API');
    return data.run;
  },

  async startRun(params: {
    prompt: string;
    dispatchMode: MultiAgentDispatchMode;
    activePersonality: FaizaPersonalityMode;
    budget?: Partial<MultiAgentBudgetConfig>;
  }): Promise<MultiAgentRunSnapshot> {
    const res = await fetch(resolveApiUrl('/api/agents/runs'), {
      method: 'POST',
      headers: await getHeaders(),
      body: JSON.stringify(params),
    });
    const data = (await res.json().catch(() => ({}))) as {
      run?: MultiAgentRunSnapshot;
      error?: string;
    };
    if (!res.ok || !data.run) {
      throw new Error(data.error || 'Failed to launch multi-agent task.');
    }
    return data.run;
  },

  async cancelRun(runId: string): Promise<void> {
    const res = await fetch(
      resolveApiUrl(`/api/agents/runs/${encodeURIComponent(runId)}/cancel`),
      {
        method: 'POST',
        headers: await getHeaders(),
      }
    );
    if (!res.ok) throw new Error('Failed to cancel task.');
  },

  async resolveConfirmation(runId: string, taskId: string, approved: boolean): Promise<void> {
    const res = await fetch(
      resolveApiUrl(`/api/agents/runs/${encodeURIComponent(runId)}/confirm`),
      {
        method: 'POST',
        headers: await getHeaders(),
        body: JSON.stringify({ taskId, approved }),
      }
    );
    if (!res.ok) throw new Error('Failed to send confirmation response.');
  },

  async retryTask(runId: string, taskId: string): Promise<MultiAgentRunSnapshot> {
    const res = await fetch(
      resolveApiUrl(
        `/api/agents/runs/${encodeURIComponent(runId)}/tasks/${encodeURIComponent(taskId)}/retry`
      ),
      {
        method: 'POST',
        headers: await getHeaders(),
      }
    );
    const data = (await res.json().catch(() => ({}))) as {
      run?: MultiAgentRunSnapshot;
      error?: string;
    };
    if (!res.ok || !data.run) {
      throw new Error(data.error || 'Failed to retry task.');
    }
    return data.run;
  },

  async connectLiveStream(params: {
    onEvent: (event: MultiAgentWsEvent) => void;
    onStatus?: (connected: boolean) => void;
  }): Promise<{ close: () => void }> {
    const user = auth.currentUser;
    if (!user) return { close: () => {} };

    let closed = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const openSocket = async () => {
      if (closed) return;
      try {
        const token = await user.getIdToken();
        const url = resolveWsUrl(`/ws/multi-agent?token=${encodeURIComponent(token)}`);
        ws = new WebSocket(url);

        ws.onopen = () => {
          params.onStatus?.(true);
        };
        ws.onmessage = (evt) => {
          try {
            const parsed = JSON.parse(String(evt.data)) as MultiAgentWsEvent;
            params.onEvent(parsed);
          } catch {
            // ignore malformed event frames
          }
        };
        ws.onclose = () => {
          params.onStatus?.(false);
          if (!closed) {
            reconnectTimer = setTimeout(() => {
              void openSocket();
            }, 2500);
          }
        };
        ws.onerror = () => {
          params.onStatus?.(false);
        };
      } catch {
        params.onStatus?.(false);
      }
    };

    void openSocket();

    return {
      close: () => {
        closed = true;
        if (reconnectTimer) clearTimeout(reconnectTimer);
        ws?.close();
      },
    };
  },
};
