/**
 * FAIZA BOOKS — Secure Browser Offline Library (IndexedDB)
 * Note on security honesty: Browser IndexedDB caches authorized PDF bytes
 * for offline reading within this origin and validates entitlement freshness
 * whenever online. Like any web browser viewer, it cannot prevent OS-level
 * screenshots or DevTools inspection by the signed-in device owner.
 */

const DB_NAME = 'faiza_books_offline_v2';
const DB_VERSION = 1;
const STORE_BOOKS = 'offline_books';
const STORE_QUEUE = 'progress_queue';

export interface OfflineBookRecord {
  bookId: string;
  title: string;
  authorName: string;
  coverUrl: string | null;
  pdfBytes: ArrayBuffer;
  savedAt: string;
  expiresAt: string | null;
  sizeBytes: number;
}

export interface QueuedProgressItem {
  bookId: string;
  currentPage: number;
  totalPages: number;
  progressPercent: number;
  bookmarks?: number[];
  readerTheme?: 'light' | 'dark' | 'sepia';
  clientUpdatedAt: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Offline storage is not supported in this browser.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_BOOKS)) {
        db.createObjectStore(STORE_BOOKS, { keyPath: 'bookId' });
      }
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        db.createObjectStore(STORE_QUEUE, { keyPath: 'bookId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open offline storage.'));
  });
}

export async function saveOfflineBook(record: OfflineBookRecord): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_BOOKS, 'readwrite');
    tx.objectStore(STORE_BOOKS).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to save offline book.'));
  });
  db.close();
}

export async function listOfflineBooks(): Promise<Array<Omit<OfflineBookRecord, 'pdfBytes'>>> {
  const db = await openDb();
  const rows = await new Promise<OfflineBookRecord[]>((resolve, reject) => {
    const tx = db.transaction(STORE_BOOKS, 'readonly');
    const req = tx.objectStore(STORE_BOOKS).getAll();
    req.onsuccess = () => resolve((req.result || []) as OfflineBookRecord[]);
    req.onerror = () => reject(req.error || new Error('Failed to read offline books.'));
  });
  db.close();
  return rows.map(({ pdfBytes: _omit, ...meta }) => meta);
}

export async function getOfflineBook(bookId: string): Promise<OfflineBookRecord | null> {
  const db = await openDb();
  const row = await new Promise<OfflineBookRecord | null>((resolve, reject) => {
    const tx = db.transaction(STORE_BOOKS, 'readonly');
    const req = tx.objectStore(STORE_BOOKS).get(bookId);
    req.onsuccess = () => resolve((req.result || null) as OfflineBookRecord | null);
    req.onerror = () => reject(req.error || new Error('Failed to load offline book.'));
  });
  db.close();
  if (!row) return null;
  if (row.expiresAt && new Date(row.expiresAt).getTime() < Date.now()) {
    await removeOfflineBook(bookId);
    return null;
  }
  return row;
}

export async function removeOfflineBook(bookId: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_BOOKS, 'readwrite');
    tx.objectStore(STORE_BOOKS).delete(bookId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to remove offline book.'));
  });
  db.close();
}

export async function queueOfflineProgress(item: QueuedProgressItem): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, 'readwrite');
      tx.objectStore(STORE_QUEUE).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore storage errors gracefully
  }
}

export async function drainOfflineProgressQueue(): Promise<QueuedProgressItem[]> {
  try {
    const db = await openDb();
    const rows = await new Promise<QueuedProgressItem[]>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, 'readonly');
      const req = tx.objectStore(STORE_QUEUE).getAll();
      req.onsuccess = () => resolve((req.result || []) as QueuedProgressItem[]);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return rows;
  } catch {
    return [];
  }
}

export async function clearOfflineProgressQueue(bookIds?: string[]): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, 'readwrite');
      const store = tx.objectStore(STORE_QUEUE);
      if (!bookIds) {
        store.clear();
      } else {
        for (const id of bookIds) store.delete(id);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}

export function getOrCreateReaderDeviceId(): string {
  try {
    const key = 'faiza_books_device_id';
    let id = localStorage.getItem(key);
    if (!id) {
      id = `dev_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
      localStorage.setItem(key, id);
    }
    return id;
  } catch {
    return 'browser';
  }
}

export const OFFLINE_SECURITY_DISCLAIMER =
  'Offline copies are stored locally inside your browser for your signed-in account and automatically expire when access ends. Web browsers cannot block OS-level screenshots or screen recording.';
