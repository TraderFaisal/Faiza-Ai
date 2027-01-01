import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { and, asc, eq, gte, inArray, lte } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { bookFileBlobs } from '../../db/schema.ts';
import { getEffectiveBookTokenSecretSync } from '../admin/runtimeSecretsVault.ts';

export const BOOKS_STORAGE_ROOT = path.resolve(process.cwd(), '.private-storage', 'faiza-books');
export const BOOKS_FILES_DIR = path.join(BOOKS_STORAGE_ROOT, 'files');
export const BOOKS_COVERS_DIR = path.join(BOOKS_STORAGE_ROOT, 'covers');
export const BOOKS_BLOB_CHUNK_SIZE = 1024 * 1024; // 1 MB per PostgreSQL BYTEA chunk

export type BookAssetKind = 'file' | 'cover';

export type ByteRangeResult =
  | { kind: 'range'; start: number; end: number }
  | 'invalid'
  | null;

export function ensureBookStorageDirs(): void {
  for (const dir of [BOOKS_STORAGE_ROOT, BOOKS_FILES_DIR, BOOKS_COVERS_DIR]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    }
  }
}

export function getAssetBaseDir(kind: BookAssetKind): string {
  return kind === 'cover' ? BOOKS_COVERS_DIR : BOOKS_FILES_DIR;
}

export function generateBookStorageKey(ext: string): string {
  const cleanExt = ext.toLowerCase().replace(/[^a-z0-9.]/g, '');
  const normalized = cleanExt.startsWith('.') ? cleanExt : cleanExt ? `.${cleanExt}` : '';
  return `${crypto.randomUUID()}${normalized}`;
}

export function resolveBookConfinedPath(baseDir: string, storageKey: string): string {
  if (!storageKey || typeof storageKey !== 'string' || storageKey.includes('\0')) {
    throw new Error('Invalid storage key.');
  }
  if (path.isAbsolute(storageKey) || storageKey.includes('..') || /[\\/]/.test(storageKey)) {
    throw new Error('Unsafe storage key rejected.');
  }
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, storageKey);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    throw new Error('Storage path escaped private directory.');
  }
  return resolvedTarget;
}

export function safeUnlinkBookFile(baseDir: string, storageKey: string | null | undefined): void {
  if (!storageKey) return;
  try {
    const full = resolveBookConfinedPath(baseDir, storageKey);
    if (fs.existsSync(full)) fs.unlinkSync(full);
  } catch {
    // ignore cleanup failures
  }
}

export function isPdfMagicBytes(buf: Buffer): boolean {
  return buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-';
}

export function isEpubMagicBytes(buf: Buffer): boolean {
  // EPUB is a ZIP container starting with PK\x03\x04
  return buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
}

export function detectImageExtensionByMagic(buf: Buffer): '.jpg' | '.png' | '.webp' | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return '.jpg';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return '.png';
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return '.webp';
  }
  return null;
}

export function chunkBuffer(buf: Buffer, chunkSize = BOOKS_BLOB_CHUNK_SIZE): Buffer[] {
  const safeSize = Math.max(1, Math.floor(chunkSize));
  if (buf.length === 0) return [];
  const chunks: Buffer[] = [];
  for (let offset = 0; offset < buf.length; offset += safeSize) {
    chunks.push(buf.subarray(offset, Math.min(buf.length, offset + safeSize)));
  }
  return chunks;
}

