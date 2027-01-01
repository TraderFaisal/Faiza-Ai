import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { AutoEditorAssetKind, AutoEditorStorageBackend } from '../../types/autoEditor.ts';

export const AUTO_EDITOR_STORAGE_ROOT = path.resolve(
  process.cwd(),
  '.private-storage',
  'faiza-auto-editor'
);
export const AUTO_EDITOR_UPLOADS_DIR = path.join(AUTO_EDITOR_STORAGE_ROOT, 'uploads');
export const AUTO_EDITOR_CHUNKS_DIR = path.join(AUTO_EDITOR_STORAGE_ROOT, 'chunks');
export const AUTO_EDITOR_PROXIES_DIR = path.join(AUTO_EDITOR_STORAGE_ROOT, 'proxies');
export const AUTO_EDITOR_KEYFRAMES_DIR = path.join(AUTO_EDITOR_STORAGE_ROOT, 'keyframes');
export const AUTO_EDITOR_WORK_DIR = path.join(AUTO_EDITOR_STORAGE_ROOT, 'work');
export const AUTO_EDITOR_EXPORTS_DIR = path.join(AUTO_EDITOR_STORAGE_ROOT, 'exports');

export const AUTO_EDITOR_MAX_UPLOAD_BYTES = 500 * 1024 * 1024; // 500 MB
export const AUTO_EDITOR_CHUNK_SIZE_BYTES = 8 * 1024 * 1024; // 8 MB chunks
export const ALLOWED_VIDEO_EXTENSIONS = new Set(['.mp4', '.mov', '.webm', '.mkv']);
export const ALLOWED_AUDIO_EXTENSIONS = new Set(['.mp3', '.wav', '.m4a', '.ogg', '.aac']);
export const ALLOWED_IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp']);

export function ensureAutoEditorDirs(): void {
  for (const dir of [
    AUTO_EDITOR_STORAGE_ROOT,
    AUTO_EDITOR_UPLOADS_DIR,
    AUTO_EDITOR_CHUNKS_DIR,
    AUTO_EDITOR_PROXIES_DIR,
    AUTO_EDITOR_KEYFRAMES_DIR,
    AUTO_EDITOR_WORK_DIR,
    AUTO_EDITOR_EXPORTS_DIR,
  ]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    }
  }
}

export function getAutoEditorDirForKind(kind: AutoEditorAssetKind): string {
  switch (kind) {
    case 'proxy_video':
      return AUTO_EDITOR_PROXIES_DIR;
    case 'rendered_output':
      return AUTO_EDITOR_EXPORTS_DIR;
    case 'thumbnail':
      return AUTO_EDITOR_KEYFRAMES_DIR;
    default:
      return AUTO_EDITOR_UPLOADS_DIR;
  }
}

export function generateSafeAssetKey(ext: string): string {
  const clean = ext.toLowerCase().replace(/[^a-z0-9.]/g, '');
  const normalized = clean.startsWith('.') ? clean : clean ? `.${clean}` : '';
  return `${crypto.randomUUID()}${normalized}`;
}

export function resolveConfinedAutoEditorPath(baseDir: string, key: string): string {
  if (!key || typeof key !== 'string' || key.includes('\0')) {
    throw new Error('Invalid storage key.');
  }
  if (path.isAbsolute(key) || key.includes('..') || /[\\/]/.test(key)) {
    throw new Error('Unsafe storage key rejected.');
  }
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, key);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    throw new Error('Storage path escaped auto-editor directory.');
  }
  return resolvedTarget;
}

export function safeUnlinkAutoEditorFile(baseDir: string, key: string | null | undefined): void {
  if (!key) return;
  try {
    const full = resolveConfinedAutoEditorPath(baseDir, key);
    if (fs.existsSync(full)) fs.unlinkSync(full);
  } catch {
    // ignore cleanup failures
  }
}

