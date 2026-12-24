import { sanitizeExternalImageUrl } from './imageSearchService.ts';
import {
  markResearchProviderFailure,
  markResearchProviderSuccess,
  isResearchProviderInCooldown,
  type ResearchQuotaCategory,
} from './researchQuotaManager.ts';
import type { ResearchSource } from '../../types/research.ts';

export interface WebSearchFailure {
  provider: string;
  category: ResearchQuotaCategory;
  message: string;
}

export interface WebSearchResult {
  sources: ResearchSource[];
  structuredFacts: Array<{ label: string; value: string }>;
  relatedTopics: string[];
  contextText: string;
  providersUsed: string[];
  failures: WebSearchFailure[];
}

const USER_AGENT = 'FAIZA-Research-Intelligence/3.0 (Educational Research Engine)';
const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 80;
const searchCache = new Map<string, { expiresAt: number; result: WebSearchResult }>();

function extractDomain(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '');
  } catch {
    return rawUrl;
  }
}

function stripHtml(raw: string): string {
  return raw
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function unwrapDuckDuckGoUrl(rawHref: string): string | null {
  if (!rawHref) return null;
  let candidate = rawHref.trim();
  if (candidate.startsWith('//')) {
    candidate = `https:${candidate}`;
  }
  try {
    const parsed = new URL(candidate);
    if (parsed.hostname.includes('duckduckgo.com')) {
      const uddg = parsed.searchParams.get('uddg');
      if (uddg) {
        return sanitizeExternalImageUrl(decodeURIComponent(uddg));
      }
      return null;
    }
    return sanitizeExternalImageUrl(parsed.toString());
  } catch {
    return null;
  }
}

async function fetchWithTimeout(url: string, timeoutMs = 6500): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json,text/html;q=0.9,*/*;q=0.8',
      },
    });
    if (!res.ok) {
      const err = new Error(`HTTP ${res.status} from ${extractDomain(url)}`) as Error & { status?: number };
      err.status = res.status;
      throw err;
    }
    return res;
  } finally {
    clearTimeout(timer);
  }
}

async function searchWikipedia(topic: string): Promise<{
  sources: Array<Omit<ResearchSource, 'id'>>;
  facts: Array<{ label: string; value: string }>;
}> {
  const searchUrl =
    `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(topic)}` +
    `&gsrlimit=4&prop=extracts|info&exintro=1&explaintext=1&exchars=520&inprop=url&format=json`;
  const res = await fetchWithTimeout(searchUrl, 6500);
  const data = (await res.json()) as {
    query?: { pages?: Record<string, { index?: number; title?: string; extract?: string; fullurl?: string }> };
  };
  const pagesObj = data?.query?.pages;
  if (!pagesObj) return { sources: [], facts: [] };

  const sorted = Object.values(pagesObj).sort((a, b) => (a.index ?? 99) - (b.index ?? 99));
  const sources: Array<Omit<ResearchSource, 'id'>> = [];
  for (const page of sorted) {
    const url = sanitizeExternalImageUrl(page.fullurl);
    const title = (page.title || '').trim();
    const snippet = (page.extract || '').replace(/\s+/g, ' ').trim().slice(0, 420);
    if (!url || !title) continue;
    sources.push({
      title: title.slice(0, 140),
      url,
      domain: extractDomain(url),
      snippet,
    });
  }
  return { sources, facts: [] };
}

async function searchDuckDuckGoInstant(topic: string): Promise<{
  sources: Array<Omit<ResearchSource, 'id'>>;
  facts: Array<{ label: string; value: string }>;
  relatedTopics: string[];
}> {
  const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(topic)}&format=json&no_html=1&skip_disambig=1`;
  const res = await fetchWithTimeout(url, 6000);
  const data = (await res.json()) as {
    Heading?: string;
    AbstractText?: string;
    AbstractURL?: string;
    AbstractSource?: string;
    OfficialWebsite?: string;
    Infobox?: { content?: Array<{ label?: string; value?: unknown; data_type?: string }> };
    RelatedTopics?: Array<{ Text?: string; FirstURL?: string; Topics?: Array<{ Text?: string; FirstURL?: string }> }>;
  };

  const sources: Array<Omit<ResearchSource, 'id'>> = [];
  const facts: Array<{ label: string; value: string }> = [];
  const relatedTopics: string[] = [];

  const abstractUrl = sanitizeExternalImageUrl(data.AbstractURL);
  if (abstractUrl && (data.AbstractText || data.Heading)) {
    sources.push({
      title: (data.Heading || data.AbstractSource || extractDomain(abstractUrl)).slice(0, 140),
      url: abstractUrl,
      domain: extractDomain(abstractUrl),
      snippet: (data.AbstractText || '').replace(/\s+/g, ' ').trim().slice(0, 380),
    });
  }

  const officialUrl = sanitizeExternalImageUrl(data.OfficialWebsite);
  if (officialUrl && officialUrl !== abstractUrl) {
    sources.push({
      title: `${data.Heading || topic} — Official Site`.slice(0, 140),
      url: officialUrl,
      domain: extractDomain(officialUrl),
      snippet: 'Official website linked via DuckDuckGo Instant Answer.',
    });
  }

  const infoItems = Array.isArray(data.Infobox?.content) ? data.Infobox!.content! : [];
  for (const item of infoItems.slice(0, 10)) {
    const label = typeof item?.label === 'string' ? item.label.trim() : '';
    const rawVal = item?.value;
    const value =
      typeof rawVal === 'string'
        ? rawVal.trim()
        : typeof rawVal === 'number'
          ? String(rawVal)
          : '';
    if (label && value && item?.data_type !== 'instance') {
      facts.push({ label: label.slice(0, 80), value: value.slice(0, 180) });
    }
  }

  const relatedRaw = Array.isArray(data.RelatedTopics) ? data.RelatedTopics : [];
  for (const entry of relatedRaw) {
    if (entry.Text) {
      const short = entry.Text.split(' - ')[0].trim();
      if (short.length >= 2 && short.length <= 65 && !relatedTopics.includes(short)) {
        relatedTopics.push(short);
      }
      if (relatedTopics.length >= 6) break;
    } else if (Array.isArray(entry.Topics)) {
      for (const sub of entry.Topics) {
        if (sub.Text) {
          const short = sub.Text.split(' - ')[0].trim();
          if (short.length >= 2 && short.length <= 65 && !relatedTopics.includes(short)) {
            relatedTopics.push(short);
          }
          if (relatedTopics.length >= 6) break;
        }
      }
    }
  }

  return { sources, facts, relatedTopics };
}

export function parseDuckDuckGoLiteHtml(html: string, limit = 6): Array<Omit<ResearchSource, 'id'>> {
  const results: Array<Omit<ResearchSource, 'id'>> = [];
  const linkRe = /<a[^>]*class=["'][^"']*result-link[^"']*["'][^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  const snippetRe = /<td[^>]*class=["'][^"']*result-snippet[^"']*["'][^>]*>([\s\S]*?)<\/td>/gi;

  const links: Array<{ url: string; title: string }> = [];
  let match: RegExpExecArray | null;
  while ((match = linkRe.exec(html)) !== null && links.length < limit * 2) {
    const safeUrl = unwrapDuckDuckGoUrl(match[1]);
    const title = stripHtml(match[2]).slice(0, 140);
    if (safeUrl && title) {
      links.push({ url: safeUrl, title });
    }
  }

  const snippets: string[] = [];
  while ((match = snippetRe.exec(html)) !== null && snippets.length < limit * 2) {
    snippets.push(stripHtml(match[1]).slice(0, 320));
  }

  for (let i = 0; i < links.length && results.length < limit; i++) {
    results.push({
      title: links[i].title,
      url: links[i].url,
      domain: extractDomain(links[i].url),
      snippet: snippets[i] || '',
    });
  }
  return results;
}

async function searchDuckDuckGoLite(topic: string, limit = 5): Promise<Array<Omit<ResearchSource, 'id'>>> {
  const url = `https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(topic)}`;
  const res = await fetchWithTimeout(url, 6500);
  const html = await res.text();
  return parseDuckDuckGoLiteHtml(html, limit);
}

async function searchWikidata(topic: string): Promise<Array<{ label: string; value: string }>> {
  const url =
    `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(topic)}` +
    `&language=en&limit=2&format=json`;
  const res = await fetchWithTimeout(url, 5500);
  const data = (await res.json()) as {
    search?: Array<{ label?: string; description?: string; id?: string }>;
  };
  const items = Array.isArray(data.search) ? data.search : [];
  const facts: Array<{ label: string; value: string }> = [];
  for (const item of items) {
    if (item.label && item.description) {
      facts.push({
        label: item.label.slice(0, 80),
        value: item.description.slice(0, 180),
      });
    }
  }
  return facts;
}

export async function runIndependentWebSearch(
  rawTopic: string,
  options: { maxSources?: number; includeWebLite?: boolean } = {}
): Promise<WebSearchResult> {
  const topic = rawTopic.trim().slice(0, 120);
  const maxSources = Math.max(2, Math.min(10, options.maxSources ?? 8));
  const includeWebLite = options.includeWebLite !== false;
  const cacheKey = `${topic.toLowerCase()}::${maxSources}::${includeWebLite ? 'full' : 'lite'}`;

  const cached = searchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.result;
  }

  const rawSources: Array<Omit<ResearchSource, 'id'>> = [];
  const structuredFacts: Array<{ label: string; value: string }> = [];
  const relatedTopics: string[] = [];
  const providersUsed: string[] = [];
  const failures: WebSearchFailure[] = [];

  const tasks: Promise<void>[] = [];

  if (!isResearchProviderInCooldown('wikipedia_search')) {
    tasks.push(
      searchWikipedia(topic)
        .then((res) => {
          markResearchProviderSuccess('wikipedia_search', 'Wikipedia Search', 'web_search');
          if (res.sources.length > 0) {
            providersUsed.push('Wikipedia');
            rawSources.push(...res.sources);
          }
        })
        .catch((err) => {
          const classified = markResearchProviderFailure('wikipedia_search', 'Wikipedia Search', 'web_search', err);
          failures.push({
            provider: 'Wikipedia Search',
            category: classified.category,
            message: classified.message,
          });
        })
    );
  }

  if (!isResearchProviderInCooldown('duckduckgo_instant')) {
    tasks.push(
      searchDuckDuckGoInstant(topic)
        .then((res) => {
          markResearchProviderSuccess('duckduckgo_instant', 'DuckDuckGo Instant Answer', 'web_search');
          if (res.sources.length > 0 || res.facts.length > 0) {
            providersUsed.push('DuckDuckGo Instant');
            rawSources.push(...res.sources);
            structuredFacts.push(...res.facts);
            relatedTopics.push(...res.relatedTopics);
          }
        })
        .catch((err) => {
          const classified = markResearchProviderFailure(
            'duckduckgo_instant',
            'DuckDuckGo Instant Answer',
            'web_search',
            err
          );
          failures.push({
            provider: 'DuckDuckGo Instant Answer',
            category: classified.category,
            message: classified.message,
          });
        })
    );
  }

  if (includeWebLite && !isResearchProviderInCooldown('duckduckgo_web')) {
    tasks.push(
      searchDuckDuckGoLite(topic, 6)
        .then((res) => {
          markResearchProviderSuccess('duckduckgo_web', 'DuckDuckGo Web', 'web_search');
          if (res.length > 0) {
            providersUsed.push('DuckDuckGo Web');
            rawSources.push(...res);
          }
        })
        .catch((err) => {
          const classified = markResearchProviderFailure('duckduckgo_web', 'DuckDuckGo Web', 'web_search', err);
          failures.push({
            provider: 'DuckDuckGo Web',
            category: classified.category,
            message: classified.message,
          });
        })
    );
  }

  if (!isResearchProviderInCooldown('wikidata_search')) {
    tasks.push(
      searchWikidata(topic)
        .then((res) => {
          markResearchProviderSuccess('wikidata_search', 'Wikidata', 'web_search');
          if (res.length > 0) {
            structuredFacts.push(...res);
          }
        })
        .catch((err) => {
          const classified = markResearchProviderFailure('wikidata_search', 'Wikidata', 'web_search', err);
          failures.push({
            provider: 'Wikidata',
            category: classified.category,
            message: classified.message,
          });
        })
    );
  }

  await Promise.all(tasks);

  // Dedupe sources by canonical URL
  const seenUrls = new Set<string>();
  const sources: ResearchSource[] = [];
  for (const s of rawSources) {
    const key = s.url.split('#')[0].replace(/\/+$/, '').toLowerCase();
    if (seenUrls.has(key)) continue;
    seenUrls.add(key);
    sources.push({
      id: `src_${sources.length + 1}`,
      ...s,
    });
    if (sources.length >= maxSources) break;
  }

  // Dedupe facts
  const seenFacts = new Set<string>();
  const dedupedFacts = structuredFacts.filter((f) => {
    const k = `${f.label.toLowerCase()}:${f.value.toLowerCase()}`;
    if (seenFacts.has(k)) return false;
    seenFacts.add(k);
    return true;
  }).slice(0, 12);

  // Build compact token-efficient context (~4500 chars max)
  const sourceLines = sources.map((s) =>
    `[${s.id}] ${s.title} (${s.domain})\nURL: ${s.url}\nSnippet: ${s.snippet || 'No excerpt.'}`
  );
  const factLines = dedupedFacts.map((f) => `- ${f.label}: ${f.value}`);
  const combined = [
    sourceLines.length > 0 ? `VERIFIED WEB SOURCES:\n${sourceLines.join('\n\n')}` : '',
    factLines.length > 0 ? `STRUCTURED FACTS:\n${factLines.join('\n')}` : '',
  ]
    .filter(Boolean)
    .join('\n\n')
    .slice(0, 4600);

  const result: WebSearchResult = {
    sources,
    structuredFacts: dedupedFacts,
    relatedTopics: Array.from(new Set(relatedTopics)).slice(0, 7),
    contextText: combined,
    providersUsed: Array.from(new Set(providersUsed)),
    failures,
  };

  if (sources.length > 0) {
    if (searchCache.size >= MAX_CACHE_ENTRIES) {
      const firstKey = searchCache.keys().next().value;
      if (firstKey) searchCache.delete(firstKey);
    }
    searchCache.set(cacheKey, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      result,
    });
  }

  return result;
}
