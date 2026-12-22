import { eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { actionLogs, systemSettings } from '../../db/schema.ts';
import { decryptApiKey, encryptApiKey } from '../gemini/apiKeyManager.ts';
import {
  DEFAULT_ULTRON_MODE_CONFIG,
  sanitizeUltronModeConfig,
  type UltronKeyStatusEntry,
  type UltronModeConfig,
  type UltronSecretProviderId,
  type UltronToolAuditEntry,
} from '../../types/ultron.ts';

type UltronSecretProvider = UltronSecretProviderId;

function configKey(userId: number): string {
  return `ultron_config:${userId}`;
}

function secretKey(userId: number): string {
  return `ultron_keys:${userId}`;
}

export function maskSecretKey(raw: string | null | undefined): string | null {
  const clean = (raw || '').trim();
  if (!clean) return null;
  if (clean.length <= 8) return '••••••••';
  const prefix = clean.slice(0, Math.min(6, Math.max(2, clean.indexOf('-') + 1 || 4)));
  const suffix = clean.slice(-4);
  return `${prefix}••••${suffix}`;
}

export async function getUserUltronConfig(userId: number): Promise<UltronModeConfig> {
  try {
    const rows = await db
      .select({ value: systemSettings.value })
      .from(systemSettings)
      .where(eq(systemSettings.key, configKey(userId)))
      .limit(1);
    if (!rows[0]?.value) return { ...DEFAULT_ULTRON_MODE_CONFIG };
    return sanitizeUltronModeConfig(rows[0].value as Partial<UltronModeConfig>);
  } catch {
    return { ...DEFAULT_ULTRON_MODE_CONFIG };
  }
}

export async function saveUserUltronConfig(
  userId: number,
  patch: Partial<UltronModeConfig>
): Promise<UltronModeConfig> {
  const current = await getUserUltronConfig(userId);
  const merged = sanitizeUltronModeConfig({
    ...current,
    ...patch,
    toolPermissions: {
      ...current.toolPermissions,
      ...(patch.toolPermissions || {}),
    },
  });
  const key = configKey(userId);
  const payload = merged as unknown as Record<string, unknown>;
  await db
    .insert(systemSettings)
    .values({ key, value: payload, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: { value: payload, updatedAt: new Date() },
    });
  return merged;
}

interface StoredEncryptedKeys {
  groq?: string;
  gemini?: string;
  openrouter?: string;
  ollama?: string;
}

async function readEncryptedUserKeys(userId: number): Promise<StoredEncryptedKeys> {
  try {
    const rows = await db
      .select({ value: systemSettings.value })
      .from(systemSettings)
      .where(eq(systemSettings.key, secretKey(userId)))
      .limit(1);
    const val = rows[0]?.value as StoredEncryptedKeys | undefined;
    if (!val || typeof val !== 'object') return {};
    return val;
  } catch {
    return {};
  }
}

export async function getUserUltronDecryptedKey(
  userId: number | null | undefined,
  provider: UltronSecretProvider
): Promise<string | null> {
  if (!userId) return null;
  const stored = await readEncryptedUserKeys(userId);
  const encrypted = stored[provider];
  if (!encrypted || typeof encrypted !== 'string') return null;
  try {
    const plain = decryptApiKey(encrypted).trim();
    return plain || null;
  } catch {
    return null;
  }
}

export async function setUserUltronApiKey(
  userId: number,
  provider: UltronSecretProvider,
  rawApiKey: string
): Promise<UltronKeyStatusEntry[]> {
  const current = await readEncryptedUserKeys(userId);
  const next: StoredEncryptedKeys = { ...current };
  const clean = rawApiKey.trim();
  if (!clean) {
    delete next[provider];
  } else {
    next[provider] = encryptApiKey(clean);
  }
  const key = secretKey(userId);
  const payload = next as unknown as Record<string, unknown>;
  await db
    .insert(systemSettings)
    .values({ key, value: payload, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: { value: payload, updatedAt: new Date() },
    });
  return getUserUltronKeyStatuses(userId);
}

export async function getUserUltronKeyStatuses(
  userId: number,
  options?: { managedGeminiActive?: boolean }
): Promise<UltronKeyStatusEntry[]> {
  const stored = await readEncryptedUserKeys(userId);
  const providers: Array<{ id: UltronSecretProvider; envVar: string }> = [
    { id: 'groq', envVar: 'GROQ_API_KEY' },
    { id: 'gemini', envVar: 'GEMINI_API_KEY' },
    { id: 'openrouter', envVar: 'OPENROUTER_API_KEY' },
    { id: 'ollama', envVar: 'OLLAMA_BASE_URL' },
  ];

  return providers.map(({ id, envVar }) => {
    const encrypted = stored[id];
    if (encrypted && typeof encrypted === 'string') {
      try {
        const plain = decryptApiKey(encrypted).trim();
        if (plain) {
          return {
            provider: id,
            configured: true,
            source: 'user_encrypted',
            preview: maskSecretKey(plain),
          };
        }
      } catch {
        // fall through to env check
      }
    }
    const envVal = (process.env[envVar] || '').trim();
    if (envVal) {
      return {
        provider: id,
        configured: true,
        source: 'server_env',
        preview: id === 'ollama' ? 'server-configured' : maskSecretKey(envVal),
      };
    }
    if (id === 'gemini' && options?.managedGeminiActive) {
      return {
        provider: id,
        configured: true,
        source: 'managed_key',
        preview: 'FAIZA key pool',
      };
    }
    return {
      provider: id,
      configured: false,
      source: 'none',
      preview: null,
    };
  });
}

export async function recordUltronToolAudit(params: {
  userId: number;
  toolId: string;
  target: string;
  status: UltronToolAuditEntry['status'];
  summary: string;
  details?: Record<string, unknown>;
}): Promise<UltronToolAuditEntry> {
  const safeTarget = params.target.slice(0, 240);
  const safeSummary = params.summary.slice(0, 400);
  try {
    const inserted = await db
      .insert(actionLogs)
      .values({
        userId: params.userId,
        module: 'ULTRON',
        action: params.toolId.slice(0, 80),
        target: safeTarget,
        status: params.status,
        details: {
          summary: safeSummary,
          ...(params.details || {}),
        },
      })
      .returning({ id: actionLogs.id, createdAt: actionLogs.createdAt });
    return {
      id: inserted[0]?.id || `ultron-audit-${Date.now()}`,
      toolId: params.toolId,
      target: safeTarget,
      status: params.status,
      summary: safeSummary,
      createdAt: (inserted[0]?.createdAt || new Date()).toISOString(),
    };
  } catch {
    return {
      id: `ultron-audit-${Date.now()}`,
      toolId: params.toolId,
      target: safeTarget,
      status: params.status,
      summary: safeSummary,
      createdAt: new Date().toISOString(),
    };
  }
}

export async function listUserUltronToolAudits(
  userId: number,
  limit = 25
): Promise<UltronToolAuditEntry[]> {
  const safeLimit = Math.max(1, Math.min(100, Math.round(limit)));
  try {
    const { and, desc } = await import('drizzle-orm');
    const rows = await db
      .select({
        id: actionLogs.id,
        action: actionLogs.action,
        target: actionLogs.target,
        status: actionLogs.status,
        details: actionLogs.details,
        createdAt: actionLogs.createdAt,
      })
      .from(actionLogs)
      .where(and(eq(actionLogs.userId, userId), eq(actionLogs.module, 'ULTRON')))
      .orderBy(desc(actionLogs.createdAt))
      .limit(safeLimit);

    return rows.map((row) => ({
      id: row.id,
      toolId: row.action,
      target: row.target,
      status: row.status as UltronToolAuditEntry['status'],
      summary:
        typeof row.details?.summary === 'string'
          ? row.details.summary
          : `${row.action} (${row.status})`,
      createdAt: row.createdAt.toISOString(),
    }));
  } catch {
    return [];
  }
}
