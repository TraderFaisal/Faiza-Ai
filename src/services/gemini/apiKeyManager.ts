import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import { asc, eq, sql } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { managedApiKeys, systemSettings, userApiKeys } from '../../db/schema.ts';
import type {
  ApiKeyControlsSettings,
  ApiKeyProvider,
  ManagedApiKeyInfo,
  UserApiKeyStatus,
} from '../../types/faiza.ts';

const CONTROLS_KEY = 'api_key_controls';
const EPHEMERAL_FALLBACK = crypto.randomBytes(32).toString('hex');

export const DEFAULT_API_KEY_CONTROLS: ApiKeyControlsSettings = {
  useEnvFallback: true,
  preferManagedKeysFirst: true,
  autoRotateOnQuota: true,
  allowUserBringOwnKey: true,
  maintenanceMode: false,
};

function getEncryptionKey(): Buffer {
  const seed =
    process.env.API_KEY_ENCRYPTION_SECRET ||
    process.env.LICENSE_SIGNING_SECRET ||
    process.env.SQL_PASSWORD ||
    EPHEMERAL_FALLBACK;
  return crypto.createHash('sha256').update(`faiza-key-vault:${seed}`).digest();
}

export function encryptApiKey(rawKey: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(rawKey, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptApiKey(payload: string): string {
  const parts = payload.split(':');
  if (parts.length !== 3) {
    throw new Error('Stored API key payload is malformed.');
  }
  const [ivHex, tagHex, dataHex] = parts;
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    getEncryptionKey(),
    Buffer.from(ivHex, 'hex')
  );
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function maskApiKey(raw: string): string {
  const clean = raw.trim();
  if (!clean) return '••••';
  if (clean.length <= 8) {
    return `${clean.slice(0, 2)}••••${clean.slice(-2)}`;
  }
  return `${clean.slice(0, 6)}••••${clean.slice(-4)}`;
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

interface CachedVaultState {
  controls: ApiKeyControlsSettings;
  managedGeminiKeys: Array<{
    id: string;
    label: string;
    apiKey: string;
    priority: number;
    modelOverride: string | null;
    dailyQuotaLimit: number | null;
    requestsToday: number;
    quotaDate: string;
  }>;
  expiresAt: number;
}

let vaultCache: CachedVaultState | null = null;

export function invalidateApiKeyCache(): void {
  vaultCache = null;
}

export async function getApiKeyControls(): Promise<ApiKeyControlsSettings> {
  if (vaultCache && vaultCache.expiresAt > Date.now()) {
    return vaultCache.controls;
  }
  const [row] = await db
    .select()
    .from(systemSettings)
    .where(eq(systemSettings.key, CONTROLS_KEY))
    .limit(1);

  const val = (row?.value || {}) as Partial<ApiKeyControlsSettings>;
  return {
    useEnvFallback: val.useEnvFallback !== undefined ? Boolean(val.useEnvFallback) : true,
    preferManagedKeysFirst:
      val.preferManagedKeysFirst !== undefined ? Boolean(val.preferManagedKeysFirst) : true,
    autoRotateOnQuota:
      val.autoRotateOnQuota !== undefined ? Boolean(val.autoRotateOnQuota) : true,
    allowUserBringOwnKey:
      val.allowUserBringOwnKey !== undefined ? Boolean(val.allowUserBringOwnKey) : true,
    maintenanceMode: val.maintenanceMode !== undefined ? Boolean(val.maintenanceMode) : false,
  };
}

export async function updateApiKeyControls(
  patch: Partial<ApiKeyControlsSettings>
): Promise<ApiKeyControlsSettings> {
  const current = await getApiKeyControls();
  const next: ApiKeyControlsSettings = {
    useEnvFallback:
      typeof patch.useEnvFallback === 'boolean' ? patch.useEnvFallback : current.useEnvFallback,
    preferManagedKeysFirst:
      typeof patch.preferManagedKeysFirst === 'boolean'
        ? patch.preferManagedKeysFirst
        : current.preferManagedKeysFirst,
    autoRotateOnQuota:
      typeof patch.autoRotateOnQuota === 'boolean'
        ? patch.autoRotateOnQuota
        : current.autoRotateOnQuota,
    allowUserBringOwnKey:
      typeof patch.allowUserBringOwnKey === 'boolean'
        ? patch.allowUserBringOwnKey
        : current.allowUserBringOwnKey,
    maintenanceMode:
      typeof patch.maintenanceMode === 'boolean' ? patch.maintenanceMode : current.maintenanceMode,
  };

  await db
    .insert(systemSettings)
    .values({
      key: CONTROLS_KEY,
      value: next as unknown as Record<string, unknown>,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: {
        value: next as unknown as Record<string, unknown>,
        updatedAt: new Date(),
      },
    });

  invalidateApiKeyCache();
  return next;
}

export async function refreshApiKeyCache(): Promise<CachedVaultState> {
  if (vaultCache && vaultCache.expiresAt > Date.now()) {
    return vaultCache;
  }

  const [controls, activeRows] = await Promise.all([
    getApiKeyControls(),
    db
      .select()
      .from(managedApiKeys)
      .where(eq(managedApiKeys.isActive, true))
      .orderBy(asc(managedApiKeys.priority), asc(managedApiKeys.createdAt)),
  ]);

  const managedGeminiKeys: CachedVaultState['managedGeminiKeys'] = [];
  for (const row of activeRows) {
    if (row.provider !== 'GEMINI') continue;
    try {
      const apiKey = decryptApiKey(row.keyEncrypted);
      if (apiKey.trim()) {
        managedGeminiKeys.push({
          id: row.id,
          label: row.label,
          apiKey: apiKey.trim(),
          priority: row.priority,
          modelOverride: row.modelOverride,
          dailyQuotaLimit: row.dailyQuotaLimit,
          requestsToday: row.requestsToday,
          quotaDate: row.quotaDate,
        });
      }
    } catch {
      // Skip keys that cannot be decrypted with current server secret
    }
  }

  vaultCache = {
    controls,
    managedGeminiKeys,
    expiresAt: Date.now() + 5000,
  };
  return vaultCache;
}

export function hasCachedOrEnvGeminiKey(): boolean {
  if (vaultCache && !vaultCache.controls.maintenanceMode) {
    if (vaultCache.managedGeminiKeys.length > 0) return true;
    if (vaultCache.controls.useEnvFallback && Boolean(process.env.GEMINI_API_KEY?.trim())) {
      return true;
    }
    return false;
  }
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
}

export interface ResolvedGeminiCandidate {
  source: 'USER' | 'MANAGED' | 'ENV';
  id?: string;
  label: string;
  apiKey: string;
  modelOverride?: string | null;
}

export async function resolveGeminiKeyCandidates(
  userId?: number | null
): Promise<{
  maintenanceMode: boolean;
  autoRotateOnQuota: boolean;
  candidates: ResolvedGeminiCandidate[];
}> {
  const state = await refreshApiKeyCache();
  if (state.controls.maintenanceMode) {
    return {
      maintenanceMode: true,
      autoRotateOnQuota: state.controls.autoRotateOnQuota,
      candidates: [],
    };
  }

  const candidates: ResolvedGeminiCandidate[] = [];
  const today = todayIsoDate();

  // 1. Optional user-supplied personal key (only when enabled by Admin)
  if (userId && state.controls.allowUserBringOwnKey) {
    const [uKey] = await db
      .select()
      .from(userApiKeys)
      .where(eq(userApiKeys.userId, userId))
      .limit(1);
    if (uKey && uKey.isActive && uKey.provider === 'GEMINI') {
      try {
        const raw = decryptApiKey(uKey.keyEncrypted).trim();
        if (raw) {
          candidates.push({
            source: 'USER',
            id: uKey.id,
            label: uKey.label,
            apiKey: raw,
          });
        }
      } catch {
        // Ignore undecryptable personal key
      }
    }
  }

  // 2. Admin-managed Gemini keys (excluding keys that hit dailyQuotaLimit today)
  const managedCandidates: ResolvedGeminiCandidate[] = [];
  for (const mk of state.managedGeminiKeys) {
    const usedToday = mk.quotaDate === today ? mk.requestsToday : 0;
    if (mk.dailyQuotaLimit && mk.dailyQuotaLimit > 0 && usedToday >= mk.dailyQuotaLimit) {
      continue;
    }
    managedCandidates.push({
      source: 'MANAGED',
      id: mk.id,
      label: mk.label,
      apiKey: mk.apiKey,
      modelOverride: mk.modelOverride,
    });
  }

  // 3. Server environment GEMINI_API_KEY
  const envKey = (process.env.GEMINI_API_KEY || '').trim();
  const envCandidate: ResolvedGeminiCandidate | null =
    state.controls.useEnvFallback && envKey
      ? {
          source: 'ENV',
          label: 'Server Environment Key',
          apiKey: envKey,
        }
      : null;

  if (state.controls.preferManagedKeysFirst) {
    candidates.push(...managedCandidates);
    if (envCandidate && !candidates.some((c) => c.apiKey === envCandidate.apiKey)) {
      candidates.push(envCandidate);
    }
  } else {
    if (envCandidate) candidates.push(envCandidate);
    for (const mc of managedCandidates) {
      if (!candidates.some((c) => c.apiKey === mc.apiKey)) {
        candidates.push(mc);
      }
    }
  }

  return {
    maintenanceMode: false,
    autoRotateOnQuota: state.controls.autoRotateOnQuota,
    candidates,
  };
}

export async function recordManagedKeyUsage(
  keyId: string | undefined,
  source: 'USER' | 'MANAGED' | 'ENV',
  success: boolean,
  errorMessage?: string | null
): Promise<void> {
  if (source !== 'MANAGED' || !keyId) return;
  const today = todayIsoDate();
  try {
    await db
      .update(managedApiKeys)
      .set({
        requestsToday: sql`CASE WHEN ${managedApiKeys.quotaDate} = ${today} THEN ${managedApiKeys.requestsToday} + 1 ELSE 1 END`,
        quotaDate: today,
        totalRequests: sql`${managedApiKeys.totalRequests} + 1`,
        errorCount: success ? managedApiKeys.errorCount : sql`${managedApiKeys.errorCount} + 1`,
        lastUsedAt: new Date(),
        lastError: success ? null : (errorMessage || 'Request failed').slice(0, 280),
        updatedAt: new Date(),
      })
      .where(eq(managedApiKeys.id, keyId));
  } catch (err) {
    console.error('Failed to record managed API key usage:', err);
  }
}

function toSafeManagedKeyInfo(row: typeof managedApiKeys.$inferSelect): ManagedApiKeyInfo {
  const today = todayIsoDate();
  return {
    id: row.id,
    label: row.label,
    provider: (row.provider as ApiKeyProvider) || 'GEMINI',
    keyMasked: row.keyMasked,
    isActive: row.isActive,
    priority: row.priority,
    modelOverride: row.modelOverride,
    dailyQuotaLimit: row.dailyQuotaLimit,
    requestsToday: row.quotaDate === today ? row.requestsToday : 0,
    quotaDate: row.quotaDate,
    totalRequests: row.totalRequests,
    errorCount: row.errorCount,
    lastUsedAt: row.lastUsedAt ? row.lastUsedAt.toISOString() : null,
    lastTestStatus: (row.lastTestStatus as ManagedApiKeyInfo['lastTestStatus']) || 'UNTESTED',
    lastTestedAt: row.lastTestedAt ? row.lastTestedAt.toISOString() : null,
    lastError: row.lastError,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listManagedApiKeys(): Promise<{
  keys: ManagedApiKeyInfo[];
  controls: ApiKeyControlsSettings;
  envStatus: { configured: boolean; masked: string | null };
  twelveDataEnvStatus: { configured: boolean; masked: string | null };
}> {
  const [rows, controls] = await Promise.all([
    db
      .select()
      .from(managedApiKeys)
      .orderBy(asc(managedApiKeys.priority), asc(managedApiKeys.createdAt)),
    getApiKeyControls(),
  ]);
  const envRaw = (process.env.GEMINI_API_KEY || '').trim();
  const tdEnvRaw = (process.env.TWELVE_DATA_API_KEY || '').trim();
  return {
    keys: rows.map(toSafeManagedKeyInfo),
    controls,
    envStatus: {
      configured: envRaw.length > 0,
      masked: envRaw ? maskApiKey(envRaw) : null,
    },
    twelveDataEnvStatus: {
      configured: tdEnvRaw.length > 0,
      masked: tdEnvRaw ? maskApiKey(tdEnvRaw) : null,
    },
  };
}

export async function createManagedApiKey(params: {
  label: string;
  provider: ApiKeyProvider;
  rawKey: string;
  priority?: number;
  isActive?: boolean;
  modelOverride?: string | null;
  dailyQuotaLimit?: number | null;
  notes?: string;
  adminUserId: number;
}): Promise<ManagedApiKeyInfo> {
  const cleanKey = params.rawKey.trim();
  if (cleanKey.length < 8) {
    throw new Error('API key looks too short. Please enter a valid API key.');
  }
  const cleanLabel = params.label.trim().slice(0, 80);
  if (!cleanLabel) {
    throw new Error('Key label is required.');
  }
  const provider: ApiKeyProvider =
    params.provider === 'TWELVE_DATA' ||
    params.provider === 'YOUTUBE' ||
    params.provider === 'CUSTOM'
      ? params.provider
      : 'GEMINI';

  const [created] = await db
    .insert(managedApiKeys)
    .values({
      label: cleanLabel,
      provider,
      keyMasked: maskApiKey(cleanKey),
      keyEncrypted: encryptApiKey(cleanKey),
      isActive: params.isActive !== false,
      priority: Number.isFinite(Number(params.priority)) ? Number(params.priority) : 10,
      modelOverride: params.modelOverride?.trim() ? params.modelOverride.trim().slice(0, 64) : null,
      dailyQuotaLimit:
        params.dailyQuotaLimit && Number(params.dailyQuotaLimit) > 0
          ? Number(params.dailyQuotaLimit)
          : null,
      notes: (params.notes || '').trim().slice(0, 300),
      createdByAdminId: params.adminUserId,
    })
    .returning();

  invalidateApiKeyCache();
  return toSafeManagedKeyInfo(created);
}

export async function updateManagedApiKey(
  id: string,
  patch: {
    label?: string;
    provider?: ApiKeyProvider;
    rawKey?: string;
    isActive?: boolean;
    priority?: number;
    modelOverride?: string | null;
    dailyQuotaLimit?: number | null;
    notes?: string;
  }
): Promise<ManagedApiKeyInfo> {
  const updates: Partial<typeof managedApiKeys.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (typeof patch.label === 'string' && patch.label.trim()) {
    updates.label = patch.label.trim().slice(0, 80);
  }
  if (
    patch.provider === 'GEMINI' ||
    patch.provider === 'TWELVE_DATA' ||
    patch.provider === 'YOUTUBE' ||
    patch.provider === 'CUSTOM'
  ) {
    updates.provider = patch.provider;
  }
  if (typeof patch.rawKey === 'string' && patch.rawKey.trim()) {
    const clean = patch.rawKey.trim();
    if (clean.length < 8) throw new Error('Replacement API key is too short.');
    updates.keyMasked = maskApiKey(clean);
    updates.keyEncrypted = encryptApiKey(clean);
    updates.lastTestStatus = 'UNTESTED';
    updates.lastError = null;
  }
  if (typeof patch.isActive === 'boolean') updates.isActive = patch.isActive;
  if (patch.priority !== undefined && Number.isFinite(Number(patch.priority))) {
    updates.priority = Number(patch.priority);
  }
  if (patch.modelOverride !== undefined) {
    updates.modelOverride = patch.modelOverride?.trim()
      ? patch.modelOverride.trim().slice(0, 64)
      : null;
  }
  if (patch.dailyQuotaLimit !== undefined) {
    updates.dailyQuotaLimit =
      patch.dailyQuotaLimit && Number(patch.dailyQuotaLimit) > 0
        ? Number(patch.dailyQuotaLimit)
        : null;
  }
  if (typeof patch.notes === 'string') {
    updates.notes = patch.notes.trim().slice(0, 300);
  }

  const [updated] = await db
    .update(managedApiKeys)
    .set(updates)
    .where(eq(managedApiKeys.id, id))
    .returning();

  if (!updated) throw new Error('API key not found.');
  invalidateApiKeyCache();
  return toSafeManagedKeyInfo(updated);
}

export async function resetManagedApiKeyUsage(id: string): Promise<ManagedApiKeyInfo> {
  const [updated] = await db
    .update(managedApiKeys)
    .set({
      requestsToday: 0,
      errorCount: 0,
      lastError: null,
      quotaDate: todayIsoDate(),
      updatedAt: new Date(),
    })
    .where(eq(managedApiKeys.id, id))
    .returning();
  if (!updated) throw new Error('API key not found.');
  invalidateApiKeyCache();
  return toSafeManagedKeyInfo(updated);
}

export async function deleteManagedApiKey(id: string): Promise<boolean> {
  const [deleted] = await db
    .delete(managedApiKeys)
    .where(eq(managedApiKeys.id, id))
    .returning();
  invalidateApiKeyCache();
  return Boolean(deleted);
}

export async function pingProviderApiKey(
  provider: ApiKeyProvider,
  rawKey: string
): Promise<{
  status: 'VALID' | 'INVALID' | 'RATE_LIMITED';
  latencyMs: number;
  message: string;
}> {
  const started = Date.now();
  if (provider === 'GEMINI') {
    try {
      const ai = new GoogleGenAI({
        apiKey: rawKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });
      await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: 'Reply with OK.',
        config: { maxOutputTokens: 4 },
      });
      return {
        status: 'VALID',
        latencyMs: Date.now() - started,
        message: 'Gemini API key verified and responding normally.',
      };
    } catch (err: unknown) {
      const httpStatus = (err as { status?: number })?.status;
      const msg = err instanceof Error ? err.message : String(err);
      if (httpStatus === 429 || msg.includes('RESOURCE_EXHAUSTED')) {
        return {
          status: 'RATE_LIMITED',
          latencyMs: Date.now() - started,
          message: 'Key is valid, but currently rate-limited / quota exhausted.',
        };
      }
      return {
        status: 'INVALID',
        latencyMs: Date.now() - started,
        message: 'Gemini API rejected this key or it lacks access.',
      };
    }
  }

  if (provider === 'YOUTUBE') {
    try {
      const resp = await fetch(
        `https://www.googleapis.com/youtube/v3/search?part=id&maxResults=1&q=music&key=${encodeURIComponent(
          rawKey
        )}`,
        { signal: AbortSignal.timeout(7000) }
      );
      if (resp.ok) {
        return {
          status: 'VALID',
          latencyMs: Date.now() - started,
          message: 'YouTube Data API key verified.',
        };
      }
      if (resp.status === 429 || resp.status === 403) {
        return {
          status: 'RATE_LIMITED',
          latencyMs: Date.now() - started,
          message: `YouTube API returned HTTP ${resp.status}.`,
        };
      }
      return {
        status: 'INVALID',
        latencyMs: Date.now() - started,
        message: `YouTube API rejected this key (HTTP ${resp.status}).`,
      };
    } catch {
      return {
        status: 'INVALID',
        latencyMs: Date.now() - started,
        message: 'Unable to reach YouTube API for key verification.',
      };
    }
  }

  if (provider === 'TWELVE_DATA') {
    try {
      const resp = await fetch('https://api.twelvedata.com/api_usage', {
        headers: {
          Accept: 'application/json',
          Authorization: `apikey ${rawKey.trim()}`,
        },
        signal: AbortSignal.timeout(8000),
      });
      const json = (await resp.json().catch(() => ({}))) as {
        status?: string;
        code?: number;
        message?: string;
        current_usage?: number;
        plan_limit?: number;
        plan_category?: string;
      };
      if (resp.ok && json.status !== 'error') {
        const usageNote =
          typeof json.current_usage === 'number' && typeof json.plan_limit === 'number'
            ? ` Usage: ${json.current_usage}/${json.plan_limit} (${json.plan_category || 'standard'}).`
            : '';
        return {
          status: 'VALID',
          latencyMs: Date.now() - started,
          message: `Twelve Data API key verified.${usageNote}`,
        };
      }
      if (resp.status === 429 || json.code === 429) {
        return {
          status: 'RATE_LIMITED',
          latencyMs: Date.now() - started,
          message: 'Twelve Data key is valid, but currently rate-limited.',
        };
      }
      return {
        status: 'INVALID',
        latencyMs: Date.now() - started,
        message: 'Twelve Data API rejected this key.',
      };
    } catch {
      return {
        status: 'INVALID',
        latencyMs: Date.now() - started,
        message: 'Unable to reach Twelve Data API for key verification.',
      };
    }
  }

  return {
    status: rawKey.trim().length >= 8 ? 'VALID' : 'INVALID',
    latencyMs: Date.now() - started,
    message: 'Custom API key stored and encrypted on server.',
  };
}

export async function testManagedApiKey(id: string): Promise<{
  key: ManagedApiKeyInfo;
  testResult: { status: string; latencyMs: number; message: string };
}> {
  const [row] = await db
    .select()
    .from(managedApiKeys)
    .where(eq(managedApiKeys.id, id))
    .limit(1);
  if (!row) throw new Error('API key not found.');

  const rawKey = decryptApiKey(row.keyEncrypted);
  const testResult = await pingProviderApiKey((row.provider as ApiKeyProvider) || 'GEMINI', rawKey);

  const [updated] = await db
    .update(managedApiKeys)
    .set({
      lastTestStatus: testResult.status,
      lastTestedAt: new Date(),
      lastError: testResult.status === 'VALID' ? null : testResult.message,
      updatedAt: new Date(),
    })
    .where(eq(managedApiKeys.id, id))
    .returning();

  invalidateApiKeyCache();
  return {
    key: toSafeManagedKeyInfo(updated),
    testResult,
  };
}

// ---------------- USER PERSONAL API KEY (BYOK) ----------------
export async function getUserPersonalApiKeyStatus(userId: number): Promise<UserApiKeyStatus> {
  const [controls, [row]] = await Promise.all([
    getApiKeyControls(),
    db.select().from(userApiKeys).where(eq(userApiKeys.userId, userId)).limit(1),
  ]);

  return {
    allowedByAdmin: controls.allowUserBringOwnKey,
    hasKey: Boolean(row),
    key: row
      ? {
          id: row.id,
          label: row.label,
          provider: row.provider,
          keyMasked: row.keyMasked,
          isActive: row.isActive,
          lastTestStatus: row.lastTestStatus,
          lastTestedAt: row.lastTestedAt ? row.lastTestedAt.toISOString() : null,
          updatedAt: row.updatedAt.toISOString(),
        }
      : null,
  };
}

export async function saveUserPersonalApiKey(
  userId: number,
  label: string,
  rawKey: string
): Promise<UserApiKeyStatus> {
  const controls = await getApiKeyControls();
  if (!controls.allowUserBringOwnKey) {
    throw new Error('Personal API keys are currently disabled by the administrator.');
  }
  const cleanKey = rawKey.trim();
  if (cleanKey.length < 10) {
    throw new Error('Please enter a valid Gemini API key.');
  }
  const cleanLabel = label.trim().slice(0, 60) || 'Personal Gemini Key';
  const testResult = await pingProviderApiKey('GEMINI', cleanKey);

  await db
    .insert(userApiKeys)
    .values({
      userId,
      label: cleanLabel,
      provider: 'GEMINI',
      keyMasked: maskApiKey(cleanKey),
      keyEncrypted: encryptApiKey(cleanKey),
      isActive: true,
      lastTestStatus: testResult.status,
      lastTestedAt: new Date(),
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: userApiKeys.userId,
      set: {
        label: cleanLabel,
        keyMasked: maskApiKey(cleanKey),
        keyEncrypted: encryptApiKey(cleanKey),
        isActive: true,
        lastTestStatus: testResult.status,
        lastTestedAt: new Date(),
        updatedAt: new Date(),
      },
    });

  return getUserPersonalApiKeyStatus(userId);
}

export async function toggleUserPersonalApiKey(
  userId: number,
  isActive: boolean
): Promise<UserApiKeyStatus> {
  const controls = await getApiKeyControls();
  if (!controls.allowUserBringOwnKey) {
    throw new Error('Personal API keys are currently disabled by the administrator.');
  }
  await db
    .update(userApiKeys)
    .set({ isActive, updatedAt: new Date() })
    .where(eq(userApiKeys.userId, userId));
  return getUserPersonalApiKeyStatus(userId);
}

export async function deleteUserPersonalApiKey(userId: number): Promise<UserApiKeyStatus> {
  await db.delete(userApiKeys).where(eq(userApiKeys.userId, userId));
  return getUserPersonalApiKeyStatus(userId);
}
