import {
  DEFAULT_ITACHI_RESEARCH_SETTINGS,
  normalizeItachiResearchSettings,
  type ItachiResearchSettings,
  type ResearchReport,
  type SavedResearchReportSummary,
} from '../../types/research.ts';

const SETTINGS_STORAGE_KEY = 'faiza_itachi_research_settings_v1';
const SAVED_REPORTS_STORAGE_KEY = 'faiza_itachi_saved_reports_v1';
const IDB_NAME = 'faiza_itachi_private_media_v1';
const IDB_STORE = 'character_images';
const MAX_CHARACTER_BYTES = 6 * 1024 * 1024; // 6 MB
const MAX_LOCAL_REPORTS = 20;

const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

export interface StoredCharacterImage {
  dataUrl: string;
  mimeType: string;
  fileName: string;
  sizeBytes: number;
  updatedAt: string;
}

function getScopeKey(userKey?: string | null): string {
  const clean = (userKey || 'local_default').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  return clean.slice(0, 64) || 'local_default';
}

function hasLocalStorage(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
}

function hasIndexedDb(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
  } catch {
    return false;
  }
}

function openCharacterDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open private image storage.'));
  });
}

export function validateCharacterFile(file: File): { ok: true } | { ok: false; error: string } {
  if (!file) return { ok: false, error: 'No image file selected.' };
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return { ok: false, error: 'Please upload a PNG, JPG/JPEG, or WebP image.' };
  }
  if (file.size <= 0) {
    return { ok: false, error: 'Selected image file is empty.' };
  }
  if (file.size > MAX_CHARACTER_BYTES) {
    return { ok: false, error: 'Image must be 6 MB or smaller.' };
  }
  return { ok: true };
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:image/')) {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read uploaded image.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read uploaded image file.'));
    reader.readAsDataURL(file);
  });
}

async function verifyImageMagicBytes(file: File): Promise<boolean> {
  const buf = await file.slice(0, 12).arrayBuffer();
  const bytes = new Uint8Array(buf);
  if (bytes.length < 12) return false;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return true;
  }
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return true;
  }
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return true;
  }
  return false;
}

export async function savePrivateCharacterImage(
  file: File,
  userKey?: string | null
): Promise<StoredCharacterImage> {
  const validation = validateCharacterFile(file);
  if (!validation.ok) {
    throw new Error(validation.error);
  }
  const magicOk = await verifyImageMagicBytes(file);
  if (!magicOk) {
    throw new Error('File contents do not match a valid PNG, JPEG, or WebP image.');
  }

  const dataUrl = await fileToDataUrl(file);
  const safeName = file.name.replace(/[^\w.\- ]+/g, '_').slice(0, 100) || 'character.png';
  const record: StoredCharacterImage = {
    dataUrl,
    mimeType: file.type,
    fileName: safeName,
    sizeBytes: file.size,
    updatedAt: new Date().toISOString(),
  };

  if (!hasIndexedDb()) {
    throw new Error('Private local image storage is unavailable in this browser.');
  }
  const db = await openCharacterDb();
  const key = getScopeKey(userKey);
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(record, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to store character image.'));
  });
  db.close();
  return record;
}

export async function loadPrivateCharacterImage(
  userKey?: string | null
): Promise<StoredCharacterImage | null> {
  if (!hasIndexedDb()) return null;
  try {
    const db = await openCharacterDb();
    const key = getScopeKey(userKey);
    const result = await new Promise<StoredCharacterImage | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => {
        const val = req.result as StoredCharacterImage | undefined;
        if (val && typeof val.dataUrl === 'string' && val.dataUrl.startsWith('data:image/')) {
          resolve(val);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}

export async function removePrivateCharacterImage(userKey?: string | null): Promise<void> {
  if (!hasIndexedDb()) return;
  try {
    const db = await openCharacterDb();
    const key = getScopeKey(userKey);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore cleanup failures
  }
}

export function loadLocalItachiSettings(userKey?: string | null): ItachiResearchSettings {
  if (!hasLocalStorage()) return { ...DEFAULT_ITACHI_RESEARCH_SETTINGS };
  try {
    const scoped = `${SETTINGS_STORAGE_KEY}:${getScopeKey(userKey)}`;
    const raw = window.localStorage.getItem(scoped) || window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_ITACHI_RESEARCH_SETTINGS };
    return normalizeItachiResearchSettings(JSON.parse(raw) as Partial<ItachiResearchSettings>);
  } catch {
    return { ...DEFAULT_ITACHI_RESEARCH_SETTINGS };
  }
}

export function saveLocalItachiSettings(
  settings: ItachiResearchSettings,
  userKey?: string | null
): ItachiResearchSettings {
  const normalized = normalizeItachiResearchSettings(settings);
  if (hasLocalStorage()) {
    try {
      const scoped = `${SETTINGS_STORAGE_KEY}:${getScopeKey(userKey)}`;
      window.localStorage.setItem(scoped, JSON.stringify(normalized));
      window.dispatchEvent(
        new CustomEvent('faiza:itachi-settings-updated', { detail: normalized })
      );
    } catch {
      // ignore quota failures
    }
  }
  return normalized;
}

export function notifyCharacterImageChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('faiza:itachi-character-updated'));
  }
}

export function loadLocalSavedReports(userKey?: string | null): SavedResearchReportSummary[] {
  if (!hasLocalStorage()) return [];
  try {
    const raw = window.localStorage.getItem(`${SAVED_REPORTS_STORAGE_KEY}:${getScopeKey(userKey)}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedResearchReportSummary =>
        Boolean(item && typeof item.id === 'string' && item.report && typeof item.topic === 'string')
    );
  } catch {
    return [];
  }
}

export function saveLocalReport(
  report: ResearchReport,
  userKey?: string | null
): SavedResearchReportSummary[] {
  const existing = loadLocalSavedReports(userKey).filter((item) => item.id !== report.id);
  const summary: SavedResearchReportSummary = {
    id: report.id,
    topic: report.topic,
    category: report.category,
    summary: report.summary,
    sourceCount: report.sources.length,
    imageCount: report.images.length,
    savedAt: new Date().toISOString(),
    report: { ...report, savedAt: new Date().toISOString() },
  };
  const next = [summary, ...existing].slice(0, MAX_LOCAL_REPORTS);
  if (hasLocalStorage()) {
    try {
      window.localStorage.setItem(
        `${SAVED_REPORTS_STORAGE_KEY}:${getScopeKey(userKey)}`,
        JSON.stringify(next)
      );
    } catch {
      // ignore quota failure
    }
  }
  return next;
}

export function deleteLocalReport(
  reportId: string,
  userKey?: string | null
): SavedResearchReportSummary[] {
  const next = loadLocalSavedReports(userKey).filter((item) => item.id !== reportId);
  if (hasLocalStorage()) {
    try {
      window.localStorage.setItem(
        `${SAVED_REPORTS_STORAGE_KEY}:${getScopeKey(userKey)}`,
        JSON.stringify(next)
      );
    } catch {
      // ignore
    }
  }
  return next;
}
