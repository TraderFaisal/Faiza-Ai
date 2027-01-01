import { auth } from '../lib/firebase.ts';
import { getDeviceHeaders } from './deviceClient.ts';
import { isCapacitorNative, resolveApiUrl } from '../utils/nativeRuntime.ts';
import { extractHttpErrorDetail, fetchWithRetry, safeParseJsonResponse } from '../utils/safeJson.ts';
import type {
  VoiceStudioAspectRatio,
  VoiceStudioAudioProcessingOptions,
  VoiceStudioAudioProcessingReport,
  VoiceStudioCaptionStyle,
  VoiceStudioExportFormat,
  VoiceStudioExportRecord,
  VoiceStudioHighlight,
  VoiceStudioPodcastTools,
  VoiceStudioProject,
  VoiceStudioProjectDetail,
  VoiceStudioProviderInfo,
  VoiceStudioSegment,
  VoiceStudioSpeaker,
  VoiceStudioTranscribeOptions,
  VoiceStudioTranslatedSegment,
  VoiceStudioTranslation,
  VoiceStudioTranslationStyle,
  VoiceStudioVideoQuality,
  VoiceStudioVideoResolution,
} from '../types/voiceStudio.ts';

async function getBearerHeaders(isJson = true): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in to use FAIZA Voice Studio.');
  const token = await user.getIdToken();
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    ...getDeviceHeaders(user.uid),
  };
  if (isJson) headers['Content-Type'] = 'application/json';
  return headers;
}

async function parseApiResponse<T>(res: Response, context = 'Voice Studio API'): Promise<T> {
  if (!res.ok) {
    const detail = await extractHttpErrorDetail(res, context);
    throw new Error(detail.message);
  }
  return safeParseJsonResponse<T>(res, context);
}

export async function fetchVoiceStudioProviders(): Promise<{
  providers: VoiceStudioProviderInfo[];
  bengaliFontAvailable: boolean;
  maxFileBytes: number;
}> {
  const headers = await getBearerHeaders(false);
  const res = await fetchWithRetry(resolveApiUrl('/api/voice-studio/providers'), { headers });
  return parseApiResponse(res, 'Voice Studio Providers');
}

export async function listVoiceStudioProjects(): Promise<VoiceStudioProject[]> {
  const headers = await getBearerHeaders(false);
  const res = await fetchWithRetry(resolveApiUrl('/api/voice-studio/projects'), { headers });
  const data = await parseApiResponse<{ projects: VoiceStudioProject[] }>(res, 'Voice Studio Projects');
  return data.projects;
}

export async function uploadVoiceStudioMedia(params: {
  file: File;
  title?: string;
  language?: string;
  provider?: string;
  retentionHours?: number;
  onProgress?: (pct: number) => void;
}): Promise<{ project: VoiceStudioProjectDetail; streamUrl: string | null }> {
  const headers = await getBearerHeaders(false);
  const form = new FormData();
  form.append('media', params.file);
  if (params.title) form.append('title', params.title);
  if (params.language) form.append('language', params.language);
  if (params.provider) form.append('provider', params.provider);
  if (params.retentionHours) form.append('retentionHours', String(params.retentionHours));

  // XMLHttpRequest gives real upload progress events (unlike fetch)
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', resolveApiUrl('/api/voice-studio/projects/upload'));
    Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && params.onProgress) {
        params.onProgress(Math.round((ev.loaded / ev.total) * 100));
      }
    };

    xhr.onload = () => {
      try {
        const json = JSON.parse(xhr.responseText || '{}') as {
          project?: VoiceStudioProjectDetail;
          streamUrl?: string | null;
          error?: string;
        };
        if (xhr.status >= 200 && xhr.status < 300 && json.project) {
          resolve({
            project: json.project,
            streamUrl: json.streamUrl ? resolveApiUrl(json.streamUrl) : null,
          });
        } else {
          reject(new Error(json?.error || `Upload failed (${xhr.status})`));
        }
      } catch {
        reject(new Error(`Upload failed (${xhr.status})`));
      }
    };
    xhr.onabort = () => reject(new Error('Upload cancelled.'));
    xhr.onerror = () => reject(new Error('Network error during file upload.'));
    xhr.send(form);
  });
}

export async function getVoiceStudioProject(projectId: string): Promise<{
  project: VoiceStudioProjectDetail;
  streamUrl: string | null;
  jobRunning: boolean;
}> {
  const headers = await getBearerHeaders(false);
  const res = await fetchWithRetry(resolveApiUrl(`/api/voice-studio/projects/${encodeURIComponent(projectId)}`), {
    headers,
  });
  const data = await parseApiResponse<{
    project: VoiceStudioProjectDetail;
    streamUrl: string | null;
    jobRunning: boolean;
  }>(res);
  return {
    ...data,
    streamUrl: data.streamUrl ? resolveApiUrl(data.streamUrl) : null,
  };
}

