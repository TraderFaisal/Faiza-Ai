import { auth } from '../../lib/firebase.ts';
import { getDeviceHeaders } from '../deviceClient.ts';
import { resolveApiUrl } from '../../utils/nativeRuntime.ts';
import { safeParseJsonResponse, safeReadErrorPayload } from '../../utils/safeJson.ts';
import type {
  AutoEditPlan,
  AutoEditorAnalysis,
  AutoEditorAspectRatio,
  AutoEditorAssetKind,
  AutoEditorAssetRecord,
  AutoEditorCapabilities,
  AutoEditorEditPlanRecord,
  AutoEditorMediaProbe,
  AutoEditorPlatform,
  AutoEditorProjectDetail,
  AutoEditorProjectSummary,
  AutoEditorRenderJobRecord,
  AutoEditorSilenceRange,
  AutoEditorTranscriptSegment,
  AutoEditorWsEvent,
} from '../../types/autoEditor.ts';

async function getHeaders(contentType?: string): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in to use FAIZA Auto Editor 2.0.');
  const token = await user.getIdToken();
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    ...getDeviceHeaders(user.uid),
  };
  if (contentType) headers['Content-Type'] = contentType;
  return headers;
}

async function readOrThrow<T>(res: Response, label: string): Promise<T> {
  if (!res.ok) {
    const err = await safeReadErrorPayload(res);
    throw new Error(err?.error || `${label} failed (${res.status})`);
  }
  return safeParseJsonResponse<T>(res, label);
}

export function resolveAutoEditorUrl(apiPath: string): string {
  return resolveApiUrl(apiPath);
}

export async function fetchAutoEditorCapabilities(): Promise<AutoEditorCapabilities> {
  const res = await fetch(resolveApiUrl('/api/auto-editor/capabilities'), {
    headers: await getHeaders(),
  });
  return readOrThrow<AutoEditorCapabilities>(res, 'Auto Editor Capabilities');
}

export async function listAutoEditorProjects(): Promise<AutoEditorProjectSummary[]> {
  const res = await fetch(resolveApiUrl('/api/auto-editor/projects'), {
    headers: await getHeaders(),
  });
  const data = await readOrThrow<{ projects: AutoEditorProjectSummary[] }>(res, 'Auto Editor Projects');
  return data.projects || [];
}

export async function createAutoEditorProject(input: {
  title: string;
  description?: string;
  targetPlatform: AutoEditorPlatform;
  aspectRatio: AutoEditorAspectRatio;
  stylePreset: string;
  language: string;
  silenceThresholdDb: number;
  silenceMinSec: number;
}): Promise<{ id: string }> {
  const res = await fetch(resolveApiUrl('/api/auto-editor/projects'), {
    method: 'POST',
    headers: await getHeaders('application/json'),
    body: JSON.stringify(input),
  });
  const data = await readOrThrow<{ project: { id: string } }>(res, 'Create Project');
  return data.project;
}

export async function fetchAutoEditorProjectDetail(projectId: string): Promise<AutoEditorProjectDetail> {
  const res = await fetch(resolveApiUrl(`/api/auto-editor/projects/${projectId}`), {
    headers: await getHeaders(),
  });
  const data = await readOrThrow<{ project: AutoEditorProjectDetail }>(res, 'Project Detail');
  return data.project;
}

export async function updateAutoEditorProject(
  projectId: string,
  patch: Partial<{
    title: string;
    description: string;
    targetPlatform: AutoEditorPlatform;
    aspectRatio: AutoEditorAspectRatio;
    stylePreset: string;
    language: string;
    silenceThresholdDb: number;
    silenceMinSec: number;
    activePlanId: string;
  }>
): Promise<void> {
  const res = await fetch(resolveApiUrl(`/api/auto-editor/projects/${projectId}`), {
    method: 'PATCH',
    headers: await getHeaders('application/json'),
    body: JSON.stringify(patch),
  });
  await readOrThrow<{ ok: boolean }>(res, 'Update Project');
}

