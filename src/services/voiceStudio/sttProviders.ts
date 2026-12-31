import fs from 'node:fs';
import {
  getTranscribeModel,
  isGeminiConfigured,
  runWithGeminiFailover,
  withRetryAndTimeout,
} from '../gemini/serverClient.ts';
import {
  getApiKeyControls,
  isProviderControlEnabled,
  listActiveProviderKeys,
  resolveUnifiedProviderKey,
} from '../gemini/apiKeyManager.ts';
import {
  getDecryptedVaultSecretSync,
  getEffectiveBaseUrlSync,
  getEffectiveDefaultModelSync,
  isRuntimeItemEnabledSync,
  loadRuntimeSecretsMap,
} from '../admin/runtimeSecretsVault.ts';
import { safeParseJsonResponse } from '../../utils/safeJson.ts';
import type {
  VoiceStudioProviderInfo,
  VoiceStudioSttProviderId,
  VoiceStudioWordTiming,
} from '../../types/voiceStudio.ts';

export interface RawTranscriptSegment {
  startSec: number;
  endSec: number;
  speakerKey: string;
  text: string;
  language?: string | null;
  confidence?: number | null;
  words?: VoiceStudioWordTiming[] | null;
}

export interface ChunkTranscriptionResult {
  providerUsed: string;
  detectedLanguage: string | null;
  segments: RawTranscriptSegment[];
  retriesUsed: number;
}

export function listAvailableSttProviders(): VoiceStudioProviderInfo[] {
  const geminiReady = isGeminiConfigured();
  const whisperBase = getEffectiveBaseUrlSync('WHISPER_STT', 'https://api.openai.com/v1');
  const whisperKey = Boolean(
    getDecryptedVaultSecretSync('WHISPER_STT') || process.env.WHISPER_API_KEY?.trim()
  );
  const whisperReady = isRuntimeItemEnabledSync('WHISPER_STT') && Boolean(whisperBase && whisperKey);
  const googleSttReady =
    isRuntimeItemEnabledSync('GOOGLE_STT') &&
    Boolean(getDecryptedVaultSecretSync('GOOGLE_STT') || process.env.GOOGLE_STT_API_KEY?.trim());

  return [
    {
      id: 'auto',
      label: 'Auto (Recommended)',
      configured: geminiReady || whisperReady || googleSttReady,
      supportsDiarization: true,
      supportsTimestamps: true,
      supportsWordTimings: whisperReady || googleSttReady,
      note: 'Tries primary STT first, then configured fallbacks automatically.',
    },
    {
      id: 'gemini_transcribe',
      label: 'Gemini 3.5 Transcribe',
      configured: geminiReady,
      supportsDiarization: true,
      supportsTimestamps: true,
      supportsWordTimings: false,
      note: 'Multilingual ASR for Bengali, English, Banglish, Hindi, Urdu & Arabic.',
    },
    {
      id: 'whisper_compat',
      label: 'Whisper API (Optional)',
      configured: whisperReady,
      supportsDiarization: false,
      supportsTimestamps: true,
      supportsWordTimings: true,
      note: whisperReady
        ? 'Connected via Pro Admin Panel / server configuration with word-level timestamps.'
        : 'Configure WHISPER_STT key & Base URL in Pro Admin Panel → API & Secrets for word timings.',
    },
    {
      id: 'google_stt',
      label: 'Google Cloud STT (Optional)',
      configured: googleSttReady,
      supportsDiarization: true,
      supportsTimestamps: true,
      supportsWordTimings: true,
      note: googleSttReady
        ? 'Connected via Pro Admin Panel / server configuration with word timings & diarization.'
        : 'Configure GOOGLE_STT API key in Pro Admin Panel → API & Secrets.',
    },
  ];
}

function parseTimeToken(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.max(0, raw);
  }
  if (typeof raw !== 'string') return null;
  const s = raw.trim().replace(',', '.');
  if (/^\d+(\.\d+)?$/.test(s)) return Math.max(0, Number(s));
  const parts = s.split(':').map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n))) return null;
  if (parts.length === 2) return Math.max(0, parts[0] * 60 + parts[1]);
  if (parts.length === 3) return Math.max(0, parts[0] * 3600 + parts[1] * 60 + parts[2]);
  return null;
}

