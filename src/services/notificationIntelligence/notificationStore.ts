import { and, desc, eq, lt, asc } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  notificationIntelItems,
  notificationIntelRuleLogs,
  notificationIntelRules,
  notificationIntelSummaries,
  systemSettings,
} from '../../db/schema.ts';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  normalizeNotificationSettings,
  type NotificationAiAnalysis,
  type NotificationCategory,
  type NotificationInboxFilter,
  type NotificationIntelligenceSettings,
  type NotificationPriority,
  type NotificationRecord,
  type NotificationReplyStatus,
  type NotificationRule,
  type NotificationRuleActionType,
  type NotificationRuleConditions,
  type NotificationRuleLog,
  type NotificationSummary,
} from '../../types/notificationIntelligence.ts';
import type { AutoReplyLanguage, SafetyRiskLevel } from '../../types/autoReply.ts';
import { matchesInboxFilter } from './classifierAndRules.ts';

const MAX_ITEMS_RETURNED = 500;
const MAX_RULE_LOGS = 150;
const MAX_SUMMARIES = 40;

function settingsKey(userId: number): string {
  return `notification_intel_settings:${userId}`;
}

function rowToRecord(row: typeof notificationIntelItems.$inferSelect): NotificationRecord {
  const receivedAtMs = row.receivedAt ? row.receivedAt.getTime() : Date.now();
  return {
    id: row.id,
    externalKey: row.externalKey,
    packageName: row.packageName,
    appId: row.appId,
    appName: row.appName,
    sender: row.sender,
    title: row.title,
    messagePreview: row.messagePreview,
    wasMasked: row.wasMasked,
    isGroup: row.isGroup,
    timestamp: new Date(receivedAtMs).toISOString(),
    receivedAtMs,
    category: row.category as NotificationCategory,
    confidence: Math.max(0, Math.min(1, Number(row.confidence) || 0.55)),
    priority: row.priority as NotificationPriority,
    safetyLevel: row.safetyLevel as SafetyRiskLevel,
    isRead: row.isRead,
    isArchived: row.isArchived,
    isPriorityPinned: row.isPriorityPinned,
    isSilent: row.isSilent,
    supportsRemoteInput: row.supportsRemoteInput,
    replyStatus: row.replyStatus as NotificationReplyStatus,
    replyDraft: row.replyDraft ?? undefined,
    replySentText: row.replySentText ?? undefined,
    replyError: row.replyError ?? undefined,
    replyProvider: row.replyProvider ?? undefined,
    replyUpdatedAt: row.replyUpdatedAt ? row.replyUpdatedAt.toISOString() : undefined,
    fingerprint: row.fingerprint,
    analysis: row.analysisJson ? (row.analysisJson as NotificationAiAnalysis) : undefined,
    userCorrectedCategory: row.userCorrectedCategory
      ? (row.userCorrectedCategory as NotificationCategory)
      : undefined,
    source: row.source as NotificationRecord['source'],
  };
}

