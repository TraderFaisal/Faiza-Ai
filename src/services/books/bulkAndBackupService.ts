import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import AdmZip from 'adm-zip';
import {
  BOOKS_COVERS_DIR,
  BOOKS_FILES_DIR,
  BOOKS_STORAGE_ROOT,
  detectImageExtensionByMagic,
  ensureBookStorageDirs,
  generateBookStorageKey,
  isEpubMagicBytes,
  isPdfMagicBytes,
  resolveBookConfinedPath,
} from './storageService.ts';
import { decryptApiKey, encryptApiKey } from '../gemini/apiKeyManager.ts';
import { pool } from '../../db/index.ts';

export const BOOKS_BACKUPS_DIR = path.join(BOOKS_STORAGE_ROOT, 'backups');

export function ensureBackupDir(): void {
  ensureBookStorageDirs();
  if (!fs.existsSync(BOOKS_BACKUPS_DIR)) {
    fs.mkdirSync(BOOKS_BACKUPS_DIR, { recursive: true, mode: 0o700 });
  }
}

/**
 * RFC 4180-safe lightweight CSV parser handling quoted fields & escaped quotes.
 */
export function parseCsvText(csvText: string): Array<Record<string, string>> {
  const clean = csvText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    const next = clean[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }

  const nonEmpty = rows.filter((r) => r.some((v) => v.length > 0));
  if (nonEmpty.length < 2) return [];

  const headers = nonEmpty[0].map((h) => h.toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_|_$/g, ''));
  return nonEmpty.slice(1).map((r) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      if (h) obj[h] = r[idx] ?? '';
    });
    return obj;
  });
}

/**
 * Safely extracts PDFs, covers, and optional CSV manifest from an admin ZIP buffer.
 * Blocks path traversal (ZIP slip), symlinks, and oversized individual files.
 */
export function extractBulkZipSafely(zipBuffer: Buffer): {
  csvRows: Array<Record<string, string>>;
  savedPdfs: Map<string, { storageKey: string; sizeBytes: number; sha256: string; format: 'pdf' | 'epub'; originalName: string }>;
  savedCovers: Map<string, string>;
  errors: string[];
} {
  ensureBookStorageDirs();
  const zip = new AdmZip(zipBuffer);
  const entries = zip.getEntries();
  if (entries.length > 250) {
    throw new Error('ZIP contains too many files (maximum 250 entries per batch).');
  }

  const csvRows: Array<Record<string, string>> = [];
  const savedPdfs = new Map<string, { storageKey: string; sizeBytes: number; sha256: string; format: 'pdf' | 'epub'; originalName: string }>();
  const savedCovers = new Map<string, string>();
  const errors: string[] = [];
  const MAX_SINGLE_ENTRY_BYTES = 80 * 1024 * 1024;
  const MAX_TOTAL_EXTRACTED_BYTES = 250 * 1024 * 1024;
  let totalExtractedBytes = 0;

  for (const entry of entries) {
    if (entry.isDirectory) continue;
    const rawName = entry.entryName || '';
    const literalName = Buffer.isBuffer(entry.rawEntryName)
      ? entry.rawEntryName.toString('utf8')
      : rawName;
    if (
      rawName.includes('..') ||
      rawName.startsWith('/') ||
      rawName.includes('\\') ||
      literalName.includes('..') ||
      literalName.startsWith('/') ||
      literalName.includes('\\')
    ) {
      errors.push(`Rejected unsafe entry path: ${literalName || rawName}`);
      continue;
    }
    const baseName = path.basename(rawName);
    if (!baseName || baseName.startsWith('.')) continue;

    const declaredSize = Number(entry.header?.size || 0);
    if (declaredSize > MAX_SINGLE_ENTRY_BYTES) {
      errors.push(`Skipped oversized entry (${baseName}): exceeds 80 MB.`);
      continue;
    }
    if (totalExtractedBytes + Math.max(0, declaredSize) > MAX_TOTAL_EXTRACTED_BYTES) {
      errors.push(`Stopped extraction (${baseName}): cumulative ZIP size exceeds 250 MB limit.`);
      break;
    }

    const lower = baseName.toLowerCase();
    const data = entry.getData();
    totalExtractedBytes += data.length;
    if (data.length > MAX_SINGLE_ENTRY_BYTES) {
      errors.push(`Skipped oversized entry (${baseName}): exceeds 80 MB.`);
      continue;
    }
    if (totalExtractedBytes > MAX_TOTAL_EXTRACTED_BYTES) {
      errors.push(`Stopped extraction (${baseName}): cumulative ZIP size exceeds 250 MB limit.`);
      break;
    }

    if (lower.endsWith('.csv')) {
      csvRows.push(...parseCsvText(data.toString('utf8')));
    } else if (lower.endsWith('.pdf') || lower.endsWith('.epub')) {
      const isPdf = isPdfMagicBytes(data);
      const isEpub = !isPdf && lower.endsWith('.epub') && isEpubMagicBytes(data);
      if (!isPdf && !isEpub) {
        errors.push(`Rejected invalid book file signature: ${baseName}`);
        continue;
      }
      const key = generateBookStorageKey(isPdf ? '.pdf' : '.epub');
      const target = resolveBookConfinedPath(BOOKS_FILES_DIR, key);
      fs.writeFileSync(target, data, { mode: 0o600 });
      const sha256 = crypto.createHash('sha256').update(data).digest('hex');
      savedPdfs.set(lower, {
        storageKey: key,
        sizeBytes: data.length,
        sha256,
        format: isPdf ? 'pdf' : 'epub',
        originalName: baseName,
      });
    } else if (lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.png') || lower.endsWith('.webp')) {
      const ext = detectImageExtensionByMagic(data);
      if (!ext) {
        errors.push(`Rejected invalid image signature: ${baseName}`);
        continue;
      }
      const key = generateBookStorageKey(ext);
      const target = resolveBookConfinedPath(BOOKS_COVERS_DIR, key);
      fs.writeFileSync(target, data, { mode: 0o600 });
      savedCovers.set(lower, `/api/books/media/covers/${key}`);
    }
  }

  return { csvRows, savedPdfs, savedCovers, errors };
}

