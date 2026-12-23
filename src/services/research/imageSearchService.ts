import type { ResearchImageItem } from '../../types/research.ts';

const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 60;
const imageCache = new Map<string, { expiresAt: number; items: ResearchImageItem[] }>();

const USER_AGENT = 'FAIZA-Research-Intelligence/2.0 (Educational Research App)';

const BLOCKED_FILENAME_RE =
  /(?:logo[-_\s]*svg|icon|symbol|flag_of|coat_of_arms|signature|autograph|disambig|question_book|commons-logo|wiki|ambox|edit-clear|padlock|stub|locator_map|blank_map|red_dot|green_check|arrow|button|banner_placeholder)/i;

const ALLOWED_IMAGE_MIME_RE = /^image\/(?:jpeg|jpg|png|webp)$/i;

export function sanitizeExternalImageUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|169\.254\.)/.test(host)
    ) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function stripHtml(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanFileTitle(title: string): string {
  return title
    .replace(/^File:/i, '')
    .replace(/\.(?:jpe?g|png|webp|svg|gif)$/i, '')
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function makeImageId(provider: string, url: string): string {
  let hash = 0;
  const src = `${provider}:${url}`;
  for (let i = 0; i < src.length; i++) {
    hash = (hash * 31 + src.charCodeAt(i)) | 0;
  }
  return `img_${Math.abs(hash).toString(36)}`;
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 6500): Promise<Record<string, unknown> | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
      },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as unknown;
    return data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchWikipediaImages(query: string, limit: number): Promise<ResearchImageItem[]> {
  const searchUrl =
    `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(query)}` +
    `&gsrlimit=${Math.min(6, Math.max(3, limit))}&prop=pageimages|info&piprop=thumbnail|original&pithumbsize=1000&inprop=url&format=json`;

  const data = await fetchJsonWithTimeout(searchUrl);
  const pagesObj = (data?.query as { pages?: Record<string, Record<string, unknown>> } | undefined)?.pages;
  if (!pagesObj) return [];

  const sorted = Object.values(pagesObj).sort((a, b) => {
    const idxA = typeof a.index === 'number' ? a.index : 99;
    const idxB = typeof b.index === 'number' ? b.index : 99;
    return idxA - idxB;
  });

  const results: ResearchImageItem[] = [];
  for (const page of sorted) {
    const thumb = page.thumbnail as { source?: string; width?: number; height?: number } | undefined;
    const original = page.original as { source?: string; width?: number; height?: number } | undefined;
    const rawUrl = original?.source || thumb?.source;
    const safeUrl = sanitizeExternalImageUrl(rawUrl);
    const safeThumb = sanitizeExternalImageUrl(thumb?.source || rawUrl);
    const sourcePage = sanitizeExternalImageUrl(page.fullurl) || 'https://en.wikipedia.org';
    const title = typeof page.title === 'string' ? page.title.trim() : query;

    if (!safeUrl || !safeThumb) continue;
    if (/\.svg(?:\?|$)/i.test(safeUrl) || /\.gif(?:\?|$)/i.test(safeUrl)) continue;
    if (BLOCKED_FILENAME_RE.test(safeUrl)) continue;
    const width = original?.width || thumb?.width;
    const height = original?.height || thumb?.height;
    if (typeof width === 'number' && width < 260) continue;

    results.push({
      id: makeImageId('wikipedia', safeUrl),
      url: safeUrl,
      thumbnailUrl: safeThumb,
      title,
      caption: `Reference image from Wikipedia article: ${title}`,
      provider: 'Wikipedia',
      attribution: 'Wikipedia contributors',
      sourcePageUrl: sourcePage,
      width,
      height,
    });
  }
  return results;
}

async function fetchWikimediaCommonsImages(query: string, limit: number): Promise<ResearchImageItem[]> {
  const url =
    `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6` +
    `&gsrsearch=${encodeURIComponent(`${query} filetype:bitmap`)}` +
    `&gsrlimit=${Math.min(18, Math.max(8, limit * 2))}` +
    `&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=1200&format=json`;

  const data = await fetchJsonWithTimeout(url);
  const pagesObj = (data?.query as { pages?: Record<string, Record<string, unknown>> } | undefined)?.pages;
  if (!pagesObj) return [];

  const sorted = Object.values(pagesObj).sort((a, b) => {
    const idxA = typeof a.index === 'number' ? a.index : 99;
    const idxB = typeof b.index === 'number' ? b.index : 99;
    return idxA - idxB;
  });

  const results: ResearchImageItem[] = [];
  for (const page of sorted) {
    const rawTitle = typeof page.title === 'string' ? page.title : '';
    if (!rawTitle || BLOCKED_FILENAME_RE.test(rawTitle)) continue;

    const infoArr = Array.isArray(page.imageinfo) ? (page.imageinfo as Array<Record<string, unknown>>) : [];
    const info = infoArr[0];
    if (!info) continue;

    const mime = typeof info.mime === 'string' ? info.mime : '';
    if (!ALLOWED_IMAGE_MIME_RE.test(mime)) continue;

    const width = typeof info.thumbwidth === 'number' ? info.thumbwidth : typeof info.width === 'number' ? info.width : 0;
    const height = typeof info.thumbheight === 'number' ? info.thumbheight : typeof info.height === 'number' ? info.height : 0;
    if (width > 0 && width < 300) continue;
    if (height > 0 && height < 200) continue;

    const safeUrl = sanitizeExternalImageUrl(info.thumburl || info.url);
    const safeThumb = sanitizeExternalImageUrl(info.thumburl || info.url);
    const sourcePage = sanitizeExternalImageUrl(info.descriptionurl) || 'https://commons.wikimedia.org';
    if (!safeUrl || !safeThumb) continue;

    const ext = (info.extmetadata || {}) as Record<string, { value?: unknown }>;
    const desc = stripHtml(ext.ImageDescription?.value).slice(0, 180);
    const artist = stripHtml(ext.Artist?.value).slice(0, 80);
    const license = stripHtml(ext.LicenseShortName?.value).slice(0, 48);
    const cleanedTitle = cleanFileTitle(rawTitle);

    results.push({
      id: makeImageId('commons', safeUrl),
      url: safeUrl,
      thumbnailUrl: safeThumb,
      title: cleanedTitle || query,
      caption: desc || `${cleanedTitle || query} (Wikimedia Commons)`,
      provider: 'Wikimedia Commons',
      attribution: artist ? `${artist}` : 'Wikimedia Commons contributor',
      license: license || undefined,
      sourcePageUrl: sourcePage,
      width: width || undefined,
      height: height || undefined,
    });

    if (results.length >= limit) break;
  }

  return results;
}

async function fetchOpenverseImages(query: string, limit: number): Promise<ResearchImageItem[]> {
  const url = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&page_size=${Math.min(12, Math.max(4, limit))}&mature=false`;
  const data = await fetchJsonWithTimeout(url, 6000);
  const items = Array.isArray(data?.results) ? (data.results as Array<Record<string, unknown>>) : [];
  const results: ResearchImageItem[] = [];

  for (const item of items) {
    const safeUrl = sanitizeExternalImageUrl(item.url);
    const safeThumb = sanitizeExternalImageUrl(item.thumbnail || item.url);
    const sourcePage = sanitizeExternalImageUrl(item.foreign_landing_url || item.url);
    if (!safeUrl || !safeThumb || !sourcePage) continue;
    if (/\.svg(?:\?|$)/i.test(safeUrl) || BLOCKED_FILENAME_RE.test(safeUrl)) continue;

    const title = typeof item.title === 'string' && item.title.trim() ? item.title.trim() : query;
    const creator = typeof item.creator === 'string' && item.creator.trim() ? item.creator.trim() : 'Openverse creator';
    const license = typeof item.license === 'string' && item.license.trim() ? item.license.toUpperCase() : undefined;

    results.push({
      id: makeImageId('openverse', safeUrl),
      url: safeUrl,
      thumbnailUrl: safeThumb,
      title: title.slice(0, 120),
      caption: `${title.slice(0, 140)} (${typeof item.source === 'string' ? item.source : 'Openverse'})`,
      provider: 'Openverse',
      attribution: creator.slice(0, 80),
      license,
      sourcePageUrl: sourcePage,
      width: typeof item.width === 'number' ? item.width : undefined,
      height: typeof item.height === 'number' ? item.height : undefined,
    });

    if (results.length >= limit) break;
  }

  return results;
}

export function dedupeAndNormalizeImages(
  lists: ResearchImageItem[][],
  limit: number
): ResearchImageItem[] {
  const seen = new Set<string>();
  const out: ResearchImageItem[] = [];
  for (const list of lists) {
    for (const item of list) {
      const urlKey = item.url.split('?')[0].toLowerCase();
      if (seen.has(urlKey)) continue;
      seen.add(urlKey);
      out.push(item);
      if (out.length >= limit) return out;
    }
  }
  return out;
}

export async function searchTopicImages(rawQuery: string, limit = 8): Promise<ResearchImageItem[]> {
  const query = rawQuery.trim().slice(0, 120);
  if (!query) return [];
  const cappedLimit = Math.min(12, Math.max(1, limit));
  const cacheKey = `${query.toLowerCase()}::${cappedLimit}`;

  const cached = imageCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.items;
  }

  const [wikiItems, commonsItems] = await Promise.all([
    fetchWikipediaImages(query, Math.min(4, cappedLimit)),
    fetchWikimediaCommonsImages(query, cappedLimit),
  ]);

  let merged = dedupeAndNormalizeImages([wikiItems, commonsItems], cappedLimit);

  if (merged.length < Math.min(4, cappedLimit)) {
    const openverseItems = await fetchOpenverseImages(query, cappedLimit - merged.length + 2);
    merged = dedupeAndNormalizeImages([merged, openverseItems], cappedLimit);
  }

  if (imageCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = imageCache.keys().next().value;
    if (firstKey) imageCache.delete(firstKey);
  }
  imageCache.set(cacheKey, {
    expiresAt: Date.now() + CACHE_TTL_MS,
    items: merged,
  });

  return merged;
}
