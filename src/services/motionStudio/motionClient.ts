import { auth } from '../../lib/firebase.ts';
import { getDeviceHeaders } from '../deviceClient.ts';
import { resolveApiUrl } from '../../utils/nativeRuntime.ts';
import {
  getVoiceStudioProject,
  translateProjectTranscript,
  uploadVoiceStudioMedia,
  startVoiceStudioTranscription,
} from '../voiceStudioClient.ts';
import type {
  MotionAspectRatio,
  MotionCapabilities,
  MotionCaptionSegment,
  MotionExportQuality,
  MotionExportResolution,
} from '../../types/motionStudio.ts';
import type { VoiceStudioSegment, VoiceStudioSpeaker } from '../../types/voiceStudio.ts';
import type { MotionV2Preset } from '../../types/creativeCatalog.ts';
import { buildWordTimings } from './presets.ts';

async function getBearerHeaders(isJson = true): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in to use FAIZA Motion Studio.');
  const token = await user.getIdToken();
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    ...getDeviceHeaders(user.uid),
  };
  if (isJson) headers['Content-Type'] = 'application/json';
  return headers;
}

export async function fetchMotionCapabilities(): Promise<MotionCapabilities> {
  const headers = await getBearerHeaders(false);
  const res = await fetch(resolveApiUrl('/api/motion-studio/capabilities'), { headers });
  if (!res.ok) {
    let msg = `Capabilities check failed (${res.status})`;
    try {
      const json = (await res.json()) as { error?: string };
      if (json?.error) msg = json.error;
    } catch {
      // keep default message
    }
    throw new Error(msg);
  }
  return (await res.json()) as MotionCapabilities;
}

export async function transcodeBlobToMp4(params: {
  blob: Blob;
  title: string;
  resolution: MotionExportResolution;
  aspectRatio: MotionAspectRatio;
  fps: number;
  quality: MotionExportQuality;
  signal?: AbortSignal;
  onProgress?: (pct: number) => void;
}): Promise<Blob> {
  const headers = await getBearerHeaders(false);
  const form = new FormData();
  const ext = params.blob.type.includes('mp4') ? 'mp4' : 'webm';
  form.append('video', params.blob, `canvas_render.${ext}`);
  form.append('title', params.title || 'faiza_motion_export');
  form.append('resolution', params.resolution);
  form.append('aspectRatio', params.aspectRatio);
  form.append('fps', String(params.fps));
  form.append('quality', params.quality);

  return new Promise<Blob>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', resolveApiUrl('/api/motion-studio/transcode-mp4'));
    xhr.responseType = 'blob';
    Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));

    const onAbort = () => {
      try {
        xhr.abort();
      } catch {
        // ignore
      }
      reject(new Error('Export cancelled.'));
    };

    if (params.signal) {
      if (params.signal.aborted) {
        onAbort();
        return;
      }
      params.signal.addEventListener('abort', onAbort, { once: true });
    }

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && params.onProgress) {
        params.onProgress(Math.min(75, Math.round((ev.loaded / ev.total) * 70)));
      }
    };

    xhr.onload = async () => {
      params.signal?.removeEventListener('abort', onAbort);
      if (xhr.status >= 200 && xhr.status < 300 && xhr.response instanceof Blob) {
        params.onProgress?.(100);
        resolve(xhr.response);
        return;
      }
      let message = `MP4 transcode failed (${xhr.status})`;
      try {
        if (xhr.response instanceof Blob) {
          const text = await xhr.response.text();
          const parsed = JSON.parse(text) as { error?: string };
          if (parsed?.error) message = parsed.error;
        }
      } catch {
        // ignore parse failure
      }
      reject(new Error(message));
    };

    xhr.onerror = () => {
      params.signal?.removeEventListener('abort', onAbort);
      reject(new Error('Network error while uploading video for MP4 export.'));
    };

    xhr.onabort = () => {
      params.signal?.removeEventListener('abort', onAbort);
      reject(new Error('Export cancelled.'));
    };

    xhr.send(form);
  });
}

export function voiceSegmentsToMotionCaptions(
  segments: VoiceStudioSegment[],
  speakers: VoiceStudioSpeaker[] = []
): MotionCaptionSegment[] {
  const speakerMap = new Map<string, string>();
  for (const sp of speakers) {
    speakerMap.set(sp.labelKey, sp.displayName);
  }
  return segments
    .filter((s) => String(s.text || '').trim().length > 0)
    .map((s) => {
      const text = String(s.text).trim();
      const startSec = Math.max(0, Number(s.startSec) || 0);
      const endSec = Math.max(startSec + 0.35, Number(s.endSec) || startSec + 1.5);
      const hasRealWords = Array.isArray(s.words) && s.words.length > 0;
      const words = hasRealWords
        ? s.words!.map((w) => ({
            word: w.word,
            startSec: Math.max(startSec, Number(w.startSec) || startSec),
            endSec: Math.max(startSec + 0.05, Number(w.endSec) || endSec),
          }))
        : buildWordTimings(text, startSec, endSec);
      return {
        id: `cap_${s.id || Math.random().toString(36).slice(2, 8)}`,
        startSec,
        endSec,
        text,
        speaker: speakerMap.get(s.speakerKey) || s.speakerKey || undefined,
        language: s.language || undefined,
        words,
      };
    });
}

