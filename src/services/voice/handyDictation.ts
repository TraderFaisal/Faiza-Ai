export type HandyDictationMode = 'toggle' | 'hold';
export type HandyDictationLanguage = 'Auto' | 'Bangla' | 'Banglish' | 'English';

export interface HandyDictationSettings {
  enabled: boolean;
  mode: HandyDictationMode;
  hotkey: string;
  language: HandyDictationLanguage;
  autoInsert: boolean;
  autoCopy: boolean;
  autoSendToChat: boolean;
  playCue: boolean;
  showHistory: boolean;
}

export interface HandyDictationEntry {
  id: string;
  text: string;
  language: HandyDictationLanguage;
  mode: HandyDictationMode;
  durationSec: number;
  createdAt: string;
  inserted: boolean;
  copied: boolean;
}

export const HANDY_SETTINGS_KEY = 'faiza_handy_settings_v1';
export const HANDY_HISTORY_KEY = 'faiza_handy_history_v1';
export const HANDY_HISTORY_LIMIT = 25;
export const HANDY_OPEN_EVENT = 'faiza-open-handy-dictation';

export const DEFAULT_HANDY_SETTINGS: HandyDictationSettings = {
  enabled: true,
  mode: 'toggle',
  hotkey: 'Alt+Space',
  language: 'Auto',
  autoInsert: true,
  autoCopy: true,
  autoSendToChat: false,
  playCue: true,
  showHistory: true,
};

export interface HandyOpenEventDetail {
  openPanel?: boolean;
  startImmediately?: boolean;
}

export function dispatchOpenHandyDictation(detail: HandyOpenEventDetail = { openPanel: true }): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<HandyOpenEventDetail>(HANDY_OPEN_EVENT, { detail }));
}

