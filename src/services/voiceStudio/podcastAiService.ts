import crypto from 'node:crypto';
import { executeOrchestratedCompletion } from '../aiOrchestrator/orchestrator.ts';
import {
  DEFAULT_CHAT_MODEL,
  runWithGeminiFailover,
  withRetryAndTimeout,
} from '../gemini/serverClient.ts';
import type {
  VoiceStudioHighlight,
  VoiceStudioHighlightCategory,
  VoiceStudioPodcastTools,
  VoiceStudioSegment,
  VoiceStudioSpeaker,
  VoiceStudioTranslatedSegment,
  VoiceStudioTranslationStyle,
} from '../../types/voiceStudio.ts';
import { formatTimestampReadable } from './exportService.ts';

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = String(raw || '').trim();
  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : cleaned;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    const parsed = JSON.parse(candidate.slice(start, end + 1));
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

async function runTextGeneration(params: {
  userId: number;
  systemPrompt: string;
  userPrompt: string;
}): Promise<{ text: string; providerUsed: string }> {
  try {
    const model = 'gemini-3.5-flash-lite';
    const text = await runWithGeminiFailover(
      params.userId,
      async ({ ai }) => {
        const interaction = await withRetryAndTimeout(
          () =>
            ai.interactions.create({
              model,
              system_instruction: params.systemPrompt,
              input: params.userPrompt,
              store: false,
            }),
          { timeoutMs: 75_000, maxRetries: 1 }
        );
        return (interaction.output_text || '').trim();
      },
      { endpoint: 'voice_studio_ai_tools', model }
    );
    if (text) {
      return { text, providerUsed: `gemini:${model}` };
    }
  } catch {
    // Fall through to Universal AI Orchestrator (DeepSeek / fallback providers)
  }

  const orchestrated = await executeOrchestratedCompletion({
    userId: params.userId,
    module: 'voice_studio',
    systemInstruction: params.systemPrompt,
    messages: [{ role: 'user', content: params.userPrompt }],
    jsonMode: true,
    temperature: 0.25,
    maxOutputTokens: 4096,
    preferredModel: DEFAULT_CHAT_MODEL,
  });

  const content = String(orchestrated.text || '').trim();
  if (!content) {
    throw new Error('AI text service returned an empty response. Please try again.');
  }
  return {
    text: content,
    providerUsed: `${orchestrated.provider || 'orchestrator'}:${orchestrated.model || 'auto'}`,
  };
}

/**
 * Generates grammar-, punctuation-, and terminology-polished copy for each segment
 * WITHOUT altering the preserved originalText.
 */
export async function generateCorrectedTranscript(params: {
  userId: number;
  segments: VoiceStudioSegment[];
}): Promise<{
  providerUsed: string;
  corrections: Array<{ segmentId: string; correctedText: string }>;
}> {
  if (params.segments.length === 0) {
    return { providerUsed: 'none', corrections: [] };
  }

  const batchSize = 35;
  const corrections: Array<{ segmentId: string; correctedText: string }> = [];
  let providerUsed = 'gemini';

  for (let i = 0; i < params.segments.length; i += batchSize) {
    const slice = params.segments.slice(i, i + batchSize);
    const payload = slice.map((s) => ({
      segmentIndex: s.segmentIndex,
      text: s.originalText || s.text,
    }));

    const { text: raw, providerUsed: used } = await runTextGeneration({
      userId: params.userId,
      systemPrompt:
        'You are a careful multilingual transcript proofreader. Fix only punctuation, sentence casing, obvious ASR spelling errors, proper noun capitalization, and grammar while keeping the exact language, script (Bengali/Hindi/Urdu/Arabic/English/Banglish), and meaning unchanged. NEVER add new facts or rewrite the speaker’s voice. Output strictly valid JSON.',
      userPrompt: `Correct the transcript segments below and return identical segmentIndex values.

Input JSON:
${JSON.stringify(payload)}

Return ONLY valid JSON:
{
  "segments": [
    { "segmentIndex": 0, "correctedText": "Corrected line here." }
  ]
}`,
    });
    providerUsed = used;

    const parsed = extractJsonObject(raw);
    const list = Array.isArray(parsed?.segments)
      ? (parsed.segments as Array<{ segmentIndex?: number; correctedText?: string }>)
      : [];
    const lookup = new Map<number, string>();
    for (const item of list) {
      if (typeof item.segmentIndex === 'number' && typeof item.correctedText === 'string' && item.correctedText.trim()) {
        lookup.set(item.segmentIndex, item.correctedText.trim());
      }
    }

    for (const seg of slice) {
      corrections.push({
        segmentId: seg.id,
        correctedText: lookup.get(seg.segmentIndex) || seg.originalText || seg.text,
      });
    }
  }

  return { providerUsed, corrections };
}

