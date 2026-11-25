import type { YouTubeVideoResult } from '../types/faiza.ts';

const VIDEO_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

const youtubeSearchCache = new Map<
  string,
  { videos: YouTubeVideoResult[]; searchUrl: string; expiresAt: number }
>();

function extractTextFromRuns(node: unknown): string {
  if (!node || typeof node !== 'object') return '';
  const obj = node as { simpleText?: string; runs?: Array<{ text?: string }> };
  if (typeof obj.simpleText === 'string') return obj.simpleText;
  if (Array.isArray(obj.runs)) {
    return obj.runs.map((r) => r.text || '').join('');
  }
  return '';
}

function collectVideoRenderers(node: unknown, out: YouTubeVideoResult[], limit: number) {
  if (!node || typeof node !== 'object' || out.length >= limit) return;

  if (Array.isArray(node)) {
    for (const item of node) {
      if (out.length >= limit) break;
      collectVideoRenderers(item, out, limit);
    }
    return;
  }

  const record = node as Record<string, unknown>;
  if (record.videoRenderer && typeof record.videoRenderer === 'object') {
    const vr = record.videoRenderer as Record<string, unknown>;
    const videoId = typeof vr.videoId === 'string' ? vr.videoId : '';
    if (VIDEO_ID_REGEX.test(videoId) && !out.some((v) => v.videoId === videoId)) {
      const title = extractTextFromRuns(vr.title).trim();
      const channel =
        extractTextFromRuns(vr.ownerText).trim() ||
        extractTextFromRuns(vr.longBylineText).trim() ||
        extractTextFromRuns(vr.shortBylineText).trim() ||
        'YouTube';
      const duration = extractTextFromRuns(vr.lengthText).trim() || undefined;
      const thumbs = (vr.thumbnail as { thumbnails?: Array<{ url?: string }> } | undefined)?.thumbnails;
      const rawThumb = thumbs?.[thumbs.length - 1]?.url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
      const thumbnailUrl = rawThumb.startsWith('https://')
        ? rawThumb
        : `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

      if (title) {
        out.push({
          videoId,
          title,
          channel,
          duration,
          thumbnailUrl,
          url: `https://www.youtube.com/watch?v=${videoId}`,
        });
      }
    }
  }

  for (const val of Object.values(record)) {
    if (out.length >= limit) break;
    if (val && typeof val === 'object') {
      collectVideoRenderers(val, out, limit);
    }
  }
}

function extractYtInitialData(html: string): unknown | null {
  const markers = ['var ytInitialData = ', 'window["ytInitialData"] = ', 'ytInitialData = '];
  for (const marker of markers) {
    const startIdx = html.indexOf(marker);
    if (startIdx === -1) continue;
    const jsonStart = html.indexOf('{', startIdx + marker.length);
    if (jsonStart === -1) continue;

    let depth = 0;
    let inString = false;
    let escape = false;
    for (let i = jsonStart; i < html.length && i < jsonStart + 1_500_000; i++) {
      const ch = html[i];
      if (inString) {
        if (escape) {
          escape = false;
        } else if (ch === '\\') {
          escape = true;
        } else if (ch === '"') {
          inString = false;
        }
      } else {
        if (ch === '"') {
          inString = true;
        } else if (ch === '{') {
          depth++;
        } else if (ch === '}') {
          depth--;
          if (depth === 0) {
            const slice = html.slice(jsonStart, i + 1);
            try {
              return JSON.parse(slice);
            } catch {
              break;
            }
          }
        }
      }
    }
  }
  return null;
}

export async function searchYouTubeVideos(
  rawQuery: string,
  limit = 6
): Promise<{
  success: boolean;
  query: string;
  searchUrl: string;
  videos: YouTubeVideoResult[];
  error?: string;
}> {
  const query = rawQuery.trim().slice(0, 160);
  const clampedLimit = Math.min(10, Math.max(1, limit));
  const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    query || 'trending music'
  )}`;

  if (!query) {
    return {
      success: false,
      query: '',
      searchUrl,
      videos: [],
      error: 'Search query is required.',
    };
  }

  const cacheKey = `${query.toLowerCase()}::${clampedLimit}`;
  const cached = youtubeSearchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      success: cached.videos.length > 0,
      query,
      searchUrl: cached.searchUrl,
      videos: cached.videos,
    };
  }

  try {
    const resp = await fetch(`${searchUrl}&hl=en&gl=US`, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: AbortSignal.timeout(8500),
    });

    if (!resp.ok) {
      return {
        success: false,
        query,
        searchUrl,
        videos: [],
        error: `YouTube returned HTTP ${resp.status}`,
      };
    }

    const html = await resp.text();
    const initialData = extractYtInitialData(html);
    const videos: YouTubeVideoResult[] = [];
    if (initialData) {
      collectVideoRenderers(initialData, videos, clampedLimit);
    }

    if (videos.length > 0) {
      youtubeSearchCache.set(cacheKey, {
        videos,
        searchUrl,
        expiresAt: Date.now() + 5 * 60_000,
      });
    }

    return {
      success: videos.length > 0,
      query,
      searchUrl,
      videos,
      error: videos.length === 0 ? 'No playable YouTube videos could be parsed from search.' : undefined,
    };
  } catch (err) {
    return {
      success: false,
      query,
      searchUrl,
      videos: [],
      error: err instanceof Error ? err.message : 'YouTube search request failed.',
    };
  }
}
