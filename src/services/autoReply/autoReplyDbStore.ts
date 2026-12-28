import { eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { systemSettings } from '../../db/schema.ts';
import {
  DEFAULT_AUTO_REPLY_RULES,
  normalizeAutoReplyRules,
  type AutoReplyLogEntry,
  type AutoReplyLogStatus,
  type AutoReplyRules,
} from '../../types/autoReply.ts';
import { pruneLogsByRetention, sanitizeMessageForStorage } from './ruleEngine.ts';

const MAX_HISTORY_PER_USER = 250;

// In-memory fallback so tests and transient DB outages remain safe
const memoryRules = new Map<number, AutoReplyRules>();
const memoryHistory = new Map<number, AutoReplyLogEntry[]>();

function rulesKey(userId: number): string {
  return `auto_reply_rules:${userId}`;
}

function historyKey(userId: number): string {
  return `auto_reply_history:${userId}`;
}

async function readJsonSetting<T>(key: string, fallback: T): Promise<{ value: T; fromDb: boolean }> {
  try {
    const rows = await db
      .select({ value: systemSettings.value })
      .from(systemSettings)
      .where(eq(systemSettings.key, key))
      .limit(1);
    if (!rows.length || rows[0].value === null || rows[0].value === undefined) {
      return { value: fallback, fromDb: true };
    }
    const raw = rows[0].value as Record<string, unknown>;
    if ('data' in raw && raw.data !== undefined) {
      return { value: raw.data as T, fromDb: true };
    }
    return { value: raw as unknown as T, fromDb: true };
  } catch {
    return { value: fallback, fromDb: false };
  }
}

async function writeJsonSetting(key: string, value: unknown): Promise<boolean> {
  try {
    const envelope: Record<string, unknown> = { data: value };
    await db
      .insert(systemSettings)
      .values({ key, value: envelope, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: systemSettings.key,
        set: { value: envelope, updatedAt: new Date() },
      });
    return true;
  } catch {
    return false;
  }
}

export async function getUserAutoReplyRules(userId: number): Promise<AutoReplyRules> {
  const mem = memoryRules.get(userId);
  const { value, fromDb } = await readJsonSetting<unknown>(
    rulesKey(userId),
    mem ?? DEFAULT_AUTO_REPLY_RULES
  );
  const normalized = normalizeAutoReplyRules(
    (fromDb ? value : mem ?? DEFAULT_AUTO_REPLY_RULES) as Partial<AutoReplyRules>
  );
  memoryRules.set(userId, normalized);
  return normalized;
}

export async function saveUserAutoReplyRules(
  userId: number,
  patch: Partial<AutoReplyRules>
): Promise<AutoReplyRules> {
  const current = await getUserAutoReplyRules(userId);
  const merged = normalizeAutoReplyRules({
    ...current,
    ...patch,
    workingHours: patch.workingHours
      ? { ...current.workingHours, ...patch.workingHours }
      : current.workingHours,
    quietHours: patch.quietHours
      ? { ...current.quietHours, ...patch.quietHours }
      : current.quietHours,
    taskSettings: patch.taskSettings
      ? { ...current.taskSettings, ...patch.taskSettings }
      : current.taskSettings,
    providerSettings: patch.providerSettings
      ? { ...current.providerSettings, ...patch.providerSettings }
      : current.providerSettings,
    perAppSettings: patch.perAppSettings
      ? { ...current.perAppSettings, ...patch.perAppSettings }
      : current.perAppSettings,
  });
  memoryRules.set(userId, merged);
  await writeJsonSetting(rulesKey(userId), merged);
  return merged;
}

export async function listUserAutoReplyHistory(
  userId: number,
  filters?: {
    appId?: string;
    status?: AutoReplyLogStatus | 'all';
    dateFrom?: string;
    dateTo?: string;
    retentionDays?: number;
  }
): Promise<AutoReplyLogEntry[]> {
  const mem = memoryHistory.get(userId) ?? [];
  const { value, fromDb } = await readJsonSetting<AutoReplyLogEntry[]>(historyKey(userId), mem);
  const base = fromDb && Array.isArray(value) ? value : mem;
  const retentionDays = filters?.retentionDays ?? (await getUserAutoReplyRules(userId)).retentionDays;
  let pruned = pruneLogsByRetention(base, retentionDays).slice(0, MAX_HISTORY_PER_USER);
  memoryHistory.set(userId, pruned);

  if (filters?.appId && filters.appId !== 'all') {
    pruned = pruned.filter((e) => e.appId === filters.appId);
  }
  if (filters?.status && filters.status !== 'all') {
    pruned = pruned.filter((e) => e.status === filters.status);
  }
  if (filters?.dateFrom) {
    const fromMs = Date.parse(filters.dateFrom);
    if (Number.isFinite(fromMs)) {
      pruned = pruned.filter((e) => Date.parse(e.timestamp) >= fromMs);
    }
  }
  if (filters?.dateTo) {
    const toMs = Date.parse(filters.dateTo);
    if (Number.isFinite(toMs)) {
      pruned = pruned.filter((e) => Date.parse(e.timestamp) <= toMs + 86_399_999);
    }
  }
  return pruned;
}

export async function appendUserAutoReplyHistory(
  userId: number,
  entry: AutoReplyLogEntry
): Promise<AutoReplyLogEntry[]> {
  const rules = await getUserAutoReplyRules(userId);
  const existing = await listUserAutoReplyHistory(userId, { retentionDays: rules.retentionDays });
  const sanitized: AutoReplyLogEntry = {
    ...entry,
    messagePreview: sanitizeMessageForStorage(
      entry.messagePreview,
      entry.failureCategory === 'sensitive_message_blocked'
    ),
    replyDraft: String(entry.replyDraft || '').trim().slice(0, 600),
    reason: String(entry.reason || '').trim().slice(0, 300),
    technicalDetails: entry.technicalDetails ? String(entry.technicalDetails).slice(0, 400) : undefined,
  };
  // Upsert by id if retrying an existing entry
  const next = [sanitized, ...existing.filter((e) => e.id !== sanitized.id)].slice(
    0,
    MAX_HISTORY_PER_USER
  );
  memoryHistory.set(userId, next);
  await writeJsonSetting(historyKey(userId), next);
  return next;
}

export async function dismissUserAutoReplyHistoryEntry(
  userId: number,
  entryId: string
): Promise<boolean> {
  const existing = await listUserAutoReplyHistory(userId);
  let found = false;
  const next = existing.map((e) => {
    if (e.id === entryId) {
      found = true;
      return { ...e, dismissed: true };
    }
    return e;
  });
  if (!found) return false;
  memoryHistory.set(userId, next);
  await writeJsonSetting(historyKey(userId), next);
  return true;
}

export async function clearUserAutoReplyHistory(userId: number): Promise<void> {
  memoryHistory.set(userId, []);
  await writeJsonSetting(historyKey(userId), []);
}

export function computeAutoReplyStats(entries: AutoReplyLogEntry[]): {
  replied: number;
  pending: number;
  failed: number;
  ignored: number;
} {
  let replied = 0;
  let pending = 0;
  let failed = 0;
  let ignored = 0;
  for (const e of entries) {
    if (e.dismissed) continue;
    if (e.status === 'replied') replied += 1;
    else if (e.status === 'pending') pending += 1;
    else if (e.status === 'failed') failed += 1;
    else if (e.status === 'ignored') ignored += 1;
  }
  return { replied, pending, failed, ignored };
}

const MAX_AUTOMATION_TASKS_PER_USER = 100;
const memoryAutomationTasks = new Map<number, unknown[]>();

function automationQueueKey(userId: number): string {
  return `automation_queue:${userId}`;
}

export async function getUserAutomationTasks(userId: number): Promise<unknown[]> {
  const mem = memoryAutomationTasks.get(userId) ?? [];
  const { value, fromDb } = await readJsonSetting<unknown[]>(automationQueueKey(userId), mem);
  const rows = fromDb && Array.isArray(value) ? value : mem;
  const clamped = rows.slice(0, MAX_AUTOMATION_TASKS_PER_USER);
  memoryAutomationTasks.set(userId, clamped);
  return clamped;
}

export async function saveUserAutomationTasks(userId: number, tasks: unknown[]): Promise<unknown[]> {
  const safe = Array.isArray(tasks) ? tasks.slice(0, MAX_AUTOMATION_TASKS_PER_USER) : [];
  memoryAutomationTasks.set(userId, safe);
  await writeJsonSetting(automationQueueKey(userId), safe);
  return safe;
}

export async function clearUserAutomationTasks(userId: number): Promise<void> {
  memoryAutomationTasks.set(userId, []);
  await writeJsonSetting(automationQueueKey(userId), []);
}
