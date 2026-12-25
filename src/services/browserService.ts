import { and, desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { browserBookmarks, browserHistory, browserSettings } from '../db/schema.ts';
import type {
  BrowserBookmark,
  BrowserExtractedLink,
  BrowserHistoryEntry,
  BrowserPageContent,
  BrowserSearchResponse,
  BrowserSearchResult,
  BrowserSettingsData,
} from '../types/faiza.ts';
import {
  getTextFallbackChain,
  isModelNotFoundError,
  isTransientModelFallbackError,
  markModelUnsupported,
  runWithGeminiFailover,
  sanitizeGeminiError,
  withRetryAndTimeout,
} from './gemini/serverClient.ts';
import { executeOrchestratedCompletion } from './aiOrchestrator/orchestrator.ts';
import { assertSafePublicUrl, safeExternalFetch } from './publicApisEngine.ts';

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 && code < 1114111 ? String.fromCharCode(code) : '';
    });
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function checkIframeAllowed(headers: Headers): boolean {
  const xfo = (headers.get('x-frame-options') || '').trim().toLowerCase();
  if (xfo === 'deny' || xfo === 'sameorigin' || xfo.startsWith('allow-from')) {
    return false;
  }
  const csp = (headers.get('content-security-policy') || '').toLowerCase();
  if (csp.includes('frame-ancestors')) {
    const match = csp.match(/frame-ancestors\s+([^;]+)/);
    const directive = match ? match[1].trim() : '';
    if (!directive || directive === "'none'" || directive === "'self'") {
      return false;
    }
    if (!directive.includes('*')) {
      return false;
    }
  }
  return true;
}

