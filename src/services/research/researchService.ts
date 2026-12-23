import { eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { systemSettings } from '../../db/schema.ts';
import {
  getTextFallbackChain,
  isModelNotFoundError,
  isTransientModelFallbackError,
  markModelUnsupported,
  runWithGeminiFailover,
  sanitizeGeminiError,
  withRetryAndTimeout,
} from '../gemini/serverClient.ts';
import { searchTopicImages, sanitizeExternalImageUrl } from './imageSearchService.ts';
import {
  DEFAULT_ITACHI_RESEARCH_SETTINGS,
  normalizeItachiResearchSettings,
  type ItachiResearchSettings,
  type ResearchFact,
  type ResearchHistoryEvent,
  type ResearchReport,
  type ResearchSource,
  type ResearchSpec,
  type ResearchStatistic,
  type SavedResearchReportSummary,
} from '../../types/research.ts';

const MAX_SAVED_REPORTS_PER_USER = 25;

function reportsKey(userId: number): string {
  return `itachi_research_reports:${userId}`;
}

function settingsKey(userId: number): string {
  return `itachi_research_settings:${userId}`;
}

function extractDomain(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '');
  } catch {
    return rawUrl;
  }
}

export function extractJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    const parsed = JSON.parse(candidate);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    const first = candidate.indexOf('{');
    const last = candidate.lastIndexOf('}');
    if (first >= 0 && last > first) {
      try {
        const parsed = JSON.parse(candidate.slice(first, last + 1));
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
          ? (parsed as Record<string, unknown>)
          : null;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export function buildGroundingSources(grounding: unknown): {
  sources: ResearchSource[];
  supportTexts: Array<{ text: string; sourceIds: string[] }>;
} {
  const meta = grounding as
    | {
        groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
        groundingSupports?: Array<{
          segment?: { text?: string };
          groundingChunkIndices?: number[];
        }>;
      }
    | undefined;

  const chunks = Array.isArray(meta?.groundingChunks) ? meta.groundingChunks : [];
  const supports = Array.isArray(meta?.groundingSupports) ? meta.groundingSupports : [];

  const sources: ResearchSource[] = [];
  const urlToId = new Map<string, string>();
  const chunkIndexToSourceId = new Map<number, string>();

  chunks.forEach((chunk, idx) => {
    const safeUrl = sanitizeExternalImageUrl(chunk?.web?.uri);
    if (!safeUrl) return;
    let id = urlToId.get(safeUrl);
    if (!id) {
      id = `src_${sources.length + 1}`;
      urlToId.set(safeUrl, id);
      const domain = extractDomain(safeUrl);
      const matchedSupport = supports.find((s) =>
        Array.isArray(s.groundingChunkIndices) && s.groundingChunkIndices.includes(idx)
      );
      sources.push({
        id,
        title: (chunk?.web?.title || domain).trim().slice(0, 140),
        url: safeUrl,
        domain,
        snippet: (matchedSupport?.segment?.text || '').trim().slice(0, 260),
      });
    }
    chunkIndexToSourceId.set(idx, id);
  });

  const supportTexts = supports
    .map((s) => {
      const text = (s?.segment?.text || '').trim();
      const ids = Array.from(
        new Set(
          (Array.isArray(s?.groundingChunkIndices) ? s.groundingChunkIndices : [])
            .map((ci) => chunkIndexToSourceId.get(ci))
            .filter((v): v is string => Boolean(v))
        )
      );
      return { text, sourceIds: ids };
    })
    .filter((entry) => entry.text.length > 0 && entry.sourceIds.length > 0);

  return { sources, supportTexts };
}

function normalizeSourceIds(
  rawIds: unknown,
  validIds: Set<string>,
  fallbackText: string,
  supportTexts: Array<{ text: string; sourceIds: string[] }>
): string[] {
  const fromModel = Array.isArray(rawIds)
    ? rawIds
        .map((id) => (typeof id === 'string' ? id.trim() : ''))
        .filter((id) => validIds.has(id))
    : [];
  if (fromModel.length > 0) return Array.from(new Set(fromModel)).slice(0, 4);

  // Best-effort match to genuine grounding support segments using keyword overlap
  const tokens = fallbackText
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 4);
  if (tokens.length === 0 || supportTexts.length === 0) return [];

  const matched = new Set<string>();
  for (const sup of supportTexts) {
    const low = sup.text.toLowerCase();
    let hits = 0;
    for (const tok of tokens) {
      if (low.includes(tok)) hits++;
    }
    if (hits >= Math.min(2, tokens.length)) {
      for (const sid of sup.sourceIds) matched.add(sid);
    }
    if (matched.size >= 3) break;
  }
  return Array.from(matched).slice(0, 3);
}

export function normalizeResearchReportPayload(params: {
  topic: string;
  parsed: Record<string, unknown> | null;
  rawText: string;
  sources: ResearchSource[];
  supportTexts: Array<{ text: string; sourceIds: string[] }>;
  images: ResearchReport['images'];
  providerLabel: string;
}): ResearchReport {
  const { topic, parsed, rawText, sources, supportTexts, images, providerLabel } = params;
  const validSourceIds = new Set(sources.map((s) => s.id));
  const src = parsed || {};

  const summary =
    typeof src.summary === 'string' && src.summary.trim()
      ? src.summary.trim().slice(0, 450)
      : rawText.replace(/```[\s\S]*?```/g, '').trim().slice(0, 380) || `Live web research dossier for ${topic}.`;

  const overview =
    typeof src.overview === 'string' && src.overview.trim()
      ? src.overview.trim().slice(0, 2600)
      : rawText.replace(/```[\s\S]*?```/g, '').trim().slice(0, 2400) || summary;

  const category =
    typeof src.category === 'string' && src.category.trim()
      ? src.category.trim().slice(0, 60)
      : 'Research Dossier';

  const highlights = Array.isArray(src.highlights)
    ? src.highlights
        .map((h) => (typeof h === 'string' ? h.trim() : ''))
        .filter(Boolean)
        .slice(0, 8)
    : [];

  const specifications: ResearchSpec[] = Array.isArray(src.specifications)
    ? src.specifications
        .map((item, idx) => {
          const obj = item as Record<string, unknown>;
          const name = typeof obj?.name === 'string' ? obj.name.trim() : '';
          const value = typeof obj?.value === 'string' ? obj.value.trim() : '';
          if (!name || !value) return null;
          return {
            id: `spec_${idx + 1}`,
            group: typeof obj?.group === 'string' && obj.group.trim() ? obj.group.trim() : 'General',
            name: name.slice(0, 90),
            value: value.slice(0, 200),
            sourceIds: normalizeSourceIds(obj?.sourceIds, validSourceIds, `${name} ${value}`, supportTexts),
          };
        })
        .filter((v): v is ResearchSpec => Boolean(v))
        .slice(0, 18)
    : [];

  const mapHistory = (raw: unknown, prefix: string): ResearchHistoryEvent[] => {
    if (!Array.isArray(raw)) return [];
    return raw
      .map((item, idx) => {
        const obj = item as Record<string, unknown>;
        const date = typeof obj?.date === 'string' ? obj.date.trim() : '';
        const title = typeof obj?.title === 'string' ? obj.title.trim() : '';
        const description = typeof obj?.description === 'string' ? obj.description.trim() : '';
        if (!title && !description) return null;
        return {
          id: `${prefix}_${idx + 1}`,
          date: date.slice(0, 48) || 'Key Era',
          title: (title || date).slice(0, 120),
          description: description.slice(0, 360),
          sourceIds: normalizeSourceIds(
            obj?.sourceIds,
            validSourceIds,
            `${date} ${title} ${description}`,
            supportTexts
          ),
        };
      })
      .filter((v): v is ResearchHistoryEvent => Boolean(v))
      .slice(0, 12);
  };

  const mapFacts = (raw: unknown, prefix: string): ResearchFact[] => {
    if (!Array.isArray(raw)) return [];
    const mapped: Array<ResearchFact | null> = raw.map((item, idx) => {
      const obj = item as Record<string, unknown>;
      const label = typeof obj?.label === 'string' ? obj.label.trim() : '';
      const value = typeof obj?.value === 'string' ? obj.value.trim() : '';
      const detail = typeof obj?.detail === 'string' ? obj.detail.trim() : '';
      if (!label && !value && !detail) return null;
      return {
        id: `${prefix}_${idx + 1}`,
        label: (label || 'Insight').slice(0, 80),
        value: value.slice(0, 160),
        detail: detail.slice(0, 380),
        highlight: Boolean(obj?.highlight),
        sourceIds: normalizeSourceIds(
          obj?.sourceIds,
          validSourceIds,
          `${label} ${value} ${detail}`,
          supportTexts
        ),
      };
    });
    return mapped.filter((v): v is ResearchFact => v !== null).slice(0, 12);
  };

  const statistics: ResearchStatistic[] = Array.isArray(src.statistics)
    ? src.statistics
        .map((item, idx) => {
          const obj = item as Record<string, unknown>;
          const label = typeof obj?.label === 'string' ? obj.label.trim() : '';
          const value = typeof obj?.value === 'string' ? obj.value.trim() : '';
          const context = typeof obj?.context === 'string' ? obj.context.trim() : '';
          if (!label || !value) return null;
          return {
            id: `stat_${idx + 1}`,
            label: label.slice(0, 80),
            value: value.slice(0, 90),
            context: context.slice(0, 180),
            sourceIds: normalizeSourceIds(obj?.sourceIds, validSourceIds, `${label} ${value} ${context}`, supportTexts),
          };
        })
        .filter((v): v is ResearchStatistic => Boolean(v))
        .slice(0, 8)
    : [];

  const relatedTopics = Array.isArray(src.relatedTopics)
    ? src.relatedTopics
        .map((t) => (typeof t === 'string' ? t.trim() : ''))
        .filter((t) => t.length >= 2 && t.length <= 70)
        .slice(0, 8)
    : [];

  const slug = topic
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 28);

  return {
    id: `res_${slug || 'topic'}_${Date.now().toString(36)}`,
    topic,
    category,
    summary,
    overview,
    highlights,
    specifications,
    history: mapHistory(src.history, 'hist'),
    keyFindings: mapFacts(src.keyFindings, 'finding'),
    importantFacts: mapFacts(src.importantFacts, 'fact'),
    statistics,
    importantDates: mapHistory(src.importantDates, 'date'),
    sources,
    relatedTopics,
    images,
    providerLabel,
    createdAt: new Date().toISOString(),
  };
}

