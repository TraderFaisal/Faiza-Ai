import type { AccessibilityNodeItem, ScreenSnapshot } from './types.ts';

const EXCLUDED_EXACT_TOKENS = new Set([
  'search',
  'ad',
  'all',
  'music',
  'live',
  'videos',
  'shorts',
  'channels',
  'playlists',
  'podcasts',
  'recent',
  'watched',
  'related',
  'for you',
  'mixes',
  'gaming',
  'news',
  'home',
  'subscriptions',
  'library',
  'you',
  'back',
  'create',
  'share',
  'filter',
  'filters',
  'cast',
  'close',
  'dismiss',
  'skip',
  'settings',
  'captions',
  'subscribe',
  'subscribed',
  'notifications',
  'install',
  'sponsored',
]);

const EXCLUDED_PHRASE_TOKENS = [
  'search youtube',
  'voice search',
  'clear query',
  'navigate up',
  'more options',
  'action menu',
  'visit advertiser',
  'shop now',
  'open app',
  'skip ad',
  'recently uploaded',
  'new to you',
  'under 4 minutes',
  '4 - 20 minutes',
  'over 20 minutes',
  'go to channel',
];

const VIDEO_META_RX =
  /\b(views?|watching|ago|minutes?|minute|mins?|seconds?|second|secs?|hours?|hour|duration|play video|go to channel|live)\b|ভিউ|মিনিট|সেকেন্ড|ঘণ্টা|ঘন্টা|আগে|লাইভ/i;

const PLAYER_CONTROL_RX =
  /\b(pause video|play video|seek slider|seek bar|minimize|dislike|save to playlist|enter fullscreen|exit fullscreen|comments|next video|previous video|skip ad|autoplay|replay|share video|clip|download)\b|পজ|বিরতি|মন্তব্য|সাবস্ক্রাইব|সম্পূর্ণ স্ক্রিন/i;

const PLAYER_VIEW_ID_RX =
  /(player_view|watch_player|player_overlay|time_bar|player_control|next_gen_watch|watch_panel|engagement_panel|slim_video_metadata|video_action_bar|reel_player)/i;

const SEARCH_BAR_ID_RX =
  /(menu_search|search_button|search_icon|search_box|search_edit_text|search_bar|toolbar_search)/i;

function normalizeText(value?: string | null): string {
  return (value || '').trim().toLowerCase();
}

function tokenizeQuery(query: string): string[] {
  return normalizeText(query)
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .split(/\s+/)
    .filter((tok) => tok.length >= 2);
}

function isInsideHeaderOrNav(
  el: AccessibilityNodeItem,
  screenH: number
): boolean {
  const h = Math.max(1, screenH);
  const top = el.bounds.top;
  const bottom = el.bounds.bottom;
  // Top search / toolbar area
  if (top < h * 0.12 && bottom < h * 0.2) return true;
  // Bottom navigation bar
  if (top > h * 0.87) return true;
  return false;
}

function isExcludedLabel(combined: string): boolean {
  if (!combined) return true;
  if (EXCLUDED_EXACT_TOKENS.has(combined)) return true;
  if (/^ad\b|\bsponsored\b|\bvisit advertiser\b/i.test(combined)) return true;
  if (EXCLUDED_PHRASE_TOKENS.some((phrase) => combined.includes(phrase))) {
    return true;
  }
  return false;
}

/**
 * Finds the best YouTube search toolbar button to open the search input
 * when falling back to Accessibility UI navigation.
 */
export function pickYouTubeSearchTrigger(
  snapshot: ScreenSnapshot | null
): AccessibilityNodeItem | null {
  if (!snapshot || snapshot.elements.length === 0) return null;
  const screenH = Math.max(1, snapshot.screenHeight || 1920);

  let best: { el: AccessibilityNodeItem; score: number } | null = null;
  for (const el of snapshot.elements) {
    if (el.editable || !el.enabled) continue;
    const desc = normalizeText(el.contentDescription);
    const text = normalizeText(el.text);
    const viewId = normalizeText(el.viewId);
    const combined = `${text} ${desc}`.trim();

    let score = 0;
    if (viewId.endsWith(':id/menu_search') || viewId.endsWith(':id/search_button')) {
      score += 200;
    } else if (SEARCH_BAR_ID_RX.test(viewId)) {
      score += 130;
    }
    if (desc === 'search' || desc === 'search youtube' || desc === 'সার্চ' || desc === 'অনুসন্ধান') {
      score += 180;
    } else if (
      text === 'search youtube' ||
      text === 'search' ||
      combined.includes('search youtube') ||
      combined.includes('সার্চ')
    ) {
      score += 140;
    } else if (desc.includes('search') && !desc.includes('voice') && !desc.includes('clear')) {
      score += 100;
    }

    if (score === 0) continue;
    if (el.bounds.top < screenH * 0.22) score += 30;
    if (el.clickable) score += 15;
    if (!best || score > best.score) {
      best = { el, score };
    }
  }

  return best?.el ?? null;
}

/**
 * Finds a clickable search suggestion row matching the query (strictly excluding EditText inputs).
 */
