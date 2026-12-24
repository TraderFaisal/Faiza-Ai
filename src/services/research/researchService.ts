import { eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { systemSettings } from '../../db/schema.ts';
import {
  getTextFallbackChain,
  isModelNotFoundError,
  markModelUnsupported,
  runWithGeminiFailover,
} from '../gemini/serverClient.ts';
import {
  executeProviderCompletion,
  getMultiAgentProviderAvailability,
} from '../multiAgent/providerHub.ts';
import { searchTopicImages, sanitizeExternalImageUrl } from './imageSearchService.ts';
import {
  classifyResearchError,
  formatResearchProviderLimitMessage,
  getResearchProviderHealthSnapshot,
  isResearchProviderInCooldown,
  markResearchProviderFailure,
  markResearchProviderSuccess,
  withResearchBackoff,
  type ResearchQuotaCategory,
} from './researchQuotaManager.ts';
import { runIndependentWebSearch } from './webSearchService.ts';
import {
  DEFAULT_ITACHI_RESEARCH_SETTINGS,
  normalizeItachiResearchSettings,
  type ItachiResearchSettings,
  type ResearchDepth,
  type ResearchFact,
  type ResearchHistoryEvent,
  type ResearchReport,
  type ResearchSource,
  type ResearchSpec,
  type ResearchStatistic,
  type SavedResearchReportSummary,
} from '../../types/research.ts';

const MAX_SAVED_REPORTS_PER_USER = 25;
const REPORT_CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_REPORT_CACHE_ENTRIES = 40;
const reportCache = new Map<string, { expiresAt: number; report: ResearchReport }>();
const inflightResearch = new Map<string, Promise<ResearchQueryOutcome>>();

export interface ResearchQueryOutcome {
  report?: ResearchReport;
  error?: string;
  code?: string;
  status?: number;
  exhaustedProviders?: string[];
  searchStatus?: string;
  aiStatus?: string;
  retryAfterSec?: number;
}

export interface ResearchFollowUpOutcome {
  answer?: string;
  sources?: ResearchSource[];
  providerLabel?: string;
  fallbackUsed?: boolean;
  error?: string;
  code?: string;
  status?: number;
  exhaustedProviders?: string[];
}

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
        verificationStatus: 'retrieved',
        relevance: idx < 3 ? 'high' : 'medium',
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
  searchProvider?: string;
  aiProvider?: string;
  researchDepth?: ResearchDepth;
  fallbackUsed?: boolean;
  fallbackReason?: string;
  cached?: boolean;
}): ResearchReport {
  const {
    topic,
    parsed,
    rawText,
    sources,
    supportTexts,
    images,
    providerLabel,
    searchProvider,
    aiProvider,
    researchDepth,
    fallbackUsed,
    fallbackReason,
    cached,
  } = params;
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

  const warnings = Array.isArray(src.warnings)
    ? src.warnings
        .map((w) => (typeof w === 'string' ? w.trim() : ''))
        .filter(Boolean)
        .slice(0, 6)
    : [];

  const conclusions = Array.isArray(src.conclusions)
    ? src.conclusions
        .map((c) => (typeof c === 'string' ? c.trim() : ''))
        .filter(Boolean)
        .slice(0, 6)
    : [];

  const annotatedSources: ResearchSource[] = sources.map((s, idx) => ({
    ...s,
    verificationStatus: s.verificationStatus || (/^https?:\/\//i.test(s.url) ? 'retrieved' : 'unverified'),
    relevance: s.relevance || (idx < 3 ? 'high' : idx < 6 ? 'medium' : 'standard'),
  }));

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
    sources: annotatedSources,
    relatedTopics,
    images,
    providerLabel,
    ...(searchProvider ? { searchProvider } : {}),
    ...(aiProvider ? { aiProvider } : {}),
    ...(researchDepth ? { researchDepth } : {}),
    ...(warnings.length > 0 ? { warnings } : {}),
    ...(conclusions.length > 0 ? { conclusions } : {}),
    ...(typeof fallbackUsed === 'boolean' ? { fallbackUsed } : {}),
    ...(fallbackReason ? { fallbackReason } : {}),
    ...(typeof cached === 'boolean' ? { cached } : {}),
    createdAt: new Date().toISOString(),
  };
}

