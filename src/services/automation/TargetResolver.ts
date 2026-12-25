/**
 * Target Resolution Engine for FAIZA Mobile Control Agent.
 * Implements strict priority ordering:
 * 1. Exact resource/view ID
 * 2. Exact visible text
 * 3. Exact contentDescription
 * 4. Accessibility semantic matching (partial text/desc/viewId + className + interactive flags)
 * 5. Fresh visual / normalized coordinate fallback (handled by CoordinateMapper + Vision)
 */

import type { AccessibilityNodeItem, ScreenSnapshot, UiSelector } from './types.ts';

export type ResolutionMethod =
  | 'exact_node_path'
  | 'exact_view_id'
  | 'exact_text'
  | 'exact_content_description'
  | 'semantic_match'
  | 'not_found';

export interface TargetResolutionResult {
  found: boolean;
  element: AccessibilityNodeItem | null;
  confidence: number;
  method: ResolutionMethod;
  alternatives: AccessibilityNodeItem[];
  recommendedSelector: UiSelector | null;
  reason: string;
}

function norm(value?: string | null): string {
  return (value || '').trim().toLowerCase();
}

function matchesViewIdExact(viewId: string, query: string): boolean {
  const v = norm(viewId);
  const q = norm(query);
  if (!v || !q) return false;
  return v === q || v.endsWith(`:id/${q}`);
}