export function pickYouTubeSearchSuggestion(
  snapshot: ScreenSnapshot | null,
  query: string
): AccessibilityNodeItem | null {
  if (!snapshot || snapshot.elements.length === 0) return null;
  const qNorm = normalizeText(query);
  if (!qNorm) return null;
  const qTokens = tokenizeQuery(query);
  const screenH = Math.max(1, snapshot.screenHeight || 1920);

  let best: { el: AccessibilityNodeItem; score: number } | null = null;
  for (const el of snapshot.elements) {
    if (el.editable || !el.enabled) continue;
    if (el.bounds.top < screenH * 0.09 || el.bounds.top > screenH * 0.72) continue;

    const text = normalizeText(el.text);
    const desc = normalizeText(el.contentDescription);
    const viewId = normalizeText(el.viewId);
    const candidateText = text || desc;
    if (!candidateText || isExcludedLabel(candidateText)) continue;
    if (candidateText.includes('voice search') || candidateText.includes('clear')) continue;

    let score = 0;
    if (candidateText === qNorm) score += 190;
    else if (candidateText.startsWith(qNorm)) score += 140;
    else if (candidateText.includes(qNorm)) score += 110;
    else {
      const hits = qTokens.filter((tok) => candidateText.includes(tok)).length;
      if (hits > 0) score += hits * 30;
    }

    if (viewId.includes('suggestion') || viewId.includes('search_query')) {
      score += 80;
    }
    if (score === 0) continue;
    if (el.clickable) score += 20;
    // Prefer higher rows (first suggestion right below search bar)
    score += Math.max(0, 20 - Math.round((el.bounds.top / screenH) * 20));

    if (!best || score > best.score) {
      best = { el, score };
    }
  }

  return best?.el ?? null;
}

/**
 * Scores and selects the best clickable YouTube video result card from the Accessibility tree.
 * Avoids toolbars, search boxes, filter chips, ads, subscribe/menu buttons, and previously tried nodes.
 */
export function pickBestYouTubeVideoElement(
  snapshot: ScreenSnapshot | null,
  query: string,
  excludeNodePaths?: Set<string>
): AccessibilityNodeItem | null {
  if (!snapshot || snapshot.elements.length === 0) return null;
  const screenW = Math.max(1, snapshot.screenWidth || 1080);
  const screenH = Math.max(1, snapshot.screenHeight || 1920);
  const qTokens = tokenizeQuery(query);

  let best: { el: AccessibilityNodeItem; score: number } | null = null;

  for (const el of snapshot.elements) {
    if (!el.enabled || el.editable) continue;
    if (excludeNodePaths?.has(el.nodePath)) continue;
    if (isInsideHeaderOrNav(el, screenH)) continue;

    const width = Math.max(0, el.bounds.right - el.bounds.left);
    const height = Math.max(0, el.bounds.bottom - el.bounds.top);
    if (width < 110 || height < 48) continue;

    const text = normalizeText(el.text);
    const desc = normalizeText(el.contentDescription);
    const viewId = normalizeText(el.viewId);
    const combined = `${text} ${desc}`.trim();

    if (SEARCH_BAR_ID_RX.test(viewId)) continue;
    if (viewId.includes('menu_item') || viewId.includes('contextual_menu') || viewId.includes('overflow')) {
      continue;
    }
    if (isExcludedLabel(combined)) continue;
    // Skip filter chips strip right below search bar
    if (height < 110 && el.bounds.top < screenH * 0.22 && !VIDEO_META_RX.test(combined)) {
      continue;
    }
    // Skip tiny channel avatars or single-word buttons
    if (width < screenW * 0.35 && height < 120 && !VIDEO_META_RX.test(combined)) {
      continue;
    }

    let score = 0;
    const hasMeta = VIDEO_META_RX.test(combined);
    if (hasMeta) score += 55;

    if (qTokens.length > 0) {
      let tokenHits = 0;
      for (const tok of qTokens) {
        if (combined.includes(tok)) tokenHits += 1;
      }
      score += tokenHits * 28;
      if (tokenHits === qTokens.length && qTokens.length >= 2) {
        score += 35;
      }
    }

    // Full-width / large video card or title row in search results
    if (width >= screenW * 0.5 && height >= 140) score += 40;
    else if (width >= screenW * 0.45 && height >= 60) score += 24;

    if (combined.length >= 24) score += 20;
    else if (combined.length >= 14) score += 10;

    if (el.clickable) score += 18;
    if (viewId.includes('thumbnail') || viewId.includes('title') || viewId.includes('video')) {
      score += 22;
    }

    // Prefer cards closer to the top of the results feed (first relevant result)
    const verticalBias = Math.max(0, 22 - Math.round(((el.bounds.top / screenH) * 22)));
    score += verticalBias;

    // Require minimum confidence so we never randomly click chrome/empty containers
    if (score < 42) continue;

    if (!best || score > best.score) {
      best = { el, score };
    }
  }

  return best?.el ?? null;
}

/**
 * Checks whether the current Accessibility snapshot looks like an active YouTube video watch screen.
 */
export function isYouTubePlayerActive(snapshot: ScreenSnapshot | null): boolean {
  if (!snapshot) return false;
  if (!snapshot.packageName.toLowerCase().includes('youtube')) return false;

  let signalCount = 0;
  for (const el of snapshot.elements) {
    const viewId = normalizeText(el.viewId);
    const combined = `${normalizeText(el.text)} ${normalizeText(el.contentDescription)}`.trim();

    if (PLAYER_VIEW_ID_RX.test(viewId)) {
      return true;
    }
    if (PLAYER_CONTROL_RX.test(combined)) {
      signalCount += 1;
      if (signalCount >= 2) return true;
    }
    if (combined === 'pause video' || combined === 'pause' || combined === 'skip ad') {
      return true;
    }
  }
  return false;
}