function buildResearchJsonPrompt(
  topic: string,
  groundedContext?: string,
  depth: ResearchDepth = 'standard'
): string {
  const depthInstruction =
    depth === 'quick'
      ? 'Depth: QUICK (concise overview, 3 highlights, compact specs/facts).'
      : depth === 'deep'
        ? 'Depth: DEEP (detailed analysis, thorough specifications, timeline, warnings, and conclusions).'
        : 'Depth: STANDARD (balanced factual dossier with clear findings and citations).';
  const sourceBlock = groundedContext
    ? `\n\nUse ONLY these verified live web search results (cite their source IDs like "src_1" in "sourceIds"):\n${groundedContext}\n`
    : '';
  return `Research engine task: synthesize a factual JSON dossier for "${topic}". ${depthInstruction}${sourceBlock}
Return ONLY valid JSON (no markdown commentary) with keys:
{
  "category": "1-3 word category",
  "summary": "2 crisp factual sentences",
  "overview": "2-3 short factual paragraphs",
  "highlights": ["3-5 concrete takeaways"],
  "specifications": [{"group":"Details","name":"Spec","value":"Verified value","sourceIds":["src_1"]}],
  "history": [{"date":"Year","title":"Milestone","description":"Short note","sourceIds":["src_1"]}],
  "keyFindings": [{"label":"Theme","value":"Headline","detail":"1 concise sentence","highlight":true,"sourceIds":["src_1"]}],
  "importantFacts": [{"label":"Fact","value":"Value","detail":"Short context","highlight":false,"sourceIds":["src_1"]}],
  "statistics": [{"label":"Metric","value":"Value","context":"Year/note","sourceIds":["src_1"]}],
  "importantDates": [{"date":"Date","title":"Event","description":"Brief note","sourceIds":["src_1"]}],
  "conclusions": ["1-3 grounded takeaway conclusions"],
  "warnings": ["Optional real caveats/limitations/controversies if present in sources"],
  "relatedTopics": ["4-6 related topics"]
}
Rules: Never fabricate numbers, specs, dates, warnings, or URLs. Leave arrays empty [] when unconfirmed. Keep output accurate.`;
}

function formatAiProviderDisplayName(id: string, model?: string): string {
  const base =
    id === 'gemini'
      ? 'Gemini'
      : id === 'groq'
        ? 'Groq'
        : id === 'xai'
          ? 'xAI Grok'
          : id === 'openrouter'
            ? 'OpenRouter'
            : id === 'arena'
              ? 'Arena.ai'
              : id === 'openai_compatible'
                ? 'OpenAI-Compatible'
                : id;
  return model ? `${base} (${model})` : base;
}