export async function runLiveResearch(
  userId: number,
  rawTopic: string
): Promise<{ report?: ResearchReport; error?: string; status?: number }> {
  const topic = rawTopic.trim().slice(0, 120);
  if (topic.length < 2) {
    return { error: 'Please provide a research topic (at least 2 characters).', status: 400 };
  }

  const imagesPromise = searchTopicImages(topic, 8);

  try {
    const chain = getTextFallbackChain('gemini-3.5-flash');
    const prompt = `You are a precision web research engine. Search the web thoroughly for: "${topic}".

Return ONLY a valid JSON object (no extra commentary) strictly grounded in verified web search results with this structure:
{
  "category": "Short 1-3 word category (e.g., Technology Company, GPU Hardware, Fictional Character, Science)",
  "summary": "Crisp 2-sentence executive summary with factual precision",
  "overview": "Detailed 2-3 paragraph factual overview covering what it is, significance, and latest verified developments",
  "highlights": ["3-6 key highlighted takeaways with concrete numbers/dates"],
  "specifications": [
    { "group": "Architecture | Performance | Details", "name": "Spec name", "value": "Verified value" }
  ],
  "history": [
    { "date": "Year or Date", "title": "Milestone title", "description": "Short factual note" }
  ],
  "keyFindings": [
    { "label": "Short theme", "value": "Headline metric or takeaway", "detail": "1-2 factual sentences", "highlight": true }
  ],
  "importantFacts": [
    { "label": "Fact label", "value": "Exact value", "detail": "Supporting context", "highlight": false }
  ],
  "statistics": [
    { "label": "Metric", "value": "Value", "context": "Year/timeframe or note" }
  ],
  "importantDates": [
    { "date": "Date", "title": "Event", "description": "Brief factual context" }
  ],
  "relatedTopics": ["5-7 closely related researchable topics"]
}

Rules:
- Only include "specifications" when the topic genuinely has technical specs, attributes, or profile details; otherwise return [].
- Only include "history" and "importantDates" when relevant factual timeline dates exist; otherwise return [].
- Never fabricate statistics, specs, or URLs. If a detail is unconfirmed, omit it.`;

    const result = await runWithGeminiFailover(
      userId,
      async ({ ai }) => {
        let lastErr: unknown = null;
        for (const model of chain) {
          try {
            return await withRetryAndTimeout(
              () =>
                ai.models.generateContent({
                  model,
                  contents: [{ role: 'user', parts: [{ text: prompt }] }],
                  config: {
                    tools: [{ googleSearch: {} }],
                  },
                }),
              { timeoutMs: 28000, maxRetries: 1 }
            );
          } catch (err) {
            lastErr = err;
            if (isModelNotFoundError(err)) {
              markModelUnsupported(model);
              continue;
            }
            if (isTransientModelFallbackError(err)) {
              continue;
            }
            throw err;
          }
        }
        throw lastErr;
      },
      { endpoint: 'research_query' }
    );

    const images = await imagesPromise;
    const rawText = (result.text || '').trim();
    const grounding = result.candidates?.[0]?.groundingMetadata;
    const { sources, supportTexts } = buildGroundingSources(grounding);
    const parsed = extractJsonObject(rawText);

    const report = normalizeResearchReportPayload({
      topic,
      parsed,
      rawText,
      sources,
      supportTexts,
      images,
      providerLabel: sources.length > 0 ? 'Gemini Web Grounding' : 'Gemini Research Synthesis',
    });

    return { report };
  } catch (err) {
    await imagesPromise.catch(() => []);
    const clean = sanitizeGeminiError(err);
    return { error: clean.message, status: clean.status };
  }
}