const BACKUP_TABLES = [
  'book_categories',
  'book_authors',
  'book_publishers',
  'books',
  'book_files',
  'book_versions',
  'book_coupons',
  'book_orders',
  'book_order_items',
  'book_payments',
  'user_book_entitlements',
  'user_book_library',
  'book_reading_progress',
  'book_reading_daily_activity',
  'book_reading_goals',
  'book_favorite_quotes',
  'book_wishlists',
  'book_reviews',
  'book_flash_sale_campaigns',
  'book_flash_sale_items',
  'book_homepage_sections',
  'book_banners',
  'book_seo_settings',
  'book_store_settings',
  'book_subscription_plans',
  'book_subscriptions',
  'book_gifts',
  'book_bundles',
  'book_bundle_items',
  'book_refund_requests',
] as const;

export interface BackupSnapshotPayload {
  version: '2.0';
  createdAt: string;
  tables: Record<string, Array<Record<string, unknown>>>;
}

/**
 * Generates an encrypted JSON snapshot of all FAIZA BOOKS PostgreSQL tables.
 * Payment gateway API secrets are intentionally EXCLUDED from backups.
 */
export async function createEncryptedBooksBackup(params: {
  backupType: 'manual' | 'scheduled' | 'pre_restore';
  retentionDays: number;
  createdByUserId: number | null;
}): Promise<{
  id: string;
  filename: string;
  storageKey: string;
  sizeBytes: number;
  tableCounts: Record<string, number>;
  expiresAt: Date;
}> {
  ensureBackupDir();
  const tables: Record<string, Array<Record<string, unknown>>> = {};
  const tableCounts: Record<string, number> = {};

  for (const tbl of BACKUP_TABLES) {
    const res = await pool.query<Record<string, unknown>>(`SELECT * FROM "${tbl}"`);
    tables[tbl] = res.rows;
    tableCounts[tbl] = res.rows.length;
  }

  // Gateway settings WITHOUT encrypted_credentials
  const gwRes = await pool.query<Record<string, unknown>>(
    `SELECT gateway, is_enabled, mode, display_label, merchant_number, instructions, updated_at FROM book_gateway_settings`
  );
  tables.book_gateway_settings_safe = gwRes.rows;
  tableCounts.book_gateway_settings_safe = gwRes.rows.length;

  const snapshot: BackupSnapshotPayload = {
    version: '2.0',
    createdAt: new Date().toISOString(),
    tables,
  };

  const jsonString = JSON.stringify(snapshot);
  const encryptedEnvelope = encryptApiKey(jsonString);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const storageKey = `${crypto.randomUUID()}.enc.json`;
  const filename = `faiza-books-${params.backupType}-${stamp}.enc.json`;
  const fullPath = resolveBookConfinedPath(BOOKS_BACKUPS_DIR, storageKey);
  const buf = Buffer.from(encryptedEnvelope, 'utf8');
  fs.writeFileSync(fullPath, buf, { mode: 0o600 });

  const expiresAt = new Date(Date.now() + Math.max(1, params.retentionDays || 30) * 86_400_000);
  const insertRes = await pool.query<{ id: string }>(
    `INSERT INTO book_backup_records (filename, storage_key, backup_type, size_bytes, encrypted, status, table_counts_json, created_by_user_id, expires_at)
     VALUES ($1, $2, $3, $4, true, 'completed', $5::jsonb, $6, $7)
     RETURNING id`,
    [
      filename,
      storageKey,
      params.backupType,
      buf.length,
      JSON.stringify(tableCounts),
      params.createdByUserId,
      expiresAt,
    ]
  );

  await pool.query(
    `UPDATE book_store_settings SET last_backup_at = NOW(), updated_at = NOW() WHERE id = 'default'`
  );

  return {
    id: insertRes.rows[0].id,
    filename,
    storageKey,
    sizeBytes: buf.length,
    tableCounts,
    expiresAt,
  };
}

