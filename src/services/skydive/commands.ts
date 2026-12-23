/*
 * Open Skydive Command Grammar & Incremental Parser (TypeScript Port)
 *
 * Adapted from Open Skydive (https://github.com/Anil-matcha/open-skydive), MIT License:
 * Copyright (c) 2026 Freefall contributors (original work, https://github.com/walidboulanouar/freefall)
 * Copyright (c) 2026 Open Skydive contributors
 * See OPEN_SKYDIVE_LICENSE.txt in this directory for the full license text.
 */

import type { SkydiveCommand, SkydiveElement, SkydiveVerb } from '../../types/skydive.ts';

export const MAX_WAIT_MS = 10_000;
export const MAX_TYPE_CHARS = 2_000;
export const MAX_ELEMENT_ID = 100_000;
export const MIN_COPY_PX = 8;

export const GUIDE_VERBS = new Set<SkydiveVerb>([
  'say',
  'done',
  'wait',
  'inspect',
  'point',
  'el_point',
  'circle',
  'arrow',
  'highlight',
  'clear',
]);

export const DRAW_VERBS = new Set<SkydiveVerb>([
  'point',
  'el_point',
  'circle',
  'arrow',
  'highlight',
  'clear',
]);

export const POINTER_VERBS = new Set<SkydiveVerb>(['move', 'scroll']);

export const MUTATING_VERBS = new Set<SkydiveVerb>([
  'click',
  'double',
  'drag',
  'type',
  'press',
  'hold',
  'open',
  'close',
  'el_press',
  'el_type',
]);

export const ELEMENT_VERBS = new Set<SkydiveVerb>([
  'el_press',
  'el_type',
  'el_focus',
  'el_point',
]);

export const TEXT_VERBS = new Set<SkydiveVerb>(['type', 'el_type']);

export const CHECK_VERBS = new Set<SkydiveVerb>([
  'click',
  'double',
  'drag',
  'type',
  'press',
  'el_press',
  'el_type',
  'open',
  'close',
]);

export const CONFIRM_EVERY_ACTION_VERBS = new Set<SkydiveVerb>([
  ...MUTATING_VERBS,
  ...POINTER_VERBS,
  ...DRAW_VERBS,
]);

export function parseQuotedText(raw: string): { value: string; rest: string } | null {
  const trimmed = raw.trimStart();
  if (!trimmed.startsWith('"')) return null;
  let value = '';
  let escaped = false;
  for (let i = 1; i < trimmed.length; i += 1) {
    const ch = trimmed[i];
    if (escaped) {
      if (ch === 'n') value += '\n';
      else if (ch === 't') value += '\t';
      else if (ch === 'r') value += '\r';
      else value += ch;
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      return { value, rest: trimmed.slice(i + 1).trim() };
    }
    value += ch;
  }
  return null;
}

function parseIntStrict(token: string | undefined): number | null {
  if (!token || !/^-?\d+$/.test(token)) return null;
  const num = Number(token);
  if (!Number.isSafeInteger(num)) return null;
  return num;
}

function parseElementId(token: string | undefined): number | null {
  if (!token || !/^#\d+$/.test(token)) return null;
  const id = Number(token.slice(1));
  if (!Number.isSafeInteger(id) || id < 0 || id > MAX_ELEMENT_ID) return null;
  return id;
}

export function normalizeKeyCombo(rawKey: string): string {
  const parts = rawKey
    .trim()
    .toLowerCase()
    .split('+')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      if (part === 'ctrl' || part === 'control') return 'control';
      if (part === 'cmd' || part === 'command' || part === 'meta' || part === 'win' || part === 'super') {
        return 'cmd';
      }
      if (part === 'alt' || part === 'opt' || part === 'option') return 'option';
      if (part === 'del' || part === 'backspace') return 'delete';
      if (part === 'esc') return 'escape';
      if (part === 'enter') return 'return';
      if (part === 'arrowup') return 'up';
      if (part === 'arrowdown') return 'down';
      if (part === 'arrowleft') return 'left';
      if (part === 'arrowright') return 'right';
      return part;
    });
  return Array.from(new Set(parts)).join('+');
}