async function synthesizeWithMultiProvider(params: {
  userId: number;
  taskId: string;
  endpoint: string;
  systemInstruction: string;
  userPrompt: string;
  jsonMode?: boolean;
  maxOutputTokens: number;
  timeoutMs: number;
  skipGeminiText?: boolean;
}): Promise<{
  text?: string;
  aiProvider?: string;
  failures: Array<{ provider: string; category: ResearchQuotaCategory; message: string }>;
}> {
  const { userId, taskId, endpoint, systemInstruction, userPrompt, jsonMode, maxOutputTokens, timeoutMs } = params;
  const failures: Array<{ provider: string; category: ResearchQuotaCategory; message: string }> = [];

  // 1. Try Gemini text synthesis (WITHOUT googleSearch tool) if not in cooldown
  if (!params.skipGeminiText && !isResearchProviderInCooldown('gemini_text')) {
    const rawChain = getTextFallbackChain('gemini-3.5-flash-lite');
    // Limit to at most 2 Gemini text models to prevent slow loops & excess token burn
    const geminiModels = rawChain.slice(0, 2);
    try {
      const outcome = await runWithGeminiFailover(
        userId,
        async ({ ai }) => {
          let lastErr: unknown = null;
          for (const model of geminiModels) {
            try {
              const response = await withResearchBackoff(
                () =>
                  ai.models.generateContent({
                    model,
                    contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
                    config: {
                      systemInstruction,
                      maxOutputTokens,
                      ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
                    },
                  }),
                { timeoutMs, maxRetries: 1, baseDelayMs: 450, maxDelayMs: 2000 }
              );
              const text = (response.text || '').trim();
              if (!text) {
                throw new Error(`Empty response from ${model}.`);
              }
              return { text, model };
            } catch (err) {
              lastErr = err;
              if (isModelNotFoundError(err)) {
                markModelUnsupported(model);
                continue;
              }
              const classified = classifyResearchError(err);
              if (classified.category === 'QUOTA_EXHAUSTED' || classified.category === 'RATE_LIMIT') {
                // Move to next model or fail out to alternative provider immediately
                continue;
              }
              if (classified.category === 'TRANSIENT' || classified.category === 'TIMEOUT') {
                continue;
              }
              throw err;
            }
          }
          throw lastErr || new Error('Gemini text models unavailable.');
        },
        { endpoint }
      );
      markResearchProviderSuccess('gemini_text', 'Gemini Text', 'ai_model');
      return {
        text: outcome.text,
        aiProvider: formatAiProviderDisplayName('gemini', outcome.model),
        failures,
      };
    } catch (err) {
      const classified = markResearchProviderFailure('gemini_text', 'Gemini Text', 'ai_model', err);
      failures.push({
        provider: 'Gemini Text',
        category: classified.category,
        message: classified.message,
      });
    }
  } else if (!params.skipGeminiText) {
    failures.push({
      provider: 'Gemini Text',
      category: 'RATE_LIMIT',
      message: 'Temporarily in cooldown after hitting a limit.',
    });
  }

  // 2. Automatically fail over to any other enabled & configured AI provider (Arena, Groq, xAI Grok, OpenRouter, OpenAI-Compat)
  const availability = await getMultiAgentProviderAvailability().catch(() => []);
  const externalProviders = availability.filter((p) => p.id !== 'gemini' && p.configured);

  for (const ext of externalProviders) {
    const healthId = `llm_${ext.id}`;
    if (isResearchProviderInCooldown(healthId)) {
      failures.push({
        provider: ext.label,
        category: 'RATE_LIMIT',
        message: 'Temporarily in cooldown after hitting a limit.',
      });
      continue;
    }
    try {
      const completion = await executeProviderCompletion({
        userId,
        agentId: 'research',
        taskId,
        preferredProvider: ext.id,
        preferredModel: ext.supportedModels[0],
        systemInstruction,
        userPrompt,
        jsonMode,
        timeoutMs: Math.min(timeoutMs, 22_000),
        maxRetries: 1,
      });
      const text = (completion.text || '').trim();
      if (!text) {
        throw new Error(`Empty response from ${ext.label}.`);
      }
      markResearchProviderSuccess(healthId, ext.label, 'ai_model');
      return {
        text,
        aiProvider: formatAiProviderDisplayName(completion.provider, completion.model),
        failures,
      };
    } catch (err) {
      const classified = markResearchProviderFailure(healthId, ext.label, 'ai_model', err);
      failures.push({
        provider: ext.label,
        category: classified.category,
        message: classified.message,
      });
    }
  }

  if (externalProviders.length === 0 && failures.every((f) => f.provider === 'Gemini Text')) {
    // Let caller clearly know no backup LLM provider is enabled/configured yet
  }

  return { failures };
}

function cacheReport(key: string, report: ResearchReport): void {
  if (reportCache.size >= MAX_REPORT_CACHE_ENTRIES) {
    const firstKey = reportCache.keys().next().value;
    if (firstKey) reportCache.delete(firstKey);
  }
  reportCache.set(key, {
    expiresAt: Date.now() + REPORT_CACHE_TTL_MS,
    report,
  });
}

