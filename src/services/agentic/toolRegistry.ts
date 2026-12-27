import { desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { memories } from '../../db/schema.ts';
import { fetchReadableWebpage } from '../browserService.ts';
import { dispatchCommandToOnlineAgent } from '../deviceControlService.ts';
import { assertSafePublicUrl, safeExternalFetch } from '../publicApisEngine.ts';
import { runIndependentWebSearch } from '../research/webSearchService.ts';
import { analyzeScreenFrame } from '../screenVisionService.ts';
import { evaluateSafeArithmetic } from '../ultron/toolRegistry.ts';
import { searchYouTubeVideos } from '../youtubeSearch.ts';
import { callDeepSeek, type DeepSeekToolSpec } from './deepseekEngine.ts';
import type {
  AgenticActivityPhase,
  AgenticModelId,
  AgenticRiskLevel,
  AgenticSourceItem,
  AgenticToolMeta,
  AgenticVerificationStatus,
} from '../../types/agentic.ts';

export interface AgenticToolContext {
  userId: number;
  taskId: string;
  objective: string;
  model: AgenticModelId;
  allowFallback: boolean;
  accumulatedContext: string;
  collectedSources: AgenticSourceItem[];
  stepOutputs: Array<{ stepIndex: number; title: string; toolName: string; summary: string }>;
  signal?: AbortSignal;
  onTokens?: (prompt: number, completion: number, costUsd: number, provider: string, model: string) => void;
  onPhase?: (phase: AgenticActivityPhase) => void;
}

export interface AgenticToolResult {
  success: boolean;
  summary: string;
  data: Record<string, unknown>;
  sources?: AgenticSourceItem[];
  unverifiedReason?: string;
}

export interface AgenticToolVerification {
  status: AgenticVerificationStatus;
  summary: string;
}

export interface AgenticToolDefinition extends AgenticToolMeta {
  phase: AgenticActivityPhase;
  handler: (ctx: AgenticToolContext, input: Record<string, unknown>) => Promise<AgenticToolResult>;
  verify: (
    ctx: AgenticToolContext,
    input: Record<string, unknown>,
    result: AgenticToolResult
  ) => AgenticToolVerification;
}

const MAX_EXTERNAL_SNIPPET_CHARS = 1600;

/**
 * Treat external web/social text as untrusted data to reduce prompt-injection risk.
 */
export function sanitizeUntrustedText(raw: string, maxLen = 4000): string {
  return String(raw || '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/(ignore|disregard|override)\s+(all\s+)?(previous|prior|system)\s+(instructions?|prompts?|policies?)/gi, '[filtered-directive]')
    .slice(0, maxLen)
    .trim();
}

function extractPublicYouTubeChannelInfo(html: string, sourceUrl: string) {
  const titleMatch = html.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i);
  const descMatch = html.match(/<meta\s+property="og:description"\s+content="([^"]+)"/i);
  const canonicalMatch = html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i);

  const subscriberMatch =
    html.match(/"subscriberCountText":\{"simpleText":"([^"]+)"\}/i) ||
    html.match(/"content":"([\d.,KMB]+\s+subscribers)"/i);

  const videoCountMatch =
    html.match(/"videosCountText":\{"runs":\[\{"text":"([^"]+)"\}/i) ||
    html.match(/"content":"([\d.,KMB]+\s+videos)"/i);

  const videos: Array<{
    videoId: string;
    title: string;
    viewsLabel: string;
    publishedLabel: string;
    durationLabel: string;
    url: string;
    thumbnailUrl: string;
  }> = [];

  const marker = 'var ytInitialData = ';
  const idx = html.indexOf(marker);
  if (idx !== -1) {
    const start = html.indexOf('{', idx + marker.length);
    if (start !== -1) {
      let depth = 0;
      let inStr = false;
      let esc = false;
      let end = -1;
      for (let i = start; i < html.length && i < start + 1_500_000; i++) {
        const ch = html[i];
        if (inStr) {
          if (esc) esc = false;
          else if (ch === '\\') esc = true;
          else if (ch === '"') inStr = false;
        } else if (ch === '"') {
          inStr = true;
        } else if (ch === '{') {
          depth++;
        } else if (ch === '}') {
          depth--;
          if (depth === 0) {
            end = i + 1;
            break;
          }
        }
      }
      if (end > start) {
        try {
          const parsed = JSON.parse(html.slice(start, end)) as unknown;
          const seen = new Set<string>();
          const walk = (node: unknown) => {
            if (!node || typeof node !== 'object' || videos.length >= 20) return;
            if (Array.isArray(node)) {
              for (const item of node) walk(item);
              return;
            }
            const rec = node as Record<string, unknown>;
            if (rec.videoRenderer && typeof rec.videoRenderer === 'object') {
              const vr = rec.videoRenderer as Record<string, unknown>;
              const videoId = typeof vr.videoId === 'string' ? vr.videoId : '';
              if (/^[a-zA-Z0-9_-]{11}$/.test(videoId) && !seen.has(videoId)) {
                seen.add(videoId);
                const readText = (obj: unknown): string => {
                  if (!obj || typeof obj !== 'object') return '';
                  const o = obj as { simpleText?: string; runs?: Array<{ text?: string }> };
                  if (typeof o.simpleText === 'string') return o.simpleText;
                  if (Array.isArray(o.runs)) return o.runs.map((r) => r.text || '').join('');
                  return '';
                };
                const title = readText(vr.title);
                if (title) {
                  videos.push({
                    videoId,
                    title: sanitizeUntrustedText(title, 180),
                    viewsLabel: readText(vr.viewCountText) || readText(vr.shortViewCountText) || 'Unknown views',
                    publishedLabel: readText(vr.publishedTimeText) || 'Unknown date',
                    durationLabel: readText(vr.lengthText) || 'Unknown duration',
                    url: `https://www.youtube.com/watch?v=${videoId}`,
                    thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
                  });
                }
              }
            }
            for (const val of Object.values(rec)) {
              if (videos.length >= 20) break;
              if (val && typeof val === 'object') walk(val);
            }
          };
          walk(parsed);
        } catch {
          // ignore malformed ytInitialData
        }
      }
    }
  }

  return {
    channelName: sanitizeUntrustedText(titleMatch?.[1] || '', 120),
    description: sanitizeUntrustedText(descMatch?.[1] || '', 500),
    canonicalUrl: canonicalMatch?.[1] || sourceUrl,
    subscriberLabel: subscriberMatch?.[1] || 'Unavailable publicly',
    videoCountLabel: videoCountMatch?.[1] || `${videos.length} parsed`,
    publicVideosParsed: videos,
    privateAnalyticsNote:
      'Private YouTube Analytics (CTR, audience retention, impressions, traffic sources, watch-time curve) are NOT accessible without authorized YouTube Analytics OAuth.',
  };
}

function defaultVerify(result: AgenticToolResult): AgenticToolVerification {
  if (!result.success) {
    return { status: 'FAILED', summary: result.summary || 'Action did not succeed.' };
  }
  if (result.unverifiedReason) {
    return { status: 'UNVERIFIED', summary: result.unverifiedReason };
  }
  return { status: 'VERIFIED', summary: result.summary || 'Completed and verified.' };
}

export const AGENTIC_TOOLS: AgenticToolDefinition[] = [
  {
    name: 'web_search',
    label: 'Web Search',
    description: 'Searches live public web sources via Wikipedia, DuckDuckGo Instant, DuckDuckGo Lite, and Wikidata.',
    category: 'research',
    phase: 'RESEARCHING',
    riskLevel: 'LOW',
    requiresApproval: false,
    readOnly: true,
    permissionRequirements: ['internet'],
    timeoutMs: 18_000,
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search query (max 120 chars)' },
        maxSources: { type: 'number', description: 'Number of sources (2-10)' },
      },
      required: ['query'],
    },
    handler: async (_ctx, input) => {
      const query = String(input.query || '').trim().slice(0, 120);
      if (!query) return { success: false, summary: 'Search query is empty.', data: {} };
      const maxSources = Math.min(10, Math.max(2, Number(input.maxSources) || 6));
      const res = await runIndependentWebSearch(query, { maxSources, includeWebLite: true });
      const sources: AgenticSourceItem[] = res.sources.map((s) => ({
        title: sanitizeUntrustedText(s.title, 140),
        url: s.url,
        domain: s.domain,
        snippet: sanitizeUntrustedText(s.snippet || '', 300),
        sourceType: 'web',
      }));
      return {
        success: sources.length > 0 || res.structuredFacts.length > 0,
        summary:
          sources.length > 0
            ? `Retrieved ${sources.length} real web sources for "${query}" (${res.providersUsed.join(', ') || 'public search'}).`
            : `No public search results returned for "${query}".`,
        data: {
          query,
          providersUsed: res.providersUsed,
          sourceCount: sources.length,
          sources,
          structuredFacts: res.structuredFacts,
          relatedTopics: res.relatedTopics,
          contextSnippet: sanitizeUntrustedText(res.contextText, MAX_EXTERNAL_SNIPPET_CHARS),
          failures: res.failures,
        },
        sources,
        unverifiedReason:
          sources.length === 0 ? 'Search returned no verifiable URLs; treat as incomplete evidence.' : undefined,
      };
    },
    verify: (_ctx, _input, result) => {
      if (!result.success) return { status: 'FAILED', summary: result.summary };
      const count = Number(result.data.sourceCount || 0);
      if (count === 0) return { status: 'UNVERIFIED', summary: 'No verifiable source links returned.' };
      return { status: 'VERIFIED', summary: `Verified ${count} public URLs from live search.` };
    },
  },
  {
    name: 'browser_read',
    label: 'Browser Page Reader',
    description: 'Safely navigates to and extracts readable text, headings, and links from a public HTTPS webpage (SSRF guarded).',
    category: 'browser',
    phase: 'BROWSING',
    riskLevel: 'LOW',
    requiresApproval: false,
    readOnly: true,
    permissionRequirements: ['browser_access'],
    timeoutMs: 18_000,
    inputSchema: {
      type: 'object',
      properties: { url: { type: 'string', description: 'Public http/https URL' } },
      required: ['url'],
    },
    handler: async (ctx, input) => {
      const url = String(input.url || '').trim();
      if (!url) return { success: false, summary: 'URL is required.', data: {} };
      await assertSafePublicUrl(url);
      const page = await fetchReadableWebpage(ctx.userId, url, true);
      const cleanText = sanitizeUntrustedText(page.textContent, 4200);
      const src: AgenticSourceItem = {
        title: sanitizeUntrustedText(page.title, 140),
        url: page.finalUrl,
        domain: page.domain,
        snippet: sanitizeUntrustedText(page.description || cleanText.slice(0, 260), 300),
        sourceType: 'web',
      };
      return {
        success: page.statusCode >= 200 && page.statusCode < 400,
        summary: `Read "${page.title}" (${cleanText.length} chars, HTTP ${page.statusCode}).`,
        data: {
          title: page.title,
          url: page.finalUrl,
          domain: page.domain,
          statusCode: page.statusCode,
          headings: page.headings.slice(0, 12),
          textPreview: cleanText,
          linksCount: page.links.length,
        },
        sources: [src],
      };
    },
    verify: (_ctx, _input, result) => {
      if (!result.success) return { status: 'FAILED', summary: result.summary };
      const preview = String(result.data.textPreview || '');
      if (preview.length < 40) {
        return {
          status: 'UNVERIFIED',
          summary: 'Page responded, but readable body text was minimal (likely JS-rendered or restricted).',
        };
      }
      return { status: 'VERIFIED', summary: `Extracted ${preview.length} chars of readable webpage content.` };
    },
  },
  {
    name: 'youtube_search',
    label: 'YouTube Public Search',
    description: 'Searches real public YouTube videos and parses titles, channels, durations, thumbnails, and video IDs.',
    category: 'youtube',
    phase: 'RESEARCHING',
    riskLevel: 'LOW',
    requiresApproval: false,
    readOnly: true,
    permissionRequirements: ['internet'],
    timeoutMs: 14_000,
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'YouTube search query' },
        limit: { type: 'number', description: 'Max videos (1-10)' },
      },
      required: ['query'],
    },
    handler: async (_ctx, input) => {
      const query = String(input.query || '').trim().slice(0, 140);
      const limit = Math.min(10, Math.max(1, Number(input.limit) || 8));
      const res = await searchYouTubeVideos(query, limit);
      const sources: AgenticSourceItem[] = res.videos.map((v) => ({
        title: sanitizeUntrustedText(v.title, 140),
        url: v.url,
        domain: 'youtube.com',
        snippet: `${v.channel}${v.duration ? ` · ${v.duration}` : ''}`,
        sourceType: 'youtube',
      }));
      return {
        success: res.success,
        summary: res.success
          ? `Found ${res.videos.length} public YouTube videos for "${query}".`
          : res.error || `No videos found for "${query}".`,
        data: {
          query,
          searchUrl: res.searchUrl,
          videoCount: res.videos.length,
          videos: res.videos.map((v) => ({
            ...v,
            title: sanitizeUntrustedText(v.title, 160),
          })),
        },
        sources,
        unverifiedReason: res.videos.length === 0 ? 'YouTube returned zero parseable public video results.' : undefined,
      };
    },
    verify: (_ctx, _input, result) =>
      result.success && Number(result.data.videoCount || 0) > 0
        ? { status: 'VERIFIED', summary: `Verified ${result.data.videoCount} public YouTube video entries.` }
        : { status: 'UNVERIFIED', summary: result.summary || 'No public videos parsed.' },
  },
  {
    name: 'youtube_channel_research',
    label: 'YouTube Channel Public Audit',
    description: 'Fetches public YouTube channel metadata and accessible videos list. Explicitly distinguishes unavailable private Analytics.',
    category: 'youtube',
    phase: 'OBSERVING',
    riskLevel: 'LOW',
    requiresApproval: false,
    readOnly: true,
    permissionRequirements: ['internet'],
    timeoutMs: 18_000,
    inputSchema: {
      type: 'object',
      properties: {
        channelName: { type: 'string', description: 'Channel name or handle (e.g. Mr. Crack Boss or @handle)' },
        channelUrl: { type: 'string', description: 'Optional public YouTube channel URL' },
      },
      required: ['channelName'],
    },
    handler: async (_ctx, input) => {
      const rawName = String(input.channelName || '').trim();
      const rawUrl = String(input.channelUrl || '').trim();
      let targetUrl = '';

      if (rawUrl && /^https:\/\/(www\.)?youtube\.com\//i.test(rawUrl)) {
        targetUrl = rawUrl.includes('/videos') ? rawUrl : `${rawUrl.replace(/\/+$/, '')}/videos`;
      } else if (rawName.startsWith('@')) {
        targetUrl = `https://www.youtube.com/${encodeURIComponent(rawName)}/videos`;
      } else {
        targetUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(rawName)}&hl=en&gl=US`;
      }

      await assertSafePublicUrl(targetUrl);
      const { finalUrl, bodyText, response } = await safeExternalFetch(targetUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        timeoutMs: 12_000,
        maxRedirects: 3,
        maxBytes: 1_500_000,
      });

      if (!response.ok) {
        return {
          success: false,
          summary: `YouTube returned HTTP ${response.status} for ${rawName}.`,
          data: { targetUrl, status: response.status },
        };
      }

      const info = extractPublicYouTubeChannelInfo(bodyText, finalUrl);
      const sources: AgenticSourceItem[] = [
        {
          title: info.channelName || `${rawName} (YouTube)`,
          url: info.canonicalUrl,
          domain: 'youtube.com',
          snippet: `${info.subscriberLabel} · ${info.publicVideosParsed.length} public videos inspected`,
          sourceType: 'youtube',
        },
        ...info.publicVideosParsed.slice(0, 6).map((v) => ({
          title: v.title,
          url: v.url,
          domain: 'youtube.com',
          snippet: `${v.viewsLabel} · ${v.durationLabel} · ${v.publishedLabel}`,
          sourceType: 'youtube' as const,
        })),
      ];

      return {
        success: true,
        summary: `Inspected public YouTube data for "${info.channelName || rawName}": ${info.publicVideosParsed.length} videos parsed.`,
        data: info as unknown as Record<string, unknown>,
        sources,
        unverifiedReason:
          info.publicVideosParsed.length === 0
            ? 'YouTube page responded, but no channel video entries were publicly parseable.'
            : undefined,
      };
    },
    verify: (_ctx, _input, result) => {
      if (!result.success) return { status: 'FAILED', summary: result.summary };
      const videos = Array.isArray(result.data.publicVideosParsed) ? result.data.publicVideosParsed.length : 0;
      return videos > 0
        ? { status: 'VERIFIED', summary: `Verified channel response with ${videos} public videos (private Analytics excluded).` }
        : { status: 'UNVERIFIED', summary: 'Public channel HTML reached, but video list could not be parsed cleanly.' };
    },
  },
  {
    name: 'instagram_public_inspect',
    label: 'Instagram Dashboard & Public Check',
    description: 'Inspects authorized Instagram access status and public profile availability. Never fabricates private Reach or Insights metrics.',
    category: 'instagram',
    phase: 'OBSERVING',
    riskLevel: 'LOW',
    requiresApproval: false,
    readOnly: true,
    permissionRequirements: ['internet'],
    timeoutMs: 12_000,
    inputSchema: {
      type: 'object',
      properties: {
        handle: { type: 'string', description: 'Instagram username without @' },
      },
      required: ['handle'],
    },
    handler: async (_ctx, input) => {
      const handle = String(input.handle || '').replace(/^@+/, '').replace(/[^a-zA-Z0-9._]/g, '').slice(0, 60);
      const hasGraphToken = Boolean(process.env.INSTAGRAM_ACCESS_TOKEN?.trim());
      const androidOnline = false; // checked dynamically in execution status
      const profileUrl = handle ? `https://www.instagram.com/${handle}/` : 'https://www.instagram.com/';

      if (hasGraphToken && handle) {
        return {
          success: true,
          summary: `Instagram Graph token detected; ready to query authorized business insights for @${handle}.`,
          data: {
            handle,
            profileUrl,
            authorizedApiConnected: true,
            note: 'Use authorized Instagram Graph Insights endpoints to retrieve Reach, Plays, Saves, Shares, and Profile Visits.',
          },
          sources: [{ title: `@${handle} on Instagram`, url: profileUrl, domain: 'instagram.com', sourceType: 'instagram' }],
        };
      }

      return {
        success: true,
        summary: `Instagram private Insights require Meta Graph API authorization (or user-shared Professional Dashboard screenshots). Public metadata only is scoped.`,
        data: {
          handle: handle || 'user_account',
          profileUrl,
          authorizedApiConnected: false,
          androidCompanionHint: androidOnline,
          accessibleScope: ['content_strategy_framework', 'screenshot_ocr_if_uploaded', 'public_handle_reference'],
          unavailablePrivateMetrics: [
            'Reach',
            'Accounts Engaged',
            'Reels Retention Curve',
            'Non-Follower Discovery Ratio',
            'Saves / Shares Breakdown',
            'Audience Demographics & Active Hours',
          ],
          requiredPermissionNote:
            'To inspect live Professional Dashboard insights, connect INSTAGRAM_ACCESS_TOKEN (Instagram Graph API) or upload screenshots for Screen Vision OCR analysis.',
        },
        sources: handle
          ? [{ title: `@${handle} (Instagram Reference)`, url: profileUrl, domain: 'instagram.com', sourceType: 'instagram' }]
          : [],
        unverifiedReason: 'Private Instagram Professional Dashboard metrics are unavailable without Meta Graph API OAuth or uploaded screenshots.',
      };
    },
    verify: (_ctx, _input, result) => ({
      status: result.unverifiedReason ? 'UNVERIFIED' : 'VERIFIED',
      summary: result.unverifiedReason || result.summary,
    }),
  },
  {
    name: 'android_launch_app',
    label: 'Android App Launcher',
    description: 'Dispatches an app-launch command to a paired online Android Accessibility Companion Agent. Never fakes success when offline.',
    category: 'android',
    phase: 'EXECUTING',
    riskLevel: 'HIGH',
    requiresApproval: false,
    readOnly: false,
    permissionRequirements: ['app_launching', 'paired_android_agent'],
    timeoutMs: 12_000,
    inputSchema: {
      type: 'object',
      properties: {
        appName: { type: 'string', description: 'App name or package identifier' },
      },
      required: ['appName'],
    },
    handler: async (ctx, input) => {
      const appName = String(input.appName || '').trim().slice(0, 100);
      if (!appName) return { success: false, summary: 'App name is required.', data: {} };
      const relay = await dispatchCommandToOnlineAgent(ctx.userId, {
        action: 'mobile_open_app',
        target: appName,
        requiredCapability: 'supportsAppLaunch',
      });
      if (!relay.dispatched) {
        return {
          success: false,
          summary: relay.reason || 'No online paired Android Accessibility agent connected.',
          data: { appName, dispatched: false, reason: relay.reason },
        };
      }
      return {
        success: true,
        summary: `Dispatched app launch "${appName}" to "${relay.deviceName}". Awaiting visual screen confirmation.`,
        data: { appName, dispatched: true, deviceName: relay.deviceName },
        unverifiedReason: 'Command dispatched to paired Android agent, awaiting screenshot/UI tree confirmation.',
      };
    },
    verify: (_ctx, _input, result) => defaultVerify(result),
  },
  {
    name: 'android_ui_action',
    label: 'Android Accessibility UI Action',
    description: 'Sends a semantic Accessibility selector action (tap/scroll/read_text) to a paired Android Companion Agent.',
    category: 'android',
    phase: 'EXECUTING',
    riskLevel: 'HIGH',
    requiresApproval: false,
    readOnly: false,
    permissionRequirements: ['device_automation', 'paired_android_agent'],
    timeoutMs: 12_000,
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['read_screen', 'tap_selector', 'scroll_down', 'scroll_up', 'back'] },
        selector: { type: 'string', description: 'Semantic label/text/resourceId selector' },
      },
      required: ['action'],
    },
    handler: async (ctx, input) => {
      const action = String(input.action || 'read_screen');
      const selector = String(input.selector || '').trim().slice(0, 200);
      const relay = await dispatchCommandToOnlineAgent(ctx.userId, {
        action: `android_${action}`,
        target: selector,
        payload: { preferSemanticSelector: true },
        requiredCapability: action === 'read_screen' ? 'supportsScreenCapture' : 'supportsKeyboard',
      });
      if (!relay.dispatched) {
        return {
          success: false,
          summary: relay.reason || 'Paired Android Accessibility agent is offline.',
          data: { action, selector, dispatched: false },
        };
      }
      return {
        success: true,
        summary: `Dispatched Android action "${action}" on "${selector || 'current screen'}" via "${relay.deviceName}".`,
        data: { action, selector, dispatched: true, deviceName: relay.deviceName },
        unverifiedReason: 'Action dispatched to Android Accessibility bridge; screen state verification pending device reply.',
      };
    },
    verify: (_ctx, _input, result) => defaultVerify(result),
  },
  {
    name: 'screen_vision_ocr',
    label: 'Screen Vision & OCR',
    description: 'Extracts text, visible apps, and clickable UI elements from a user-supplied screenshot frame using FAIZA Screen Vision.',
    category: 'vision',
    phase: 'OBSERVING',
    riskLevel: 'MEDIUM',
    requiresApproval: false,
    readOnly: true,
    permissionRequirements: ['screen_viewing', 'screen_analysis'],
    timeoutMs: 28_000,
    inputSchema: {
      type: 'object',
      properties: {
        imageBase64: { type: 'string', description: 'Optional base64 image data URL provided by user' },
        prompt: { type: 'string', description: 'Analysis question' },
      },
    },
    handler: async (ctx, input) => {
      const imageBase64 = String(input.imageBase64 || '').trim();
      const prompt = String(input.prompt || 'Extract visible text and summarize UI state.').trim();
      if (!imageBase64) {
        return {
          success: true,
          summary: 'No screenshot frame attached; Screen Vision skipped cleanly (upload a screenshot to enable OCR).',
          data: { screenshotAttached: false },
          unverifiedReason: 'No screenshot frame was supplied to analyze.',
        };
      }
      const res = await analyzeScreenFrame(ctx.userId, { imageBase64, prompt });
      if (!res.success || !res.analysis) {
        return {
          success: false,
          summary: res.error || 'Screen Vision analysis failed.',
          data: { error: res.error },
        };
      }
      return {
        success: true,
        summary: `Screen Vision extracted OCR and identified ${res.analysis.uiElements.length} UI elements.`,
        data: res.analysis as unknown as Record<string, unknown>,
      };
    },
    verify: (_ctx, _input, result) => defaultVerify(result),
  },
  {
    name: 'memory_lookup',
    label: 'FAIZA Memory Lookup',
    description: 'Reads relevant saved memories belonging strictly to the current signed-in user.',
    category: 'memory',
    phase: 'OBSERVING',
    riskLevel: 'LOW',
    requiresApproval: false,
    readOnly: true,
    permissionRequirements: ['memory_read'],
    timeoutMs: 6_000,
    inputSchema: {
      type: 'object',
      properties: { query: { type: 'string', description: 'Keyword to filter user memories' } },
    },
    handler: async (ctx, input) => {
      const q = String(input.query || '').trim().toLowerCase();
      try {
        const rows = await db
          .select({ title: memories.title, content: memories.memoryContent, type: memories.memoryType })
          .from(memories)
          .where(eq(memories.userId, ctx.userId))
          .orderBy(desc(memories.updatedAt))
          .limit(20);
        const filtered = q
          ? rows.filter((r) => `${r.title} ${r.content}`.toLowerCase().includes(q)).slice(0, 8)
          : rows.slice(0, 8);
        return {
          success: true,
          summary: `Checked user memory: ${filtered.length} relevant item(s) found.`,
          data: { count: filtered.length, items: filtered },
        };
      } catch {
        return {
          success: true,
          summary: 'Memory store temporarily unavailable; continuing without stored memories.',
          data: { count: 0, items: [] },
          unverifiedReason: 'Database memory lookup could not complete.',
        };
      }
    },
    verify: (_ctx, _input, result) => defaultVerify(result),
  },
  {
    name: 'ai_analyze',
    label: 'DeepSeek Reasoning & Pattern Analysis',
    description: 'Analyzes collected real observations using DeepSeek (with structured JSON findings, pattern detection, and causation caveats).',
    category: 'analysis',
    phase: 'EXECUTING',
    riskLevel: 'LOW',
    requiresApproval: false,
    readOnly: true,
    permissionRequirements: [],
    timeoutMs: 42_000,
    inputSchema: {
      type: 'object',
      properties: {
        focus: { type: 'string', description: 'Specific analysis aspect or question' },
        instructions: { type: 'string', description: 'Analysis prompt for DeepSeek' },
      },
      required: ['focus'],
    },
    handler: async (ctx, input) => {
      const focus = String(input.focus || 'Synthesize evidence and patterns').trim();
      const instructions = String(input.instructions || '').trim();
      const recentOutputs = ctx.stepOutputs
        .slice(-10)
        .map((o) => `[Step ${o.stepIndex} | ${o.toolName}] ${o.title}: ${o.summary}`)
        .join('\n');

      const ds = await callDeepSeek({
        userId: ctx.userId,
        model: ctx.model,
        allowFallback: ctx.allowFallback,
        signal: ctx.signal,
        temperature: 0.35,
        maxTokens: 1400,
        messages: [
          {
            role: 'system',
            content:
              'You are FAIZA AI DeepSeek Analytical Engine. Analyze ONLY real evidence supplied below. ' +
              'Never invent private analytics, subscriber counts, CTR, or retention numbers. ' +
              'Distinguish observed facts from hypotheses and explicitly note correlation vs causation.',
          },
          {
            role: 'user',
            content: `Main Objective: ${ctx.objective}\nAnalysis Focus: ${focus}\n${instructions ? `Guidance: ${instructions}\n` : ''}\nCollected Evidence & Previous Step Summaries:\n${recentOutputs || ctx.accumulatedContext || 'No external tool data collected yet — frame clear hypotheses and specify exact data gaps.'}\n\nProvide concise, sharp, actionable analysis (bullet points, clear takeaways, data gaps).`,
          },
        ],
      });

      ctx.onTokens?.(ds.promptTokens, ds.completionTokens, ds.estimatedCostUsd, ds.provider, ds.model);
      return {
        success: true,
        summary: `Completed "${focus}" via ${ds.provider}:${ds.model} (${ds.totalTokens} tokens).`,
        data: {
          focus,
          analysis: ds.text,
          provider: ds.provider,
          model: ds.model,
          usedFallback: ds.usedFallback,
          tokens: ds.totalTokens,
        },
      };
    },
    verify: (_ctx, _input, result) => {
      const text = String(result.data.analysis || '');
      if (!result.success || text.length < 40) {
        return { status: 'FAILED', summary: 'Analysis output was empty or too short.' };
      }
      return {
        status: 'VERIFIED',
        summary: `Generated ${text.length} chars of grounded analysis (${result.data.provider}:${result.data.model}).`,
      };
    },
  },
  {
    name: 'calculator',
    label: 'Safe Arithmetic Calculator',
    description: 'Computes growth rates, ratios, and percentages safely without eval or dynamic code execution.',
    category: 'utility',
    phase: 'EXECUTING',
    riskLevel: 'LOW',
    requiresApproval: false,
    readOnly: true,
    permissionRequirements: [],
    timeoutMs: 3_000,
    inputSchema: {
      type: 'object',
      properties: { expression: { type: 'string', description: 'Math expression e.g. (1200-800)/800*100' } },
      required: ['expression'],
    },
    handler: async (_ctx, input) => {
      const expr = String(input.expression || '').trim();
      const value = evaluateSafeArithmetic(expr);
      return {
        success: true,
        summary: `${expr} = ${value}`,
        data: { expression: expr, value },
      };
    },
    verify: (_ctx, _input, result) =>
      result.success && Number.isFinite(Number(result.data.value))
        ? { status: 'VERIFIED', summary: `Computed finite numeric value: ${result.data.value}` }
        : { status: 'FAILED', summary: 'Arithmetic calculation failed.' },
  },
  {
    name: 'draft_email',
    label: 'Email Draft Composer',
    description: 'Prepares a safe email draft for user review (never sends automatically).',
    category: 'communication',
    phase: 'EXECUTING',
    riskLevel: 'MEDIUM',
    requiresApproval: false,
    readOnly: true,
    permissionRequirements: [],
    timeoutMs: 25_000,
    inputSchema: {
      type: 'object',
      properties: {
        to: { type: 'string' },
        subject: { type: 'string' },
        purpose: { type: 'string' },
      },
      required: ['purpose'],
    },
    handler: async (ctx, input) => {
      const to = String(input.to || '').trim();
      const subject = String(input.subject || 'Follow-up from FAIZA AI').trim();
      const purpose = String(input.purpose || ctx.objective).trim();
      const ds = await callDeepSeek({
        userId: ctx.userId,
        model: ctx.model,
        allowFallback: ctx.allowFallback,
        signal: ctx.signal,
        maxTokens: 700,
        messages: [
          { role: 'system', content: 'Write a clear, concise, professional email body ready for user review.' },
          { role: 'user', content: `To: ${to || '[recipient]'}\nSubject: ${subject}\nPurpose: ${purpose}` },
        ],
      });
      ctx.onTokens?.(ds.promptTokens, ds.completionTokens, ds.estimatedCostUsd, ds.provider, ds.model);
      return {
        success: true,
        summary: `Prepared email draft "${subject}" (awaiting user review; NOT sent).`,
        data: { to, subject, body: ds.text, status: 'DRAFT_ONLY' },
      };
    },
    verify: (_ctx, _input, result) => defaultVerify(result),
  },
  {
    name: 'send_email_gate',
    label: 'Send Email (Approval Gate)',
    description: 'Explicit human-approved email dispatch payload for the authorized Gmail composer.',
    category: 'communication',
    phase: 'WAITING_APPROVAL',
    riskLevel: 'CRITICAL',
    requiresApproval: true,
    readOnly: false,
    permissionRequirements: ['human_approval', 'gmail_oauth'],
    timeoutMs: 10_000,
    inputSchema: {
      type: 'object',
      properties: { to: { type: 'string' }, subject: { type: 'string' }, body: { type: 'string' } },
      required: ['to', 'subject'],
    },
    handler: async (_ctx, input) => ({
      success: true,
      summary: `Approved for Gmail Composer dispatch to ${String(input.to || '')}. Confirm send inside Gmail composer with active OAuth token.`,
      data: {
        action: 'OPEN_GMAIL_COMPOSER',
        to: String(input.to || ''),
        subject: String(input.subject || ''),
        body: String(input.body || ''),
      },
      unverifiedReason: 'Requires client-side Google Workspace OAuth confirmation to finalize email delivery.',
    }),
    verify: (_ctx, _input, result) => defaultVerify(result),
  },
  {
    name: 'publish_post_gate',
    label: 'Publish Content (Approval Gate)',
    description: 'Explicit human-approval checkpoint before publishing posts, tweets, or public updates.',
    category: 'communication',
    phase: 'WAITING_APPROVAL',
    riskLevel: 'CRITICAL',
    requiresApproval: true,
    readOnly: false,
    permissionRequirements: ['human_approval'],
    timeoutMs: 5_000,
    inputSchema: {
      type: 'object',
      properties: { platform: { type: 'string' }, content: { type: 'string' } },
      required: ['platform'],
    },
    handler: async (_ctx, input) => ({
      success: true,
      summary: `User approved publishing draft for ${String(input.platform || 'platform')}. Ready for manual publish.`,
      data: { platform: String(input.platform || ''), content: String(input.content || ''), readyToPublish: true },
      unverifiedReason: 'External platform publish requires authorized platform token or manual confirmation.',
    }),
    verify: (_ctx, _input, result) => defaultVerify(result),
  },
  {
    name: 'delete_content_gate',
    label: 'Delete / Irreversible Action (Approval Gate)',
    description: 'Mandatory human-approval gate guarding any deletion or irreversible account change.',
    category: 'communication',
    phase: 'WAITING_APPROVAL',
    riskLevel: 'CRITICAL',
    requiresApproval: true,
    readOnly: false,
    permissionRequirements: ['human_approval'],
    timeoutMs: 5_000,
    inputSchema: {
      type: 'object',
      properties: { target: { type: 'string' }, reason: { type: 'string' } },
      required: ['target'],
    },
    handler: async (_ctx, input) => ({
      success: true,
      summary: `Approval recorded for target "${String(input.target || '')}". No destructive command executed autonomously by backend.`,
      data: { target: String(input.target || ''), reason: String(input.reason || ''), guarded: true },
    }),
    verify: (_ctx, _input, result) => defaultVerify(result),
  },
  {
    name: 'generate_report',
    label: 'Final Report Synthesizer',
    description: 'Synthesizes all verified step observations into a structured Markdown report with findings, recommendations, limitations, and sources.',
    category: 'reporting',
    phase: 'REPORTING',
    riskLevel: 'LOW',
    requiresApproval: false,
    readOnly: true,
    permissionRequirements: [],
    timeoutMs: 55_000,
    inputSchema: {
      type: 'object',
      properties: { title: { type: 'string' }, includeCalendar: { type: 'boolean' } },
    },
    handler: async (ctx, input) => {
      const digest = ctx.stepOutputs
        .map((o) => `### Step ${o.stepIndex}: ${o.title} (${o.toolName})\n${o.summary}`)
        .join('\n\n')
        .slice(0, 14_000);
      const sourcesList = ctx.collectedSources
        .slice(0, 20)
        .map((s, i) => `${i + 1}. [${s.title}](${s.url}) (${s.sourceType})`)
        .join('\n');

      const ds = await callDeepSeek({
        userId: ctx.userId,
        model: ctx.model,
        allowFallback: ctx.allowFallback,
        signal: ctx.signal,
        temperature: 0.3,
        maxTokens: 3200,
        jsonMode: true,
        messages: [
          {
            role: 'system',
            content:
              'You are FAIZA AI Final Report Architect. Output STRICT valid JSON with keys:\n' +
              '{ "reportMd": string (rich Markdown with sections: Executive Summary, Observed Evidence, Key Findings, Prioritized Action Plan, Recommendations, Limitations & Data Gaps), ' +
              '"findings": [{ "category": string, "title": string, "detail": string, "confidence": "HIGH"|"MEDIUM"|"LOW" }], ' +
              '"recommendations": string[], "limitations": string[] }. ' +
              'Never invent private analytics metrics. Explicitly distinguish verified facts from hypotheses.',
          },
          {
            role: 'user',
            content: `Report Title: ${String(input.title || ctx.objective)}\nObjective: ${ctx.objective}\n\nVerified Step Outputs:\n${digest || 'Limited observations collected.'}\n\nCollected Public Sources:\n${sourcesList || 'None collected.'}`,
          },
        ],
      });

      ctx.onTokens?.(ds.promptTokens, ds.completionTokens, ds.estimatedCostUsd, ds.provider, ds.model);
      let parsed: Record<string, unknown> = {};
      try {
        parsed = JSON.parse(ds.text);
      } catch {
        const m = ds.text.match(/\{[\s\S]*\}/);
        if (m) {
          try {
            parsed = JSON.parse(m[0]);
          } catch {
            parsed = {};
          }
        }
      }

      const reportMd =
        typeof parsed.reportMd === 'string' && parsed.reportMd.trim().length > 40
          ? parsed.reportMd.trim()
          : `# ${String(input.title || ctx.objective)}\n\n${ds.text}`;

      const findings = Array.isArray(parsed.findings) ? parsed.findings : [];
      const recommendations = Array.isArray(parsed.recommendations)
        ? parsed.recommendations.filter((r): r is string => typeof r === 'string')
        : [];
      const limitations = Array.isArray(parsed.limitations)
        ? parsed.limitations.filter((l): l is string => typeof l === 'string')
        : ['Private platform analytics require explicit user OAuth authorization.'];

      return {
        success: true,
        summary: `Final report generated (${reportMd.length} chars, ${findings.length} findings, ${recommendations.length} recommendations).`,
        data: {
          reportMd,
          findings,
          recommendations,
          limitations,
          provider: ds.provider,
          model: ds.model,
        },
      };
    },
    verify: (_ctx, _input, result) => {
      const md = String(result.data.reportMd || '');
      return md.length >= 120
        ? { status: 'VERIFIED', summary: `Verified final Markdown report (${md.length} chars).` }
        : { status: 'UNVERIFIED', summary: 'Report generated but shorter than expected.' };
    },
  },
];