export function safeUnlinkAutoEditorAbsolute(fullPath: string): void {
  try {
    const root = path.resolve(AUTO_EDITOR_STORAGE_ROOT);
    const target = path.resolve(fullPath);
    if (!target.startsWith(root + path.sep)) return;
    if (fs.existsSync(target)) {
      fs.rmSync(target, { recursive: true, force: true });
    }
  } catch {
    // ignore
  }
}

export function detectVideoContainerMagic(buf: Buffer): 'mp4_mov' | 'webm_mkv' | null {
  if (buf.length < 12) return null;
  const boxType = buf.subarray(4, 8).toString('ascii');
  if (boxType === 'ftyp' || boxType === 'moov' || boxType === 'mdat' || boxType === 'wide' || boxType === 'free') {
    return 'mp4_mov';
  }
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return 'webm_mkv';
  }
  return null;
}

export function readFileHeaderBytes(filePath: string, length = 32): Buffer {
  const fd = fs.openSync(filePath, 'r');
  try {
    const buf = Buffer.alloc(length);
    const read = fs.readSync(fd, buf, 0, length, 0);
    return buf.subarray(0, read);
  } finally {
    fs.closeSync(fd);
  }
}

export function computeFileSha256(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const rs = fs.createReadStream(filePath);
    rs.on('error', reject);
    rs.on('data', (chunk) => hash.update(chunk));
    rs.on('end', () => resolve(hash.digest('hex')));
  });
}

export interface ChunkUploadSession {
  uploadId: string;
  userId: number;
  projectId: string;
  kind: AutoEditorAssetKind;
  originalFilename: string;
  safeExt: string;
  mimeType: string;
  totalSizeBytes: number;
  totalChunks: number;
  receivedChunks: number[];
  createdAt: string;
}

function getSessionDir(uploadId: string): string {
  if (!/^[0-9a-f-]{36}$/i.test(uploadId)) {
    throw new Error('Invalid upload session ID.');
  }
  return resolveConfinedAutoEditorPath(AUTO_EDITOR_CHUNKS_DIR, uploadId);
}

function getSessionMetaPath(uploadId: string): string {
  return path.join(getSessionDir(uploadId), 'meta.json');
}

export function initChunkUploadSession(params: {
  userId: number;
  projectId: string;
  kind: AutoEditorAssetKind;
  originalFilename: string;
  safeExt: string;
  mimeType: string;
  totalSizeBytes: number;
  totalChunks: number;
}): ChunkUploadSession {
  ensureAutoEditorDirs();
  const uploadId = crypto.randomUUID();
  const sessionDir = getSessionDir(uploadId);
  fs.mkdirSync(sessionDir, { recursive: true, mode: 0o700 });
  const session: ChunkUploadSession = {
    uploadId,
    userId: params.userId,
    projectId: params.projectId,
    kind: params.kind,
    originalFilename: params.originalFilename.slice(0, 180),
    safeExt: params.safeExt,
    mimeType: params.mimeType,
    totalSizeBytes: params.totalSizeBytes,
    totalChunks: params.totalChunks,
    receivedChunks: [],
    createdAt: new Date().toISOString(),
  };
  fs.writeFileSync(getSessionMetaPath(uploadId), JSON.stringify(session), { mode: 0o600 });
  return session;
}

export function getChunkUploadSession(uploadId: string): ChunkUploadSession | null {
  try {
    const metaPath = getSessionMetaPath(uploadId);
    if (!fs.existsSync(metaPath)) return null;
    return JSON.parse(fs.readFileSync(metaPath, 'utf8')) as ChunkUploadSession;
  } catch {
    return null;
  }
}