export async function deleteAutoEditorProject(projectId: string): Promise<void> {
  const res = await fetch(resolveApiUrl(`/api/auto-editor/projects/${projectId}`), {
    method: 'DELETE',
    headers: await getHeaders(),
  });
  await readOrThrow<{ ok: boolean }>(res, 'Delete Project');
}

/**
 * Real chunked resumable upload (8 MB slices via File.slice).
 * Never loads the entire video into browser memory.
 * Supports AbortSignal cancellation and retries each failed chunk up to 3 times.
 */
export async function uploadAutoEditorFileChunked(params: {
  projectId: string;
  file: File;
  kind?: AutoEditorAssetKind;
  chunkSizeBytes?: number;
  signal?: AbortSignal;
  onProgress?: (info: { uploadedBytes: number; totalBytes: number; pct: number; chunkIndex: number; totalChunks: number }) => void;
}): Promise<{ asset: AutoEditorAssetRecord; probe: AutoEditorMediaProbe | null }> {
  const kind = params.kind || 'source_video';
  const chunkSize = Math.max(1024 * 1024, Math.min(8 * 1024 * 1024, params.chunkSizeBytes || 8 * 1024 * 1024));
  const totalBytes = params.file.size;
  const totalChunks = Math.max(1, Math.ceil(totalBytes / chunkSize));

  const initRes = await fetch(resolveApiUrl(`/api/auto-editor/projects/${params.projectId}/uploads/init`), {
    method: 'POST',
    headers: await getHeaders('application/json'),
    body: JSON.stringify({
      kind,
      filename: params.file.name,
      totalSizeBytes: totalBytes,
      totalChunks,
    }),
    signal: params.signal,
  });
  const initData = await readOrThrow<{ uploadId: string; chunkSizeBytes: number; totalChunks: number }>(
    initRes,
    'Upload Init'
  );
  const uploadId = initData.uploadId;

  let uploadedBytes = 0;
  try {
    for (let i = 0; i < totalChunks; i += 1) {
      if (params.signal?.aborted) throw new Error('Upload cancelled.');
      const start = i * chunkSize;
      const end = Math.min(totalBytes, start + chunkSize);
      const blob = params.file.slice(start, end);

      let lastErr: unknown = null;
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        try {
          const headers = await getHeaders('application/octet-stream');
          const chunkRes = await fetch(
            resolveApiUrl(`/api/auto-editor/uploads/${uploadId}/chunk/${i}`),
            {
              method: 'PUT',
              headers,
              body: blob,
              signal: params.signal,
            }
          );
          await readOrThrow(chunkRes, `Upload Chunk ${i + 1}`);
          lastErr = null;
          break;
        } catch (err) {
          lastErr = err;
          if (params.signal?.aborted) throw err;
          if (attempt < 3) {
            await new Promise((r) => setTimeout(r, attempt * 600));
          }
        }
      }
      if (lastErr) throw lastErr;

      uploadedBytes += end - start;
      params.onProgress?.({
        uploadedBytes,
        totalBytes,
        pct: Math.min(99, Math.round((uploadedBytes / totalBytes) * 99)),
        chunkIndex: i + 1,
        totalChunks,
      });
    }

    const completeRes = await fetch(resolveApiUrl(`/api/auto-editor/uploads/${uploadId}/complete`), {
      method: 'POST',
      headers: await getHeaders('application/json'),
      signal: params.signal,
    });
    const completed = await readOrThrow<{ asset: AutoEditorAssetRecord; probe: AutoEditorMediaProbe | null }>(
      completeRes,
      'Upload Complete'
    );
    params.onProgress?.({
      uploadedBytes: totalBytes,
      totalBytes,
      pct: 100,
      chunkIndex: totalChunks,
      totalChunks,
    });
    return completed;
  } catch (err) {
    // Clean up aborted/failed upload session on backend
    void fetch(resolveApiUrl(`/api/auto-editor/uploads/${uploadId}`), {
      method: 'DELETE',
      headers: await getHeaders().catch(() => ({})),
    }).catch(() => {});
    throw err;
  }
}

