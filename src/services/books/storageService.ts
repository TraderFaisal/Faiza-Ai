import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getEffectiveBookTokenSecretSync } from '../admin/runtimeSecretsVault.ts';

export const BOOKS_STORAGE_ROOT = path.resolve(process.cwd(), '.private-storage', 'faiza-books');
export const BOOKS_FILES_DIR = path.join(BOOKS_STORAGE_ROOT, 'files');
export const BOOKS_COVERS_DIR = path.join(BOOKS_STORAGE_ROOT, 'covers');

export function ensureBookStorageDirs(): void {
  for (const dir of [BOOKS_STORAGE_ROOT, BOOKS_FILES_DIR, BOOKS_COVERS_DIR]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    }
  }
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