export function extractReadablePage(
  html: string,
  finalUrl: string,
  statusCode: number,
  contentType: string,
  headers: Headers
): BrowserPageContent {
  let domain = '';
  try {
    domain = new URL(finalUrl).hostname.replace(/^www\./, '');
  } catch {
    domain = finalUrl;
  }

  const isHtml =
    contentType.includes('text/html') ||
    contentType.includes('application/xhtml') ||
    /<html|<body|<title/i.test(html.slice(0, 1000));

  if (!isHtml) {
    return {
      url: finalUrl,
      finalUrl,
      domain,
      title: domain,
      description: `Raw ${contentType || 'text'} document`,
      textContent: html.slice(0, 24000),
      headings: [],
      links: [],
      iframeAllowed: checkIframeAllowed(headers),
      statusCode,
      contentType,
      fetchedAt: new Date().toISOString(),
    };
  }

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const ogTitleMatch = html.match(
    /<meta[^>]+(?:property|name)=["']og:title["'][^>]+content=["']([\s\S]*?)["']/i
  );
  const metaDescMatch =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([\s\S]*?)["']/i) ||
    html.match(/<meta[^>]+content=["']([\s\S]*?)["'][^>]+name=["']description["']/i) ||
    html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([\s\S]*?)["']/i);

  const title = stripTags(ogTitleMatch?.[1] || titleMatch?.[1] || '') || domain;
  const description = stripTags(metaDescMatch?.[1] || '').slice(0, 400);

  // Clean out scripts, styles, svgs, noscript before reading headings & body
  const cleanedHtml = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ');

  const headings: string[] = [];
  const headingRegex = /<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi;
  let hMatch: RegExpExecArray | null;
  while ((hMatch = headingRegex.exec(cleanedHtml)) !== null && headings.length < 24) {
    const cleanH = stripTags(hMatch[1]);
    if (cleanH.length >= 2 && !headings.includes(cleanH)) {
      headings.push(cleanH.slice(0, 180));
    }
  }

  const links: BrowserExtractedLink[] = [];
  const seenHrefs = new Set<string>();
  const linkRegex = /<a[^>]+href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let lMatch: RegExpExecArray | null;
  while ((lMatch = linkRegex.exec(cleanedHtml)) !== null && links.length < 45) {
    const rawHref = decodeHtmlEntities(lMatch[1].trim());
    if (!rawHref || rawHref.startsWith('javascript:') || rawHref.startsWith('mailto:')) continue;
    try {
      const resolved = new URL(rawHref, finalUrl);
      if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') continue;
      const hrefStr = resolved.toString();
      if (seenHrefs.has(hrefStr)) continue;
      const text = stripTags(lMatch[2]).slice(0, 120);
      if (text.length < 2) continue;
      seenHrefs.add(hrefStr);
      links.push({ text, href: hrefStr });
    } catch {
      // ignore invalid link
    }
  }

  // Prefer <article> or <main> if large enough, else full body
  const mainMatch =
    cleanedHtml.match(/<article[^>]*>([\s\S]*?)<\/article>/i) ||
    cleanedHtml.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  const contentSource =
    mainMatch && stripTags(mainMatch[1]).length > 260 ? mainMatch[1] : cleanedHtml;

  const textWithBreaks = contentSource
    .replace(/<\/(p|div|li|tr|h[1-6]|blockquote|section|article)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');

  const lines = decodeHtmlEntities(textWithBreaks)
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length >= 2);

  const textContent = lines.join('\n\n').slice(0, 22000);

  return {
    url: finalUrl,
    finalUrl,
    domain,
    title,
    description,
    textContent,
    headings,
    links,
    iframeAllowed: checkIframeAllowed(headers),
    statusCode,
    contentType,
    fetchedAt: new Date().toISOString(),
  };
}

export async function recordBrowserHistory(params: {
  userId: number;
  url: string;
  title: string;
  entryType: 'PAGE' | 'SEARCH';
  query?: string | null;
}) {
  try {
    await db.insert(browserHistory).values({
      userId: params.userId,
      url: params.url.slice(0, 2000),
      title: (params.title || params.url).slice(0, 250),
      entryType: params.entryType,
      query: params.query ? params.query.slice(0, 400) : null,
    });
  } catch {
    // non-fatal history log error
  }
}

export async function fetchReadableWebpage(
  userId: number,
  rawUrl: string,
  saveToHistory = true
): Promise<BrowserPageContent> {
  let normalized = rawUrl.trim();
  if (!/^https?:\/\//i.test(normalized)) {
    normalized = `https://${normalized}`;
  }
  await assertSafePublicUrl(normalized);

  const { finalUrl, response, bodyText } = await safeExternalFetch(normalized, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (compatible; FAIZA-InbuiltBrowser/1.0; +https://faiza-assistant.local)',
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,text/plain;q=0.8,*/*;q=0.5',
    },
    timeoutMs: 12000,
    maxRedirects: 3,
    maxBytes: 450 * 1024,
  });

  if (!response.ok && response.status >= 400) {
    throw new Error(`Website responded with HTTP ${response.status} ${response.statusText || ''}`.trim());
  }

  const contentType = (response.headers.get('content-type') || 'text/html').toLowerCase();
  const page = extractReadablePage(bodyText, finalUrl, response.status, contentType, response.headers);

  if (saveToHistory) {
    await recordBrowserHistory({
      userId,
      url: page.finalUrl,
      title: page.title,
      entryType: 'PAGE',
    });
  }

  return page;
}

export async function searchWebWithGemini(
  userId: number,
  rawQuery: string
): Promise<BrowserSearchResponse> {
  const query = rawQuery.trim();
  if (!query) {
    return {
      query: '',
      answerSummary: '',
      results: [],
      provider: 'gemini-google-search',
      error: 'Search query is required.',
    };
  }

  try {
    const chain = getTextFallbackChain('gemini-3.5-flash-lite');
    const result = await runWithGeminiFailover(userId, async ({ ai }) => {
      let lastErr: unknown = null;
      for (const model of chain) {
        try {
          return await withRetryAndTimeout(
            () =>
              ai.models.generateContent({
                model,
                contents: [
                  {
                    role: 'user',
                    parts: [
                      {
                        text: `Search the web for: "${query}". Provide a concise, accurate, factual synthesis with key findings and verified details from the search results.`,
                      },
                    ],
                  },
                ],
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
    });

    const candidate = result.candidates?.[0];
    const grounding = candidate?.groundingMetadata as
      | {
          groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
          groundingSupports?: Array<{
            segment?: { text?: string };
            groundingChunkIndices?: number[];
          }>;
        }
      | undefined;

    const chunks = grounding?.groundingChunks || [];
    const supports = grounding?.groundingSupports || [];
    const results: BrowserSearchResult[] = [];
    const seenUrls = new Set<string>();

    chunks.forEach((chunk, idx) => {
      const uri = chunk.web?.uri?.trim();
      if (!uri || seenUrls.has(uri)) return;
      seenUrls.add(uri);
      let sourceDomain = uri;
      try {
        sourceDomain = new URL(uri).hostname.replace(/^www\./, '');
      } catch {
        // ignore
      }
      const matchedSupport = supports.find((s) => (s.groundingChunkIndices || []).includes(idx));
      results.push({
        title: (chunk.web?.title || sourceDomain).trim(),
        url: uri,
        snippet: (matchedSupport?.segment?.text || '').trim().slice(0, 260),
        sourceDomain,
      });
    });

    const answerSummary = (result.text || '').trim();
    const searchUrl = `faiza://search?q=${encodeURIComponent(query)}`;

    await recordBrowserHistory({
      userId,
      url: searchUrl,
      title: `Search: ${query}`,
      entryType: 'SEARCH',
      query,
    });

    return {
      query,
      answerSummary,
      results,
      provider: 'Google Search Grounding (Gemini)',
    };
  } catch (err) {
    // Seamless cross-provider failover via Universal AI Orchestrator
    try {
      const orch = await executeOrchestratedCompletion({
        userId,
        module: 'browser_search',
        systemInstruction:
          'You are FAIZA Browser AI. Give a clear, factual, concise synthesis for the user search query. Be transparent that live grounding links are unavailable during failover.',
        messages: [{ role: 'user', content: `Query: "${query}"` }],
      });
      if (orch.text.trim()) {
        await recordBrowserHistory({
          userId,
          url: `faiza://search?q=${encodeURIComponent(query)}`,
          title: `Search: ${query}`,
          entryType: 'SEARCH',
          query,
        });
        return {
          query,
          answerSummary: orch.text.trim(),
          results: [],
          provider: `${orch.provider} (${orch.model}) — Failover`,
        };
      }
    } catch {
      // Fall through to honest error message below
    }
    const clean = sanitizeGeminiError(err);
    return {
      query,
      answerSummary: '',
      results: [],
      provider: 'Google Search Grounding (Gemini)',
      error: `${clean.message} Configure an active AI provider key in Settings > AI Providers or Admin Panel > API Keys.`,
    };
  }
}

export async function askAiAboutWebpage(
  userId: number,
  params: {
    mode: 'summarize' | 'translate' | 'explain' | 'extract' | 'qa' | 'compare';
    url?: string;
    title?: string;
    textContent?: string;
    question?: string;
    targetLanguage?: string;
    comparePages?: Array<{ title: string; url: string; textContent: string }>;
  }
): Promise<{ success: boolean; answer: string; error?: string; status?: number }> {
  try {
    let prompt = '';
    if (params.mode === 'compare' && Array.isArray(params.comparePages) && params.comparePages.length >= 2) {
      const serialized = params.comparePages
        .slice(0, 4)
        .map(
          (p, i) =>
            `--- SOURCE ${i + 1}: ${p.title} (${p.url}) ---\n${p.textContent.slice(0, 4500)}`
        )
        .join('\n\n');
      prompt = `Compare the following ${params.comparePages.length} webpages objectively. Highlight key similarities, differences, unique facts, reliability/source context, and a concise recommendation.\n\n${serialized}`;
    } else {
      let body = (params.textContent || '').trim();
      let title = params.title || params.url || 'Webpage';
      if (!body && params.url) {
        const fetched = await fetchReadableWebpage(userId, params.url, false);
        body = fetched.textContent;
        title = fetched.title;
      }
      if (!body) {
        return {
          success: false,
          answer: '',
          error: 'No readable webpage content available to analyze.',
        };
      }
      const trimmedBody = body.slice(0, 14000);
      if (params.mode === 'summarize') {
        prompt = `Summarize this webpage ("${title}", ${params.url || ''}) clearly with an executive summary and 4-6 key bullet points based ONLY on the extracted text below:\n\n${trimmedBody}`;
      } else if (params.mode === 'translate') {
        const lang = (params.targetLanguage || 'Bangla').trim();
        prompt = `Translate the main content and key takeaways of this webpage ("${title}") naturally into ${lang}. Preserve key technical terms accurately.\n\n${trimmedBody}`;
      } else if (params.mode === 'explain') {
        prompt = `Explain the content of this webpage ("${title}") in simple, clear terms as if explaining to an intelligent friend, breaking down complex jargon.\n\n${trimmedBody}`;
      } else if (params.mode === 'extract') {
        prompt = `Extract the most important facts, statistics, dates, entities, and actionable takeaways from this webpage ("${title}") in structured bullet points.\n\n${trimmedBody}`;
      } else {
        const q = (params.question || '').trim() || 'What is this page about?';
        prompt = `Answer this question using ONLY the extracted content of webpage "${title}" (${params.url || ''}). If the answer is not present in the page, clearly say so.\n\nQuestion: ${q}\n\nPage Content:\n${trimmedBody}`;
      }
    }

    const chain = getTextFallbackChain('gemini-3.5-flash-lite');
    const resp = await runWithGeminiFailover(userId, async ({ ai }) => {
      let lastErr: unknown = null;
      for (const model of chain) {
        try {
          return await withRetryAndTimeout(
            () =>
              ai.models.generateContent({
                model,
                contents: [{ role: 'user', parts: [{ text: prompt }] }],
              }),
            { timeoutMs: 25000, maxRetries: 1 }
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
    });

    return {
      success: true,
      answer: (resp.text || '').trim() || 'No summary generated.',
    };
  } catch (err) {
    const clean = sanitizeGeminiError(err);
    return {
      success: false,
      answer: '',
      status: clean.status,
      error: clean.message,
    };
  }
}

export async function getBrowserSettings(userId: number): Promise<BrowserSettingsData> {
  const [existing] = await db
    .select()
    .from(browserSettings)
    .where(eq(browserSettings.userId, userId))
    .limit(1);

  if (existing) {
    return {
      searchEngine: existing.searchEngine === 'duckduckgo' ? 'duckduckgo' : 'gemini_web',
      homeUrl: existing.homeUrl,
      readerModeDefault: existing.readerModeDefault,
      safeSearch: existing.safeSearch,
      blockTrackers: existing.blockTrackers,
    };
  }

  const [created] = await db
    .insert(browserSettings)
    .values({ userId })
    .onConflictDoNothing()
    .returning();

  return {
    searchEngine: created?.searchEngine === 'duckduckgo' ? 'duckduckgo' : 'gemini_web',
    homeUrl: created?.homeUrl || 'https://en.wikipedia.org/wiki/Artificial_intelligence',
    readerModeDefault: created?.readerModeDefault ?? true,
    safeSearch: created?.safeSearch ?? true,
    blockTrackers: created?.blockTrackers ?? true,
  };
}

export async function updateBrowserSettings(
  userId: number,
  patch: Partial<BrowserSettingsData>
): Promise<BrowserSettingsData> {
  const current = await getBrowserSettings(userId);
  let nextHomeUrl = current.homeUrl;
  if (typeof patch.homeUrl === 'string' && patch.homeUrl.trim()) {
    await assertSafePublicUrl(patch.homeUrl.trim());
    nextHomeUrl = patch.homeUrl.trim();
  }

  const next: BrowserSettingsData = {
    searchEngine:
      patch.searchEngine === 'duckduckgo' || patch.searchEngine === 'gemini_web'
        ? patch.searchEngine
        : current.searchEngine,
    homeUrl: nextHomeUrl,
    readerModeDefault:
      typeof patch.readerModeDefault === 'boolean'
        ? patch.readerModeDefault
        : current.readerModeDefault,
    safeSearch: typeof patch.safeSearch === 'boolean' ? patch.safeSearch : current.safeSearch,
    blockTrackers:
      typeof patch.blockTrackers === 'boolean' ? patch.blockTrackers : current.blockTrackers,
  };

  await db
    .insert(browserSettings)
    .values({ userId, ...next, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: browserSettings.userId,
      set: { ...next, updatedAt: new Date() },
    });

  return next;
}

export async function listBookmarks(userId: number): Promise<BrowserBookmark[]> {
  const rows = await db
    .select()
    .from(browserBookmarks)
    .where(eq(browserBookmarks.userId, userId))
    .orderBy(desc(browserBookmarks.createdAt))
    .limit(200);

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    url: r.url,
    folder: r.folder,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function addBookmark(
  userId: number,
  payload: { url: string; title: string; folder?: string }
): Promise<BrowserBookmark> {
  const cleanUrl = (await assertSafePublicUrl(payload.url)).toString();
  const cleanTitle = (payload.title || cleanUrl).trim().slice(0, 200);
  const folder = (payload.folder || 'General').trim().slice(0, 60) || 'General';

  const [row] = await db
    .insert(browserBookmarks)
    .values({ userId, url: cleanUrl, title: cleanTitle, folder })
    .onConflictDoUpdate({
      target: [browserBookmarks.userId, browserBookmarks.url],
      set: { title: cleanTitle, folder },
    })
    .returning();

  return {
    id: row.id,
    title: row.title,
    url: row.url,
    folder: row.folder,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function removeBookmark(userId: number, bookmarkId: string): Promise<boolean> {
  const deleted = await db
    .delete(browserBookmarks)
    .where(and(eq(browserBookmarks.id, bookmarkId), eq(browserBookmarks.userId, userId)))
    .returning();
  return deleted.length > 0;
}

export async function listBrowserHistory(userId: number, limit = 60): Promise<BrowserHistoryEntry[]> {
  const rows = await db
    .select()
    .from(browserHistory)
    .where(eq(browserHistory.userId, userId))
    .orderBy(desc(browserHistory.visitedAt))
    .limit(Math.min(150, Math.max(1, limit)));

  return rows.map((r) => ({
    id: r.id,
    url: r.url,
    title: r.title,
    entryType: r.entryType === 'SEARCH' ? 'SEARCH' : 'PAGE',
    query: r.query ?? null,
    visitedAt: r.visitedAt.toISOString(),
  }));
}

export async function clearBrowserHistory(userId: number): Promise<void> {
  await db.delete(browserHistory).where(eq(browserHistory.userId, userId));
}