function rowToRule(row: typeof notificationIntelRules.$inferSelect): NotificationRule {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    enabled: row.enabled,
    conditions: row.conditionsJson as NotificationRuleConditions,
    actions: (Array.isArray(row.actionsJson) ? row.actionsJson : []) as NotificationRuleActionType[],
    replyStyle: (row.replyStyle || 'natural') as NotificationRule['replyStyle'],
    customReplyTemplate: row.customReplyTemplate ?? undefined,
    lastTriggeredAt: row.lastTriggeredAt ? row.lastTriggeredAt.toISOString() : undefined,
    triggerCount: row.triggerCount,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function getNotificationSettings(
  userId: number
): Promise<NotificationIntelligenceSettings> {
  const rows = await db
    .select({ value: systemSettings.value })
    .from(systemSettings)
    .where(eq(systemSettings.key, settingsKey(userId)))
    .limit(1);
  if (!rows.length || !rows[0].value) {
    return { ...DEFAULT_NOTIFICATION_SETTINGS };
  }
  const raw = rows[0].value as Record<string, unknown>;
  const data = 'data' in raw && raw.data ? raw.data : raw;
  return normalizeNotificationSettings(data as Partial<NotificationIntelligenceSettings>);
}

export async function saveNotificationSettings(
  userId: number,
  patch: Partial<NotificationIntelligenceSettings>
): Promise<NotificationIntelligenceSettings> {
  const current = await getNotificationSettings(userId);
  const merged = normalizeNotificationSettings({
    ...current,
    ...patch,
    appControls: patch.appControls
      ? { ...current.appControls, ...patch.appControls }
      : current.appControls,
  });
  const envelope: Record<string, unknown> = { data: merged };
  await db
    .insert(systemSettings)
    .values({ key: settingsKey(userId), value: envelope, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: { value: envelope, updatedAt: new Date() },
    });
  return merged;
}

export async function pruneExpiredNotifications(userId: number, retentionDays: number): Promise<void> {
  const cutoff = new Date(Date.now() - Math.max(1, Math.min(90, retentionDays)) * 86_400_000);
  await db
    .delete(notificationIntelItems)
    .where(and(eq(notificationIntelItems.userId, userId), lt(notificationIntelItems.receivedAt, cutoff)));
}

export async function listAllUserNotifications(userId: number): Promise<NotificationRecord[]> {
  const rows = await db
    .select()
    .from(notificationIntelItems)
    .where(eq(notificationIntelItems.userId, userId))
    .orderBy(desc(notificationIntelItems.receivedAt))
    .limit(MAX_ITEMS_RETURNED);
  return rows.map(rowToRecord);
}

export async function listFilteredNotifications(
  userId: number,
  filters: {
    search?: string;
    filter?: NotificationInboxFilter;
    category?: NotificationCategory | 'all';
    priority?: NotificationPriority | 'all';
    replyStatus?: NotificationReplyStatus | 'all';
    appId?: string;
    unreadOnly?: boolean;
    includeArchived?: boolean;
    dateFrom?: string;
    dateTo?: string;
    sort?: 'newest' | 'oldest';
    page?: number;
    pageSize?: number;
  }
): Promise<{ items: NotificationRecord[]; total: number; page: number; pageSize: number }> {
  const orderCol = filters.sort === 'oldest' ? asc(notificationIntelItems.receivedAt) : desc(notificationIntelItems.receivedAt);
  const rows = await db
    .select()
    .from(notificationIntelItems)
    .where(eq(notificationIntelItems.userId, userId))
    .orderBy(orderCol)
    .limit(MAX_ITEMS_RETURNED);

  let records = rows.map(rowToRecord);
  if (!filters.includeArchived) {
    records = records.filter((r) => !r.isArchived);
  }
  if (filters.filter && filters.filter !== 'all') {
    records = records.filter((r) => matchesInboxFilter(r, filters.filter!));
  }
  if (filters.category && filters.category !== 'all') {
    records = records.filter((r) => r.category === filters.category);
  }
  if (filters.priority && filters.priority !== 'all') {
    records = records.filter((r) => r.priority === filters.priority);
  }
  if (filters.replyStatus && filters.replyStatus !== 'all') {
    records = records.filter((r) => r.replyStatus === filters.replyStatus);
  }
  if (filters.appId && filters.appId !== 'all') {
    records = records.filter((r) => r.appId === filters.appId);
  }
  if (filters.unreadOnly) {
    records = records.filter((r) => !r.isRead);
  }
  if (filters.dateFrom) {
    const ms = Date.parse(filters.dateFrom);
    if (Number.isFinite(ms)) records = records.filter((r) => r.receivedAtMs >= ms);
  }
  if (filters.dateTo) {
    const ms = Date.parse(filters.dateTo);
    if (Number.isFinite(ms)) records = records.filter((r) => r.receivedAtMs <= ms + 86_399_999);
  }
  if (filters.search && filters.search.trim()) {
    const q = filters.search.trim().toLowerCase();
    records = records.filter(
      (r) =>
        r.sender.toLowerCase().includes(q) ||
        r.appName.toLowerCase().includes(q) ||
        r.messagePreview.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q)
    );
  }

  const total = records.length;
  const pageSize = Math.max(5, Math.min(100, Number(filters.pageSize) || 40));
  const page = Math.max(1, Number(filters.page) || 1);
  const start = (page - 1) * pageSize;
  return {
    items: records.slice(start, start + pageSize),
    total,
    page,
    pageSize,
  };
}

export async function getNotificationById(
  userId: number,
  id: string
): Promise<NotificationRecord | null> {
  const rows = await db
    .select()
    .from(notificationIntelItems)
    .where(and(eq(notificationIntelItems.userId, userId), eq(notificationIntelItems.id, id)))
    .limit(1);
  return rows.length ? rowToRecord(rows[0]) : null;
}