export function parseByteRange(rangeHeader: string | undefined, totalSize: number): ByteRangeResult {
  if (!rangeHeader || typeof rangeHeader !== 'string' || !Number.isFinite(totalSize) || totalSize <= 0) {
    return null;
  }
  const trimmed = rangeHeader.trim();
  if (!trimmed.toLowerCase().startsWith('bytes=')) {
    return null;
  }
  const spec = trimmed.slice(6).trim();
  // Multi-range requests are ignored per RFC 9110 fallback (serve full 200)
  if (!spec || spec.includes(',')) {
    return null;
  }
  const dashIdx = spec.indexOf('-');
  if (dashIdx === -1) return 'invalid';

  const startRaw = spec.slice(0, dashIdx).trim();
  const endRaw = spec.slice(dashIdx + 1).trim();

  if (startRaw === '' && endRaw === '') return 'invalid';

  if (startRaw === '') {
    // Suffix byte range: bytes=-N
    if (!/^\d+$/.test(endRaw)) return 'invalid';
    const suffixLen = Number(endRaw);
    if (!Number.isSafeInteger(suffixLen) || suffixLen <= 0) return 'invalid';
    const start = Math.max(0, totalSize - suffixLen);
    return { kind: 'range', start, end: totalSize - 1 };
  }

  if (!/^\d+$/.test(startRaw)) return 'invalid';
  const start = Number(startRaw);
  if (!Number.isSafeInteger(start) || start < 0 || start >= totalSize) return 'invalid';

  if (endRaw === '') {
    return { kind: 'range', start, end: totalSize - 1 };
  }

  if (!/^\d+$/.test(endRaw)) return 'invalid';
  const parsedEnd = Number(endRaw);
  if (!Number.isSafeInteger(parsedEnd) || parsedEnd < start) return 'invalid';
  const end = Math.min(parsedEnd, totalSize - 1);
  return { kind: 'range', start, end };
}

function getTokenSecret(): string {
  return getEffectiveBookTokenSecretSync();
}

export interface SignedBookAccessPayload {
  userId: number;
  bookId: string;
  mode: 'read' | 'download';
  exp: number;
}