export async function startVoiceStudioTranscription(
  projectId: string,
  options: VoiceStudioTranscribeOptions
): Promise<void> {
  const headers = await getBearerHeaders(true);
  const res = await fetch(
    resolveApiUrl(`/api/voice-studio/projects/${encodeURIComponent(projectId)}/transcribe`),
    {
      method: 'POST',
      headers,
      body: JSON.stringify(options),
    }
  );
  await parseApiResponse(res);
}

export async function cancelVoiceStudioTranscription(projectId: string): Promise<void> {
  const headers = await getBearerHeaders(true);
  const res = await fetch(
    resolveApiUrl(`/api/voice-studio/projects/${encodeURIComponent(projectId)}/cancel`),
    { method: 'POST', headers }
  );
  await parseApiResponse(res);
}

export async function saveTranscriptSegments(
  projectId: string,
  updates: Array<{ id: string; text?: string; speakerKey?: string; startSec?: number; endSec?: number }>
): Promise<VoiceStudioSegment[]> {
  const headers = await getBearerHeaders(true);
  const res = await fetch(
    resolveApiUrl(`/api/voice-studio/projects/${encodeURIComponent(projectId)}/segments`),
    {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ updates }),
    }
  );
  const data = await parseApiResponse<{ segments: VoiceStudioSegment[] }>(res);
  return data.segments;
}

export async function restoreOriginalProjectTranscript(
  projectId: string
): Promise<VoiceStudioSegment[]> {
  const headers = await getBearerHeaders(true);
  const res = await fetch(
    resolveApiUrl(`/api/voice-studio/projects/${encodeURIComponent(projectId)}/restore`),
    { method: 'POST', headers }
  );
  const data = await parseApiResponse<{ segments: VoiceStudioSegment[] }>(res);
  return data.segments;
}

export async function saveProjectSpeakers(
  projectId: string,
  speakers: Array<{ labelKey: string; displayName: string; color?: string }>
): Promise<VoiceStudioSpeaker[]> {
  const headers = await getBearerHeaders(true);
  const res = await fetch(
    resolveApiUrl(`/api/voice-studio/projects/${encodeURIComponent(projectId)}/speakers`),
    {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ speakers }),
    }
  );
  const data = await parseApiResponse<{ speakers: VoiceStudioSpeaker[] }>(res);
  return data.speakers;
}

export async function renameVoiceStudioProjectById(
  projectId: string,
  title: string
): Promise<{ title: string }> {
  const headers = await getBearerHeaders(true);
  const res = await fetch(
    resolveApiUrl(`/api/voice-studio/projects/${encodeURIComponent(projectId)}`),
    {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ title }),
    }
  );
  return parseApiResponse(res);
}

export async function duplicateVoiceStudioProjectById(
  projectId: string
): Promise<VoiceStudioProjectDetail> {
  const headers = await getBearerHeaders(true);
  const res = await fetch(
    resolveApiUrl(`/api/voice-studio/projects/${encodeURIComponent(projectId)}/duplicate`),
    { method: 'POST', headers }
  );
  const data = await parseApiResponse<{ project: VoiceStudioProjectDetail }>(res);
  return data.project;
}

export async function resumeVoiceStudioTranscription(projectId: string): Promise<void> {
  const headers = await getBearerHeaders(true);
  const res = await fetch(
    resolveApiUrl(`/api/voice-studio/projects/${encodeURIComponent(projectId)}/resume`),
    { method: 'POST', headers }
  );
  await parseApiResponse(res);
}

export async function generateAiCorrectedTranscript(
  projectId: string,
  applyToEditable = false
): Promise<{ segments: VoiceStudioSegment[]; providerUsed: string }> {
  const headers = await getBearerHeaders(true);
  const res = await fetch(
    resolveApiUrl(`/api/voice-studio/projects/${encodeURIComponent(projectId)}/correct`),
    {
      method: 'POST',
      headers,
      body: JSON.stringify({ applyToEditable }),
    }
  );
  return parseApiResponse(res);
}