export function saveUploadChunk(uploadId: string, chunkIndex: number, data: Buffer): ChunkUploadSession {
  const session = getChunkUploadSession(uploadId);
  if (!session) throw new Error('Upload session not found or expired.');
  if (!Number.isInteger(chunkIndex) || chunkIndex < 0 || chunkIndex >= session.totalChunks) {
    throw new Error('Invalid chunk index.');
  }
  const sessionDir = getSessionDir(uploadId);
  const partPath = path.join(sessionDir, `part-${String(chunkIndex).padStart(6, '0')}`);
  fs.writeFileSync(partPath, data, { mode: 0o600 });
  if (!session.receivedChunks.includes(chunkIndex)) {
    session.receivedChunks.push(chunkIndex);
    session.receivedChunks.sort((a, b) => a - b);
  }
  fs.writeFileSync(getSessionMetaPath(uploadId), JSON.stringify(session), { mode: 0o600 });
  return session;
}

export async function assembleUploadSession(uploadId: string): Promise<{
  session: ChunkUploadSession;
  storageKey: string;
  fullPath: string;
  sizeBytes: number;
  sha256: string;
}> {
  const session = getChunkUploadSession(uploadId);
  if (!session) throw new Error('Upload session not found or expired.');
  if (session.receivedChunks.length !== session.totalChunks) {
    throw new Error(
      `Upload incomplete: received ${session.receivedChunks.length} of ${session.totalChunks} chunks.`
    );
  }
  const sessionDir = getSessionDir(uploadId);
  const destDir = getAutoEditorDirForKind(session.kind);
  const storageKey = generateSafeAssetKey(session.safeExt);
  const fullPath = resolveConfinedAutoEditorPath(destDir, storageKey);
  const hash = crypto.createHash('sha256');
  let bytesWritten = 0;

  const ws = fs.createWriteStream(fullPath, { mode: 0o600 });
  try {
    for (let i = 0; i < session.totalChunks; i += 1) {
      const partPath = path.join(sessionDir, `part-${String(i).padStart(6, '0')}`);
      if (!fs.existsSync(partPath)) {
        throw new Error(`Missing chunk #${i}. Please retry the upload.`);
      }
      await new Promise<void>((resolve, reject) => {
        const rs = fs.createReadStream(partPath);
        rs.on('error', reject);
        rs.on('data', (chunk) => {
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          bytesWritten += buf.length;
          hash.update(buf);
          if (bytesWritten > AUTO_EDITOR_MAX_UPLOAD_BYTES) {
            rs.destroy(new Error('Assembled file exceeds maximum allowed upload size.'));
            return;
          }
          if (!ws.write(buf)) {
            rs.pause();
            ws.once('drain', () => rs.resume());
          }
        });
        rs.on('end', () => resolve());
      });
    }
    await new Promise<void>((resolve, reject) => {
      ws.end(() => resolve());
      ws.on('error', reject);
    });
  } catch (err) {
    ws.destroy();
    safeUnlinkAutoEditorFile(destDir, storageKey);
    throw err;
  } finally {
    safeUnlinkAutoEditorAbsolute(sessionDir);
  }

  return {
    session,
    storageKey,
    fullPath,
    sizeBytes: bytesWritten,
    sha256: hash.digest('hex'),
  };
}

export function abortUploadSession(uploadId: string): void {
  try {
    safeUnlinkAutoEditorAbsolute(getSessionDir(uploadId));
  } catch {
    // ignore
  }
}

export function getAutoEditorStorageBackendInfo(): {
  activeBackend: AutoEditorStorageBackend;
  gcsBucketConfigured: string | null;
} {
  let gcsBucketConfigured: string | null = (process.env.AUTO_EDITOR_GCS_BUCKET || '').trim() || null;
  if (!gcsBucketConfigured) {
    try {
      const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
      if (fs.existsSync(cfgPath)) {
        const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { storageBucket?: string };
        if (parsed.storageBucket) gcsBucketConfigured = parsed.storageBucket.trim();
      }
    } catch {
      // ignore
    }
  }
  return {
    activeBackend: 'local_disk',
    gcsBucketConfigured,
  };
}