export async function runResearchFollowUp(
  userId: number,
  params: {
    topic: string;
    question: string;
    summary: string;
    overview: string;
    keyFindings?: Array<{ label: string; value: string; detail: string }>;
  }
): Promise<{ answer?: string; sources?: ResearchSource[]; error?: string; status?: number }> {
  const topic = params.topic.trim().slice(0, 120);
  const question = params.question.trim().slice(0, 420);
  if (!topic || !question) {
    return { error: 'Topic and follow-up question are required.', status: 400 };
  }

  const findingsContext = (Array.isArray(params.keyFindings) ? params.keyFindings : [])
    .slice(0, 6)
    .map((f) => `- ${f.label}: ${f.value} (${f.detail})`)
    .join('\n');

  const prompt = `Topic under research: "${topic}"
Known context summary: ${params.summary.slice(0, 500)}
Overview snippet: ${params.overview.slice(0, 900)}
${findingsContext ? `Key findings:\n${findingsContext}` : ''}

User follow-up question: "${question}"

Use web search to verify any up-to-date facts and answer clearly in 1-2 crisp paragraphs with concrete details.`;

  try {
    const chain = getTextFallbackChain('gemini-3.5-flash-lite');
    const result = await runWithGeminiFailover(
      userId,
      async ({ ai }) => {
        let lastErr: unknown = null;
        for (const model of chain) {
          try {
            return await withRetryAndTimeout(
              () =>
                ai.models.generateContent({
                  model,
                  contents: [{ role: 'user', parts: [{ text: prompt }] }],
                  config: {
                    tools: [{ googleSearch: {} }],
                  },
                }),
              { timeoutMs: 22000, maxRetries: 1 }
            );
          } catch (err) {
            lastErr = err;
            if (isModelNotFoundError(err)) {
              markModelUnsupported(model);
              continue;
            }
            if (isTransientModelFallbackError(err)) {
              continue;
            }
            throw err;
          }
        }
        throw lastErr;
      },
      { endpoint: 'research_followup' }
    );

    const { sources } = buildGroundingSources(result.candidates?.[0]?.groundingMetadata);
    return {
      answer: (result.text || '').trim() || 'No additional verified details were returned.',
      sources,
    };
  } catch (err) {
    const clean = sanitizeGeminiError(err);
    return { error: clean.message, status: clean.status };
  }
}