function normalizeSpeakerKey(raw: unknown): string {
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return 'speaker_1';
  const numMatch = s.match(/(\d+)/);
  if (numMatch) {
    const n = Math.max(1, Math.min(20, Number(numMatch[1])));
    return `speaker_${n}`;
  }
  const slug = s.replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  return slug || 'speaker_1';
}

export function stripFillerWords(text: string): string {
  return text
    .replace(/\b(um+|uh+|er+|ah+|hmm+|like,|you know,)\b/gi, '')
    .replace(/(^|\s)(উম+|আহ+|অ্যাঁ+|হুম+)(?=\s|[.,!?।]|$)/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([.,!?।;:])/g, '$1')
    .trim();
}

function splitPlainTranscriptIntoSegments(
  plainText: string,
  durationSec: number,
  enableDiarization: boolean
): RawTranscriptSegment[] {
  const cleaned = plainText.trim();
  if (!cleaned) return [];

  const linePattern = /^\[?(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?)\s*(?:[-–>]+|-->)\s*(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?)\]?\s*(?:([^:\n]{1,24}):\s*)?(.+)$/;
  const lines = cleaned.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const parsedLines: RawTranscriptSegment[] = [];
  for (const line of lines) {
    const m = line.match(linePattern);
    if (m) {
      const startSec = parseTimeToken(m[1]) ?? 0;
      const endSec = Math.max(startSec + 0.5, parseTimeToken(m[2]) ?? startSec + 3);
      parsedLines.push({
        startSec,
        endSec,
        speakerKey: enableDiarization && m[3] ? normalizeSpeakerKey(m[3]) : 'speaker_1',
        text: m[4].trim(),
        confidence: null,
        words: null,
      });
    }
  }
  if (parsedLines.length > 0) return parsedLines;

  const sentences = cleaned
    .split(/(?<=[.!?।])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const units = sentences.length > 0 ? sentences : [cleaned];
  const totalWeight = units.reduce((acc, s) => acc + Math.max(1, s.length), 0);
  const safeDur = Math.max(1, durationSec);
  let cursor = 0;

  return units.map((sentence, idx) => {
    let speakerKey = 'speaker_1';
    let text = sentence;
    const spMatch = sentence.match(/^(Speaker\s*\d+|স্পিকার\s*\d+)\s*:\s*(.+)$/i);
    if (enableDiarization && spMatch) {
      speakerKey = normalizeSpeakerKey(spMatch[1]);
      text = spMatch[2].trim();
    }
    const share = (Math.max(1, text.length) / totalWeight) * safeDur;
    const startSec = Math.round(cursor * 100) / 100;
    const endSec =
      idx === units.length - 1
        ? Math.round(safeDur * 100) / 100
        : Math.round(Math.min(safeDur, cursor + Math.max(0.6, share)) * 100) / 100;
    cursor = Math.min(safeDur, cursor + share);
    return {
      startSec,
      endSec: Math.max(startSec + 0.3, endSec),
      speakerKey,
      text,
      confidence: null,
      words: null,
    };
  });
}

function parseStructuredTranscriptResponse(
  rawText: string,
  chunkDurationSec: number,
  enableDiarization: boolean
): { detectedLanguage: string | null; segments: RawTranscriptSegment[] } {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) {
    return { detectedLanguage: null, segments: [] };
  }

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const jsonCandidate = fenced ? fenced[1].trim() : trimmed;
  const firstBrace = jsonCandidate.indexOf('{');
  const lastBrace = jsonCandidate.lastIndexOf('}');

  if (firstBrace !== -1 && lastBrace > firstBrace) {
    try {
      const parsed = JSON.parse(jsonCandidate.slice(firstBrace, lastBrace + 1)) as {
        detectedLanguage?: string;
        language?: string;
        segments?: Array<{
          startSec?: number | string;
          start?: number | string;
          endSec?: number | string;
          end?: number | string;
          speaker?: string;
          text?: string;
          language?: string;
          confidence?: number;
        }>;
      };

      const detectedLanguage =
        typeof parsed.detectedLanguage === 'string'
          ? parsed.detectedLanguage
          : typeof parsed.language === 'string'
            ? parsed.language
            : null;

      if (Array.isArray(parsed.segments) && parsed.segments.length > 0) {
        const segments: RawTranscriptSegment[] = [];
        for (const item of parsed.segments) {
          const text = String(item.text || '').trim();
          if (!text) continue;
          const start = parseTimeToken(item.startSec ?? item.start) ?? 0;
          const rawEnd = parseTimeToken(item.endSec ?? item.end);
          const boundedStart = Math.min(Math.max(0, start), Math.max(0, chunkDurationSec - 0.1));
          const boundedEnd = Math.min(
            Math.max(boundedStart + 0.3, rawEnd ?? boundedStart + 3),
            Math.max(boundedStart + 0.3, chunkDurationSec + 0.5)
          );
          const conf =
            typeof item.confidence === 'number' && Number.isFinite(item.confidence)
              ? Math.max(0, Math.min(100, item.confidence <= 1 ? Math.round(item.confidence * 100) : Math.round(item.confidence)))
              : null;

          segments.push({
            startSec: Math.round(boundedStart * 100) / 100,
            endSec: Math.round(boundedEnd * 100) / 100,
            speakerKey: enableDiarization ? normalizeSpeakerKey(item.speaker) : 'speaker_1',
            text,
            language: typeof item.language === 'string' ? item.language : detectedLanguage,
            confidence: conf,
            words: null, // Never fabricate word timings when engine doesn't return them
          });
        }
        if (segments.length > 0) {
          return { detectedLanguage, segments };
        }
      }
    } catch {
      // fall through
    }
  }

  return {
    detectedLanguage: null,
    segments: splitPlainTranscriptIntoSegments(trimmed, chunkDurationSec, enableDiarization),
  };
}

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) {
    throw new Error('Processing cancelled by user.');
  }
}