export async function uploadAutoEditorSmallAsset(
  projectId: string,
  file: File,
  kind: AutoEditorAssetKind
): Promise<AutoEditorAssetRecord> {
  const form = new FormData();
  form.append('kind', kind);
  form.append('file', file);
  const res = await fetch(resolveApiUrl(`/api/auto-editor/projects/${projectId}/assets`), {
    method: 'POST',
    headers: await getHeaders(),
    body: form,
  });
  const data = await readOrThrow<{ asset: AutoEditorAssetRecord }>(res, 'Asset Upload');
  return data.asset;
}

export async function startAutoEditorAnalysis(projectId: string): Promise<{ jobId: string }> {
  const res = await fetch(resolveApiUrl(`/api/auto-editor/projects/${projectId}/analyze`), {
    method: 'POST',
    headers: await getHeaders('application/json'),
  });
  return readOrThrow<{ jobId: string }>(res, 'Start Analysis');
}

export async function updateAutoEditorTranscript(
  projectId: string,
  segments: AutoEditorTranscriptSegment[]
): Promise<AutoEditorAnalysis['transcript']> {
  const res = await fetch(resolveApiUrl(`/api/auto-editor/projects/${projectId}/analysis/transcript`), {
    method: 'PATCH',
    headers: await getHeaders('application/json'),
    body: JSON.stringify({ segments }),
  });
  const data = await readOrThrow<{ transcript: AutoEditorAnalysis['transcript'] }>(res, 'Update Transcript');
  return data.transcript;
}

export async function updateAutoEditorSilences(
  projectId: string,
  payload:
    | { silenceRanges: AutoEditorSilenceRange[] }
    | { redetect: true; silenceThresholdDb: number; silenceMinSec: number }
): Promise<AutoEditorSilenceRange[]> {
  const res = await fetch(resolveApiUrl(`/api/auto-editor/projects/${projectId}/analysis/silences`), {
    method: 'PATCH',
    headers: await getHeaders('application/json'),
    body: JSON.stringify(payload),
  });
  const data = await readOrThrow<{ silenceRanges: AutoEditorSilenceRange[] }>(res, 'Update Silences');
  return data.silenceRanges;
}

export async function regenerateAutoEditorPlan(
  projectId: string,
  payload: {
    prompt?: string;
    aspectRatio?: AutoEditorAspectRatio;
    targetPlatform?: AutoEditorPlatform;
    stylePreset?: string;
  }
): Promise<{ plan: AutoEditorEditPlanRecord; correctionsApplied: string[] }> {
  const res = await fetch(resolveApiUrl(`/api/auto-editor/projects/${projectId}/generate-plan`), {
    method: 'POST',
    headers: await getHeaders('application/json'),
    body: JSON.stringify(payload),
  });
  return readOrThrow<{ plan: AutoEditorEditPlanRecord; correctionsApplied: string[] }>(res, 'Generate AI Plan');
}

export async function saveAutoEditorPlan(
  projectId: string,
  planId: string,
  plan: AutoEditPlan
): Promise<{ plan: AutoEditorEditPlanRecord; correctionsApplied: string[] }> {
  const res = await fetch(resolveApiUrl(`/api/auto-editor/projects/${projectId}/plans/${planId}`), {
    method: 'PUT',
    headers: await getHeaders('application/json'),
    body: JSON.stringify({ plan }),
  });
  return readOrThrow<{ plan: AutoEditorEditPlanRecord; correctionsApplied: string[] }>(res, 'Save Plan');
}