export function validateBackupFile(storageKey: string): BackupSnapshotPayload {
  const fullPath = resolveBookConfinedPath(BOOKS_BACKUPS_DIR, storageKey);
  if (!fs.existsSync(fullPath)) {
    throw new Error('Backup file not found in private storage.');
  }
  const encryptedEnvelope = fs.readFileSync(fullPath, 'utf8');
  const decrypted = decryptApiKey(encryptedEnvelope);
  const parsed = JSON.parse(decrypted) as BackupSnapshotPayload;
  if (!parsed || parsed.version !== '2.0' || typeof parsed.tables !== 'object') {
    throw new Error('Backup validation failed: corrupted or unsupported snapshot format.');
  }
  return parsed;
}

export async function restoreFromValidatedSnapshot(snapshot: BackupSnapshotPayload): Promise<Record<string, number>> {
  const restored: Record<string, number> = {};
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Upsert core bookstore metadata/config safely without destroying users or gateway secrets
    for (const tbl of BACKUP_TABLES) {
      const rows = snapshot.tables[tbl];
      if (!Array.isArray(rows) || rows.length === 0) continue;
      let count = 0;
      for (const row of rows) {
        const cols = Object.keys(row).filter((k) => /^[a-z0-9_]+$/.test(k));
        if (cols.length === 0) continue;
        const colList = cols.map((c) => `"${c}"`).join(', ');
        const placeholders = cols.map((_, i) => `$${i + 1}`).join(', ');
        const vals = cols.map((c) => {
          const v = row[c];
          if (v !== null && typeof v === 'object' && !(v instanceof Date)) {
            return JSON.stringify(v);
          }
          return v;
        });
        await client.query(
          `INSERT INTO "${tbl}" (${colList}) VALUES (${placeholders}) ON CONFLICT DO NOTHING`,
          vals
        );
        count += 1;
      }
      restored[tbl] = count;
    }
    await client.query('COMMIT');
    return restored;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
