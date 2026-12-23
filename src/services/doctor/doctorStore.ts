import { eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { systemSettings } from '../../db/schema.ts';
import {
  DOCTOR_DEFAULT_SETTINGS,
  EMPTY_DOCTOR_HEALTH_PROFILE,
  normalizeDoctorSettings,
  type DoctorConsultationSession,
  type DoctorHealthProfile,
  type DoctorMessage,
  type DoctorReminderItem,
  type DoctorReportSummaryRecord,
  type DoctorSettings,
  type DoctorTopicId,
} from '../../types/doctor.ts';

const MAX_HISTORY_SESSIONS = 25;
const MAX_MESSAGES_PER_SESSION = 60;
const MAX_REPORT_RECORDS = 20;

function settingsKey(userId: number): string {
  return `doctor_settings:${userId}`;
}

function profileKey(userId: number): string {
  return `doctor_profile:${userId}`;
}

function historyKey(userId: number): string {
  return `doctor_history:${userId}`;
}

function reportSummaryKey(userId: number): string {
  return `doctor_reports:${userId}`;
}

async function readSettingJson<T>(key: string): Promise<T | null> {
  try {
    const rows = await db
      .select({ value: systemSettings.value })
      .from(systemSettings)
      .where(eq(systemSettings.key, key))
      .limit(1);
    if (!rows[0]?.value || typeof rows[0].value !== 'object') return null;
    return rows[0].value as T;
  } catch {
    return null;
  }
}

async function writeSettingJson(key: string, value: Record<string, unknown>): Promise<void> {
  await db
    .insert(systemSettings)
    .values({ key, value, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: { value, updatedAt: new Date() },
    });
}

async function deleteSettingKey(key: string): Promise<void> {
  await db.delete(systemSettings).where(eq(systemSettings.key, key));
}

export function sanitizeDoctorHealthProfile(raw?: Partial<DoctorHealthProfile> | null): DoctorHealthProfile {
  const src = raw && typeof raw === 'object' ? raw : {};
  const lang = src.preferredLanguage;
  return {
    age: typeof src.age === 'string' ? src.age.trim().slice(0, 30) : '',
    medicalHistory: typeof src.medicalHistory === 'string' ? src.medicalHistory.trim().slice(0, 1200) : '',
    allergies: typeof src.allergies === 'string' ? src.allergies.trim().slice(0, 600) : '',
    currentMedications:
      typeof src.currentMedications === 'string' ? src.currentMedications.trim().slice(0, 1000) : '',
    preferredLanguage: lang === 'auto' || lang === 'en' || lang === 'bn' || lang === 'banglish' ? lang : 'auto',
    notes: typeof src.notes === 'string' ? src.notes.trim().slice(0, 800) : '',
    updatedAt: typeof src.updatedAt === 'string' ? src.updatedAt : undefined,
  };
}

export async function getUserDoctorSettings(userId: number): Promise<DoctorSettings> {
  const stored = await readSettingJson<Partial<DoctorSettings>>(settingsKey(userId));
  if (!stored) return { ...DOCTOR_DEFAULT_SETTINGS };
  return normalizeDoctorSettings(stored);
}

export async function saveUserDoctorSettings(
  userId: number,
  patch: Partial<DoctorSettings>
): Promise<DoctorSettings> {
  const current = await getUserDoctorSettings(userId);
  const merged = normalizeDoctorSettings({ ...current, ...patch });
  await writeSettingJson(settingsKey(userId), merged as unknown as Record<string, unknown>);
  return merged;
}

export async function getUserDoctorProfile(userId: number): Promise<DoctorHealthProfile> {
  const stored = await readSettingJson<Partial<DoctorHealthProfile>>(profileKey(userId));
  if (!stored) return { ...EMPTY_DOCTOR_HEALTH_PROFILE };
  return sanitizeDoctorHealthProfile(stored);
}

export async function saveUserDoctorProfile(
  userId: number,
  raw: Partial<DoctorHealthProfile>
): Promise<DoctorHealthProfile> {
  const clean: DoctorHealthProfile = {
    ...sanitizeDoctorHealthProfile(raw),
    updatedAt: new Date().toISOString(),
  };
  await writeSettingJson(profileKey(userId), clean as unknown as Record<string, unknown>);
  return clean;
}

export async function deleteUserDoctorProfile(userId: number): Promise<void> {
  await deleteSettingKey(profileKey(userId));
}

interface StoredHistoryEnvelope {
  sessions?: DoctorConsultationSession[];
}

export async function getUserDoctorHistory(userId: number): Promise<DoctorConsultationSession[]> {
  const env = await readSettingJson<StoredHistoryEnvelope>(historyKey(userId));
  if (!env || !Array.isArray(env.sessions)) return [];
  return env.sessions.slice(0, MAX_HISTORY_SESSIONS);
}

export async function appendDoctorSessionTurn(params: {
  userId: number;
  sessionId: string;
  topic: DoctorTopicId;
  userMessage: DoctorMessage;
  assistantMessage: DoctorMessage;
}): Promise<DoctorConsultationSession[]> {
  const sessions = await getUserDoctorHistory(params.userId);
  const now = new Date().toISOString();
  const idx = sessions.findIndex((s) => s.id === params.sessionId);

  let updatedSessions: DoctorConsultationSession[];
  if (idx >= 0) {
    const existing = sessions[idx];
    const nextMessages = [...existing.messages, params.userMessage, params.assistantMessage].slice(
      -MAX_MESSAGES_PER_SESSION
    );
    const updated: DoctorConsultationSession = {
      ...existing,
      topic: params.topic,
      updatedAt: now,
      messages: nextMessages,
    };
    updatedSessions = [updated, ...sessions.filter((_, i) => i !== idx)];
  } else {
    const titleSeed = params.userMessage.content.replace(/\s+/g, ' ').trim();
    const title = titleSeed ? titleSeed.slice(0, 64) : 'Health consultation';
    const created: DoctorConsultationSession = {
      id: params.sessionId,
      title,
      topic: params.topic,
      createdAt: now,
      updatedAt: now,
      messages: [params.userMessage, params.assistantMessage],
    };
    updatedSessions = [created, ...sessions];
  }

  const trimmed = updatedSessions.slice(0, MAX_HISTORY_SESSIONS);
  await writeSettingJson(historyKey(params.userId), { sessions: trimmed });
  return trimmed;
}

export async function deleteDoctorSession(userId: number, sessionId: string): Promise<void> {
  const sessions = await getUserDoctorHistory(userId);
  const filtered = sessions.filter((s) => s.id !== sessionId);
  await writeSettingJson(historyKey(userId), { sessions: filtered });
}

export async function clearDoctorHistory(userId: number): Promise<void> {
  await deleteSettingKey(historyKey(userId));
}

function remindersKey(userId: number): string {
  return `doctor_reminders:${userId}`;
}

interface StoredReportsEnvelope {
  reports?: DoctorReportSummaryRecord[];
}

interface StoredRemindersEnvelope {
  reminders?: DoctorReminderItem[];
}

const MAX_REMINDERS = 40;

export async function listDoctorReportSummaries(userId: number): Promise<DoctorReportSummaryRecord[]> {
  const env = await readSettingJson<StoredReportsEnvelope>(reportSummaryKey(userId));
  return env && Array.isArray(env.reports) ? env.reports.slice(0, MAX_REPORT_RECORDS) : [];
}

export async function saveDoctorReportSummary(
  userId: number,
  record: DoctorReportSummaryRecord
): Promise<DoctorReportSummaryRecord[]> {
  const current = await listDoctorReportSummaries(userId);
  const next = [record, ...current.filter((r) => r.id !== record.id)].slice(0, MAX_REPORT_RECORDS);
  await writeSettingJson(reportSummaryKey(userId), { reports: next });
  return next;
}

export async function deleteDoctorReportSummary(userId: number, reportId: string): Promise<DoctorReportSummaryRecord[]> {
  const current = await listDoctorReportSummaries(userId);
  const next = current.filter((r) => r.id !== reportId);
  await writeSettingJson(reportSummaryKey(userId), { reports: next });
  return next;
}

export async function listDoctorReminders(userId: number): Promise<DoctorReminderItem[]> {
  const env = await readSettingJson<StoredRemindersEnvelope>(remindersKey(userId));
  return env && Array.isArray(env.reminders) ? env.reminders.slice(0, MAX_REMINDERS) : [];
}

export async function saveDoctorReminder(
  userId: number,
  reminder: DoctorReminderItem
): Promise<DoctorReminderItem[]> {
  const current = await listDoctorReminders(userId);
  const next = [reminder, ...current.filter((r) => r.id !== reminder.id)].slice(0, MAX_REMINDERS);
  await writeSettingJson(remindersKey(userId), { reminders: next });
  return next;
}

export async function deleteDoctorReminder(userId: number, reminderId: string): Promise<DoctorReminderItem[]> {
  const current = await listDoctorReminders(userId);
  const next = current.filter((r) => r.id !== reminderId);
  await writeSettingJson(remindersKey(userId), { reminders: next });
  return next;
}

export async function deleteAllUserDoctorData(userId: number): Promise<void> {
  await Promise.all([
    deleteSettingKey(settingsKey(userId)),
    deleteSettingKey(profileKey(userId)),
    deleteSettingKey(historyKey(userId)),
    deleteSettingKey(reportSummaryKey(userId)),
    deleteSettingKey(remindersKey(userId)),
  ]);
}

