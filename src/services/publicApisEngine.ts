import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';
import { and, asc, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { db, pool } from '../db/index.ts';
import { publicApis, publicApiSyncState } from '../db/schema.ts';
import type {
  PublicApiIntegrationGuide,
  PublicApiRecord,
  PublicApiSyncState,
  PublicApiTestResult,
} from '../types/faiza.ts';

export const PUBLIC_APIS_SOURCE_URL =
  'https://raw.githubusercontent.com/public-apis/public-apis/master/README.md';
const SYNC_STATE_ID = 'public-apis';
const STALE_AFTER_MS = 24 * 60 * 60 * 1000;
const MAX_FETCH_BYTES = 350 * 1024;
const DOC_CACHE_TTL_MS = 12 * 60 * 60 * 1000;

let activeSyncPromise: Promise<{
  synced: boolean;
  fromCache: boolean;
  totalApis: number;
  totalCategories: number;
  status: PublicApiSyncState['status'];
  warning?: string;
}> | null = null;

// ---------------- SSRF Protection ----------------

function isPrivateOrBlockedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 0 && parts[2] === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 benchmark
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function isPrivateOrBlockedIp(ip: string): boolean {
  const clean = ip.split('%')[0].trim().toLowerCase();
  const ver = net.isIP(clean);
  if (ver === 4) return isPrivateOrBlockedIpv4(clean);
  if (ver === 6) {
    if (clean === '::' || clean === '::1') return true;
    if (clean.startsWith('fe8') || clean.startsWith('fe9') || clean.startsWith('fea') || clean.startsWith('feb')) {
      return true; // fe80::/10 link-local
    }
    if (clean.startsWith('fc') || clean.startsWith('fd')) return true; // fc00::/7 ULA
    if (clean.startsWith('ff')) return true; // multicast
    if (clean.startsWith('::ffff:')) {
      const mapped = clean.slice('::ffff:'.length);
      if (net.isIP(mapped) === 4) return isPrivateOrBlockedIpv4(mapped);
    }
    return false;
  }
  return true;
}

export async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Invalid URL format.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// URLs are permitted.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Embedded credentials in URLs are not permitted.');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal'
  ) {
    throw new Error('Access to internal, local, or metadata hostnames is blocked.');
  }

  if (net.isIP(host)) {
    if (isPrivateOrBlockedIp(host)) {
      throw new Error('Access to loopback, private, or link-local IP addresses is blocked.');
    }
    return parsed;
  }

  const records = await dns.lookup(host, { all: true }).catch(() => []);
  if (!records || records.length === 0) {
    throw new Error(`Could not resolve public DNS host "${host}".`);
  }
  for (const rec of records) {
    if (isPrivateOrBlockedIp(rec.address)) {
      throw new Error(`Host "${host}" resolved to a restricted internal IP address.`);
    }
  }
  return parsed;
}

async function readLimitedText(resp: Response, maxBytes = MAX_FETCH_BYTES): Promise<string> {
  if (!resp.body) {
    const txt = await resp.text();
    return txt.slice(0, maxBytes);
  }
  const reader = resp.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        const remaining = maxBytes - total;
        if (remaining <= 0) break;
        chunks.push(value.length > remaining ? value.subarray(0, remaining) : value);
        total += Math.min(value.length, remaining);
        if (total >= maxBytes) break;
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  return Buffer.concat(chunks).toString('utf8');
}

export async function safeExternalFetch(
  rawUrl: string,
  init: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    timeoutMs?: number;
    maxRedirects?: number;
    maxBytes?: number;
  } = {}
): Promise<{ finalUrl: string; response: Response; bodyText: string; latencyMs: number }> {
  let currentUrl = (await assertSafePublicUrl(rawUrl)).toString();
  const maxRedirects = init.maxRedirects ?? 2;
  const timeoutMs = init.timeoutMs ?? 10000;
  const started = Date.now();

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const resp = await fetch(currentUrl, {
      method: init.method || 'GET',
      headers: {
        'User-Agent': 'FAIZA-API-Intelligence/1.0',
        ...(init.headers || {}),
      },
      body: init.body,
      signal: AbortSignal.timeout(timeoutMs),
      redirect: 'manual',
    });

    if (resp.status >= 300 && resp.status < 400) {
      const loc = resp.headers.get('location');
      if (!loc || hop === maxRedirects) {
        return {
          finalUrl: currentUrl,
          response: resp,
          bodyText: '',
          latencyMs: Date.now() - started,
        };
      }
      const nextParsed = new URL(loc, currentUrl);
      currentUrl = (await assertSafePublicUrl(nextParsed.toString())).toString();
      continue;
    }

    const bodyText =
      (init.method || 'GET').toUpperCase() === 'HEAD'
        ? ''
        : await readLimitedText(resp, init.maxBytes ?? MAX_FETCH_BYTES);

    return {
      finalUrl: currentUrl,
      response: resp,
      bodyText,
      latencyMs: Date.now() - started,
    };
  }

  throw new Error('Too many redirects while contacting target URL.');
}