async function readUserJson<T>(key: string): Promise<T | null> {
  try {
    const rows = await db
      .select({ value: systemSettings.value })
      .from(systemSettings)
      .where(eq(systemSettings.key, key))
      .limit(1);
    const val = rows[0]?.value;
    return val && typeof val === 'object' ? (val as T) : null;
  } catch {
    return null;
  }
}

async function writeUserJson(key: string, value: Record<string, unknown>): Promise<void> {
  await db
    .insert(systemSettings)
    .values({ key, value, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: { value, updatedAt: new Date() },
    });
}

export async function listUserSavedReports(userId: number): Promise<SavedResearchReportSummary[]> {
  const stored = await readUserJson<{ items?: SavedResearchReportSummary[] }>(reportsKey(userId));
  if (!stored || !Array.isArray(stored.items)) return [];
  return stored.items.filter(
    (item) => item && typeof item.id === 'string' && typeof item.topic === 'string' && item.report
  );
}

export async function saveUserResearchReport(
  userId: number,
  rawReport: ResearchReport
): Promise<SavedResearchReportSummary[]> {
  const current = await listUserSavedReports(userId);
  const id = (rawReport.id || `res_${Date.now().toString(36)}`).slice(0, 80);
  const topic = (rawReport.topic || 'Untitled Research').trim().slice(0, 120);
  const savedAt = new Date().toISOString();

  const sanitizedReport: ResearchReport = {
    ...rawReport,
    id,
    topic,
    category: (rawReport.category || 'Research Dossier').slice(0, 60),
    summary: (rawReport.summary || '').slice(0, 500),
    overview: (rawReport.overview || '').slice(0, 3000),
    sources: Array.isArray(rawReport.sources)
      ? rawReport.sources
          .map((s) => {
            const safeUrl = sanitizeExternalImageUrl(s.url);
            return safeUrl ? { ...s, url: safeUrl } : null;
          })
          .filter((s): s is ResearchSource => Boolean(s))
          .slice(0, 24)
      : [],
    images: Array.isArray(rawReport.images)
      ? rawReport.images
          .map((img) => {
            const safeUrl = sanitizeExternalImageUrl(img.url);
            const safeThumb = sanitizeExternalImageUrl(img.thumbnailUrl || img.url);
            const safePage = sanitizeExternalImageUrl(img.sourcePageUrl) || safeUrl;
            return safeUrl && safeThumb && safePage
              ? { ...img, url: safeUrl, thumbnailUrl: safeThumb, sourcePageUrl: safePage }
              : null;
          })
          .filter((i): i is ResearchReport['images'][number] => Boolean(i))
          .slice(0, 12)
      : [],
    savedAt,
  };

  const entry: SavedResearchReportSummary = {
    id,
    topic,
    category: sanitizedReport.category,
    summary: sanitizedReport.summary,
    sourceCount: sanitizedReport.sources.length,
    imageCount: sanitizedReport.images.length,
    savedAt,
    report: sanitizedReport,
  };

  const next = [entry, ...current.filter((item) => item.id !== id)].slice(0, MAX_SAVED_REPORTS_PER_USER);
  await writeUserJson(reportsKey(userId), { items: next });
  return next;
}