export async function runLiveResearch(
  userId: number,
  rawTopic: string,
  options: { forceRefresh?: boolean; depth?: ResearchDepth } = {}
): Promise<ResearchQueryOutcome> {
  const topic = rawTopic.trim().slice(0, 120);
  if (topic.length < 2) {
    return { error: 'Please provide a research topic (at least 2 characters).', status: 400 };
  }
  const depth: ResearchDepth =
    options.depth === 'quick' || options.depth === 'deep' ? options.depth : 'standard';
  const maxOutputTokens = depth === 'quick' ? 1400 : depth === 'deep' ? 2800 : 2048;
  const maxSources = depth === 'quick' ? 4 : depth === 'deep' ? 10 : 8;

  const cacheKey = `${topic.toLowerCase()}::${depth}`;
  if (!options.forceRefresh) {
    const cached = reportCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return {
        report: {
          ...cached.report,
          researchDepth: depth,
          cached: true,
        },
      };
    }
  }

  // Deduplicate identical concurrent requests to avoid wasting quota
  const existing = inflightResearch.get(cacheKey);
  if (existing && !options.forceRefresh) {
    return existing;
  }

  const runPromise = (async (): Promise<ResearchQueryOutcome> => {
    const imagesPromise = searchTopicImages(topic, 8);
    const searchFailures: Array<{ provider: string; category: ResearchQuotaCategory; message: string }> = [];
    let fallbackReason: string | undefined;

    // STEP A: Attempt Gemini Web Grounding ONLY if its separate grounding quota is NOT in cooldown.
    // Single fast model attempt (no retry storm across every model when Google Search grounding quota is exhausted).
    if (!isResearchProviderInCooldown('gemini_google_search')) {
      try {
        const groundingModel = 'gemini-3.5-flash-lite';
        const prompt = buildResearchJsonPrompt(topic, undefined, depth);
        const result = await runWithGeminiFailover(
          userId,
          async ({ ai }) =>
            withResearchBackoff(
              () =>
                ai.models.generateContent({
                  model: groundingModel,
                  contents: [{ role: 'user', parts: [{ text: prompt }] }],
                  config: {
                    tools: [{ googleSearch: {} }],
                    maxOutputTokens,
                  },
                }),
              { timeoutMs: 22_000, maxRetries: 0 }
            ),
          { endpoint: 'research_query_grounded', model: groundingModel }
        );

        const rawText = (result.text || '').trim();
        const grounding = result.candidates?.[0]?.groundingMetadata;
        const { sources, supportTexts } = buildGroundingSources(grounding);
        const parsed = extractJsonObject(rawText);

        if (rawText && (sources.length > 0 || parsed)) {
          markResearchProviderSuccess('gemini_google_search', 'Gemini Web Grounding', 'web_search');
          const images = await imagesPromise;
          const report = normalizeResearchReportPayload({
            topic,
            parsed,
            rawText,
            sources,
            supportTexts,
            images,
            providerLabel:
              sources.length > 0
                ? 'Google Search Grounding + Gemini'
                : 'Gemini Research Synthesis',
            searchProvider: sources.length > 0 ? 'Google Search Grounding' : 'Gemini',
            aiProvider: `Gemini (${groundingModel})`,
            researchDepth: depth,
            fallbackUsed: false,
          });
          cacheReport(cacheKey, report);
          return { report };
        }
        fallbackReason = 'Gemini Web Grounding returned an empty response; switched to live web search fallback.';
      } catch (err) {
        const classified = markResearchProviderFailure(
          'gemini_google_search',
          'Gemini Web Grounding',
          'web_search',
          err
        );
        searchFailures.push({
          provider: 'Gemini Web Grounding',
          category: classified.category,
          message: classified.message,
        });
        fallbackReason = classified.isLimitError
          ? `Gemini Web Grounding reached its ${classified.category === 'QUOTA_EXHAUSTED' ? 'quota' : 'rate'} limit (429); switched automatically to independent live web search.`
          : 'Gemini Web Grounding was unavailable; switched automatically to independent live web search.';
      }
    } else {
      searchFailures.push({
        provider: 'Gemini Web Grounding',
        category: 'QUOTA_EXHAUSTED',
        message: 'Skipped during quota cooldown to protect latency and API limits.',
      });
      fallbackReason = 'Gemini Web Grounding is in quota cooldown; using independent live web search.';
    }

    // STEP B: Independent Live Web Search (Wikipedia, DuckDuckGo Instant Answer, DuckDuckGo Web, Wikidata)
    const webSearch = await runIndependentWebSearch(topic, {
      maxSources,
      includeWebLite: depth !== 'quick',
    });
    for (const f of webSearch.failures) {
      searchFailures.push(f);
    }

    if (webSearch.sources.length === 0 && webSearch.structuredFacts.length === 0) {
      await imagesPromise.catch(() => []);
      const formatted = formatResearchProviderLimitMessage({
        searchFailures,
        aiFailures: [],
        hasLiveWebSources: false,
      });
      return {
        error: formatted.message,
        code: formatted.code,
        status: formatted.status,
        exhaustedProviders: formatted.exhaustedProviders,
        searchStatus: 'unavailable',
        aiStatus: 'skipped_no_sources',
      };
    }

    // STEP C: Synthesize retrieved real web sources via Multi-Provider AI (Gemini text first -> Arena/Groq/xAI/OpenRouter/OpenAI-Compat)
    const prompt = buildResearchJsonPrompt(topic, webSearch.contextText, depth);
    const aiOutcome = await synthesizeWithMultiProvider({
      userId,
      taskId: `res_${Date.now().toString(36)}`,
      endpoint: 'research_query_synthesis',
      systemInstruction:
        'You are FAIZA Research Intelligence. Synthesize strictly factual JSON strictly from the provided live web search sources. Never invent URLs, dates, warnings, or statistics.',
      userPrompt: prompt,
      jsonMode: true,
      maxOutputTokens,
      timeoutMs: depth === 'deep' ? 28_000 : 24_000,
    });

    if (!aiOutcome.text || !aiOutcome.aiProvider) {
      await imagesPromise.catch(() => []);
      const formatted = formatResearchProviderLimitMessage({
        searchFailures,
        aiFailures: aiOutcome.failures,
        hasLiveWebSources: webSearch.sources.length > 0,
      });
      return {
        error: formatted.message,
        code: formatted.code,
        status: formatted.status,
        exhaustedProviders: formatted.exhaustedProviders,
        searchStatus: webSearch.providersUsed.join(', ') || 'ok',
        aiStatus: 'unavailable',
      };
    }

    const images = await imagesPromise;
    const parsed = extractJsonObject(aiOutcome.text);
    const supportTexts = webSearch.sources.map((s) => ({
      text: `${s.title} ${s.snippet}`.trim(),
      sourceIds: [s.id],
    }));

    const searchLabel = webSearch.providersUsed.length > 0
      ? webSearch.providersUsed.join(', ')
      : 'Live Web Search';

    // Ensure related topics include verified DuckDuckGo suggestions if LLM returned none
    const mergedParsed: Record<string, unknown> = { ...(parsed || {}) };
    if (
      (!Array.isArray(mergedParsed.relatedTopics) || mergedParsed.relatedTopics.length === 0) &&
      webSearch.relatedTopics.length > 0
    ) {
      mergedParsed.relatedTopics = webSearch.relatedTopics;
    }
    if (
      (!Array.isArray(mergedParsed.importantFacts) || mergedParsed.importantFacts.length === 0) &&
      webSearch.structuredFacts.length > 0
    ) {
      mergedParsed.importantFacts = webSearch.structuredFacts.slice(0, 6).map((f) => ({
        label: f.label,
        value: f.value,
        detail: `Retrieved from live web sources (${searchLabel}).`,
        highlight: false,
        sourceIds: webSearch.sources[0] ? [webSearch.sources[0].id] : [],
      }));
    }

    const report = normalizeResearchReportPayload({
      topic,
      parsed: mergedParsed,
      rawText: aiOutcome.text,
      sources: webSearch.sources,
      supportTexts,
      images,
      providerLabel: `${searchLabel} + ${aiOutcome.aiProvider}`,
      searchProvider: searchLabel,
      aiProvider: aiOutcome.aiProvider,
      researchDepth: depth,
      fallbackUsed: true,
      fallbackReason,
    });

    cacheReport(cacheKey, report);
    return { report };
  })();

  inflightResearch.set(cacheKey, runPromise);
  try {
    return await runPromise;
  } finally {
    inflightResearch.delete(cacheKey);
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
): Promise<ResearchFollowUpOutcome> {
  const topic = params.topic.trim().slice(0, 120);
  const question = params.question.trim().slice(0, 420);
  if (!topic || !question) {
    return { error: 'Topic and follow-up question are required.', status: 400 };
  }

  const findingsContext = (Array.isArray(params.keyFindings) ? params.keyFindings : [])
    .slice(0, 4)
    .map((f) => `- ${f.label}: ${f.value}`)
    .join('\n');

  // STEP A: Try grounded follow-up only if Google Search grounding is healthy
  if (!isResearchProviderInCooldown('gemini_google_search')) {
    try {
      const groundingModel = 'gemini-3.5-flash-lite';
      const prompt = `Topic: "${topic}"\nSummary: ${params.summary.slice(0, 320)}\n${findingsContext ? `Findings:\n${findingsContext}\n` : ''}Follow-up question: "${question}"\nVerify up-to-date facts via web search and reply concisely in 1-2 short paragraphs.`;
      const result = await runWithGeminiFailover(
        userId,
        async ({ ai }) =>
          withResearchBackoff(
            () =>
              ai.models.generateContent({
                model: groundingModel,
                contents: [{ role: 'user', parts: [{ text: prompt }] }],
                config: {
                  tools: [{ googleSearch: {} }],
                  maxOutputTokens: 700,
                },
              }),
            { timeoutMs: 18_000, maxRetries: 0 }
          ),
        { endpoint: 'research_followup_grounded', model: groundingModel }
      );
      const text = (result.text || '').trim();
      if (text) {
        markResearchProviderSuccess('gemini_google_search', 'Gemini Web Grounding', 'web_search');
        const { sources } = buildGroundingSources(result.candidates?.[0]?.groundingMetadata);
        return {
          answer: text,
          sources,
          providerLabel: `Google Search Grounding + Gemini (${groundingModel})`,
          fallbackUsed: false,
        };
      }
    } catch (err) {
      markResearchProviderFailure('gemini_google_search', 'Gemini Web Grounding', 'web_search', err);
    }
  }

  // STEP B: Independent web search + multi-provider follow-up synthesis
  const webSearch = await runIndependentWebSearch(`${topic} ${question.slice(0, 60)}`, {
    maxSources: 5,
    includeWebLite: true,
  });

  const userPrompt = `Topic: "${topic}"
Known summary: ${params.summary.slice(0, 360)}
${findingsContext ? `Key findings:\n${findingsContext}` : ''}
${webSearch.contextText ? `\nFresh live web sources:\n${webSearch.contextText.slice(0, 2600)}` : ''}

Follow-up question: "${question}"
Answer clearly and concisely in 1-2 factual paragraphs. Do not fabricate unverified facts.`;

  const aiOutcome = await synthesizeWithMultiProvider({
    userId,
    taskId: `fu_${Date.now().toString(36)}`,
    endpoint: 'research_followup_synthesis',
    systemInstruction:
      'You are FAIZA Research Intelligence. Answer accurately using the provided context and live web sources.',
    userPrompt,
    jsonMode: false,
    maxOutputTokens: 700,
    timeoutMs: 18_000,
  });

  if (!aiOutcome.text || !aiOutcome.aiProvider) {
    const formatted = formatResearchProviderLimitMessage({
      searchFailures: webSearch.failures,
      aiFailures: aiOutcome.failures,
      hasLiveWebSources: webSearch.sources.length > 0,
    });
    return {
      error: formatted.message,
      code: formatted.code,
      status: formatted.status,
      exhaustedProviders: formatted.exhaustedProviders,
    };
  }

  const searchLabel = webSearch.providersUsed.join(', ') || 'Research Context';
  return {
    answer: aiOutcome.text,
    sources: webSearch.sources,
    providerLabel: `${searchLabel} + ${aiOutcome.aiProvider}`,
    fallbackUsed: true,
  };
}

export async function getResearchProviderStatus() {
  const [health, aiProviders] = await Promise.all([
    Promise.resolve(getResearchProviderHealthSnapshot()),
    getMultiAgentProviderAvailability().catch(() => []),
  ]);

  return {
    webSearch: health.filter((h) => h.scope === 'web_search'),
    aiModels: health.filter((h) => h.scope === 'ai_model'),
    configuredProviders: aiProviders.map((p) => ({
      id: p.id,
      label: p.label,
      configured: p.configured,
      source: p.source,
    })),
    cachedReportsCount: reportCache.size,
  };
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