export function parseSkydiveLine(line: string): SkydiveCommand | null {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('//')) return null;

  const firstSpace = trimmed.search(/\s/);
  const verbToken = (firstSpace === -1 ? trimmed : trimmed.slice(0, firstSpace)).toLowerCase();
  const rest = firstSpace === -1 ? '' : trimmed.slice(firstSpace + 1).trim();
  const tokens = rest ? rest.split(/\s+/) : [];

  switch (verbToken) {
    case 'clear':
      return { verb: 'clear', raw: trimmed, args: {} };

    case 'say': {
      const q = parseQuotedText(rest);
      const text = (q ? q.value : rest).slice(0, MAX_TYPE_CHARS).trim();
      if (!text) return null;
      return { verb: 'say', raw: trimmed, args: { text } };
    }

    case 'done': {
      const q = parseQuotedText(rest);
      const text = (q ? q.value : rest).slice(0, MAX_TYPE_CHARS).trim() || 'Task completed.';
      return { verb: 'done', raw: trimmed, args: { text } };
    }

    case 'open':
    case 'close': {
      const q = parseQuotedText(rest);
      const text = (q ? q.value : rest).slice(0, 200).trim();
      if (!text) return null;
      return { verb: verbToken, raw: trimmed, args: { text } };
    }

    case 'wait': {
      const ms = parseIntStrict(tokens[0]);
      if (ms === null || ms < 0) return null;
      return { verb: 'wait', raw: trimmed, args: { ms: Math.min(ms, MAX_WAIT_MS) } };
    }

    case 'move': {
      const x = parseIntStrict(tokens[0]);
      const y = parseIntStrict(tokens[1]);
      if (x === null || y === null || x < 0 || y < 0) return null;
      return { verb: 'move', raw: trimmed, args: { x, y } };
    }

    case 'click': {
      const elId = parseElementId(tokens[0]);
      if (elId !== null) {
        return { verb: 'el_press', raw: trimmed, args: { elementId: elId } };
      }
      const x = parseIntStrict(tokens[0]);
      const y = parseIntStrict(tokens[1]);
      if (x === null || y === null || x < 0 || y < 0) return null;
      let button: 'left' | 'right' | 'middle' = 'left';
      let clicks = 1;
      for (const tok of tokens.slice(2)) {
        const lower = tok.toLowerCase();
        if (lower === 'left' || lower === 'right' || lower === 'middle') {
          button = lower;
        } else if (/^x[1-3]$/.test(lower)) {
          clicks = Number(lower.slice(1));
        }
      }
      return { verb: 'click', raw: trimmed, args: { x, y, button, clicks } };
    }

    case 'double': {
      const x = parseIntStrict(tokens[0]);
      const y = parseIntStrict(tokens[1]);
      if (x === null || y === null || x < 0 || y < 0) return null;
      return { verb: 'double', raw: trimmed, args: { x, y, button: 'left', clicks: 2 } };
    }

    case 'drag': {
      const x = parseIntStrict(tokens[0]);
      const y = parseIntStrict(tokens[1]);
      const x2 = parseIntStrict(tokens[2]);
      const y2 = parseIntStrict(tokens[3]);
      if (x === null || y === null || x2 === null || y2 === null || x < 0 || y < 0 || x2 < 0 || y2 < 0) {
        return null;
      }
      return { verb: 'drag', raw: trimmed, args: { x, y, x2, y2 } };
    }

    case 'scroll': {
      const x = parseIntStrict(tokens[0]);
      const y = parseIntStrict(tokens[1]);
      const dx = parseIntStrict(tokens[2]);
      const dy = parseIntStrict(tokens[3]);
      if (x === null || y === null || dx === null || dy === null) return null;
      return { verb: 'scroll', raw: trimmed, args: { x, y, dx, dy } };
    }

    case 'type': {
      const elId = parseElementId(tokens[0]);
      if (elId !== null) {
        const afterId = rest.slice(tokens[0].length).trimStart();
        const q = parseQuotedText(afterId);
        if (!q || q.value.length > MAX_TYPE_CHARS) return null;
        return { verb: 'el_type', raw: trimmed, args: { elementId: elId, text: q.value } };
      }
      const q = parseQuotedText(rest);
      if (!q || q.value.length > MAX_TYPE_CHARS) return null;
      return { verb: 'type', raw: trimmed, args: { text: q.value } };
    }

    case 'press': {
      const elId = parseElementId(tokens[0]);
      if (elId !== null) {
        return { verb: 'el_press', raw: trimmed, args: { elementId: elId } };
      }
      if (!tokens[0]) return null;
      const key = normalizeKeyCombo(tokens[0]);
      if (!key) return null;
      return { verb: 'press', raw: trimmed, args: { key } };
    }

    case 'hold':
    case 'release': {
      if (!tokens[0]) return null;
      const key = normalizeKeyCombo(tokens[0]);
      if (!key) return null;
      return { verb: verbToken, raw: trimmed, args: { key } };
    }

    case 'focus': {
      const elId = parseElementId(tokens[0]);
      if (elId === null) return null;
      return { verb: 'el_focus', raw: trimmed, args: { elementId: elId } };
    }

    case 'inspect':
    case 'highlight': {
      const x = parseIntStrict(tokens[0]);
      const y = parseIntStrict(tokens[1]);
      const w = parseIntStrict(tokens[2]);
      const h = parseIntStrict(tokens[3]);
      if (x === null || y === null || w === null || h === null || w <= 0 || h <= 0) return null;
      return { verb: verbToken, raw: trimmed, args: { x, y, w, h } };
    }

    case 'copy': {
      const x = parseIntStrict(tokens[0]);
      const y = parseIntStrict(tokens[1]);
      const w = parseIntStrict(tokens[2]);
      const h = parseIntStrict(tokens[3]);
      if (x === null || y === null || w === null || h === null || w < MIN_COPY_PX || h < MIN_COPY_PX) {
        return null;
      }
      return { verb: 'copy', raw: trimmed, args: { x, y, w, h } };
    }

    case 'point': {
      const elId = parseElementId(tokens[0]);
      if (elId !== null) {
        const afterId = rest.slice(tokens[0].length).trimStart();
        const q = parseQuotedText(afterId);
        return {
          verb: 'el_point',
          raw: trimmed,
          args: { elementId: elId, text: q?.value?.slice(0, 120) },
        };
      }
      const x = parseIntStrict(tokens[0]);
      const y = parseIntStrict(tokens[1]);
      if (x === null || y === null || x < 0 || y < 0) return null;
      const afterCoords = rest.replace(/^-?\d+\s+-?\d+\s*/, '');
      const q = parseQuotedText(afterCoords);
      return {
        verb: 'point',
        raw: trimmed,
        args: { x, y, text: q?.value?.slice(0, 120) },
      };
    }

    case 'circle': {
      const x = parseIntStrict(tokens[0]);
      const y = parseIntStrict(tokens[1]);
      const r = parseIntStrict(tokens[2]);
      if (x === null || y === null || r === null || r <= 0 || r > 2000) return null;
      return { verb: 'circle', raw: trimmed, args: { x, y, r } };
    }

    case 'arrow': {
      const x = parseIntStrict(tokens[0]);
      const y = parseIntStrict(tokens[1]);
      const x2 = parseIntStrict(tokens[2]);
      const y2 = parseIntStrict(tokens[3]);
      if (x === null || y === null || x2 === null || y2 === null) return null;
      return { verb: 'arrow', raw: trimmed, args: { x, y, x2, y2 } };
    }

    default:
      return null;
  }
}