export function resolveUiTarget(
  snapshot: ScreenSnapshot | null | undefined,
  selector: UiSelector
): TargetResolutionResult {
  if (!snapshot || !Array.isArray(snapshot.elements) || snapshot.elements.length === 0) {
    return {
      found: false,
      element: null,
      confidence: 0,
      method: 'not_found',
      alternatives: [],
      recommendedSelector: null,
      reason: 'No accessible UI elements available in current screen snapshot.',
    };
  }

  const eligible = snapshot.elements.filter((el) => {
    if (!el.enabled && (selector.clickableOnly || selector.editableOnly)) return false;
    if (selector.clickableOnly && !el.clickable) return false;
    if (selector.editableOnly && !el.editable) return false;
    if (selector.scrollableOnly && !el.scrollable) return false;
    if (selector.className && !norm(el.className).includes(norm(selector.className))) return false;
    return true;
  });

  // Fallback pool if strict clickableOnly/editableOnly excluded a label inside a clickable container
  const pool = eligible.length > 0 ? eligible : snapshot.elements.filter((el) => {
    if (selector.editableOnly && !el.editable) return false;
    if (selector.scrollableOnly && !el.scrollable) return false;
    return true;
  });

  // 0. Exact nodePath (when snapshot is fresh)
  if (selector.nodePath) {
    const exactPath = pool.find((el) => el.nodePath === selector.nodePath);
    if (exactPath) {
      return {
        found: true,
        element: exactPath,
        confidence: 0.99,
        method: 'exact_node_path',
        alternatives: [],
        recommendedSelector: { nodePath: exactPath.nodePath },
        reason: `Matched exact nodePath ${exactPath.nodePath}.`,
      };
    }
  }

  // 1. Exact resource/view ID
  if (selector.viewId) {
    const exactId = pool.filter((el) => matchesViewIdExact(el.viewId, selector.viewId!));
    if (exactId.length > 0) {
      const best = [...exactId].sort((a, b) => Number(b.clickable) - Number(a.clickable) || Number(b.enabled) - Number(a.enabled))[0];
      return {
        found: true,
        element: best,
        confidence: 0.97,
        method: 'exact_view_id',
        alternatives: exactId.slice(1, 5),
        recommendedSelector: { viewId: selector.viewId, nodePath: best.nodePath },
        reason: `Matched exact resource ID "${best.viewId}".`,
      };
    }
  }

  // 2. Exact visible text
  if (selector.text) {
    const q = norm(selector.text);
    const exactText = pool.filter((el) => norm(el.text) === q);
    if (exactText.length > 0) {
      const best = [...exactText].sort((a, b) => Number(b.clickable) - Number(a.clickable) || Number(b.enabled) - Number(a.enabled))[0];
      return {
        found: true,
        element: best,
        confidence: 0.94,
        method: 'exact_text',
        alternatives: exactText.slice(1, 5),
        recommendedSelector: { text: best.text, exact: true, nodePath: best.nodePath },
        reason: `Matched exact text "${best.text}".`,
      };
    }
  }

  // 3. Exact contentDescription
  if (selector.contentDescription || selector.text) {
    const q = norm(selector.contentDescription || selector.text);
    const exactDesc = pool.filter((el) => norm(el.contentDescription) === q);
    if (exactDesc.length > 0) {
      const best = [...exactDesc].sort((a, b) => Number(b.clickable) - Number(a.clickable) || Number(b.enabled) - Number(a.enabled))[0];
      return {
        found: true,
        element: best,
        confidence: 0.91,
        method: 'exact_content_description',
        alternatives: exactDesc.slice(1, 5),
        recommendedSelector: { contentDescription: best.contentDescription, exact: true, nodePath: best.nodePath },
        reason: `Matched exact contentDescription "${best.contentDescription}".`,
      };
    }
  }

  // 4. Semantic fuzzy matching
  const qText = norm(selector.text);
  const qDesc = norm(selector.contentDescription);
  const qId = norm(selector.viewId);
  const qAny = norm(selector.query);
  const primaryQuery = qAny || qText || qDesc || qId;

  if (!primaryQuery) {
    return {
      found: false,
      element: null,
      confidence: 0,
      method: 'not_found',
      alternatives: [],
      recommendedSelector: null,
      reason: 'Selector did not specify any target criteria.',
    };
  }

  const tokens = primaryQuery.split(/\s+/).filter((t) => t.length >= 2);
  const scored: Array<{ el: AccessibilityNodeItem; score: number }> = [];

  for (const el of pool) {
    const t = norm(el.text);
    const d = norm(el.contentDescription);
    const v = norm(el.viewId);
    const combined = `${t} ${d} ${v}`;
    let score = 0;

    if (t === primaryQuery || d === primaryQuery) score += 220;
    else if (v.endsWith(`:id/${primaryQuery}`)) score += 200;
    else if (qId && v.includes(qId)) score += 135;
    else if (qText && (t.includes(qText) || d.includes(qText))) score += 120;
    else if (qDesc && (d.includes(qDesc) || t.includes(qDesc))) score += 115;
    else if (qAny && (t.includes(qAny) || d.includes(qAny) || v.includes(qAny))) score += 105;

    if (tokens.length > 1) {
      const hits = tokens.filter((tok) => combined.includes(tok)).length;
      if (hits > 0) score += Math.round((hits / tokens.length) * 90);
    }

    if (score > 0) {
      if (el.clickable) score += 20;
      if (el.enabled) score += 12;
      if (el.editable && selector.editableOnly) score += 25;
      if (el.scrollable && selector.scrollableOnly) score += 25;
      scored.push({ el, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  if (scored.length === 0) {
    return {
      found: false,
      element: null,
      confidence: 0,
      method: 'not_found',
      alternatives: [],
      recommendedSelector: null,
      reason: `No UI element matched "${primaryQuery}" on current screen.`,
    };
  }

  const best = scored[0];
  const confidence = Math.min(0.89, Math.max(0.45, best.score / 260));
  return {
    found: true,
    element: best.el,
    confidence: Number(confidence.toFixed(2)),
    method: 'semantic_match',
    alternatives: scored.slice(1, 5).map((s) => s.el),
    recommendedSelector: {
      nodePath: best.el.nodePath,
      viewId: best.el.viewId || undefined,
      text: best.el.text || undefined,
      contentDescription: best.el.contentDescription || undefined,
    },
    reason: `Semantically matched "${best.el.text || best.el.contentDescription || best.el.viewId}" (confidence ${Math.round(confidence * 100)}%).`,
  };
}