export async function startAutoEditorRender(
  projectId: string,
  planId: string,
  settings: {
    jobType: 'preview_render' | 'final_render';
    resolution?: AutoEditPlan['outputFormat']['resolution'];
    fps?: number;
    quality?: AutoEditPlan['renderSettings']['quality'];
    codec?: AutoEditPlan['outputFormat']['codec'];
    burnCaptions?: boolean;
    bgmAssetId?: string | null;
  }
): Promise<{ jobId: string }> {
  const res = await fetch(resolveApiUrl(`/api/auto-editor/projects/${projectId}/plans/${planId}/render`), {
    method: 'POST',
    headers: await getHeaders('application/json'),
    body: JSON.stringify(settings),
  });
  return readOrThrow<{ jobId: string }>(res, 'Start Render');
}

export async function fetchAutoEditorJob(jobId: string): Promise<AutoEditorRenderJobRecord> {
  const res = await fetch(resolveApiUrl(`/api/auto-editor/jobs/${jobId}`), {
    headers: await getHeaders(),
  });
  const data = await readOrThrow<{ job: AutoEditorRenderJobRecord }>(res, 'Job Status');
  return data.job;
}

export async function cancelAutoEditorJobApi(jobId: string): Promise<void> {
  const res = await fetch(resolveApiUrl(`/api/auto-editor/jobs/${jobId}/cancel`), {
    method: 'POST',
    headers: await getHeaders('application/json'),
  });
  await readOrThrow(res, 'Cancel Job');
}

export async function retryAutoEditorJobApi(jobId: string): Promise<void> {
  const res = await fetch(resolveApiUrl(`/api/auto-editor/jobs/${jobId}/retry`), {
    method: 'POST',
    headers: await getHeaders('application/json'),
  });
  await readOrThrow(res, 'Retry Job');
}

export async function exportAutoEditorToMotion(
  projectId: string,
  planId?: string
): Promise<Record<string, unknown>> {
  const res = await fetch(resolveApiUrl(`/api/auto-editor/projects/${projectId}/export-to-motion`), {
    method: 'POST',
    headers: await getHeaders('application/json'),
    body: JSON.stringify({ planId }),
  });
  const data = await readOrThrow<{ motionProject: Record<string, unknown> }>(res, 'Export to Motion Studio');
  return data.motionProject;
}

/**
 * Connects to /ws/auto-editor for live FFmpeg job stage/progress updates.
 * Returns a cleanup function. Caller may also keep a lightweight poll fallback.
 */
export async function connectAutoEditorWebSocket(params: {
  projectId: string;
  onEvent: (event: AutoEditorWsEvent) => void;
  onError?: () => void;
}): Promise<() => void> {
  const user = auth.currentUser;
  if (!user) return () => {};
  const token = await user.getIdToken();
  const base = resolveApiUrl('/ws/auto-editor');
  const wsUrl = base.startsWith('http')
    ? `${base.replace(/^http/i, 'ws')}?token=${encodeURIComponent(token)}`
    : `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws/auto-editor?token=${encodeURIComponent(token)}`;

  let ws: WebSocket | null = null;
  let closed = false;
  let pingTimer: number | undefined;

  try {
    ws = new WebSocket(wsUrl);
    ws.onopen = () => {
      if (closed || !ws) return;
      ws.send(JSON.stringify({ type: 'subscribe', projectId: params.projectId }));
      pingTimer = window.setInterval(() => {
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'ping' }));
        }
      }, 25_000);
    };
    ws.onmessage = (evt) => {
      try {
        const parsed = JSON.parse(String(evt.data)) as AutoEditorWsEvent;
        params.onEvent(parsed);
      } catch {
        // ignore malformed frame
      }
    };
    ws.onerror = () => {
      params.onError?.();
    };
  } catch {
    params.onError?.();
  }

  return () => {
    closed = true;
    if (pingTimer) window.clearInterval(pingTimer);
    try {
      ws?.close();
    } catch {
      // ignore
    }
  };
}
