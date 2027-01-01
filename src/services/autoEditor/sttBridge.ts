import crypto from 'node:crypto';
import type { AutoEditorTranscriptSegment } from '../../types/autoEditor.ts';
import { extractNormalizedAudio, splitAudioIntoChunks } from '../voiceStudio/mediaProcessor.ts';
import { listAvailableSttProviders, transcribeAudioChunkWithFallback } from '../voiceStudio/sttProviders.ts';
import { safeUnlinkAbsolute } from '../voiceStudio/storagePaths.ts';

export interface AutoEditorSttResult {
  status: 'completed' | 'no_audio' | 'unavailable' | 'failed';
  providerUsed: string | null;
  detectedLanguage: string | null;
  hasWordTimestamps: boolean;
  speakers: string[];
  segments: AutoEditorTranscriptSegment[];
  importantSentences: Array<{
    segmentId: string;
    startSec: number;
    text: string;
    reason: string;
    confidence: number;
  }>;
  errorMessage?: string | null;
}

export function selectImportantSentences(
  segments: AutoEditorTranscriptSegment[],
  maxCount = 5
): AutoEditorSttResult['importantSentences'] {
  if (segments.length === 0) return [];
  const scored = segments.map((seg, idx) => {
    const text = seg.text.trim();
    const len = text.length;
    let score = 0.4;
    const reasons: string[] = [];

    if (idx === 0) {
      score += 0.25;
      reasons.push('Opening hook');
    }
    if (/[!?।]/.test(text)) {
      score += 0.12;
      reasons.push('Emphatic phrasing');
    }
    if (/\d+/.test(text)) {
      score += 0.14;
      reasons.push('Contains metric/number');
    }
    if (/(subscribe|follow|link|bio|comment|check|important|secret|tip|best|new|ফলো|সাবস্ক্রাইব|গুরুত্বপূর্ণ|জানুন|কেন|কিভাবে)/i.test(text)) {
      score += 0.18;
      reasons.push('Key callout / actionable');
    }
    if (len >= 18 && len <= 120) {
      score += 0.08;
    }
    return {
      segmentId: seg.id,
      startSec: seg.startSec,
      text,
      reason: reasons[0] || 'Core spoken point',
      confidence: Math.round(Math.min(0.95, score) * 100) / 100,
    };
  });

  return scored
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, maxCount)
    .sort((a, b) => a.startSec - b.startSec);
}

export async function transcribeVideoForAutoEditor(params: {
  userId: number;
  sourcePath: string;
  durationSec: number;
  hasAudio: boolean;
  languageHint: string;
  signal?: AbortSignal;
  onProgress?: (pct: number, label: string) => void;
}): Promise<AutoEditorSttResult> {
  if (!params.hasAudio) {
    return {
      status: 'no_audio',
      providerUsed: null,
      detectedLanguage: null,
      hasWordTimestamps: false,
      speakers: [],
      segments: [],
      importantSentences: [],
      errorMessage: null,
    };
  }

  const providers = listAvailableSttProviders();
  const anyConfigured = providers.some((p) => p.id !== 'auto' && p.configured);
  if (!anyConfigured) {
    return {
      status: 'unavailable',
      providerUsed: null,
      detectedLanguage: null,
      hasWordTimestamps: false,
      speakers: [],
      segments: [],
      importantSentences: [],
      errorMessage:
        'No STT provider configured. Set GEMINI_API_KEY (or WHISPER_API_KEY / GOOGLE_STT_API_KEY) to enable transcription.',
    };
  }

  const tempPaths: string[] = [];
  try {
    params.onProgress?.(20, 'Extracting clean speech track for transcription...');
    const normalized = await extractNormalizedAudio(params.sourcePath, params.signal, {
      noiseReduction: true,
      voiceEnhancement: true,
      normalization: false,
      autoTrimSilence: false,
    });
    tempPaths.push(normalized.filePath);

    const chunks = await splitAudioIntoChunks({
      audioPath: normalized.filePath,
      totalDurationSec: normalized.durationSec || params.durationSec,
      chunkDurationSec: 210,
      signal: params.signal,
    });
    for (const ch of chunks) {
      if (ch.filePath !== normalized.filePath) tempPaths.push(ch.filePath);
    }

    const allSegments: AutoEditorTranscriptSegment[] = [];
    const speakerSet = new Set<string>();
    let detectedLanguage: string | null = null;
    let providerUsed: string | null = null;
    let hasWordTimestamps = false;

    for (let i = 0; i < chunks.length; i += 1) {
      if (params.signal?.aborted) break;
      const chunk = chunks[i];
      params.onProgress?.(
        35 + Math.round(((i + 1) / chunks.length) * 55),
        `Transcribing audio chunk ${i + 1}/${chunks.length}...`
      );
      const res = await transcribeAudioChunkWithFallback({
        userId: params.userId,
        filePath: chunk.filePath,
        mimeType: chunk.mimeType,
        durationSec: chunk.durationSec,
        languageHint: params.languageHint || 'auto',
        requestedProvider: 'auto',
        enableDiarization: true,
        removeFillerWords: false,
        signal: params.signal,
      });

      providerUsed = res.providerUsed;
      if (!detectedLanguage && res.detectedLanguage) detectedLanguage = res.detectedLanguage;

      for (const s of res.segments) {
        const startSec = Math.round((chunk.startSec + s.startSec) * 100) / 100;
        const endSec = Math.round((chunk.startSec + s.endSec) * 100) / 100;
        const speakerKey = s.speakerKey || 'speaker_1';
        speakerSet.add(speakerKey);

        const realWords =
          Array.isArray(s.words) && s.words.length > 0
            ? s.words.map((w) => ({
                word: w.word,
                startSec: Math.round((chunk.startSec + w.startSec) * 100) / 100,
                endSec: Math.round((chunk.startSec + w.endSec) * 100) / 100,
              }))
            : null;
        if (realWords) hasWordTimestamps = true;

        allSegments.push({
          id: `seg_${crypto.randomBytes(4).toString('hex')}`,
          startSec,
          endSec: Math.max(startSec + 0.2, endSec),
          speakerKey,
          text: s.text,
          language: s.language || detectedLanguage,
          confidence: s.confidence ?? null,
          words: realWords,
          source: 'stt_provider',
        });
      }
    }

    const importantSentences = selectImportantSentences(allSegments, 5);
    const importantIds = new Set(importantSentences.map((x) => x.segmentId));
    for (const seg of allSegments) {
      if (importantIds.has(seg.id)) seg.isImportant = true;
    }

    return {
      status: 'completed',
      providerUsed,
      detectedLanguage,
      hasWordTimestamps,
      speakers: Array.from(speakerSet),
      segments: allSegments,
      importantSentences,
      errorMessage: null,
    };
  } catch (err) {
    return {
      status: 'failed',
      providerUsed: null,
      detectedLanguage: null,
      hasWordTimestamps: false,
      speakers: [],
      segments: [],
      importantSentences: [],
      errorMessage: err instanceof Error ? err.message : 'Speech-to-text transcription failed.',
    };
  } finally {
    for (const p of tempPaths) safeUnlinkAbsolute(p);
  }
}