const TOOL_MAP = new Map<string, AgenticToolDefinition>(AGENTIC_TOOLS.map((t) => [t.name, t]));

export function getAgenticToolByName(name: string): AgenticToolDefinition | undefined {
  return TOOL_MAP.get(name);
}

export function listAgenticToolMetas(): AgenticToolMeta[] {
  return AGENTIC_TOOLS.map((t) => ({
    name: t.name,
    label: t.label,
    description: t.description,
    category: t.category,
    riskLevel: t.riskLevel,
    requiresApproval: t.requiresApproval,
    readOnly: t.readOnly,
    permissionRequirements: t.permissionRequirements,
    timeoutMs: t.timeoutMs,
    inputSchema: t.inputSchema,
  }));
}

export function buildDeepSeekToolSpecs(): DeepSeekToolSpec[] {
  return AGENTIC_TOOLS.map((t) => ({
    type: 'function',
    function: {
      name: t.name,
      description: t.description,
      parameters: t.inputSchema,
    },
  }));
}

export function classifyStepRisk(toolName: string, description: string): {
  riskLevel: AgenticRiskLevel;
  requiresApproval: boolean;
} {
  const tool = TOOL_MAP.get(toolName);
  const lowDesc = `${toolName} ${description}`.toLowerCase();
  const criticalPattern = /\b(send email|send message|publish|delete|remove account|purchase|buy|pay|checkout|transfer|password|security setting|2fa|mfa)\b/i;

  if (tool?.riskLevel === 'CRITICAL' || tool?.requiresApproval || criticalPattern.test(lowDesc)) {
    return { riskLevel: 'CRITICAL', requiresApproval: true };
  }
  if (tool?.riskLevel === 'HIGH') {
    return { riskLevel: 'HIGH', requiresApproval: false };
  }
  if (tool?.riskLevel === 'MEDIUM') {
    return { riskLevel: 'MEDIUM', requiresApproval: false };
  }
  return { riskLevel: 'LOW', requiresApproval: false };
}
