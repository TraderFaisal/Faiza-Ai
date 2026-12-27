import { auth } from '../../lib/firebase.ts';
import { getDeviceHeaders } from '../deviceClient.ts';
import { resolveApiUrl } from '../../utils/nativeRuntime.ts';
import type {
  AgenticBudgetConfig,
  AgenticStatusResponse,
  AgenticStreamEvent,
  AgenticTaskRecord,
  AgenticToolMeta,
} from '../../types/agentic.ts';

async function getAuthHeaders(includeJson = true): Promise<HeadersInit> {
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : '';
  const deviceHeaders = getDeviceHeaders();
  const headers: Record<string, string> = {
    ...deviceHeaders,
  };
  if (includeJson) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const hasBody = Boolean(init?.body);
  const authHeaders = await getAuthHeaders(hasBody);
  const res = await fetch(resolveApiUrl(path), {
    ...init,
    headers: {
      ...authHeaders,
      ...(init?.headers || {}),
    },
  });
  const text = await res.text();
  let payload: unknown = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = null;
  }
  if (!res.ok) {
    const errMsg =
      payload && typeof payload === 'object' && 'error' in payload && typeof (payload as { error?: unknown }).error === 'string'
        ? (payload as { error: string }).error
        : `Request failed (HTTP ${res.status})`;
    throw new Error(errMsg);
  }
  return payload as T;
}

export interface DeepSeekConnectivityResult {
  ok: boolean;
  provider?: string;
  model?: string;
  latencyMs?: number;
  message?: string;
  error?: string;
}

export const agenticClient = {
  getStatus(): Promise<AgenticStatusResponse> {
    return requestJson<AgenticStatusResponse>('/api/agentic/status');
  },

  listTools(): Promise<{ tools: AgenticToolMeta[] }> {
    return requestJson<{ tools: AgenticToolMeta[] }>('/api/agentic/tools');
  },

  testDeepSeek(): Promise<DeepSeekConnectivityResult> {
    return requestJson<DeepSeekConnectivityResult>('/api/agentic/test-deepseek', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  listTasks(limit = 25): Promise<{ tasks: AgenticTaskRecord[] }> {
    return requestJson<{ tasks: AgenticTaskRecord[] }>(`/api/agentic/tasks?limit=${encodeURIComponent(String(limit))}`);
  },

  getTask(taskId: string): Promise<{ task: AgenticTaskRecord }> {
    return requestJson<{ task: AgenticTaskRecord }>(`/api/agentic/tasks/${encodeURIComponent(taskId)}`);
  },

  createTask(params: {
    objective: string;
    budget?: Partial<AgenticBudgetConfig>;
    autoStart?: boolean;
  }): Promise<{ task: AgenticTaskRecord; started: boolean }> {
    return requestJson<{ task: AgenticTaskRecord; started: boolean }>('/api/agentic/tasks', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  startTask(taskId: string): Promise<{ task: AgenticTaskRecord; started: boolean }> {
    return requestJson<{ task: AgenticTaskRecord; started: boolean }>(
      `/api/agentic/tasks/${encodeURIComponent(taskId)}/start`,
      { method: 'POST', body: JSON.stringify({}) }
    );
  },

  pauseTask(taskId: string): Promise<{ task: AgenticTaskRecord }> {
    return requestJson<{ task: AgenticTaskRecord }>(
      `/api/agentic/tasks/${encodeURIComponent(taskId)}/pause`,
      { method: 'POST', body: JSON.stringify({}) }
    );
  },

  resumeTask(taskId: string): Promise<{ task: AgenticTaskRecord; resumed: boolean }> {
    return requestJson<{ task: AgenticTaskRecord; resumed: boolean }>(
      `/api/agentic/tasks/${encodeURIComponent(taskId)}/resume`,
      { method: 'POST', body: JSON.stringify({}) }
    );
  },

  stopTask(taskId: string): Promise<{ task: AgenticTaskRecord }> {
    return requestJson<{ task: AgenticTaskRecord }>(
      `/api/agentic/tasks/${encodeURIComponent(taskId)}/stop`,
      { method: 'POST', body: JSON.stringify({}) }
    );
  },

  approveStep(taskId: string, stepId: string): Promise<{ task: AgenticTaskRecord }> {
    return requestJson<{ task: AgenticTaskRecord }>(
      `/api/agentic/tasks/${encodeURIComponent(taskId)}/steps/${encodeURIComponent(stepId)}/approve`,
      { method: 'POST', body: JSON.stringify({}) }
    );
  },

  rejectStep(taskId: string, stepId: string): Promise<{ task: AgenticTaskRecord }> {
    return requestJson<{ task: AgenticTaskRecord }>(
      `/api/agentic/tasks/${encodeURIComponent(taskId)}/steps/${encodeURIComponent(stepId)}/reject`,
      { method: 'POST', body: JSON.stringify({}) }
    );
  },

  deleteTask(taskId: string): Promise<{ deleted: boolean; id: string }> {
    return requestJson<{ deleted: boolean; id: string }>(
      `/api/agentic/tasks/${encodeURIComponent(taskId)}`,
      { method: 'DELETE' }
    );
  },

  /**
   * Subscribe to SSE task updates using fetch() + ReadableStream so the
   * Firebase ID token stays inside the Authorization header (never in URL query strings).
   */
  subscribeTaskStream(
    taskId: string,
    onEvent: (event: AgenticStreamEvent) => void,
    onError?: (err: Error) => void
  ): () => void {
    const controller = new AbortController();
    let closed = false;

    const connect = async () => {
      try {
        const headers = await getAuthHeaders(false);
        const res = await fetch(
          resolveApiUrl(`/api/agentic/tasks/${encodeURIComponent(taskId)}/stream`),
          {
            method: 'GET',
            headers: {
              ...headers,
              Accept: 'text/event-stream',
            },
            signal: controller.signal,
          }
        );

        if (!res.ok || !res.body) {
          throw new Error(`Stream unavailable (HTTP ${res.status})`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (!closed) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const chunks = buffer.split('\n\n');
          buffer = chunks.pop() || '';

          for (const chunk of chunks) {
            const lines = chunk.split('\n');
            for (const line of lines) {
              if (!line.startsWith('data:')) continue;
              const raw = line.slice(5).trim();
              if (!raw) continue;
              try {
                const parsed = JSON.parse(raw) as AgenticStreamEvent;
                onEvent(parsed);
              } catch {
                // ignore malformed SSE chunk
              }
            }
          }
        }
      } catch (err) {
        if (closed || (err instanceof DOMException && err.name === 'AbortError')) return;
        onError?.(err instanceof Error ? err : new Error('Event stream disconnected.'));
      }
    };

    void connect();

    return () => {
      closed = true;
      controller.abort();
    };
  },
};