export function signBookAccessToken(
  userId: number,
  bookId: string,
  mode: 'read' | 'download',
  ttlSeconds = 600
): string {
  const payload: SignedBookAccessPayload = {
    userId,
    bookId,
    mode,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getTokenSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyBookAccessToken(token: string): SignedBookAccessPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto
    .createHmac('sha256', getTokenSecret())
    .update(encoded)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SignedBookAccessPayload;
    if (
      typeof parsed.userId !== 'number' ||
      typeof parsed.bookId !== 'string' ||
      (parsed.mode !== 'read' && parsed.mode !== 'download') ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function safeContentDisposition(filename: string, inline: boolean): string {
  const asciiFallback =
    filename.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '').trim() || 'faiza_book.pdf';
  const utf8 = encodeURIComponent(filename).replace(/['()*]/g, (c) =>
    `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return `${inline ? 'inline' : 'attachment'}; filename="${asciiFallback}"; filename*=UTF-8''${utf8}`;
}

// ============================================================================
// PERSISTENT OBJECT STORAGE (GCS/Firebase bucket when provisioned,
// with automatic chunked Cloud SQL PostgreSQL BYTEA persistence fallback)
// ============================================================================

interface GcsBucketLike {
  name: string;
  exists: () => Promise<[boolean]>;
  file: (objectPath: string) => {
    save: (data: Buffer, opts?: { contentType?: string; resumable?: boolean }) => Promise<void>;
    exists: () => Promise<[boolean]>;
    download: () => Promise<[Buffer]>;
    delete: (opts?: { ignoreNotFound?: boolean }) => Promise<unknown>;
  };
}

let cachedBucketName: string | null | undefined;
let cachedBucketProbe: { exists: boolean; checkedAt: number; bucket: GcsBucketLike | null } | null = null;
const BUCKET_NEGATIVE_TTL_MS = 60_000;
const BUCKET_POSITIVE_TTL_MS = 10 * 60_000;

function readConfiguredGcsBucketName(): string | null {
  if (cachedBucketName !== undefined) return cachedBucketName;
  const fromEnv = (process.env.BOOKS_GCS_BUCKET || '').trim();
  if (fromEnv) {
    cachedBucketName = fromEnv;
    return fromEnv;
  }
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { storageBucket?: string };
      if (parsed.storageBucket && parsed.storageBucket.trim()) {
        cachedBucketName = parsed.storageBucket.trim();
        return cachedBucketName;
      }
    }
  } catch {
    // ignore missing config
  }
  cachedBucketName = null;
  return null;
}

function getGcsObjectPath(kind: BookAssetKind, storageKey: string): string {
  return `faiza-books/${kind}s/${storageKey}`;
}

async function resolveAvailableGcsBucket(): Promise<GcsBucketLike | null> {
  const bucketName = readConfiguredGcsBucketName();
  if (!bucketName) return null;

  const now = Date.now();
  if (cachedBucketProbe) {
    const ttl = cachedBucketProbe.exists ? BUCKET_POSITIVE_TTL_MS : BUCKET_NEGATIVE_TTL_MS;
    if (now - cachedBucketProbe.checkedAt < ttl) {
      return cachedBucketProbe.exists ? cachedBucketProbe.bucket : null;
    }
  }

  try {
    const { getApps, initializeApp } = await import('firebase-admin/app');
    const { getStorage } = await import('firebase-admin/storage');
    let app = getApps()[0];
    if (!app) {
      let projectId: string | undefined;
      try {
        const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
        if (fs.existsSync(cfgPath)) {
          const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
          projectId = parsed.projectId;
        }
      } catch {
        // ignore
      }
      app = initializeApp({ projectId, storageBucket: bucketName });
    }
    const bucket = getStorage(app).bucket(bucketName) as unknown as GcsBucketLike;
    const [exists] = await bucket.exists();
    cachedBucketProbe = { exists: Boolean(exists), checkedAt: now, bucket: exists ? bucket : null };
    return exists ? bucket : null;
  } catch {
    cachedBucketProbe = { exists: false, checkedAt: now, bucket: null };
    return null;
  }
}

function writeLocalFileAtomic(baseDir: string, storageKey: string, data: Buffer): string {
  ensureBookStorageDirs();
  const fullPath = resolveBookConfinedPath(baseDir, storageKey);
  const tmpPath = `${fullPath}.tmp-${crypto.randomUUID()}`;
  try {
    fs.writeFileSync(tmpPath, data, { mode: 0o600 });
    fs.renameSync(tmpPath, fullPath);
    return fullPath;
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // ignore cleanup error
    }
    throw err;
  }
}

export async function saveBookAssetPersistent(
  kind: BookAssetKind,
  storageKey: string,
  data: Buffer,
  mimeType: string
): Promise<{ backend: 'gcs' | 'postgres'; sizeBytes: number; fullPath: string }> {
  const baseDir = getAssetBaseDir(kind);
  // 1. Always write atomically to local read-through cache for fast Range streaming
  const fullPath = writeLocalFileAtomic(baseDir, storageKey, data);

  // 2. If Firebase/GCS bucket is provisioned and exists, persist there
  const bucket = await resolveAvailableGcsBucket();
  if (bucket) {
    try {
      const obj = bucket.file(getGcsObjectPath(kind, storageKey));
      await obj.save(data, { contentType: mimeType, resumable: data.length > 5 * 1024 * 1024 });
      return { backend: 'gcs', sizeBytes: data.length, fullPath };
    } catch (err) {
      console.warn(`[BooksStorage] GCS upload failed for ${storageKey}, falling back to Cloud SQL:`, err);
    }
  }

  // 3. Persist durably in Cloud SQL PostgreSQL (chunked 1 MB BYTEA rows inside transaction)
  const chunks = chunkBuffer(data, BOOKS_BLOB_CHUNK_SIZE);
  await db.transaction(async (tx) => {
    await tx
      .delete(bookFileBlobs)
      .where(and(eq(bookFileBlobs.kind, kind), eq(bookFileBlobs.storageKey, storageKey)));
    for (let idx = 0; idx < chunks.length; idx += 1) {
      await tx.insert(bookFileBlobs).values({
        storageKey,
        kind,
        chunkIndex: idx,
        chunkData: chunks[idx],
        sizeBytes: data.length,
      });
    }
  });

  return { backend: 'postgres', sizeBytes: data.length, fullPath };
}

const inflightHydrations = new Map<
  string,
  Promise<{ exists: boolean; fullPath: string; sizeBytes: number; source: 'local' | 'gcs' | 'postgres' | 'missing' }>
>();

async function hydrateBookAssetFromBackends(
  kind: BookAssetKind,
  storageKey: string,
  fullPath: string
): Promise<{ exists: boolean; fullPath: string; sizeBytes: number; source: 'gcs' | 'postgres' | 'missing' }> {
  // Try GCS bucket first if provisioned
  const bucket = await resolveAvailableGcsBucket();
  if (bucket) {
    try {
      const obj = bucket.file(getGcsObjectPath(kind, storageKey));
      const [exists] = await obj.exists();
      if (exists) {
        const [buf] = await obj.download();
        if (buf.length > 0) {
          writeLocalFileAtomic(getAssetBaseDir(kind), storageKey, buf);
          return { exists: true, fullPath, sizeBytes: buf.length, source: 'gcs' };
        }
      }
    } catch (err) {
      console.warn(`[BooksStorage] GCS hydrate failed for ${storageKey}:`, err);
    }
  }

  // Try Cloud SQL PostgreSQL chunked blobs (streamed to temp file in batches of 4 chunks)
  const metaRows = await db
    .select({
      chunkIndex: bookFileBlobs.chunkIndex,
      sizeBytes: bookFileBlobs.sizeBytes,
    })
    .from(bookFileBlobs)
    .where(and(eq(bookFileBlobs.kind, kind), eq(bookFileBlobs.storageKey, storageKey)))
    .orderBy(asc(bookFileBlobs.chunkIndex));

  if (metaRows.length === 0) {
    return { exists: false, fullPath, sizeBytes: 0, source: 'missing' };
  }

  ensureBookStorageDirs();
  const tmpPath = `${fullPath}.tmp-${crypto.randomUUID()}`;
  let fd: number | null = null;
  let bytesWritten = 0;

  try {
    fd = fs.openSync(tmpPath, 'w', 0o600);
    const maxChunk = metaRows[metaRows.length - 1].chunkIndex;
    const expectedTotal = metaRows[0].sizeBytes;
    const BATCH = 4;

    for (let startIdx = 0; startIdx <= maxChunk; startIdx += BATCH) {
      const endIdx = Math.min(maxChunk, startIdx + BATCH - 1);
      const batchRows = await db
        .select({
          chunkIndex: bookFileBlobs.chunkIndex,
          chunkData: bookFileBlobs.chunkData,
        })
        .from(bookFileBlobs)
        .where(
          and(
            eq(bookFileBlobs.kind, kind),
            eq(bookFileBlobs.storageKey, storageKey),
            gte(bookFileBlobs.chunkIndex, startIdx),
            lte(bookFileBlobs.chunkIndex, endIdx)
          )
        )
        .orderBy(asc(bookFileBlobs.chunkIndex));

      for (const row of batchRows) {
        const chunkBuf = Buffer.isBuffer(row.chunkData)
          ? row.chunkData
          : Buffer.from(row.chunkData as Uint8Array);
        fs.writeSync(fd, chunkBuf);
        bytesWritten += chunkBuf.length;
      }
    }

    fs.closeSync(fd);
    fd = null;

    if (bytesWritten <= 0 || (expectedTotal > 0 && bytesWritten !== expectedTotal)) {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
      return { exists: false, fullPath, sizeBytes: 0, source: 'missing' };
    }

    fs.renameSync(tmpPath, fullPath);
    return { exists: true, fullPath, sizeBytes: bytesWritten, source: 'postgres' };
  } catch (err) {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
        // ignore
      }
    }
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {
      // ignore
    }
    throw err;
  }
}

export async function ensureBookAssetLocal(
  kind: BookAssetKind,
  storageKey: string
): Promise<{ exists: boolean; fullPath: string; sizeBytes: number; source: 'local' | 'gcs' | 'postgres' | 'missing' }> {
  const baseDir = getAssetBaseDir(kind);
  const fullPath = resolveBookConfinedPath(baseDir, storageKey);

  try {
    if (fs.existsSync(fullPath)) {
      const stat = fs.statSync(fullPath);
      if (stat.isFile() && stat.size > 0) {
        return { exists: true, fullPath, sizeBytes: stat.size, source: 'local' };
      }
    }
  } catch {
    // continue to persistent hydration
  }

  const inflightKey = `${kind}:${storageKey}`;
  const existing = inflightHydrations.get(inflightKey);
  if (existing) return existing;

  const promise = hydrateBookAssetFromBackends(kind, storageKey, fullPath).finally(() => {
    inflightHydrations.delete(inflightKey);
  });
  inflightHydrations.set(inflightKey, promise);
  return promise;
}

export async function batchCheckBookAssetsAvailable(
  kind: BookAssetKind,
  storageKeys: string[]
): Promise<Set<string>> {
  const uniqueKeys = Array.from(new Set(storageKeys.filter((k) => Boolean(k))));
  const available = new Set<string>();
  if (uniqueKeys.length === 0) return available;

  const baseDir = getAssetBaseDir(kind);
  const missingLocal: string[] = [];

  for (const key of uniqueKeys) {
    try {
      const fullPath = resolveBookConfinedPath(baseDir, key);
      if (fs.existsSync(fullPath) && fs.statSync(fullPath).size > 0) {
        available.add(key);
        continue;
      }
    } catch {
      continue;
    }
    missingLocal.push(key);
  }

  if (missingLocal.length === 0) return available;

  try {
    const rows = await db
      .selectDistinct({ storageKey: bookFileBlobs.storageKey })
      .from(bookFileBlobs)
      .where(and(eq(bookFileBlobs.kind, kind), inArray(bookFileBlobs.storageKey, missingLocal)));
    for (const row of rows) {
      available.add(row.storageKey);
    }
  } catch (err) {
    console.warn('[BooksStorage] batchCheckBookAssetsAvailable DB check failed:', err);
  }

  const stillMissing = missingLocal.filter((k) => !available.has(k));
  if (stillMissing.length > 0) {
    const bucket = await resolveAvailableGcsBucket();
    if (bucket) {
      await Promise.all(
        stillMissing.slice(0, 50).map(async (key) => {
          try {
            const [exists] = await bucket.file(getGcsObjectPath(kind, key)).exists();
            if (exists) available.add(key);
          } catch {
            // ignore per-object probe error
          }
        })
      );
    }
  }

  return available;
}

export async function deleteBookAssetPersistent(
  kind: BookAssetKind,
  storageKey: string | null | undefined
): Promise<void> {
  if (!storageKey) return;
  safeUnlinkBookFile(getAssetBaseDir(kind), storageKey);

  try {
    await db
      .delete(bookFileBlobs)
      .where(and(eq(bookFileBlobs.kind, kind), eq(bookFileBlobs.storageKey, storageKey)));
  } catch {
    // ignore cleanup failures
  }

  try {
    const bucket = await resolveAvailableGcsBucket();
    if (bucket) {
      await bucket.file(getGcsObjectPath(kind, storageKey)).delete({ ignoreNotFound: true });
    }
  } catch {
    // ignore cleanup failures
  }
}

export async function getPersistentStorageStatus(): Promise<{
  activeBackend: 'gcs' | 'postgres';
  gcsBucketConfigured: string | null;
  gcsBucketAvailable: boolean;
  localCacheDir: string;
}> {
  const gcsBucketConfigured = readConfiguredGcsBucketName();
  const bucket = await resolveAvailableGcsBucket();
  return {
    activeBackend: bucket ? 'gcs' : 'postgres',
    gcsBucketConfigured,
    gcsBucketAvailable: Boolean(bucket),
    localCacheDir: BOOKS_STORAGE_ROOT,
  };
}