const STYLE_INSTRUCTIONS: Record<VoiceStudioTranslationStyle, string> = {
  natural: 'Use natural, fluent phrasing that reads accurately for general viewers.',
  formal: 'Use formal, broadcast-newsroom tone appropriate for professional audiences.',
  conversational: 'Use warm, natural spoken podcast tone while keeping meaning faithful.',
  subtitle_friendly: 'Use concise, fast-to-read phrasing optimized for on-screen video subtitles.',
};

export async function translateTranscriptSegments(params: {
  userId: number;
  segments: VoiceStudioSegment[];
  targetLanguage: string;
  style?: VoiceStudioTranslationStyle;
}): Promise<{
  providerUsed: string;
  translationStyle: VoiceStudioTranslationStyle;
  segments: VoiceStudioTranslatedSegment[];
  fullText: string;
}> {
  if (params.segments.length === 0) {
    throw new Error('No transcript segments available to translate.');
  }

  const style: VoiceStudioTranslationStyle = params.style || 'natural';
  const batchSize = 35;
  const translated: VoiceStudioTranslatedSegment[] = [];
  let providerUsed = 'gemini';

  for (let i = 0; i < params.segments.length; i += batchSize) {
    const slice = params.segments.slice(i, i + batchSize);
    const payload = slice.map((s) => ({
      segmentIndex: s.segmentIndex,
      text: s.text,
    }));

    const { text: raw, providerUsed: used } = await runTextGeneration({
      userId: params.userId,
      systemPrompt: `You are a professional subtitle translator. Preserve meaning, context, tone, and exact segmentIndex mapping. ${STYLE_INSTRUCTIONS[style]} Never omit lines or add extra commentary. Output strictly valid JSON.`,
      userPrompt: `Translate every transcript segment below into target language "${params.targetLanguage}" (style: ${style}).
Keep proper nouns and technical terms accurate.

Input segments JSON:
${JSON.stringify(payload)}

Return ONLY valid JSON:
{
  "segments": [
    { "segmentIndex": 0, "text": "Translated text here" }
  ]
}`,
    });
    providerUsed = used;

    const parsed = extractJsonObject(raw);
    const list = Array.isArray(parsed?.segments)
      ? (parsed.segments as Array<{ segmentIndex?: number; text?: string }>)
      : [];
    const lookup = new Map<number, string>();
    for (const item of list) {
      if (typeof item.segmentIndex === 'number' && typeof item.text === 'string' && item.text.trim()) {
        lookup.set(item.segmentIndex, item.text.trim());
      }
    }

    for (const seg of slice) {
      translated.push({
        segmentId: seg.id,
        segmentIndex: seg.segmentIndex,
        speakerKey: seg.speakerKey,
        startSec: seg.startSec,
        endSec: seg.endSec,
        text: lookup.get(seg.segmentIndex) || seg.text,
        originalText: seg.text,
      });
    }
  }

  return {
    providerUsed,
    translationStyle: style,
    segments: translated,
    fullText: translated.map((s) => s.text).join('\n'),
  };
}

