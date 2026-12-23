/*
 * FAIZA SKYDIVE MODE — Persistent Store & Companion Credential Manager
 *
 * Uses SHA-256 hashed bearer tokens with constant-time comparison so raw
 * companion secrets are never stored in the database or returned after pairing.
 */

import crypto from 'crypto';
import { eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { systemSettings } from '../../db/schema.ts';
import {
  DEFAULT_SKYDIVE_SETTINGS,
  normalizeSkydiveSettings,
  type SkydiveAuditEntry,
  type SkydiveCompanionPublic,
  type SkydivePairingSessionPublic,
  type SkydivePlatform,
  type SkydiveSettings,
  type SkydiveTask,
} from '../../types/skydive.ts';

const MAX_TASKS_PER_USER = 30;
const MAX_AUDIT_PER_USER = 120;
const PAIRING_TTL_MS = 10 * 60 * 1000;
const PAIRING_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export interface SkydiveCompanionRecord {
  id: string;
  userId: number;
  name: string;
  platform: SkydivePlatform;
  capabilities: string[];
  screenWidth: number | null;
  screenHeight: number | null;
  tokenHash: string;
  pairedAt: string;
  lastSeenAt: string | null;
  boundAppName: string | null;
}

interface PairingCodeRecord {
  code: string;
  userId: number;
  expiresAtMs: number;
  used: boolean;
}

const pairingCodes = new Map<string, PairingCodeRecord>();
const userActiveCode = new Map<number, string>();

function settingsKey(userId: number): string {
  return `skydive_settings:${userId}`;
}

function companionsKey(userId: number): string {
  return `skydive_companions:${userId}`;
}

function tasksKey(userId: number): string {
  return `skydive_tasks:${userId}`;
}

function auditKey(userId: number): string {
  return `skydive_audit:${userId}`;
}

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function generatePairingCode(): string {
  const bytes = crypto.randomBytes(6);
  let out = '';
  for (let i = 0; i < 6; i += 1) {
    out += PAIRING_ALPHABET[bytes[i] % PAIRING_ALPHABET.length];
  }
  return out;
}

function constantTimeHexEqual(a: string, b: string): boolean {
  if (!/^[0-9a-f]{64}$/i.test(a) || !/^[0-9a-f]{64}$/i.test(b)) return false;
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function readJsonSetting<T>(key: string, fallback: T): Promise<T> {
  const rows = await db
    .select({ value: systemSettings.value })
    .from(systemSettings)
    .where(eq(systemSettings.key, key))
    .limit(1);
  if (!rows.length || rows[0].value === null || rows[0].value === undefined) {
    return fallback;
  }
  const raw = rows[0].value as Record<string, unknown>;
  if ('data' in raw && raw.data !== undefined) {
    return raw.data as T;
  }
  return raw as unknown as T;
}

async function writeJsonSetting(key: string, value: unknown): Promise<void> {
  const envelope: Record<string, unknown> = { data: value };
  await db
    .insert(systemSettings)
    .values({ key, value: envelope, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: { value: envelope, updatedAt: new Date() },
    });
}

export async function getUserSkydiveSettings(userId: number): Promise<SkydiveSettings> {
  const stored = await readJsonSetting<unknown>(settingsKey(userId), DEFAULT_SKYDIVE_SETTINGS);
  return normalizeSkydiveSettings(stored);
}

export async function saveUserSkydiveSettings(
  userId: number,
  patch: Partial<SkydiveSettings>
): Promise<SkydiveSettings> {
  const current = await getUserSkydiveSettings(userId);
  const next = normalizeSkydiveSettings({ ...current, ...patch });
  await writeJsonSetting(settingsKey(userId), next);
  return next;
}

export async function listUserCompanions(userId: number): Promise<SkydiveCompanionRecord[]> {
  const rows = await readJsonSetting<SkydiveCompanionRecord[]>(companionsKey(userId), []);
  return Array.isArray(rows) ? rows : [];
}

export function toPublicCompanion(
  rec: SkydiveCompanionRecord,
  connected: boolean
): SkydiveCompanionPublic {
  return {
    id: rec.id,
    name: rec.name,
    platform: rec.platform,
    capabilities: Array.isArray(rec.capabilities) ? rec.capabilities : [],
    screenWidth: rec.screenWidth ?? null,
    screenHeight: rec.screenHeight ?? null,
    pairedAt: rec.pairedAt,
    lastSeenAt: rec.lastSeenAt,
    connected,
    boundAppName: rec.boundAppName ?? null,
  };
}

export function createPairingCode(userId: number): SkydivePairingSessionPublic {
  const prev = userActiveCode.get(userId);
  if (prev) pairingCodes.delete(prev);

  let code = generatePairingCode();
  while (pairingCodes.has(code)) {
    code = generatePairingCode();
  }
  const expiresAtMs = Date.now() + PAIRING_TTL_MS;
  pairingCodes.set(code, { code, userId, expiresAtMs, used: false });
  userActiveCode.set(userId, code);
  return { code, expiresAt: new Date(expiresAtMs).toISOString() };
}

export function getActivePairingCode(userId: number): SkydivePairingSessionPublic | null {
  const code = userActiveCode.get(userId);
  if (!code) return null;
  const entry = pairingCodes.get(code);
  if (!entry || entry.used || entry.expiresAtMs <= Date.now()) {
    pairingCodes.delete(code);
    userActiveCode.delete(userId);
    return null;
  }
  return { code: entry.code, expiresAt: new Date(entry.expiresAtMs).toISOString() };
}

export function verifyAndConsumePairingCode(rawCode: string): number | null {
  const normalized = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (normalized.length !== 6) return null;
  const entry = pairingCodes.get(normalized);
  if (!entry || entry.used || entry.expiresAtMs <= Date.now()) {
    if (entry) pairingCodes.delete(normalized);
    return null;
  }
  entry.used = true;
  pairingCodes.delete(normalized);
  if (userActiveCode.get(entry.userId) === normalized) {
    userActiveCode.delete(entry.userId);
  }
  return entry.userId;
}

export async function completeCompanionPairing(params: {
  code: string;
  name: string;
  platform: SkydivePlatform;
  capabilities?: string[];
  screenWidth?: number | null;
  screenHeight?: number | null;
}): Promise<{ companion: SkydiveCompanionRecord; rawToken: string } | null> {
  const userId = verifyAndConsumePairingCode(params.code);
  if (!userId) return null;

  const rawToken = `sd_${crypto.randomBytes(32).toString('base64url')}`;
  const safeName = (params.name || 'Desktop Companion').trim().slice(0, 64) || 'Desktop Companion';
  const safeCaps = Array.isArray(params.capabilities)
    ? params.capabilities.filter((c) => typeof c === 'string' && c.length <= 32).slice(0, 12)
    : ['observe', 'input'];

  const record: SkydiveCompanionRecord = {
    id: `cmp_${crypto.randomUUID().slice(0, 12)}`,
    userId,
    name: safeName,
    platform: params.platform,
    capabilities: safeCaps,
    screenWidth:
      typeof params.screenWidth === 'number' && Number.isFinite(params.screenWidth)
        ? Math.max(100, Math.min(16000, Math.round(params.screenWidth)))
        : null,
    screenHeight:
      typeof params.screenHeight === 'number' && Number.isFinite(params.screenHeight)
        ? Math.max(100, Math.min(16000, Math.round(params.screenHeight)))
        : null,
    tokenHash: hashToken(rawToken),
    pairedAt: new Date().toISOString(),
    lastSeenAt: new Date().toISOString(),
    boundAppName: null,
  };

  const list = await listUserCompanions(userId);
  const next = [record, ...list].slice(0, 10);
  await writeJsonSetting(companionsKey(userId), next);
  return { companion: record, rawToken };
}

export async function authenticateCompanionToken(
  companionId: string,
  rawToken: string
): Promise<SkydiveCompanionRecord | null> {
  if (!companionId || !rawToken || rawToken.length < 16) return null;
  const candidateHash = hashToken(rawToken);
  const indexMap = await readJsonSetting<Record<string, number>>('skydive_companion_index', {});

  const indexedUserId = indexMap[companionId];
  if (typeof indexedUserId === 'number') {
    const list = await listUserCompanions(indexedUserId);
    const match = list.find((c) => c.id === companionId);
    if (match && constantTimeHexEqual(match.tokenHash, candidateHash)) {
      return match;
    }
    return null;
  }

  return null;
}

export async function indexCompanionOwner(companionId: string, userId: number): Promise<void> {
  const indexMap = await readJsonSetting<Record<string, number>>('skydive_companion_index', {});
  indexMap[companionId] = userId;
  await writeJsonSetting('skydive_companion_index', indexMap);
}

export async function removeCompanionIndex(companionId: string): Promise<void> {
  const indexMap = await readJsonSetting<Record<string, number>>('skydive_companion_index', {});
  if (companionId in indexMap) {
    delete indexMap[companionId];
    await writeJsonSetting('skydive_companion_index', indexMap);
  }
}

export async function updateCompanionHeartbeat(
  userId: number,
  companionId: string,
  patch?: { screenWidth?: number | null; screenHeight?: number | null; boundAppName?: string | null }
): Promise<void> {
  const list = await listUserCompanions(userId);
  const idx = list.findIndex((c) => c.id === companionId);
  if (idx === -1) return;
  const current = list[idx];
  list[idx] = {
    ...current,
    lastSeenAt: new Date().toISOString(),
    screenWidth: patch?.screenWidth ?? current.screenWidth,
    screenHeight: patch?.screenHeight ?? current.screenHeight,
    boundAppName: patch?.boundAppName !== undefined ? patch.boundAppName : current.boundAppName,
  };
  await writeJsonSetting(companionsKey(userId), list);
}

export async function revokeUserCompanion(userId: number, companionId: string): Promise<boolean> {
  const list = await listUserCompanions(userId);
  const next = list.filter((c) => c.id !== companionId);
  if (next.length === list.length) return false;
  await writeJsonSetting(companionsKey(userId), next);
  await removeCompanionIndex(companionId);
  return true;
}

export async function listUserSkydiveTasks(userId: number): Promise<SkydiveTask[]> {
  const rows = await readJsonSetting<SkydiveTask[]>(tasksKey(userId), []);
  return Array.isArray(rows) ? rows : [];
}

export async function saveUserSkydiveTask(userId: number, task: SkydiveTask): Promise<void> {
  const list = await listUserSkydiveTasks(userId);
  const idx = list.findIndex((item) => item.id === task.id);
  if (idx >= 0) {
    list[idx] = task;
  } else {
    list.unshift(task);
  }
  await writeJsonSetting(tasksKey(userId), list.slice(0, MAX_TASKS_PER_USER));
}

export async function getUserSkydiveTask(userId: number, taskId: string): Promise<SkydiveTask | null> {
  const list = await listUserSkydiveTasks(userId);
  return list.find((item) => item.id === taskId) || null;
}

export async function listUserAuditLogs(userId: number): Promise<SkydiveAuditEntry[]> {
  const rows = await readJsonSetting<SkydiveAuditEntry[]>(auditKey(userId), []);
  return Array.isArray(rows) ? rows : [];
}

export async function appendUserAuditLog(
  userId: number,
  entry: Omit<SkydiveAuditEntry, 'id' | 'userId' | 'timestamp'>
): Promise<SkydiveAuditEntry> {
  const full: SkydiveAuditEntry = {
    id: `aud_${crypto.randomUUID().slice(0, 12)}`,
    userId,
    timestamp: new Date().toISOString(),
    ...entry,
  };
  const list = await listUserAuditLogs(userId);
  list.unshift(full);
  await writeJsonSetting(auditKey(userId), list.slice(0, MAX_AUDIT_PER_USER));
  return full;
}

export async function clearUserAuditLogs(userId: number): Promise<void> {
  await writeJsonSetting(auditKey(userId), []);
}

export { hashToken, constantTimeHexEqual };