/**
 * Reuses the existing FAIZA Voice Studio upload + transcription pipeline
 * so Motion Studio has zero duplicate STT engines.
 */
export async function generateAutoCaptionsFromVideo(params: {
  file: File;
  title: string;
  language: string;
  enableDiarization?: boolean;
  removeFillerWords?: boolean;
  onStatus?: (label: string, pct: number) => void;
  signal?: AbortSignal;
}): Promise<{
  voiceStudioProjectId: string;
  detectedLanguage: string;
  captions: MotionCaptionSegment[];
}> {
  params.onStatus?.('Uploading media for AI analysis…', 8);
  const { project } = await uploadVoiceStudioMedia({
    file: params.file,
    title: params.title,
    language: params.language,
    onProgress: (pct) => {
      params.onStatus?.(`Uploading media… ${pct}%`, Math.min(35, Math.round(pct * 0.35)));
    },
  });

  if (params.signal?.aborted) throw new Error('Auto caption cancelled.');

  params.onStatus?.('Starting multilingual AI transcription…', 38);
  await startVoiceStudioTranscription(project.id, {
    language: params.language,
    provider: 'auto',
    enableDiarization: params.enableDiarization ?? true,
    removeFillerWords: params.removeFillerWords ?? false,
    autoCorrectGrammar: true,
  });

  const startedAt = Date.now();
  const maxWaitMs = 5 * 60_000;

  while (Date.now() - startedAt < maxWaitMs) {
    if (params.signal?.aborted) throw new Error('Auto caption cancelled.');
    await new Promise((r) => setTimeout(r, 1800));
    if (params.signal?.aborted) throw new Error('Auto caption cancelled.');

    const detail = await getVoiceStudioProject(project.id);
    const p = detail.project;
    const mappedPct = 40 + Math.round((Math.min(100, p.progressPct || 0) / 100) * 58);
    params.onStatus?.(p.stageLabel || 'Generating captions…', Math.min(98, mappedPct));

    if (p.status === 'completed') {
      const captions = voiceSegmentsToMotionCaptions(p.segments, p.speakers);
      params.onStatus?.('Captions ready!', 100);
      return {
        voiceStudioProjectId: p.id,
        detectedLanguage: p.detectedLanguage || p.sourceLanguage || params.language,
        captions,
      };
    }

    if (p.status === 'failed' || p.status === 'cancelled') {
      throw new Error(p.errorMessage || `Transcription ${p.status}.`);
    }
  }

  throw new Error('Transcription timed out. Please try a shorter clip.');
}

export async function translateMotionCaptions(
  voiceStudioProjectId: string,
  targetLanguage: string
): Promise<MotionCaptionSegment[]> {
  const translation = await translateProjectTranscript(
    voiceStudioProjectId,
    targetLanguage,
    'subtitle_friendly'
  );
  return translation.segments.map((seg) => ({
    id: `cap_tr_${seg.segmentId || Math.random().toString(36).slice(2, 7)}`,
    startSec: seg.startSec,
    endSec: seg.endSec,
    text: seg.text,
    speaker: seg.speakerKey || undefined,
    language: targetLanguage,
    words: buildWordTimings(seg.text, seg.startSec, seg.endSec),
  }));
}

export async function transcodeBlobToGif(params: {
  blob: Blob;
  title: string;
  fps?: number;
  maxWidth?: number;
  signal?: AbortSignal;
}): Promise<Blob> {
  const headers = await getBearerHeaders(false);
  const form = new FormData();
  form.append('video', params.blob, 'canvas_render.webm');
  form.append('title', params.title || 'faiza_motion');
  form.append('fps', String(params.fps || 12));
  form.append('maxWidth', String(params.maxWidth || 540));

  const res = await fetch(resolveApiUrl('/api/motion-studio/transcode-gif'), {
    method: 'POST',
    headers,
    body: form,
    signal: params.signal,
  });
  if (!res.ok) {
    let msg = `GIF export failed (${res.status})`;
    try {
      const json = (await res.json()) as { error?: string };
      if (json?.error) msg = json.error;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return res.blob();
}

export async function generateAiMotionPreset(params: {
  prompt: string;
  aspectRatio: MotionAspectRatio;
}): Promise<{ source: 'ai' | 'preset_match'; preset: MotionV2Preset; summary: string }> {
  const headers = await getBearerHeaders(true);
  const res = await fetch(resolveApiUrl('/api/motion-studio/ai-generate'), {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    let msg = `AI Motion generator failed (${res.status})`;
    try {
      const json = (await res.json()) as { error?: string };
      if (json?.error) msg = json.error;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return (await res.json()) as { source: 'ai' | 'preset_match'; preset: MotionV2Preset; summary: string };
}