export async function splitTranscriptSegment(
  projectId: string,
  segmentId: string,
  splitWordIndex?: number
): Promise<VoiceStudioSegment[]> {
  const headers = await getBearerHeaders(true);
  const res = await fetch(
    resolveApiUrl(`/api/voice-studio/projects/${encodeURIComponent(projectId)}/segments/split`),
    {
      method: 'POST',
      headers,
      body: JSON.stringify({ segmentId, splitWordIndex }),
    }
  );
  const data = await parseApiResponse<{ segments: VoiceStudioSegment[] }>(res);
  return data.segments;
}

export async function mergeTranscriptSegmentWithNext(
  projectId: string,
  segmentId: string
): Promise<VoiceStudioSegment[]> {
  const headers = await getBearerHeaders(true);
  const res = await fetch(
    resolveApiUrl(`/api/voice-studio/projects/${encodeURIComponent(projectId)}/segments/merge`),
    {
      method: 'POST',
      headers,
      body: JSON.stringify({ segmentId }),
    }
  );
  const data = await parseApiResponse<{ segments: VoiceStudioSegment[] }>(res);
  return data.segments;
}

export async function translateProjectTranscript(
  projectId: string,
  targetLanguage: string,
  style: VoiceStudioTranslationStyle = 'natural'
): Promise<VoiceStudioTranslation> {
  const headers = await getBearerHeaders(true);
  const res = await fetch(
    resolveApiUrl(`/api/voice-studio/projects/${encodeURIComponent(projectId)}/translate`),
    {
      method: 'POST',
      headers,
      body: JSON.stringify({ targetLanguage, style }),
    }
  );
  const data = await parseApiResponse<{ translation: VoiceStudioTranslation }>(res);
  return data.translation;
}

export async function saveTranslationSegmentEdits(
  projectId: string,
  translationId: string,
  segments: VoiceStudioTranslatedSegment[]
): Promise<VoiceStudioTranslation> {
  const headers = await getBearerHeaders(true);
  const res = await fetch(
    resolveApiUrl(
      `/api/voice-studio/projects/${encodeURIComponent(projectId)}/translations/${encodeURIComponent(translationId)}`
    ),
    {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ segments }),
    }
  );
  const data = await parseApiResponse<{ translation: VoiceStudioTranslation }>(res);
  return data.translation;
}

export async function detectProjectHighlights(
  projectId: string
): Promise<VoiceStudioHighlight[]> {
  const headers = await getBearerHeaders(true);
  const res = await fetch(
    resolveApiUrl(`/api/voice-studio/projects/${encodeURIComponent(projectId)}/highlights`),
    { method: 'POST', headers }
  );
  const data = await parseApiResponse<{ highlights: VoiceStudioHighlight[] }>(res);
  return data.highlights;
}

export async function saveProjectHighlightsList(
  projectId: string,
  highlights: VoiceStudioHighlight[]
): Promise<VoiceStudioHighlight[]> {
  const headers = await getBearerHeaders(true);
  const res = await fetch(
    resolveApiUrl(`/api/voice-studio/projects/${encodeURIComponent(projectId)}/highlights`),
    {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ highlights }),
    }
  );
  const data = await parseApiResponse<{ highlights: VoiceStudioHighlight[] }>(res);
  return data.highlights;
}

export async function analyzeProjectAudioSilence(
  projectId: string,
  options: Partial<VoiceStudioAudioProcessingOptions>
): Promise<VoiceStudioAudioProcessingReport> {
  const headers = await getBearerHeaders(true);
  const res = await fetch(
    resolveApiUrl(`/api/voice-studio/projects/${encodeURIComponent(projectId)}/audio-analyze`),
    {
      method: 'POST',
      headers,
      body: JSON.stringify(options),
    }
  );
  const data = await parseApiResponse<{ audioProcessingReport: VoiceStudioAudioProcessingReport }>(res);
  return data.audioProcessingReport;
}

export async function generatePodcastTools(
  projectId: string,
  outputLanguage = 'auto'
): Promise<VoiceStudioPodcastTools> {
  const headers = await getBearerHeaders(true);
  const res = await fetch(
    resolveApiUrl(`/api/voice-studio/projects/${encodeURIComponent(projectId)}/tools`),
    {
      method: 'POST',
      headers,
      body: JSON.stringify({ outputLanguage }),
    }
  );
  const data = await parseApiResponse<{ podcastTools: VoiceStudioPodcastTools }>(res);
  return data.podcastTools;
}

export async function saveCaptionStyleSettings(
  projectId: string,
  captionStyle: VoiceStudioCaptionStyle
): Promise<VoiceStudioCaptionStyle> {
  const headers = await getBearerHeaders(true);
  const res = await fetch(
    resolveApiUrl(`/api/voice-studio/projects/${encodeURIComponent(projectId)}/captions`),
    {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ captionStyle }),
    }
  );
  const data = await parseApiResponse<{ captionStyle: VoiceStudioCaptionStyle }>(res);
  return data.captionStyle;
}