export function parseSkydiveScript(script: string, maxCommands = 20): SkydiveCommand[] {
  const lines = script.split(/\r?\n/);
  const commands: SkydiveCommand[] = [];
  for (const line of lines) {
    if (commands.length >= maxCommands) break;
    const cmd = parseSkydiveLine(line);
    if (cmd) commands.push(cmd);
  }
  return commands;
}

export function elementText(el: SkydiveElement | undefined): string {
  if (!el) return '';
  if (el.secure) return '[secure field]';
  return `${el.role} "${el.name}"`.trim();
}

export function describeCommand(cmd: SkydiveCommand, elements: SkydiveElement[] = []): string {
  const { args } = cmd;
  switch (cmd.verb) {
    case 'move':
      return `Move pointer to (${args.x}, ${args.y})`;
    case 'click':
      return `${args.clicks && args.clicks > 1 ? `${args.clicks}x ` : ''}${args.button || 'left'} click at (${args.x}, ${args.y})`;
    case 'double':
      return `Double-click at (${args.x}, ${args.y})`;
    case 'drag':
      return `Drag from (${args.x}, ${args.y}) to (${args.x2}, ${args.y2})`;
    case 'scroll':
      return `Scroll at (${args.x}, ${args.y}) by (${args.dx}, ${args.dy})`;
    case 'type':
      return `Type "${(args.text || '').replace(/\n/g, '\\n').slice(0, 80)}"`;
    case 'press':
      return `Press ${args.key}`;
    case 'hold':
      return `Hold key ${args.key}`;
    case 'release':
      return `Release key ${args.key}`;
    case 'wait':
      return `Wait ${args.ms}ms`;
    case 'inspect':
      return `Inspect region (${args.x}, ${args.y}, ${args.w}x${args.h})`;
    case 'copy':
      return `Capture region (${args.x}, ${args.y}, ${args.w}x${args.h})`;
    case 'say':
      return args.text || '';
    case 'done':
      return `Done: ${args.text || 'Completed'}`;
    case 'open':
      return `Open "${args.text}"`;
    case 'close':
      return `Close "${args.text}"`;
    case 'point':
      return `Point at (${args.x}, ${args.y})${args.text ? ` — ${args.text}` : ''}`;
    case 'circle':
      return `Circle (${args.x}, ${args.y}) r=${args.r}`;
    case 'arrow':
      return `Arrow (${args.x}, ${args.y}) → (${args.x2}, ${args.y2})`;
    case 'highlight':
      return `Highlight (${args.x}, ${args.y}, ${args.w}x${args.h})`;
    case 'clear':
      return 'Clear screen annotations';
    case 'el_press': {
      const el = elements.find((item) => item.id === args.elementId);
      return `Click element #${args.elementId}${el ? ` (${elementText(el)})` : ''}`;
    }
    case 'el_type': {
      const el = elements.find((item) => item.id === args.elementId);
      return `Type into #${args.elementId}${el ? ` (${elementText(el)})` : ''}: "${(args.text || '').slice(0, 60)}"`;
    }
    case 'el_focus': {
      const el = elements.find((item) => item.id === args.elementId);
      return `Focus element #${args.elementId}${el ? ` (${elementText(el)})` : ''}`;
    }
    case 'el_point': {
      const el = elements.find((item) => item.id === args.elementId);
      return `Point at #${args.elementId}${el ? ` (${elementText(el)})` : ''}`;
    }
    default:
      return cmd.raw;
  }
}