export async function generatePodcastToolsFromTranscript(params: {
  userId: number;
  title: string;
  segments: VoiceStudioSegment[];
  speakers: VoiceStudioSpeaker[];
  outputLanguage?: string;
}): Promise<VoiceStudioPodcastTools> {
  if (params.segments.length === 0) {
    throw new Error('Transcribe the audio/video first before generating Podcast AI insights.');
  }

  const spMap = new Map(params.speakers.map((s) => [s.labelKey, s.displayName]));
  const formattedTranscript = params.segments
    .slice(0, 450)
    .map(
      (s) =>
        `[${formatTimestampReadable(s.startSec)} | ${Math.round(s.startSec)}s] ${
          spMap.get(s.speakerKey) || s.speakerKey
        }: ${s.text}`
    )
    .join('\n')
    .slice(0, 30_000);

  const langInstruction =
    params.outputLanguage && params.outputLanguage !== 'auto'
      ? `Write all generated content in "${params.outputLanguage}".`
      : 'Write all generated content in the primary language of the transcript (preserving Bengali in Bengali script if the transcript is Bengali).';

  const { text: raw, providerUsed } = await runTextGeneration({
    userId: params.userId,
    systemPrompt:
      'You are an editorial podcast & broadcast producer. Every summary, note, quote, topic, chapter, speaker summary, Q&A, action item, title, keyword, and hashtag MUST be strictly grounded in the provided transcript. Never invent facts, guests, sponsors, or quotes not present in the transcript. Output strictly valid JSON.',
    userPrompt: `Project title: ${params.title}
${langInstruction}

Transcript with timestamps:
${formattedTranscript}

Return ONLY valid JSON matching this schema:
{
  "summary": "2-4 sentence grounded summary",
  "detailedNotes": "Structured multi-paragraph detailed notes grounded strictly in transcript",
  "keyPoints": ["5-8 key takeaways"],
  "importantQuotes": ["2-5 exact memorable quotes from the transcript"],
  "topics": ["4-8 topics discussed"],
  "chapters": [
    { "title": "Short chapter title", "startSec": 0, "summary": "1 sentence summary" }
  ],
  "speakerSummaries": [
    { "speaker": "Speaker name from transcript", "summary": "What this speaker contributed" }
  ],
  "qna": [
    { "question": "Question raised or answered in the transcript", "answer": "Grounded answer" }
  ],
  "actionItems": ["Concrete action items mentioned in the transcript (empty array if none)"],
  "educationalNotes": ["Key concepts or lessons explained (empty array if none)"],
  "titles": ["5 accurate episode title suggestions"],
  "youtubeDescription": "Engaging YouTube description with chapter timestamps",
  "socialCaption": "Ready-to-post caption",
  "socialPosts": ["2-3 short platform-ready social posts grounded in transcript"],
  "keywords": ["8-12 SEO keywords"],
  "hashtags": ["#Tag1", "#Tag2", "#Tag3", "#Tag4", "#Tag5", "#Tag6"]
}`,
  });

  const parsed = extractJsonObject(raw);
  if (!parsed) {
    throw new Error('Could not parse structured Podcast AI output. Please try again.');
  }

  const toList = (val: unknown, max = 16): string[] =>
    Array.isArray(val)
      ? val.map((item) => String(item || '').trim()).filter(Boolean).slice(0, max)
      : [];

  const chapters = Array.isArray(parsed.chapters)
    ? (parsed.chapters as Array<{ title?: unknown; startSec?: unknown; summary?: unknown }>)
        .map((c) => ({
          title: String(c.title || '').trim(),
          startSec: Math.max(0, Math.round(Number(c.startSec) || 0)),
          summary: String(c.summary || '').trim(),
        }))
        .filter((c) => c.title)
        .slice(0, 24)
    : [];

  const speakerSummaries = Array.isArray(parsed.speakerSummaries)
    ? (parsed.speakerSummaries as Array<{ speaker?: unknown; summary?: unknown }>)
        .map((s) => ({
          speaker: String(s.speaker || '').trim(),
          summary: String(s.summary || '').trim(),
        }))
        .filter((s) => s.speaker && s.summary)
        .slice(0, 12)
    : [];

  const qna = Array.isArray(parsed.qna)
    ? (parsed.qna as Array<{ question?: unknown; answer?: unknown }>)
        .map((q) => ({
          question: String(q.question || '').trim(),
          answer: String(q.answer || '').trim(),
        }))
        .filter((q) => q.question && q.answer)
        .slice(0, 12)
    : [];

  return {
    summary: typeof parsed.summary === 'string' ? parsed.summary.trim() : '',
    detailedNotes: typeof parsed.detailedNotes === 'string' ? parsed.detailedNotes.trim() : '',
    keyPoints: toList(parsed.keyPoints, 12),
    importantQuotes: toList(parsed.importantQuotes, 8),
    topics: toList(parsed.topics, 12),
    chapters,
    speakerSummaries,
    qna,
    actionItems: toList(parsed.actionItems, 12),
    educationalNotes: toList(parsed.educationalNotes, 12),
    titles: toList(parsed.titles, 8),
    youtubeDescription: typeof parsed.youtubeDescription === 'string' ? parsed.youtubeDescription.trim() : '',
    socialCaption: typeof parsed.socialCaption === 'string' ? parsed.socialCaption.trim() : '',
    socialPosts: toList(parsed.socialPosts, 6),
    keywords: toList(parsed.keywords, 16),
    hashtags: toList(parsed.hashtags, 16).map((h) => (h.startsWith('#') ? h : `#${h}`)),
    providerUsed,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Detects compelling highlight moments grounded strictly in actual transcript timestamps.
 * Never claims highlights are guaranteed to go viral.
 */
export async function detectHighlightsFromTranscript(params: {
  userId: number;
  title: string;
  durationSec: number;
  segments: VoiceStudioSegment[];
  speakers: VoiceStudioSpeaker[];
}): Promise<VoiceStudioHighlight[]> {
  if (params.segments.length === 0) {
    throw new Error('Transcribe the media first before detecting highlight clips.');
  }

  const spMap = new Map(params.speakers.map((s) => [s.labelKey, s.displayName]));
  const formatted = params.segments
    .slice(0, 400)
    .map(
      (s) =>
        `[${s.startSec.toFixed(1)}s - ${s.endSec.toFixed(1)}s] ${
          spMap.get(s.speakerKey) || s.speakerKey
        }: ${s.text}`
    )
    .join('\n')
    .slice(0, 26_000);

  const { text: raw } = await runTextGeneration({
    userId: params.userId,
    systemPrompt:
      'You are an editorial video producer identifying useful, self-contained clip moments from a transcript. Stay strictly within actual timestamps present in the transcript. Do NOT promise or claim virality or guaranteed views. Output strictly valid JSON.',
    userPrompt: `Project: ${params.title} (duration: ${Math.max(1, Math.round(params.durationSec))}s)

Transcript:
${formatted}

Identify 2 to 6 meaningful highlight segments matching:
- important_discussion
- educational
- motivational
- interesting_question
- memorable_quote
- short_clip

Return ONLY valid JSON:
{
  "highlights": [
    {
      "title": "Short descriptive title",
      "category": "educational",
      "startSec": 0,
      "endSec": 25,
      "reason": "Why this moment stands out in the discussion",
      "captionSuggestion": "Concise caption suggestion for this clip"
    }
  ]
}`,
  });

  const parsed = extractJsonObject(raw);
  const rawList = Array.isArray(parsed?.highlights) ? parsed.highlights : [];
  const allowedCategories: VoiceStudioHighlightCategory[] = [
    'important_discussion',
    'educational',
    'motivational',
    'interesting_question',
    'memorable_quote',
    'short_clip',
  ];
  const maxDur = Math.max(1, params.durationSec);

  return rawList
    .map((item) => {
      const h = item as Record<string, unknown>;
      const startSec = Math.max(0, Math.min(maxDur - 0.5, Number(h.startSec) || 0));
      const endSec = Math.max(startSec + 1, Math.min(maxDur, Number(h.endSec) || startSec + 15));
      const cat = allowedCategories.includes(h.category as VoiceStudioHighlightCategory)
        ? (h.category as VoiceStudioHighlightCategory)
        : 'short_clip';
      return {
        id: crypto.randomUUID(),
        title: String(h.title || '').trim().slice(0, 100),
        category: cat,
        startSec: Math.round(startSec * 100) / 100,
        endSec: Math.round(endSec * 100) / 100,
        reason: String(h.reason || '').trim().slice(0, 300),
        captionSuggestion: String(h.captionSuggestion || '').trim().slice(0, 200),
      };
    })
    .filter((h) => h.title)
    .slice(0, 10);
}