export async function updateRetentionHours(
  projectId: string,
  retentionHours: number
): Promise<{ retentionHours: number; expiresAt: string }> {
  const headers = await getBearerHeaders(true);
  const res = await fetch(
    resolveApiUrl(`/api/voice-studio/projects/${encodeURIComponent(projectId)}/retention`),
    {
      method: 'PUT',
      headers,
      body: JSON.stringify({ retentionHours }),
    }
  );
  return parseApiResponse(res);
}

export async function requestVoiceStudioExport(params: {
  projectId: string;
  format: VoiceStudioExportFormat;
  language?: string | null;
  includeTimestamps?: boolean;
  includeSpeakers?: boolean;
  useOriginal?: boolean;
  useCorrected?: boolean;
  aspectRatio?: VoiceStudioAspectRatio;
  resolution?: VoiceStudioVideoResolution;
  quality?: VoiceStudioVideoQuality;
  clipStartSec?: number | null;
  clipEndSec?: number | null;
}): Promise<{ exportRecord: VoiceStudioExportRecord; downloadUrl: string }> {
  const headers = await getBearerHeaders(true);
  const res = await fetch(
    resolveApiUrl(`/api/voice-studio/projects/${encodeURIComponent(params.projectId)}/export`),
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        format: params.format,
        language: params.language ?? undefined,
        includeTimestamps: params.includeTimestamps,
        includeSpeakers: params.includeSpeakers,
        useOriginal: params.useOriginal,
        useCorrected: params.useCorrected,
        aspectRatio: params.aspectRatio,
        resolution: params.resolution,
        quality: params.quality,
        clipStartSec: params.clipStartSec ?? undefined,
        clipEndSec: params.clipEndSec ?? undefined,
      }),
    }
  );
  return parseApiResponse(res);
}

export async function deleteVoiceStudioProjectById(projectId: string): Promise<void> {
  const headers = await getBearerHeaders(false);
  const res = await fetch(
    resolveApiUrl(`/api/voice-studio/projects/${encodeURIComponent(projectId)}`),
    { method: 'DELETE', headers }
  );
  await parseApiResponse(res);
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read exported file bytes.'));
    reader.readAsDataURL(blob);
  });
}

export interface DownloadResult {
  mode: 'browser_blob' | 'native_downloads';
  filename: string;
  locationNote: string;
}

/**
 * Downloads an authenticated Voice Studio export file in-app without redirecting to external browsers.
 * Uses Capacitor Filesystem Documents/Downloads bridge when running inside the FAIZA Android shell,
 * and falls back cleanly to an in-app Blob anchor download on Web/WebView.
 */
export async function downloadVoiceStudioExport(
  exportRecord: VoiceStudioExportRecord,
  downloadUrl: string
): Promise<DownloadResult> {
  const headers = await getBearerHeaders(false);
  const res = await fetchWithRetry(resolveApiUrl(downloadUrl), { headers });
  if (!res.ok) {
    const detail = await extractHttpErrorDetail(res, 'Voice Studio Download');
    throw new Error(detail.message);
  }
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (ct.includes('text/html') || ct.includes('application/xhtml')) {
    await safeParseJsonResponse(res, 'Voice Studio Download');
  }

  const blob = await res.blob();

  if (isCapacitorNative()) {
    const cap = (window as unknown as {
      Capacitor?: {
        Plugins?: {
          Filesystem?: {
            writeFile?: (opts: {
              path: string;
              data: string;
              directory: string;
              recursive?: boolean;
            }) => Promise<{ uri?: string }>;
          };
        };
      };
    }).Capacitor;

    const fsPlugin = cap?.Plugins?.Filesystem;
    if (fsPlugin?.writeFile) {
      const base64Data = await blobToBase64(blob);
      const targetPath = `FAIZA_Voice_Studio/${exportRecord.filename}`;
      await fsPlugin.writeFile({
        path: targetPath,
        data: base64Data,
        directory: 'DOCUMENTS',
        recursive: true,
      });
      return {
        mode: 'native_downloads',
        filename: exportRecord.filename,
        locationNote: `Saved in Documents/${targetPath}`,
      };
    }
  }

  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = exportRecord.filename;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  window.setTimeout(() => {
    anchor.remove();
    URL.revokeObjectURL(objectUrl);
  }, 1500);

  return {
    mode: 'browser_blob',
    filename: exportRecord.filename,
    locationNote: `Downloaded ${exportRecord.filename} to your Downloads folder.`,
  };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