export async function upsertNotificationRecord(
  userId: number,
  record: NotificationRecord
): Promise<{ record: NotificationRecord; deduplicated: boolean }> {
  const existing = await db
    .select()
    .from(notificationIntelItems)
    .where(
      and(
        eq(notificationIntelItems.userId, userId),
        eq(notificationIntelItems.externalKey, record.externalKey)
      )
    )
    .limit(1);

  if (existing.length) {
    return { record: rowToRecord(existing[0]), deduplicated: true };
  }

  await db.insert(notificationIntelItems).values({
    id: record.id,
    userId,
    externalKey: record.externalKey,
    packageName: record.packageName,
    appId: record.appId,
    appName: record.appName,
    sender: record.sender,
    title: record.title,
    messagePreview: record.messagePreview,
    wasMasked: record.wasMasked,
    isGroup: record.isGroup,
    category: record.category,
    confidence: String(record.confidence),
    priority: record.priority,
    safetyLevel: record.safetyLevel,
    isRead: record.isRead,
    isArchived: record.isArchived,
    isPriorityPinned: record.isPriorityPinned,
    isSilent: record.isSilent,
    supportsRemoteInput: record.supportsRemoteInput,
    replyStatus: record.replyStatus,
    replyDraft: record.replyDraft ?? null,
    replySentText: record.replySentText ?? null,
    replyError: record.replyError ?? null,
    replyProvider: record.replyProvider ?? null,
    replyUpdatedAt: record.replyUpdatedAt ? new Date(record.replyUpdatedAt) : null,
    fingerprint: record.fingerprint,
    analysisJson: record.analysis ?? null,
    userCorrectedCategory: record.userCorrectedCategory ?? null,
    source: record.source,
    receivedAt: new Date(record.receivedAtMs),
  });

  return { record, deduplicated: false };
}

export async function updateNotificationRecord(
  userId: number,
  id: string,
  patch: Partial<{
    isRead: boolean;
    isArchived: boolean;
    isPriorityPinned: boolean;
    category: NotificationCategory;
    priority: NotificationPriority;
    confidence: number;
    replyStatus: NotificationReplyStatus;
    replyDraft: string;
    replySentText: string;
    replyError: string;
    replyProvider: string;
    analysis: NotificationAiAnalysis;
    userCorrectedCategory: NotificationCategory;
  }>
): Promise<NotificationRecord | null> {
  const values: Record<string, unknown> = {};
  if (typeof patch.isRead === 'boolean') values.isRead = patch.isRead;
  if (typeof patch.isArchived === 'boolean') values.isArchived = patch.isArchived;
  if (typeof patch.isPriorityPinned === 'boolean') values.isPriorityPinned = patch.isPriorityPinned;
  if (patch.category) values.category = patch.category;
  if (patch.priority) values.priority = patch.priority;
  if (typeof patch.confidence === 'number') values.confidence = String(patch.confidence);
  if (patch.replyStatus) {
    values.replyStatus = patch.replyStatus;
    values.replyUpdatedAt = new Date();
  }
  if (patch.replyDraft !== undefined) values.replyDraft = patch.replyDraft;
  if (patch.replySentText !== undefined) values.replySentText = patch.replySentText;
  if (patch.replyError !== undefined) values.replyError = patch.replyError;
  if (patch.replyProvider !== undefined) values.replyProvider = patch.replyProvider;
  if (patch.analysis !== undefined) values.analysisJson = patch.analysis;
  if (patch.userCorrectedCategory !== undefined) values.userCorrectedCategory = patch.userCorrectedCategory;

  if (Object.keys(values).length === 0) {
    return getNotificationById(userId, id);
  }

  const updated = await db
    .update(notificationIntelItems)
    .set(values)
    .where(and(eq(notificationIntelItems.userId, userId), eq(notificationIntelItems.id, id)))
    .returning();
  return updated.length ? rowToRecord(updated[0]) : null;
}

export async function deleteNotificationRecord(userId: number, id: string): Promise<boolean> {
  const deleted = await db
    .delete(notificationIntelItems)
    .where(and(eq(notificationIntelItems.userId, userId), eq(notificationIntelItems.id, id)))
    .returning({ id: notificationIntelItems.id });
  return deleted.length > 0;
}

export async function clearUserNotifications(userId: number): Promise<void> {
  await db.delete(notificationIntelItems).where(eq(notificationIntelItems.userId, userId));
}

// ---------------- Rules ----------------

export async function listUserNotificationRules(userId: number): Promise<NotificationRule[]> {
  const rows = await db
    .select()
    .from(notificationIntelRules)
    .where(eq(notificationIntelRules.userId, userId))
    .orderBy(desc(notificationIntelRules.updatedAt));
  return rows.map(rowToRule);
}

export async function createNotificationRule(
  userId: number,
  rule: Omit<NotificationRule, 'createdAt' | 'updatedAt' | 'triggerCount'>
): Promise<NotificationRule> {
  const inserted = await db
    .insert(notificationIntelRules)
    .values({
      id: rule.id,
      userId,
      name: rule.name,
      description: rule.description,
      enabled: rule.enabled,
      conditionsJson: rule.conditions,
      actionsJson: rule.actions,
      replyStyle: rule.replyStyle,
      customReplyTemplate: rule.customReplyTemplate ?? null,
      triggerCount: 0,
    })
    .returning();
  return rowToRule(inserted[0]);
}