function getSafeStorage(storage?: Storage | null): Storage | null {
  if (storage !== undefined) return storage;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

const VALID_MODES = new Set<HandyDictationMode>(['toggle', 'hold']);
const VALID_LANGUAGES = new Set<HandyDictationLanguage>(['Auto', 'Bangla', 'Banglish', 'English']);

export function loadHandySettings(storage?: Storage | null): HandyDictationSettings {
  const store = getSafeStorage(storage);
  if (!store) return { ...DEFAULT_HANDY_SETTINGS };
  try {
    const raw = store.getItem(HANDY_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_HANDY_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<HandyDictationSettings>;
    const normalizedHotkey =
      typeof parsed.hotkey === 'string' && parsed.hotkey.trim()
        ? normalizeHotkey(parsed.hotkey)
        : DEFAULT_HANDY_SETTINGS.hotkey;

    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_HANDY_SETTINGS.enabled,
      mode: parsed.mode && VALID_MODES.has(parsed.mode) ? parsed.mode : DEFAULT_HANDY_SETTINGS.mode,
      hotkey: normalizedHotkey || DEFAULT_HANDY_SETTINGS.hotkey,
      language:
        parsed.language && VALID_LANGUAGES.has(parsed.language)
          ? parsed.language
          : DEFAULT_HANDY_SETTINGS.language,
      autoInsert:
        typeof parsed.autoInsert === 'boolean'
          ? parsed.autoInsert
          : DEFAULT_HANDY_SETTINGS.autoInsert,
      autoCopy:
        typeof parsed.autoCopy === 'boolean' ? parsed.autoCopy : DEFAULT_HANDY_SETTINGS.autoCopy,
      autoSendToChat:
        typeof parsed.autoSendToChat === 'boolean'
          ? parsed.autoSendToChat
          : DEFAULT_HANDY_SETTINGS.autoSendToChat,
      playCue: typeof parsed.playCue === 'boolean' ? parsed.playCue : DEFAULT_HANDY_SETTINGS.playCue,
      showHistory:
        typeof parsed.showHistory === 'boolean'
          ? parsed.showHistory
          : DEFAULT_HANDY_SETTINGS.showHistory,
    };
  } catch {
    return { ...DEFAULT_HANDY_SETTINGS };
  }
}

export function saveHandySettings(
  settings: HandyDictationSettings,
  storage?: Storage | null
): void {
  const store = getSafeStorage(storage);
  if (!store) return;
  try {
    store.setItem(HANDY_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore quota / private browsing errors
  }
}

export function loadHandyHistory(storage?: Storage | null): HandyDictationEntry[] {
  const store = getSafeStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(HANDY_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is HandyDictationEntry =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.text === 'string' &&
          item.text.trim().length > 0 &&
          typeof item.createdAt === 'string'
      )
      .slice(0, HANDY_HISTORY_LIMIT);
  } catch {
    return [];
  }
}

export function saveHandyHistory(
  entries: HandyDictationEntry[],
  storage?: Storage | null
): void {
  const store = getSafeStorage(storage);
  if (!store) return;
  try {
    store.setItem(HANDY_HISTORY_KEY, JSON.stringify(entries.slice(0, HANDY_HISTORY_LIMIT)));
  } catch {
    // Ignore quota / private browsing errors
  }
}

export function appendHandyHistory(
  existing: HandyDictationEntry[],
  entry: HandyDictationEntry,
  limit: number = HANDY_HISTORY_LIMIT
): HandyDictationEntry[] {
  const trimmedText = entry.text.trim();
  if (!trimmedText) return existing.slice(0, limit);
  const next: HandyDictationEntry = {
    ...entry,
    text: trimmedText,
    durationSec: Math.max(0, Math.round(entry.durationSec)),
  };
  return [next, ...existing.filter((item) => item.id !== next.id)].slice(0, limit);
}

const MODIFIER_KEYS = new Set(['Control', 'Alt', 'Shift', 'Meta', 'OS']);

export function isModifierOnlyKey(key: string): boolean {
  return MODIFIER_KEYS.has(key);
}

function normalizeKeyToken(rawKey: string, code?: string): string {
  if (code === 'Space' || rawKey === ' ' || rawKey.toLowerCase() === 'spacebar' || rawKey.toLowerCase() === 'space') {
    return 'Space';
  }
  if (rawKey.length === 1) {
    return rawKey.toUpperCase();
  }
  const lower = rawKey.toLowerCase();
  if (lower === 'ctrl' || lower === 'control') return 'Ctrl';
  if (lower === 'alt' || lower === 'option') return 'Alt';
  if (lower === 'shift') return 'Shift';
  if (lower === 'meta' || lower === 'cmd' || lower === 'command' || lower === 'win' || lower === 'super') {
    return 'Meta';
  }
  if (lower === 'esc' || lower === 'escape') return 'Escape';
  if (lower === 'return' || lower === 'enter') return 'Enter';
  if (/^f([1-9]|1[0-2])$/i.test(rawKey)) return rawKey.toUpperCase();
  return rawKey;
}

export interface KeyEventLike {
  key: string;
  code?: string;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  metaKey: boolean;
}

export function normalizeHotkey(hotkey: string): string {
  const rawParts = hotkey
    .split('+')
    .map((p) => p.trim())
    .filter(Boolean);
  if (rawParts.length === 0) return '';

  let ctrl = false;
  let alt = false;
  let shift = false;
  let meta = false;
  let mainKey = '';

  for (const part of rawParts) {
    const token = normalizeKeyToken(part);
    if (token === 'Ctrl') ctrl = true;
    else if (token === 'Alt') alt = true;
    else if (token === 'Shift') shift = true;
    else if (token === 'Meta') meta = true;
    else mainKey = token;
  }

  const ordered: string[] = [];
  if (ctrl) ordered.push('Ctrl');
  if (alt) ordered.push('Alt');
  if (shift) ordered.push('Shift');
  if (meta) ordered.push('Meta');
  if (mainKey) ordered.push(mainKey);
  return ordered.join('+');
}

export function parseHotkeyEvent(e: KeyEventLike): string | null {
  if (!e.key || isModifierOnlyKey(e.key)) return null;
  const mainKey = normalizeKeyToken(e.key, e.code);
  const parts: string[] = [];
  if (e.ctrlKey) parts.push('Ctrl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');
  if (e.metaKey) parts.push('Meta');

  // Require at least one modifier unless it's a function key (F1–F12)
  const isFnKey = /^F([1-9]|1[0-2])$/.test(mainKey);
  if (parts.length === 0 && !isFnKey) return null;

  parts.push(mainKey);
  return parts.join('+');
}

export function matchesHotkey(e: KeyEventLike, hotkey: string): boolean {
  const normalizedTarget = normalizeHotkey(hotkey);
  if (!normalizedTarget) return false;
  const parsed = parseHotkeyEvent(e);
  if (!parsed) return false;
  return parsed === normalizedTarget;
}

export function matchesHotkeyReleaseKey(e: KeyEventLike, hotkey: string): boolean {
  const normalizedTarget = normalizeHotkey(hotkey);
  if (!normalizedTarget) return false;
  const parts = normalizedTarget.split('+');
  const mainKey = parts[parts.length - 1];
  const eventMain = normalizeKeyToken(e.key, e.code);
  if (eventMain === mainKey) return true;
  if (parts.includes('Ctrl') && e.key === 'Control') return true;
  if (parts.includes('Alt') && e.key === 'Alt') return true;
  if (parts.includes('Shift') && e.key === 'Shift') return true;
  if (parts.includes('Meta') && e.key === 'Meta') return true;
  return false;
}

export function formatHotkeyLabel(hotkey: string): string {
  const normalized = normalizeHotkey(hotkey);
  if (!normalized) return 'Not set';
  return normalized
    .split('+')
    .map((part) => (part === 'Space' ? 'Space' : part))
    .join(' + ');
}

export function isEditableElement(el: Element | null): el is HTMLElement {
  if (!el || !(el instanceof HTMLElement)) return false;
  const tag = el.tagName.toUpperCase();
  if (tag === 'TEXTAREA') {
    const ta = el as HTMLTextAreaElement;
    return !ta.disabled && !ta.readOnly;
  }
  if (tag === 'INPUT') {
    const input = el as HTMLInputElement;
    const type = (input.type || 'text').toLowerCase();
    const blocked = new Set([
      'button',
      'checkbox',
      'color',
      'file',
      'hidden',
      'image',
      'password',
      'radio',
      'range',
      'reset',
      'submit',
    ]);
    return !blocked.has(type) && !input.disabled && !input.readOnly;
  }
  return el.isContentEditable;
}

export function isPasswordField(el: Element | null): boolean {
  if (!el || !(el instanceof HTMLInputElement)) return false;
  return el.tagName.toUpperCase() === 'INPUT' && (el.type || '').toLowerCase() === 'password';
}

export function insertTextIntoElement(el: HTMLElement | null, rawText: string): boolean {
  const text = rawText.trim();
  if (!text || !el || !document.contains(el) || !isEditableElement(el)) return false;

  const tag = el.tagName.toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA') {
    const field = el as HTMLInputElement | HTMLTextAreaElement;
    const current = field.value ?? '';
    const start = typeof field.selectionStart === 'number' ? field.selectionStart : current.length;
    const end = typeof field.selectionEnd === 'number' ? field.selectionEnd : current.length;

    const before = current.slice(0, start);
    const after = current.slice(end);
    const needsLeadingSpace = before.length > 0 && !/\s$/.test(before);
    const needsTrailingSpace = after.length > 0 && !/^\s/.test(after);
    const insertion = `${needsLeadingSpace ? ' ' : ''}${text}${needsTrailingSpace ? ' ' : ''}`;
    const nextValue = `${before}${insertion}${after}`;

    const proto =
      tag === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const nativeSetter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
    if (nativeSetter) {
      nativeSetter.call(field, nextValue);
    } else {
      field.value = nextValue;
    }

    field.focus();
    const caret = before.length + insertion.length;
    try {
      field.setSelectionRange(caret, caret);
    } catch {
      // Certain input types (e.g. email/number) do not support setSelectionRange
    }
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }

  if (el.isContentEditable) {
    el.focus();
    const selection = window.getSelection();
    if (selection && selection.rangeCount > 0 && el.contains(selection.anchorNode)) {
      const range = selection.getRangeAt(0);
      range.deleteContents();
      const node = document.createTextNode(`${text} `);
      range.insertNode(node);
      range.setStartAfter(node);
      range.setEndAfter(node);
      selection.removeAllRanges();
      selection.addRange(range);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    }
    const existing = el.textContent || '';
    const sep = existing.length > 0 && !/\s$/.test(existing) ? ' ' : '';
    el.appendChild(document.createTextNode(`${sep}${text}`));
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }

  return false;
}

export function playDictationCue(kind: 'start' | 'stop' | 'done' | 'error'): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const now = ctx.currentTime;

    if (kind === 'start') {
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(740, now + 0.08);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    } else if (kind === 'stop') {
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.09);
      gain.gain.setValueAtTime(0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    } else if (kind === 'done') {
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.setValueAtTime(880, now + 0.06);
      gain.gain.setValueAtTime(0.038, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    } else {
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.linearRampToValueAtTime(210, now + 0.14);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    }

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
    osc.onended = () => {
      void ctx.close().catch(() => {});
    };
  } catch {
    // AudioContext blocked or unavailable
  }
}