async function transcribeChunkWithGemini(params: {
  userId: number;
  filePath: string;
  mimeType: string;
  durationSec: number;
  languageHint: string;
  enableDiarization: boolean;
  removeFillerWords: boolean;
  signal?: AbortSignal;
}): Promise<ChunkTranscriptionResult> {
  throwIfAborted(params.signal);
  const audioBytes = fs.readFileSync(params.filePath);
  const base64Audio = audioBytes.toString('base64');
  const model = getTranscribeModel();

  const langRule =
    params.languageHint === 'auto'
      ? 'Automatically detect spoken language(s), including mixed-language / code-switching (e.g., Bengali + English / Banglish). Keep Bengali in authentic Bengali Unicode script, Hindi in Devanagari, Urdu in Urdu script, Arabic in Arabic script, and English/technical terms in Latin script.'
      : params.languageHint === 'bn-en'
        ? 'Audio mixes Bengali and English (Banglish). Transcribe Bengali words in proper Bengali Unicode script and English/technical terms accurately in Latin script.'
        : `Primary expected language code: "${params.languageHint}". Preserve any code-switched words in their actual spoken script.`;

  const diarizationRule = params.enableDiarization
    ? 'Distinguish different speakers strictly by voice characteristics and label them sequentially as "Speaker 1", "Speaker 2", "Speaker 3", etc. NEVER invent personal names.'
    : 'Label every segment as "Speaker 1".';

  const fillerRule = params.removeFillerWords
    ? 'Omit pure hesitation fillers (um, uh, er, উম, আহ) only when they carry no meaning.'
    : 'Transcribe all spoken words faithfully.';

  const prompt = `You are an elite multilingual speech-to-text transcription engine.
Transcribe ONLY the speech actually spoken in this audio clip (~${Math.round(params.durationSec)}s).
STRICT ANTI-HALLUCINATION RULES:
- Never fabricate, invent, extrapolate, or guess words that were not spoken.
- If the audio is silent or contains only music/noise with no intelligible speech, return {"detectedLanguage":"none","segments":[]}.
- ${langRule}
- Pay special attention to proper nouns, brand names, places, and technical terminology.
- ${diarizationRule}
- ${fillerRule}
- Apply context-aware punctuation and clean sentence breaks.

Return strictly a valid JSON object:
{
  "detectedLanguage": "bn | en | bn-en | hi | ur | ar | mixed | none",
  "segments": [
    {
      "startSec": 0.0,
      "endSec": 3.5,
      "speaker": "Speaker 1",
      "text": "Exact verbatim spoken sentence."
    }
  ]
}`;

  const outputText = await runWithGeminiFailover(
    params.userId,
    async ({ betaAi }) => {
      throwIfAborted(params.signal);
      const interaction = await withRetryAndTimeout(
        () =>
          betaAi.interactions.create({
            model,
            input: [
              {
                type: 'audio',
                data: base64Audio,
                mime_type: params.mimeType,
              },
              {
                type: 'text',
                text: prompt,
              },
            ],
            store: false,
          }),
        { timeoutMs: 120_000, maxRetries: 2 }
      );
      return interaction.output_text || '';
    },
    { endpoint: 'voice_studio_transcribe', model }
  );

  throwIfAborted(params.signal);
  const parsed = parseStructuredTranscriptResponse(
    outputText,
    params.durationSec,
    params.enableDiarization
  );

  return {
    providerUsed: `gemini:${model}`,
    detectedLanguage: parsed.detectedLanguage,
    segments: parsed.segments,
    retriesUsed: 0,
  };
}