export async function updateNotificationRule(
  userId: number,
  id: string,
  patch: Partial<NotificationRule>
): Promise<NotificationRule | null> {
  const values: Record<string, unknown> = { updatedAt: new Date() };
  if (patch.name !== undefined) values.name = patch.name;
  if (patch.description !== undefined) values.description = patch.description;
  if (typeof patch.enabled === 'boolean') values.enabled = patch.enabled;
  if (patch.conditions !== undefined) values.conditionsJson = patch.conditions;
  if (patch.actions !== undefined) values.actionsJson = patch.actions;
  if (patch.replyStyle !== undefined) values.replyStyle = patch.replyStyle;
  if (patch.customReplyTemplate !== undefined) values.customReplyTemplate = patch.customReplyTemplate;
  if (patch.lastTriggeredAt) values.lastTriggeredAt = new Date(patch.lastTriggeredAt);
  if (typeof patch.triggerCount === 'number') values.triggerCount = patch.triggerCount;

  const updated = await db
    .update(notificationIntelRules)
    .set(values)
    .where(and(eq(notificationIntelRules.userId, userId), eq(notificationIntelRules.id, id)))
    .returning();
  return updated.length ? rowToRule(updated[0]) : null;
}

export async function deleteNotificationRule(userId: number, id: string): Promise<boolean> {
  const deleted = await db
    .delete(notificationIntelRules)
    .where(and(eq(notificationIntelRules.userId, userId), eq(notificationIntelRules.id, id)))
    .returning({ id: notificationIntelRules.id });
  return deleted.length > 0;
}

export async function appendRuleLog(userId: number, log: NotificationRuleLog): Promise<void> {
  await db.insert(notificationIntelRuleLogs).values({
    id: log.id,
    userId,
    ruleId: log.ruleId,
    ruleName: log.ruleName,
    notificationId: log.notificationId ?? null,
    sender: log.sender ?? null,
    appName: log.appName ?? null,
    matched: log.matched,
    isDryRun: log.isDryRun,
    actionsTriggeredJson: log.actionsTriggered,
    outcome: log.outcome,
    executedAt: new Date(log.createdAt),
  });
}

export async function listUserRuleLogs(userId: number, ruleId?: string): Promise<NotificationRuleLog[]> {
  const where = ruleId
    ? and(eq(notificationIntelRuleLogs.userId, userId), eq(notificationIntelRuleLogs.ruleId, ruleId))
    : eq(notificationIntelRuleLogs.userId, userId);
  const rows = await db
    .select()
    .from(notificationIntelRuleLogs)
    .where(where)
    .orderBy(desc(notificationIntelRuleLogs.executedAt))
    .limit(MAX_RULE_LOGS);
  return rows.map((row) => ({
    id: row.id,
    ruleId: row.ruleId,
    ruleName: row.ruleName,
    notificationId: row.notificationId ?? undefined,
    sender: row.sender ?? undefined,
    appName: row.appName ?? undefined,
    matched: row.matched,
    isDryRun: row.isDryRun,
    actionsTriggered: Array.isArray(row.actionsTriggeredJson)
      ? (row.actionsTriggeredJson as string[])
      : [],
    outcome: row.outcome,
    createdAt: row.executedAt.toISOString(),
  }));
}

// ---------------- Summaries ----------------

export async function saveNotificationSummary(
  userId: number,
  summary: NotificationSummary
): Promise<NotificationSummary> {
  await db.insert(notificationIntelSummaries).values({
    id: summary.id,
    userId,
    windowKey: summary.window,
    fromIso: summary.fromIso,
    toIso: summary.toIso,
    language: summary.language,
    headline: summary.headline,
    payloadJson: summary,
    totalAnalyzed: summary.totalAnalyzed,
    generatedBy: summary.generatedBy,
    providerUsed: summary.providerUsed ?? null,
  });
  return summary;
}

export async function listUserSummaries(userId: number): Promise<NotificationSummary[]> {
  const rows = await db
    .select()
    .from(notificationIntelSummaries)
    .where(eq(notificationIntelSummaries.userId, userId))
    .orderBy(desc(notificationIntelSummaries.createdAt))
    .limit(MAX_SUMMARIES);
  return rows.map((r) => ({
    ...(r.payloadJson as NotificationSummary),
    id: r.id,
    language: r.language as AutoReplyLanguage,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function clearUserSummaries(userId: number): Promise<void> {
  await db.delete(notificationIntelSummaries).where(eq(notificationIntelSummaries.userId, userId));
}
