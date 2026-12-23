/*
 * FAIZA SKYDIVE MODE — Voice Command Trigger Parser (English / Bangla / Banglish)
 *
 * Matches explicit desktop/computer automation requests without hijacking normal
 * chat conversations or Research HUD commands.
 */

const SKYDIVE_PREFIX_RE =
  /^(?:hey\s+|ok(?:ay)?\s+)?(?:faiza(?:\s+skydive)?\s*[,:-]?\s*)?(?:skydive(?:\s+mode)?\s*[,:-]?\s+|use\s+skydive\s+(?:to\s+)?|open\s+skydive\s+mode\b)/i;

const DESKTOP_ACTION_RE =
  /^(?:hey\s+|ok(?:ay)?\s+)?faiza\s*[,:-]?\s+(?:please\s+)?(?:click|double[\s-]?click|type\s+["']|scroll\s+(?:up|down)|press\s+(?:enter|esc|tab|ctrl|cmd|alt)|control\s+(?:my\s+)?(?:desktop|computer|pc|laptop)|automate\s+(?:my\s+)?(?:desktop|computer|pc)|আমার\s+(?:কম্পিউটার|পিসি|ডেস্কটপ)|ডেস্কটপে\s+)/i;

const BANGLISH_DESKTOP_RE =
  /^(?:hey\s+)?faiza\s*[,:-]?\s+(?:desktop|computer|pc)\s+(?:e|te|control|automate)\b/i;

export function parseSkydiveCommand(text: string): { isTrigger: boolean; prompt: string | null } {
  const trimmed = (text || '').trim();
  if (!trimmed || trimmed.length < 4) {
    return { isTrigger: false, prompt: null };
  }

  // Exact mode open command
  if (/^(?:hey\s+)?(?:faiza\s*[,:-]?\s*)?(?:open|start|launch)\s+(?:faiza\s+)?skydive(?:\s+mode)?\.?$/i.test(trimmed)) {
    return { isTrigger: true, prompt: null };
  }

  if (SKYDIVE_PREFIX_RE.test(trimmed)) {
    const cleaned = trimmed.replace(SKYDIVE_PREFIX_RE, '').trim().replace(/^[,-:\s]+/, '');
    return { isTrigger: true, prompt: cleaned || null };
  }

  if (DESKTOP_ACTION_RE.test(trimmed) || BANGLISH_DESKTOP_RE.test(trimmed)) {
    return { isTrigger: true, prompt: trimmed };
  }

  return { isTrigger: false, prompt: null };
}