// ---------------- Markdown Catalog Parser & Normalizer ----------------

export interface ParsedPublicApiRow {
  name: string;
  category: string;
  description: string;
  docsUrl: string;
  auth: string;
  https: boolean;
  cors: string;
  provider: string;
  keywords: string;
  searchTokens: string;
  sourceRowHash: string;
}

function normalizeAuth(raw: string): string {
  const clean = raw.replace(/[`*]/g, '').trim();
  if (!clean || /^no$/i.test(clean) || clean === '-' || /^none$/i.test(clean)) return 'No';
  if (/apikey/i.test(clean) || /api\s*key/i.test(clean)) return 'apiKey';
  if (/oauth/i.test(clean)) return 'OAuth';
  if (/x-mashape-key/i.test(clean)) return 'X-Mashape-Key';
  if (/user-agent/i.test(clean)) return 'User-Agent';
  return clean.slice(0, 60);
}

function normalizeCors(raw: string): string {
  const clean = raw.replace(/[`*]/g, '').trim().toLowerCase();
  if (clean === 'yes') return 'Yes';
  if (clean === 'no') return 'No';
  return 'Unknown';
}

function normalizeHttps(raw: string): boolean {
  const clean = raw.replace(/[`*]/g, '').trim().toLowerCase();
  return clean === 'yes' || clean === 'true';
}

function stripMarkdownText(raw: string): string {
  return raw
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .replace(/[`*_~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildKeywords(name: string, category: string, description: string, provider: string): string {
  const rawTokens = `${name} ${category} ${description} ${provider}`
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2);
  return Array.from(new Set(rawTokens)).slice(0, 28).join(' ');
}

export function parsePublicApisReadme(markdown: string): ParsedPublicApiRow[] {
  const lines = markdown.split(/\r?\n/);
  let currentCategory = '';
  const results: ParsedPublicApiRow[] = [];
  const seenKeys = new Set<string>();

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const headingMatch = line.match(/^###\s+(.+)$/);
    if (headingMatch) {
      const cat = stripMarkdownText(headingMatch[1]);
      if (!/^(index|table of contents|contributing)$/i.test(cat)) {
        currentCategory = cat;
      } else {
        currentCategory = '';
      }
      continue;
    }

    if (!currentCategory) continue;
    if (!line.startsWith('|')) continue;
    if (/^\|\s*API\s*\|\s*Description/i.test(line)) continue;
    if (/^\|\s*:?-{2,}/.test(line)) continue;

    // Split markdown table row safely preserving leading/trailing pipe trim
    const trimmed = line.replace(/^\|/, '').replace(/\|$/, '');
    const cols = trimmed.split('|').map((c) => c.trim());
    if (cols.length < 5) continue;

    const [apiCol, descCol, authCol, httpsCol, corsCol] = cols;
    const linkMatch = apiCol.match(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/i);
    if (!linkMatch) continue;

    const name = stripMarkdownText(linkMatch[1]).slice(0, 140);
    const docsUrl = linkMatch[2].trim();
    if (!name || !docsUrl) continue;

    const uniqueKey = `${name.toLowerCase()}::${docsUrl.toLowerCase()}`;
    if (seenKeys.has(uniqueKey)) continue;
    seenKeys.add(uniqueKey);

    let provider = '';
    try {
      provider = new URL(docsUrl).hostname.replace(/^www\./, '');
    } catch {
      provider = '';
    }

    const description = stripMarkdownText(descCol).slice(0, 420);
    const auth = normalizeAuth(authCol);
    const https = normalizeHttps(httpsCol);
    const cors = normalizeCors(corsCol);
    const keywords = buildKeywords(name, currentCategory, description, provider);
    const searchTokens = `${name.toLowerCase()} ${currentCategory.toLowerCase()} ${description.toLowerCase()} ${provider.toLowerCase()} ${auth.toLowerCase()} ${keywords}`;
    const sourceRowHash = crypto
      .createHash('sha256')
      .update(`${name}|${currentCategory}|${description}|${docsUrl}|${auth}|${https}|${cors}`)
      .digest('hex')
      .slice(0, 24);

    results.push({
      name,
      category: currentCategory,
      description,
      docsUrl,
      auth,
      https,
      cors,
      provider,
      keywords,
      searchTokens,
      sourceRowHash,
    });
  }

  return results;
}

function mapRow(r: typeof publicApis.$inferSelect): PublicApiRecord {
  return {
    id: r.id,
    name: r.name,
    category: r.category,
    description: r.description,
    docsUrl: r.docsUrl,
    endpointUrl: r.endpointUrl,
    auth: r.auth,
    https: r.https,
    cors: r.cors,
    provider: r.provider,
    keywords: r.keywords,
    verificationStatus: (r.verificationStatus as PublicApiRecord['verificationStatus']) || 'UNVERIFIED',
    lastCheckedAt: r.lastCheckedAt ? r.lastCheckedAt.toISOString() : null,
    lastHttpStatus: r.lastHttpStatus ?? null,
    cachedDocSummary: r.cachedDocSummary ?? null,
    lastSyncedAt: r.lastSyncedAt.toISOString(),
  };
}

// ---------------- Catalog Sync & Caching ----------------

export async function getCatalogSyncState(): Promise<PublicApiSyncState> {
  const [state] = await db
    .select()
    .from(publicApiSyncState)
    .where(eq(publicApiSyncState.id, SYNC_STATE_ID))
    .limit(1);

  if (!state) {
    return {
      id: SYNC_STATE_ID,
      sourceUrl: PUBLIC_APIS_SOURCE_URL,
      lastAttemptAt: null,
      lastSuccessAt: null,
      status: 'IDLE',
      totalApis: 0,
      totalCategories: 0,
      lastError: null,
    };
  }

  return {
    id: state.id,
    sourceUrl: state.sourceUrl,
    lastAttemptAt: state.lastAttemptAt ? state.lastAttemptAt.toISOString() : null,
    lastSuccessAt: state.lastSuccessAt ? state.lastSuccessAt.toISOString() : null,
    status: (state.status as PublicApiSyncState['status']) || 'IDLE',
    totalApis: state.totalApis,
    totalCategories: state.totalCategories,
    lastError: state.lastError,
  };
}

export async function syncPublicApisCatalog(options: { force?: boolean } = {}): Promise<{
  synced: boolean;
  fromCache: boolean;
  totalApis: number;
  totalCategories: number;
  status: PublicApiSyncState['status'];
  warning?: string;
}> {
  if (activeSyncPromise) return activeSyncPromise;

  activeSyncPromise = (async () => {
    const existingState = await getCatalogSyncState();
    const [{ count: existingCount }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(publicApis);

    const lastSuccessMs = existingState.lastSuccessAt
      ? new Date(existingState.lastSuccessAt).getTime()
      : 0;

    if (
      !options.force &&
      existingCount > 0 &&
      lastSuccessMs > 0 &&
      Date.now() - lastSuccessMs < STALE_AFTER_MS
    ) {
      return {
        synced: false,
        fromCache: true,
        totalApis: existingCount,
        totalCategories: existingState.totalCategories,
        status: 'READY' as const,
      };
    }

    await db
      .insert(publicApiSyncState)
      .values({
        id: SYNC_STATE_ID,
        sourceUrl: PUBLIC_APIS_SOURCE_URL,
        lastAttemptAt: new Date(),
        status: 'SYNCING',
        totalApis: existingCount,
        totalCategories: existingState.totalCategories,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: publicApiSyncState.id,
        set: {
          lastAttemptAt: new Date(),
          status: 'SYNCING',
          updatedAt: new Date(),
        },
      });

    try {
      const resp = await fetch(PUBLIC_APIS_SOURCE_URL, {
        headers: {
          'User-Agent': 'FAIZA-Public-APIs-Sync/1.0',
          Accept: 'text/plain, text/markdown',
        },
        signal: AbortSignal.timeout(15000),
      });

      if (!resp.ok) {
        throw new Error(`GitHub README fetch returned HTTP ${resp.status}`);
      }

      const markdown = await resp.text();
      const parsed = parsePublicApisReadme(markdown);
      if (parsed.length < 100) {
        throw new Error(`Parsed catalog unexpectedly small (${parsed.length} rows).`);
      }

      const categoriesSet = new Set(parsed.map((p) => p.category));
      const now = new Date();
      const client = await pool.connect();

      try {
        await client.query('BEGIN');

        // Batch upsert in chunks of 200 inside a single transaction
        const chunkSize = 200;
        for (let i = 0; i < parsed.length; i += chunkSize) {
          const batch = parsed.slice(i, i + chunkSize);
          const values: unknown[] = [];
          const placeholders: string[] = [];
          batch.forEach((row, idx) => {
            const base = idx * 12;
            placeholders.push(
              `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7}, $${base + 8}, $${base + 9}, $${base + 10}, $${base + 11}, $${base + 12})`
            );
            values.push(
              row.name,
              row.category,
              row.description,
              row.docsUrl,
              row.auth,
              row.https,
              row.cors,
              row.provider,
              row.keywords,
              row.searchTokens,
              row.sourceRowHash,
              now
            );
          });

          await client.query(
            `
            INSERT INTO public_apis (
              name, category, description, docs_url, auth, https, cors,
              provider, keywords, search_tokens, source_row_hash, last_synced_at
            )
            VALUES ${placeholders.join(', ')}
            ON CONFLICT (name, docs_url) DO UPDATE SET
              category = EXCLUDED.category,
              description = EXCLUDED.description,
              auth = EXCLUDED.auth,
              https = EXCLUDED.https,
              cors = EXCLUDED.cors,
              provider = EXCLUDED.provider,
              keywords = EXCLUDED.keywords,
              search_tokens = EXCLUDED.search_tokens,
              source_row_hash = EXCLUDED.source_row_hash,
              last_synced_at = EXCLUDED.last_synced_at,
              updated_at = NOW()
            `,
            values
          );
        }

        // Remove entries no longer present in upstream README
        await client.query(`DELETE FROM public_apis WHERE last_synced_at < $1`, [now]);
        await client.query('COMMIT');
      } catch (dbErr) {
        await client.query('ROLLBACK').catch(() => {});
        throw dbErr;
      } finally {
        client.release();
      }

      const etag = resp.headers.get('etag');
      await db
        .update(publicApiSyncState)
        .set({
          lastSuccessAt: now,
          status: 'READY',
          totalApis: parsed.length,
          totalCategories: categoriesSet.size,
          lastError: null,
          etag: etag || null,
          updatedAt: now,
        })
        .where(eq(publicApiSyncState.id, SYNC_STATE_ID));

      return {
        synced: true,
        fromCache: false,
        totalApis: parsed.length,
        totalCategories: categoriesSet.size,
        status: 'READY' as const,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sync public-apis repository.';
      const fallbackStatus: PublicApiSyncState['status'] = existingCount > 0 ? 'FALLBACK' : 'ERROR';
      await db
        .update(publicApiSyncState)
        .set({
          status: fallbackStatus,
          lastError: msg.slice(0, 500),
          updatedAt: new Date(),
        })
        .where(eq(publicApiSyncState.id, SYNC_STATE_ID));

      return {
        synced: false,
        fromCache: existingCount > 0,
        totalApis: existingCount,
        totalCategories: existingState.totalCategories,
        status: fallbackStatus,
        warning:
          existingCount > 0
            ? `GitHub sync unavailable (${msg}); serving ${existingCount} cached database entries.`
            : msg,
      };
    }
  })().finally(() => {
    activeSyncPromise = null;
  });

  return activeSyncPromise!;
}

export async function ensureCatalogSeeded() {
  try {
    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(publicApis);
    if (count === 0) {
      await syncPublicApisCatalog({ force: true });
    }
  } catch (err) {
    console.warn('Initial Public APIs catalog seed skipped:', err);
  }
}

// ---------------- Search, Categories, Recommendations & Comparison ----------------

const QUERY_SYNONYMS: Record<string, string[]> = {
  weather: ['weather', 'forecast', 'climate', 'temperature', 'rain', 'meteo'],
  crypto: ['crypto', 'cryptocurrency', 'bitcoin', 'blockchain', 'coin', 'token', 'coingecko'],
  finance: ['finance', 'stock', 'market', 'currency', 'exchange', 'forex', 'bank'],
  movie: ['movie', 'film', 'cinema', 'tv', 'series', 'tmdb', 'omdb'],
  anime: ['anime', 'manga', 'otaku', 'jikan', 'anilist'],
  music: ['music', 'song', 'audio', 'lyrics', 'spotify', 'deezer'],
  news: ['news', 'headlines', 'article', 'press', 'guardian'],
  translate: ['translate', 'translation', 'language', 'dictionary'],
  image: ['image', 'photo', 'avatar', 'unsplash', 'pexels', 'wallpaper', 'gif'],
  ai: ['ai', 'machine learning', 'nlp', 'vision', 'ml'],
  geo: ['geo', 'geocoding', 'location', 'ip', 'country', 'map', 'address'],
  book: ['book', 'books', 'library', 'isbn', 'openlibrary'],
  game: ['game', 'games', 'gaming', 'steam', 'pokemon', 'chess', 'trivia'],
  food: ['food', 'recipe', 'meal', 'nutrition', 'drink', 'cocktail', 'coffee'],
  joke: ['joke', 'humor', 'meme', 'quote', 'fun', 'dad'],
  security: ['security', 'cve', 'vulnerability', 'malware', 'phishing', 'hash'],
  space: ['space', 'nasa', 'astronomy', 'iss', 'planet', 'launch'],
};

function expandSearchTerms(query: string): string[] {
  const baseTokens = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2);
  const expanded = new Set(baseTokens);
  for (const token of baseTokens) {
    for (const [key, syns] of Object.entries(QUERY_SYNONYMS)) {
      if (token === key || syns.includes(token)) {
        expanded.add(key);
        syns.forEach((s) => expanded.add(s));
      }
    }
  }
  return Array.from(expanded);
}

export async function listPublicApiCategories(): Promise<
  Array<{ category: string; count: number; noAuthCount: number }>
> {
  await ensureCatalogSeeded();
  const rows = await db
    .select({
      category: publicApis.category,
      count: sql<number>`count(*)::int`,
      noAuthCount: sql<number>`sum(case when lower(${publicApis.auth}) = 'no' then 1 else 0 end)::int`,
    })
    .from(publicApis)
    .groupBy(publicApis.category)
    .orderBy(asc(publicApis.category));
  return rows;
}

export async function searchPublicApis(params: {
  query?: string;
  category?: string;
  auth?: string; // 'ALL' | 'No' | 'apiKey' | 'OAuth' | 'Required'
  https?: boolean | null;
  cors?: string; // 'ALL' | 'Yes' | 'No' | 'Unknown'
  limit?: number;
  offset?: number;
}): Promise<{ items: PublicApiRecord[]; total: number }> {
  await ensureCatalogSeeded();

  const limit = Math.min(50, Math.max(1, params.limit || 20));
  const offset = Math.max(0, params.offset || 0);
  const conditions = [];

  if (params.category && params.category !== 'ALL') {
    conditions.push(ilike(publicApis.category, `%${params.category.trim()}%`));
  }

  if (params.auth && params.auth !== 'ALL') {
    if (params.auth === 'No') {
      conditions.push(eq(publicApis.auth, 'No'));
    } else if (params.auth === 'Required') {
      conditions.push(sql`lower(${publicApis.auth}) <> 'no'`);
    } else {
      conditions.push(ilike(publicApis.auth, `%${params.auth.trim()}%`));
    }
  }

  if (typeof params.https === 'boolean') {
    conditions.push(eq(publicApis.https, params.https));
  }

  if (params.cors && params.cors !== 'ALL') {
    conditions.push(ilike(publicApis.cors, params.cors.trim()));
  }

  const rawQuery = (params.query || '').trim();
  const expanded = rawQuery ? expandSearchTerms(rawQuery) : [];

  if (expanded.length > 0) {
    const tokenClauses = expanded.slice(0, 8).map((term) =>
      or(
        ilike(publicApis.name, `%${term}%`),
        ilike(publicApis.category, `%${term}%`),
        ilike(publicApis.description, `%${term}%`),
        ilike(publicApis.searchTokens, `%${term}%`)
      )
    );
    conditions.push(or(...tokenClauses));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [{ total }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(publicApis)
    .where(whereClause);

  if (rawQuery) {
    // Retrieve wider candidate slice and score precisely in TypeScript
    const candidates = await db
      .select()
      .from(publicApis)
      .where(whereClause)
      .limit(Math.min(200, Math.max(limit * 4, 80)));

    const qLower = rawQuery.toLowerCase();
    const baseTokens = qLower.split(/[^a-z0-9]+/).filter((t) => t.length >= 2);

    const scored = candidates.map((row) => {
      let score = 0;
      const nameL = row.name.toLowerCase();
      const catL = row.category.toLowerCase();
      const descL = row.description.toLowerCase();
      if (nameL === qLower) score += 120;
      else if (nameL.includes(qLower)) score += 60;
      if (catL.includes(qLower)) score += 25;
      if (descL.includes(qLower)) score += 22;

      for (const t of baseTokens) {
        if (nameL.includes(t)) score += 24;
        if (catL.includes(t)) score += 14;
        if (descL.includes(t)) score += 10;
        if (row.keywords.includes(t)) score += 6;
      }
      for (const s of expanded) {
        if (row.searchTokens.includes(s)) score += 4;
      }
      if (row.auth === 'No') score += 5;
      if (row.https) score += 3;
      if (row.cors === 'Yes') score += 2;
      if (row.verificationStatus === 'REACHABLE') score += 6;
      return { row, score };
    });

    scored.sort((a, b) => b.score - a.score || a.row.name.localeCompare(b.row.name));
    return {
      items: scored.slice(offset, offset + limit).map((s) => mapRow(s.row)),
      total,
    };
  }

  const rows = await db
    .select()
    .from(publicApis)
    .where(whereClause)
    .orderBy(desc(publicApis.https), asc(publicApis.category), asc(publicApis.name))
    .limit(limit)
    .offset(offset);

  return {
    items: rows.map(mapRow),
    total,
  };
}

export async function findApiForTask(params: {
  task: string;
  preferNoAuth?: boolean;
  requireHttps?: boolean;
  requireCors?: boolean;
  limit?: number;
}): Promise<{ task: string; recommendations: PublicApiRecord[]; totalMatched: number }> {
  const { items, total } = await searchPublicApis({
    query: params.task,
    auth: params.preferNoAuth ? 'No' : 'ALL',
    https: params.requireHttps ? true : null,
    cors: params.requireCors ? 'Yes' : 'ALL',
    limit: Math.min(12, Math.max(1, params.limit || 6)),
  });

  if (items.length === 0 && params.preferNoAuth) {
    // Retry without strict No-auth filter so user still gets best options
    const fallback = await searchPublicApis({
      query: params.task,
      https: params.requireHttps ? true : null,
      limit: Math.min(12, Math.max(1, params.limit || 6)),
    });
    return {
      task: params.task,
      recommendations: fallback.items,
      totalMatched: fallback.total,
    };
  }

  return {
    task: params.task,
    recommendations: items,
    totalMatched: total,
  };
}

export async function getApiByIdOrName(idOrName: string): Promise<PublicApiRecord | null> {
  await ensureCatalogSeeded();
  const clean = idOrName.trim();
  if (!clean) return null;

  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clean);
  if (isUuid) {
    const [row] = await db.select().from(publicApis).where(eq(publicApis.id, clean)).limit(1);
    return row ? mapRow(row) : null;
  }

  const [exact] = await db
    .select()
    .from(publicApis)
    .where(ilike(publicApis.name, clean))
    .limit(1);
  if (exact) return mapRow(exact);

  const [partial] = await db
    .select()
    .from(publicApis)
    .where(ilike(publicApis.name, `%${clean}%`))
    .limit(1);
  return partial ? mapRow(partial) : null;
}

export async function comparePublicApis(idsOrNames: string[]): Promise<{
  apis: PublicApiRecord[];
  summary: {
    noAuthApis: string[];
    corsSupportedApis: string[];
    httpsSupportedApis: string[];
  };
}> {
  const unique = Array.from(new Set(idsOrNames.map((s) => s.trim()).filter(Boolean))).slice(0, 5);
  const resolved = (await Promise.all(unique.map((q) => getApiByIdOrName(q)))).filter(
    (a): a is PublicApiRecord => Boolean(a)
  );
  return {
    apis: resolved,
    summary: {
      noAuthApis: resolved.filter((a) => a.auth === 'No').map((a) => a.name),
      corsSupportedApis: resolved.filter((a) => a.cors === 'Yes').map((a) => a.name),
      httpsSupportedApis: resolved.filter((a) => a.https).map((a) => a.name),
    },
  };
}

// ---------------- Live Documentation Reader & Endpoint Discovery ----------------

export async function fetchApiDocumentation(
  idOrName: string,
  forceRefresh = false
): Promise<{
  success: boolean;
  api?: PublicApiRecord;
  docTitle?: string;
  discoveredEndpoints?: string[];
  rateLimitHint?: string | null;
  authNotes?: string | null;
  summaryText?: string;
  error?: string;
}> {
  const api = await getApiByIdOrName(idOrName);
  if (!api) {
    return { success: false, error: `Could not find API "${idOrName}" in catalog.` };
  }

  const lastCheckedMs = api.lastCheckedAt ? new Date(api.lastCheckedAt).getTime() : 0;
  if (
    !forceRefresh &&
    api.cachedDocSummary &&
    lastCheckedMs > 0 &&
    Date.now() - lastCheckedMs < DOC_CACHE_TTL_MS
  ) {
    return {
      success: true,
      api,
      docTitle: api.name,
      discoveredEndpoints: api.endpointUrl ? [api.endpointUrl] : [],
      summaryText: api.cachedDocSummary,
    };
  }

  try {
    const { finalUrl, response, bodyText } = await safeExternalFetch(api.docsUrl, {
      timeoutMs: 10000,
      maxBytes: 180 * 1024,
    });

    if (!response.ok) {
      return {
        success: false,
        api,
        error: `Documentation page returned HTTP ${response.status}.`,
      };
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    let title = api.name;
    let cleanText = '';
    const candidateUrls = new Set<string>();

    if (contentType.includes('application/json')) {
      cleanText = bodyText.slice(0, 6000);
      candidateUrls.add(finalUrl);
    } else {
      const titleMatch = bodyText.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      if (titleMatch) {
        title = titleMatch[1].replace(/\s+/g, ' ').trim().slice(0, 140);
      }

      const urlRegex = /https:\/\/[a-zA-Z0-9.-]+\/(?:v\d+|api|graphql|rest|data)[a-zA-Z0-9/_?&=-]*/g;
      let m: RegExpExecArray | null;
      while ((m = urlRegex.exec(bodyText)) !== null && candidateUrls.size < 6) {
        if (!/\.(png|jpg|jpeg|svg|css|js|woff2?)$/i.test(m[0])) {
          candidateUrls.add(m[0]);
        }
      }

      cleanText = bodyText
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 4500);
    }

    const rateMatch = cleanText.match(/(?:rate\s*limit[^.]{0,120}\.)/i);
    const authMatch = cleanText.match(/(?:api\s*key|bearer\s*token|oauth|authorization[^.]{0,120}\.)/i);
    const endpoints = Array.from(candidateUrls);
    const firstEndpoint = api.endpointUrl || endpoints[0] || null;
    const summaryText = cleanText.slice(0, 2600);

    await db
      .update(publicApis)
      .set({
        endpointUrl: firstEndpoint,
        cachedDocSummary: summaryText,
        lastCheckedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(publicApis.id, api.id));

    return {
      success: true,
      api: { ...api, endpointUrl: firstEndpoint, cachedDocSummary: summaryText },
      docTitle: title,
      discoveredEndpoints: endpoints,
      rateLimitHint: rateMatch ? rateMatch[0].trim() : null,
      authNotes: authMatch ? authMatch[0].trim() : null,
      summaryText,
    };
  } catch (err) {
    return {
      success: false,
      api,
      error: err instanceof Error ? err.message : 'Unable to fetch API documentation.',
    };
  }
}

export async function inspectApiRequirements(idOrName: string) {
  const api = await getApiByIdOrName(idOrName);
  if (!api) {
    return { success: false, error: `Could not find API "${idOrName}".` };
  }
  return {
    success: true,
    api: {
      id: api.id,
      name: api.name,
      category: api.category,
      provider: api.provider,
      docsUrl: api.docsUrl,
      endpointUrl: api.endpointUrl,
    },
    requirements: {
      authType: api.auth,
      authRequired: api.auth !== 'No',
      httpsSupported: api.https,
      corsPolicy: api.cors,
      browserDirectSafe: api.cors === 'Yes' && api.auth === 'No' && api.https,
      recommendedMode:
        api.auth !== 'No' || api.cors === 'No'
          ? 'Server-side Express /api/* proxy (keeps API keys off the client & avoids CORS)'
          : 'Direct fetch or server-side proxy',
      verificationStatus: api.verificationStatus,
      lastCheckedAt: api.lastCheckedAt,
      lastHttpStatus: api.lastHttpStatus,
      endpointReady: Boolean(api.endpointUrl || api.docsUrl),
    },
  };
}

// ---------------- SSRF-Safe Live API Tester ----------------

const REDACTED_HEADER_KEYS = new Set([
  'authorization',
  'x-api-key',
  'api-key',
  'cookie',
  'set-cookie',
  'x-auth-token',
]);

export async function testPublicApiEndpoint(params: {
  apiIdOrName?: string;
  url?: string;
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  confirmed?: boolean;
}): Promise<PublicApiTestResult> {
  const api = params.apiIdOrName ? await getApiByIdOrName(params.apiIdOrName) : null;
  const targetUrl = (params.url || api?.endpointUrl || api?.docsUrl || '').trim();
  const method = (params.method || 'GET').toUpperCase();

  if (!targetUrl) {
    return {
      success: false,
      method,
      testedUrl: '',
      error: 'A target public API URL or catalog API ID is required.',
    };
  }

  const allowedMethods = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'];
  if (!allowedMethods.includes(method)) {
    return {
      success: false,
      method,
      testedUrl: targetUrl,
      error: `Unsupported HTTP method "${method}".`,
    };
  }

  // Validate SSRF safety BEFORE returning confirmation prompt too
  let safeUrl: URL;
  try {
    safeUrl = await assertSafePublicUrl(targetUrl);
  } catch (err) {
    return {
      success: false,
      method,
      testedUrl: targetUrl,
      error: err instanceof Error ? err.message : 'Blocked unsafe URL.',
    };
  }

  const isMutating = method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE';
  if (isMutating && !params.confirmed) {
    return {
      success: false,
      requiresConfirmation: true,
      method,
      testedUrl: safeUrl.toString(),
      warning: `${method} requests can modify remote state. Please confirm before sending this request to ${safeUrl.hostname}.`,
    };
  }

  const outgoingHeaders: Record<string, string> = {};
  if (params.headers && typeof params.headers === 'object') {
    for (const [k, v] of Object.entries(params.headers)) {
      if (typeof v === 'string' && /^[\w-]+$/.test(k)) {
        outgoingHeaders[k] = v;
      }
    }
  }

  try {
    const { finalUrl, response, bodyText, latencyMs } = await safeExternalFetch(safeUrl.toString(), {
      method,
      headers: outgoingHeaders,
      body: isMutating ? params.body : undefined,
      timeoutMs: 10000,
      maxBytes: 64 * 1024,
    });

    const contentType = response.headers.get('content-type') || 'unknown';
    const responseHeaders: Record<string, string> = {};
    response.headers.forEach((val, key) => {
      if (!REDACTED_HEADER_KEYS.has(key.toLowerCase())) {
        responseHeaders[key] = val;
      }
    });

    let formattedPreview = bodyText;
    if (contentType.includes('application/json')) {
      try {
        formattedPreview = JSON.stringify(JSON.parse(bodyText), null, 2).slice(0, 6000);
      } catch {
        formattedPreview = bodyText.slice(0, 6000);
      }
    } else {
      formattedPreview = bodyText.slice(0, 6000);
    }

    let verificationStatus: PublicApiRecord['verificationStatus'] = 'REACHABLE';
    if (response.status === 401 || response.status === 403) {
      verificationStatus = 'AUTH_REQUIRED';
    } else if (response.status >= 500 || response.status === 404) {
      verificationStatus = 'UNREACHABLE';
    }

    if (api) {
      await db
        .update(publicApis)
        .set({
          verificationStatus,
          lastCheckedAt: new Date(),
          lastHttpStatus: response.status,
          ...(params.url ? { endpointUrl: safeUrl.toString() } : {}),
          updatedAt: new Date(),
        })
        .where(eq(publicApis.id, api.id));
    }

    return {
      success: response.ok,
      method,
      testedUrl: finalUrl,
      statusCode: response.status,
      statusText: response.statusText,
      latencyMs,
      contentType,
      headers: responseHeaders,
      bodyPreview: formattedPreview,
      verificationStatus,
    };
  } catch (err) {
    if (api) {
      await db
        .update(publicApis)
        .set({
          verificationStatus: 'UNREACHABLE',
          lastCheckedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(publicApis.id, api.id));
    }
    return {
      success: false,
      method,
      testedUrl: safeUrl.toString(),
      verificationStatus: 'UNREACHABLE',
      error: err instanceof Error ? err.message : 'Live API test request failed.',
    };
  }
}

// ---------------- Integration Code Generator ----------------

export async function generateApiIntegrationGuide(
  idOrName: string
): Promise<{ success: boolean; guide?: PublicApiIntegrationGuide; error?: string }> {
  const api = await getApiByIdOrName(idOrName);
  if (!api) {
    return { success: false, error: `API "${idOrName}" not found in catalog.` };
  }

  const slug = api.name
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 32);
  const envVarName = `${slug || 'PUBLIC_API'}_API_KEY`;
  const authRequired = api.auth !== 'No';
  const targetEndpoint = api.endpointUrl || api.docsUrl;

  const setupSteps = [
    `Review endpoint paths & rate limits in the official documentation: ${api.docsUrl}`,
    authRequired
      ? `Register for an ${api.auth} credential and store it in your server environment as ${envVarName} (never in client code).`
      : 'No API key is listed as required; verify production rate limits in docs before high-volume traffic.',
    api.cors === 'No' || authRequired
      ? 'Route browser requests through a backend Express /api/* proxy route to avoid CORS blocks and keep credentials private.'
      : 'Use a clean TypeScript service helper with timeouts and response validation.',
  ];

  const headerLine =
    api.auth === 'OAuth'
      ? `Authorization: \`Bearer \${process.env.${envVarName}}\`,`
      : api.auth !== 'No'
        ? `'X-API-Key': process.env.${envVarName} || '',`
        : '';

  const fetchExample = `export async function fetchFrom${slug.replace(/[^A-Z0-9]/g, '') || 'PublicApi'}() {
  const res = await fetch('${targetEndpoint}', {
    method: 'GET',
    headers: {
      Accept: 'application/json',${headerLine ? `\n      ${headerLine}` : ''}
    },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) {
    throw new Error(\`${api.name} returned HTTP \${res.status}\`);
  }
  return res.json();
}`;

  const routeSlug = slug.toLowerCase().replace(/_/g, '-') || 'public-api';
  const expressProxyExample = `// Mount inside your Express server (keeps API keys exclusively on the server)
app.get('/api/integrations/${routeSlug}', requireAuth, async (req, res) => {
  try {
    ${authRequired ? `const apiKey = process.env.${envVarName};\n    if (!apiKey) return res.status(503).json({ error: '${envVarName} is not configured on the server.' });\n` : ''}const upstream = await fetch('${targetEndpoint}', {
      headers: {
        Accept: 'application/json',${
          api.auth === 'OAuth'
            ? `\n        Authorization: \`Bearer \${apiKey}\`,`
            : authRequired
              ? `\n        'X-API-Key': apiKey,`
              : ''
        }
      },
      signal: AbortSignal.timeout(10000),
    });
    const data = await upstream.json();
    res.status(upstream.status).json(data);
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Upstream API failed' });
  }
});`;

  const securityNotes = [
    `Keep ${envVarName} strictly in server-side process.env and list ${envVarName}= in .env.example (never use VITE_ prefix).`,
    'Enforce request timeouts (AbortSignal.timeout) and validate upstream JSON shapes before rendering.',
    'Do not pass raw user URLs directly into server fetch without hostname/IP validation.',
  ];

  return {
    success: true,
    guide: {
      api,
      authRequired,
      envVarName,
      setupSteps,
      fetchExample,
      expressProxyExample,
      securityNotes,
    },
  };
}