export async function deleteUserSavedReport(
  userId: number,
  reportId: string
): Promise<SavedResearchReportSummary[]> {
  const current = await listUserSavedReports(userId);
  const next = current.filter((item) => item.id !== reportId);
  await writeUserJson(reportsKey(userId), { items: next });
  return next;
}

export async function getUserItachiResearchSettings(userId: number): Promise<ItachiResearchSettings> {
  const stored = await readUserJson<Partial<ItachiResearchSettings>>(settingsKey(userId));
  if (!stored) return { ...DEFAULT_ITACHI_RESEARCH_SETTINGS };
  return normalizeItachiResearchSettings(stored);
}

export async function saveUserItachiResearchSettings(
  userId: number,
  patch: Partial<ItachiResearchSettings>
): Promise<ItachiResearchSettings> {
  const current = await getUserItachiResearchSettings(userId);
  // Never store character data URLs in settings JSON; images stay private on-device
  const merged = normalizeItachiResearchSettings({
    ...current,
    ...patch,
    hasCharacterImage:
      typeof patch.hasCharacterImage === 'boolean'
        ? patch.hasCharacterImage
        : current.hasCharacterImage,
  });
  await writeUserJson(settingsKey(userId), merged as unknown as Record<string, unknown>);
  return merged;
}
