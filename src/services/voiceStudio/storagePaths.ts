import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  VOICE_STUDIO_MAX_FILE_BYTES,
  VOICE_STUDIO_SUPPORTED_AUDIO_EXTS,
  VOICE_STUDIO_SUPPORTED_EXTS,
  VOICE_STUDIO_SUPPORTED_VIDEO_EXTS,
  type VoiceStudioMediaKind,
} from '../../types/voiceStudio.ts';

export const VOICE_STUDIO_BASE_DIR = path.resolve(
  os.tmpdir(),
  'faiza-voice-studio'
);

export const VOICE_STUDIO_UPLOADS_DIR = path.join(VOICE_STUDIO_BASE_DIR, 'uploads');
export const VOICE_STUDIO_WORK_DIR = path.join(VOICE_STUDIO_BASE_DIR, 'work');
export const VOICE_STUDIO_EXPORTS_DIR = path.join(VOICE_STUDIO_BASE_DIR, 'exports');

export function ensureVoiceStudioDirs(): void {
  for (const dir of [
    VOICE_STUDIO_BASE_DIR,
    VOICE_STUDIO_UPLOADS_DIR,
    VOICE_STUDIO_WORK_DIR,
    VOICE_STUDIO_EXPORTS_DIR,
  ]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    }
  }
}

/**
 * Generates a collision-free, traversal-proof storage filename.
 * Never embeds user-supplied filenames on disk.
 */
export function generateStorageKey(ext: string): string {
  const safeExt = ext.toLowerCase().replace(/[^a-z0-9.]/g, '');
  const normalizedExt = safeExt.startsWith('.') ? safeExt : safeExt ? `.${safeExt}` : '';
  return `${crypto.randomUUID()}${normalizedExt}`;
}

/**
 * Strictly confines a relative storage key inside the given base directory.
 * Rejects path traversal, null bytes, and absolute paths.
 */
export function resolveConfinedPath(baseDir: string, storageKey: string): string {
  if (!storageKey || typeof storageKey !== 'string' || storageKey.includes('\0')) {
    throw new Error('Invalid storage key.');
  }
  if (path.isAbsolute(storageKey) || storageKey.includes('..') || /[\\/]/.test(storageKey)) {
    throw new Error('Unsafe storage key rejected.');
  }
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, storageKey);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    throw new Error('Storage path escaped permitted directory.');
  }
  return resolvedTarget;
}

export function safeUnlink(baseDir: string, storageKey: string | null | undefined): boolean {
  if (!storageKey) return false;
  try {
    const full = resolveConfinedPath(baseDir, storageKey);
    if (fs.existsSync(full)) {
      fs.unlinkSync(full);
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

export function safeUnlinkAbsolute(filePath: string, baseDir = VOICE_STUDIO_BASE_DIR): boolean {
  try {
    const resolvedBase = path.resolve(baseDir);
    const resolvedTarget = path.resolve(filePath);
    if (!resolvedTarget.startsWith(resolvedBase + path.sep)) return false;
    if (fs.existsSync(resolvedTarget)) {
      fs.unlinkSync(resolvedTarget);
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

export interface ValidatedUploadFile {
  extension: string;
  mediaKind: VoiceStudioMediaKind;
  mimeType: string;
}

const ALLOWED_MIME_PREFIXES = ['audio/', 'video/', 'application/octet-stream', 'application/ogg'];

export function validateMediaUpload(params: {
  originalFilename: string;
  mimeType?: string;
  sizeBytes?: number;
}): ValidatedUploadFile {
  const rawName = String(params.originalFilename || '').trim();
  const ext = path.extname(rawName).toLowerCase();

  if (!(VOICE_STUDIO_SUPPORTED_EXTS as readonly string[]).includes(ext)) {
    throw new Error(
      `Unsupported file format "${ext || 'unknown'}". Supported audio: MP3, WAV, M4A, AAC, FLAC, OGG. Supported video: MP4, MOV, MKV, WEBM.`
    );
  }

  const mime = String(params.mimeType || '').toLowerCase().trim();
  if (mime && !ALLOWED_MIME_PREFIXES.some((prefix) => mime.startsWith(prefix))) {
    throw new Error(`Invalid media MIME type "${mime}".`);
  }

  if (typeof params.sizeBytes === 'number') {
    if (params.sizeBytes <= 0) {
      throw new Error('Uploaded file is empty.');
    }
    if (params.sizeBytes > VOICE_STUDIO_MAX_FILE_BYTES) {
      throw new Error(
        `File exceeds maximum allowed size of ${Math.round(VOICE_STUDIO_MAX_FILE_BYTES / (1024 * 1024))} MB.`
      );
    }
  }

  const isVideo = (VOICE_STUDIO_SUPPORTED_VIDEO_EXTS as readonly string[]).includes(ext);
  const isAudio = (VOICE_STUDIO_SUPPORTED_AUDIO_EXTS as readonly string[]).includes(ext);

  // Normalize canonical mime type when browser reports octet-stream
  const extMimeMap: Record<string, string> = {
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.m4a': 'audio/mp4',
    '.aac': 'audio/aac',
    '.flac': 'audio/flac',
    '.ogg': 'audio/ogg',
    '.mp4': 'video/mp4',
    '.mov': 'video/quicktime',
    '.mkv': 'video/x-matroska',
    '.webm': isAudio ? 'audio/webm' : 'video/webm',
  };

  return {
    extension: ext,
    mediaKind: isVideo ? 'video' : 'audio',
    mimeType:
      mime && mime !== 'application/octet-stream' ? mime : extMimeMap[ext] || (isVideo ? 'video/mp4' : 'audio/mpeg'),
  };
}

export function sanitizeDownloadFilename(rawTitle: string, ext: string): string {
  const safeExt = ext.startsWith('.') ? ext : `.${ext}`;
  const cleaned = String(rawTitle || 'transcript')
    // Keep letters, combining marks (Bengali/Hindi/Arabic matras), digits, spaces, underscores, hyphens
    .replace(/[^\p{L}\p{M}\p{N}\s._-]/gu, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 72);
  return `${cleaned || 'faiza_transcript'}${safeExt}`;
}

export function formatContentDisposition(filename: string): string {
  // RFC 5987 safe header preserving Bengali/UTF-8 filenames alongside ASCII fallback
  const asciiFallback =
    filename
      .replace(/[^\x20-\x7E]/g, '_')
      .replace(/["\\]/g, '')
      .trim() || 'faiza_transcript';
  const utf8Encoded = encodeURIComponent(filename).replace(/['()*]/g, (c) =>
    `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${utf8Encoded}`;
}
