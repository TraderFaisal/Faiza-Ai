import {
  DEFAULT_AUTO_REPLY_RULES,
  normalizeAutoReplyRules,
  type AutoReplyLogEntry,
  type AutoReplyRules,
} from '../../types/autoReply.ts';
import { pruneLogsByRetention, sanitizeMessageForStorage } from './ruleEngine.ts';

const RULES_KEY = 'faiza_auto_reply_rules_v1';
const LOGS_KEY = 'faiza_auto_reply_logs_v1';
const MAX_LOCAL_LOGS = 200;

function hasLocalStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

/**
 * Lightweight local obfuscation wrapper so raw message previews are not stored
 * as casually readable plain JSON in localStorage.
 * NOTE: Client-side obfuscation protects against casual inspection, not a
 * compromised device; full protection relies on Android sandbox storage and
 * explicit server auth scoping.
 */
function encodeLocalPayload(value: unknown): string {
  const json = JSON.stringify(value);
  if (typeof window !== 'undefined' && typeof window.btoa === 'function') {
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 1) {
      binary += String.fromCharCode(bytes[i]);
    }
    return `fz1:${window.btoa(binary)}`;
  }
  return `fz0:${json}`;
}

function decodeLocalPayload<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    if (raw.startsWith('fz1:') && typeof window !== 'undefined' && typeof window.atob === 'function') {
      const binary = window.atob(raw.slice(4));
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      return JSON.parse(new TextDecoder().decode(bytes)) as T;
    }
    if (raw.startsWith('fz0:')) {
      return JSON.parse(raw.slice(4)) as T;
    }
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function loadLocalRules(): AutoReplyRules {
  if (!hasLocalStorage()) return { ...DEFAULT_AUTO_REPLY_RULES };
  const parsed = decodeLocalPayload<Partial<AutoReplyRules>>(window.localStorage.getItem(RULES_KEY));
  return normalizeAutoReplyRules(parsed);
}

export function saveLocalRules(rules: AutoReplyRules): AutoReplyRules {
  const normalized = normalizeAutoReplyRules(rules);
  if (hasLocalStorage()) {
    try {
      window.localStorage.setItem(RULES_KEY, encodeLocalPayload(normalized));
    } catch {
      // quota exceeded — ignore gracefully
    }
  }
  return normalized;
}

export function loadLocalLogs(retentionDays = 7): AutoReplyLogEntry[] {
  if (!hasLocalStorage()) return [];
  const parsed = decodeLocalPayload<AutoReplyLogEntry[]>(window.localStorage.getItem(LOGS_KEY));
  if (!Array.isArray(parsed)) return [];
  return pruneLogsByRetention(parsed, retentionDays).slice(0, MAX_LOCAL_LOGS);
}

export function saveLocalLogs(logs: AutoReplyLogEntry[], retentionDays = 7): AutoReplyLogEntry[] {
  const sanitized = pruneLogsByRetention(
    logs.map((entry) => ({
      ...entry,
      messagePreview: sanitizeMessageForStorage(
        entry.messagePreview,
        entry.failureCategory === 'sensitive_message_blocked'
      ),
    })),
    retentionDays
  ).slice(0, MAX_LOCAL_LOGS);

  if (hasLocalStorage()) {
    try {
      window.localStorage.setItem(LOGS_KEY, encodeLocalPayload(sanitized));
    } catch {
      // ignore storage quota errors
    }
  }
  return sanitized;
}

export function clearLocalAutoReplyData(): void {
  if (!hasLocalStorage()) return;
  try {
    window.localStorage.removeItem(RULES_KEY);
    window.localStorage.removeItem(LOGS_KEY);
  } catch {
    // ignore
  }
}

export function clearLocalAutoReplyLogs(): void {
  if (!hasLocalStorage()) return;
  try {
    window.localStorage.removeItem(LOGS_KEY);
  } catch {
    // ignore
  }
}