async function transcribeChunkWithWhisperCompat(params: {
  filePath: string;
  mimeType: string;
  durationSec: number;
  languageHint: string;
  signal?: AbortSignal;
}): Promise<ChunkTranscriptionResult> {
  const apiUrl = getEffectiveBaseUrlSync('WHISPER_STT', 'https://api.openai.com/v1');
  const apiKey = await resolveUnifiedProviderKey('WHISPER_STT', 'WHISPER_API_KEY');
  const model = getEffectiveDefaultModelSync('WHISPER_STT', 'whisper-1');

  if (!apiUrl || !apiKey) {
    throw new Error('Whisper-compatible STT is not configured (set WHISPER_STT in Pro Admin Panel → API & Secrets).');
  }
  throwIfAborted(params.signal);

  const fileBuf = fs.readFileSync(params.filePath);
  const form = new FormData();
  const blob = new Blob([fileBuf], { type: params.mimeType || 'audio/mp3' });
  form.append('file', blob, 'chunk.mp3');
  form.append('model', model);
  form.append('response_format', 'verbose_json');
  form.append('timestamp_granularities[]', 'segment');
  form.append('timestamp_granularities[]', 'word');
  if (params.languageHint && params.languageHint !== 'auto' && params.languageHint !== 'bn-en') {
    form.append('language', params.languageHint);
  }

  const endpoint = apiUrl.endsWith('/audio/transcriptions')
    ? apiUrl
    : `${apiUrl.replace(/\/+$/, '')}/audio/transcriptions`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
    signal: params.signal
      ? AbortSignal.any([params.signal, AbortSignal.timeout(120_000)])
      : AbortSignal.timeout(120_000),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Whisper STT failed (${response.status}): ${errText.slice(0, 240)}`);
  }

  const json = await safeParseJsonResponse<{
    language?: string;
    text?: string;
    words?: Array<{ word?: string; start?: number; end?: number }>;
    segments?: Array<{ start?: number; end?: number; text?: string; avg_logprob?: number }>;
  }>(response, 'Whisper STT API');

  // Preserve ONLY genuine word timings returned by Whisper
  const realWords: VoiceStudioWordTiming[] = Array.isArray(json.words)
    ? json.words
        .filter((w) => String(w.word || '').trim() && Number.isFinite(w.start) && Number.isFinite(w.end))
        .map((w) => ({
          word: String(w.word).trim(),
          startSec: Math.round(Math.max(0, Number(w.start)) * 1000) / 1000,
          endSec: Math.round(Math.max(Number(w.start) + 0.05, Number(w.end)) * 1000) / 1000,
          confidence: null,
        }))
    : [];

  const segments: RawTranscriptSegment[] =
    Array.isArray(json.segments) && json.segments.length > 0
      ? json.segments
          .filter((s) => String(s.text || '').trim())
          .map((s) => {
            const st = Math.max(0, Number(s.start) || 0);
            const en = Math.max(st + 0.3, Number(s.end) || st + 2);
            const segWords = realWords.filter((w) => w.startSec >= st - 0.15 && w.endSec <= en + 0.2);
            return {
              startSec: Math.round(st * 100) / 100,
              endSec: Math.round(en * 100) / 100,
              speakerKey: 'speaker_1',
              text: String(s.text || '').trim(),
              language: json.language || null,
              confidence:
                typeof s.avg_logprob === 'number'
                  ? Math.max(0, Math.min(100, Math.round(Math.exp(Math.max(-2, s.avg_logprob)) * 100)))
                  : null,
              words: segWords.length > 0 ? segWords : null,
            };
          })
      : splitPlainTranscriptIntoSegments(json.text || '', params.durationSec, false);

  return {
    providerUsed: `whisper:${model}`,
    detectedLanguage: json.language || null,
    segments,
    retriesUsed: 0,
  };
}

async function transcribeChunkWithGoogleStt(params: {
  filePath: string;
  languageHint: string;
  enableDiarization: boolean;
  signal?: AbortSignal;
}): Promise<ChunkTranscriptionResult> {
  const apiKey = await resolveUnifiedProviderKey('GOOGLE_STT', 'GOOGLE_STT_API_KEY');
  if (!apiKey) {
    throw new Error('Google Cloud STT is not configured (set GOOGLE_STT in Pro Admin Panel → API & Secrets).');
  }
  throwIfAborted(params.signal);

  const langMap: Record<string, string> = {
    bn: 'bn-BD',
    'bn-en': 'bn-BD',
    en: 'en-US',
    hi: 'hi-IN',
    ur: 'ur-PK',
    ar: 'ar-SA',
    es: 'es-ES',
    fr: 'fr-FR',
    ja: 'ja-JP',
    tr: 'tr-TR',
    id: 'id-ID',
  };

  const audioBase64 = fs.readFileSync(params.filePath).toString('base64');
  const languageCode = langMap[params.languageHint] || 'bn-BD';

  const response = await fetch(
    `https://speech.googleapis.com/v1/speech:recognize?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        config: {
          encoding: 'MP3',
          sampleRateHertz: 16000,
          languageCode,
          alternativeLanguageCodes: ['en-US', 'hi-IN', 'bn-BD'].filter((l) => l !== languageCode),
          enableAutomaticPunctuation: true,
          enableWordTimeOffsets: true,
          diarizationConfig: params.enableDiarization
            ? { enableSpeakerDiarization: true, minSpeakerCount: 1, maxSpeakerCount: 6 }
            : undefined,
        },
        audio: { content: audioBase64 },
      }),
      signal: params.signal
        ? AbortSignal.any([params.signal, AbortSignal.timeout(120_000)])
        : AbortSignal.timeout(120_000),
    }
  );

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Google Cloud STT failed (${response.status}): ${errText.slice(0, 240)}`);
  }

  const json = await safeParseJsonResponse<{
    results?: Array<{
      languageCode?: string;
      alternatives?: Array<{
        transcript?: string;
        confidence?: number;
        words?: Array<{
          startTime?: string;
          endTime?: string;
          word?: string;
          speakerTag?: number;
          confidence?: number;
        }>;
      }>;
    }>;
  }>(response, 'Google Cloud STT API');

  const parseProtoSec = (t?: string) => (t ? Number(String(t).replace('s', '')) || 0 : 0);
  const segments: RawTranscriptSegment[] = [];
  let cursor = 0;

  for (const res of json.results || []) {
    const alt = res.alternatives?.[0];
    if (!alt?.transcript?.trim()) continue;
    const rawWords = alt.words || [];
    const wordTimings: VoiceStudioWordTiming[] = rawWords
      .filter((w) => w.word?.trim())
      .map((w) => ({
        word: String(w.word).trim(),
        startSec: Math.round(parseProtoSec(w.startTime) * 1000) / 1000,
        endSec: Math.round(Math.max(parseProtoSec(w.startTime) + 0.05, parseProtoSec(w.endTime)) * 1000) / 1000,
        confidence: typeof w.confidence === 'number' ? Math.round(w.confidence * 100) : null,
      }));
    const startSec = wordTimings.length > 0 ? wordTimings[0].startSec : cursor;
    const endSec = wordTimings.length > 0 ? wordTimings[wordTimings.length - 1].endSec : startSec + 3;
    cursor = Math.max(cursor, endSec);
    const speakerTag = rawWords[0]?.speakerTag;
    segments.push({
      startSec: Math.round(startSec * 100) / 100,
      endSec: Math.round(Math.max(startSec + 0.3, endSec) * 100) / 100,
      speakerKey: params.enableDiarization && speakerTag ? `speaker_${speakerTag}` : 'speaker_1',
      text: alt.transcript.trim(),
      language: res.languageCode || languageCode,
      confidence: typeof alt.confidence === 'number' ? Math.round(alt.confidence * 100) : null,
      words: wordTimings.length > 0 ? wordTimings : null,
    });
  }

  return {
    providerUsed: 'google_stt',
    detectedLanguage: json.results?.[0]?.languageCode || languageCode,
    segments,
    retriesUsed: 0,
  };
}

/**
 * Transcribes one audio chunk with configurable priority ordering, automatic retries, failover, and zero hallucination.
 */
export async function transcribeAudioChunkWithFallback(params: {
  userId: number;
  filePath: string;
  mimeType: string;
  durationSec: number;
  languageHint: string;
  requestedProvider: VoiceStudioSttProviderId;
  providerPriority?: Exclude<VoiceStudioSttProviderId, 'auto'>[];
  enableDiarization: boolean;
  removeFillerWords: boolean;
  signal?: AbortSignal;
}): Promise<ChunkTranscriptionResult> {
  const defaultOrder: Exclude<VoiceStudioSttProviderId, 'auto'>[] =
    params.providerPriority && params.providerPriority.length > 0
      ? params.providerPriority
      : ['gemini_transcribe', 'whisper_compat', 'google_stt'];

  const ordered: Exclude<VoiceStudioSttProviderId, 'auto'>[] =
    params.requestedProvider === 'auto'
      ? defaultOrder
      : [
          params.requestedProvider,
          ...defaultOrder.filter((p) => p !== params.requestedProvider),
        ];

  const uniqueOrdered = Array.from(new Set(ordered));
  await loadRuntimeSecretsMap().catch(() => ({}));
  const controls = await getApiKeyControls().catch(() => null);
  const [whisperManaged, googleManaged] = await Promise.all([
    listActiveProviderKeys('WHISPER_STT').catch(() => []),
    listActiveProviderKeys('GOOGLE_STT').catch(() => []),
  ]);
  const whisperReady =
    isProviderControlEnabled('WHISPER_STT', controls) &&
    Boolean(
      getEffectiveBaseUrlSync('WHISPER_STT', 'https://api.openai.com/v1') &&
        (whisperManaged.length > 0 ||
          getDecryptedVaultSecretSync('WHISPER_STT') ||
          (controls?.useEnvFallback !== false && process.env.WHISPER_API_KEY?.trim()))
    );
  const googleReady =
    isProviderControlEnabled('GOOGLE_STT', controls) &&
    Boolean(
      googleManaged.length > 0 ||
        getDecryptedVaultSecretSync('GOOGLE_STT') ||
        (controls?.useEnvFallback !== false && process.env.GOOGLE_STT_API_KEY?.trim())
    );
  const geminiReady = isGeminiConfigured() && isProviderControlEnabled('GEMINI', controls);

  const candidates = uniqueOrdered.filter((id) => {
    if (id === 'gemini_transcribe') return geminiReady;
    if (id === 'whisper_compat') return whisperReady;
    if (id === 'google_stt') return googleReady;
    return false;
  });

  if (candidates.length === 0) {
    throw new Error(
      'No speech-to-text provider is active. Enable Gemini, Whisper STT, or Google Cloud STT in Pro Admin Panel → API & Secrets.'
    );
  }

  const errors: string[] = [];
  let retriesUsed = 0;

  for (let i = 0; i < candidates.length; i++) {
    const providerId = candidates[i];
    if (i > 0) retriesUsed++;
    throwIfAborted(params.signal);
    try {
      let result: ChunkTranscriptionResult;
      if (providerId === 'gemini_transcribe') {
        result = await transcribeChunkWithGemini({
          userId: params.userId,
          filePath: params.filePath,
          mimeType: params.mimeType,
          durationSec: params.durationSec,
          languageHint: params.languageHint,
          enableDiarization: params.enableDiarization,
          removeFillerWords: params.removeFillerWords,
          signal: params.signal,
        });
      } else if (providerId === 'whisper_compat') {
        result = await transcribeChunkWithWhisperCompat({
          filePath: params.filePath,
          mimeType: params.mimeType,
          durationSec: params.durationSec,
          languageHint: params.languageHint,
          signal: params.signal,
        });
      } else {
        result = await transcribeChunkWithGoogleStt({
          filePath: params.filePath,
          languageHint: params.languageHint,
          enableDiarization: params.enableDiarization,
          signal: params.signal,
        });
      }
      return { ...result, retriesUsed };
    } catch (err) {
      if (params.signal?.aborted) {
        throw new Error('Processing cancelled by user.');
      }
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`${providerId}: ${msg}`);
    }
  }

  throw new Error(`All configured transcription engines failed. ${errors.join(' | ')}`);
}
