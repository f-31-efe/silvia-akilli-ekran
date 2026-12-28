import type { BoardSnapshot } from '@silvia/shared';
import { resolveMediaUrl } from './storage';

const CACHE_NAME = 'silvia-media-v1';
const DATABASE_NAME = 'silvia-media-v1';
const STORE_NAME = 'images';
const MAX_CACHE_ITEMS = 120;
const MAX_CACHE_BYTES = 120 * 1024 * 1024;

interface MediaRecord {
  key: string;
  blob: Blob;
  savedAt: number;
  size: number;
}

let databasePromise: Promise<IDBDatabase | null> | undefined;
const pendingDownloads = new Map<string, Promise<void>>();

function isBypassUrl(url: string): boolean {
  return /^(data|blob):/i.test(url);
}

function normalizeKey(url: string): string | null {
  if (!url || isBypassUrl(url) || typeof window === 'undefined') return null;
  try {
    const parsed = new URL(url, window.location.href);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
}

function openDatabase(): Promise<IDBDatabase | null> {
  if (databasePromise) return databasePromise;
  databasePromise = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') return resolve(null);
    try {
      const request = indexedDB.open(DATABASE_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return databasePromise;
}

function transactionFinished(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

async function getIndexedRecord(key: string): Promise<MediaRecord | null> {
  const db = await openDatabase();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const transaction = db.transaction(STORE_NAME, 'readonly');
      const request = transaction.objectStore(STORE_NAME).get(key);
      request.onsuccess = () => resolve((request.result as MediaRecord | undefined) ?? null);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function readCachedMedia(url: string): Promise<Blob | null> {
  const key = normalizeKey(url);
  if (!key) return null;
  const indexed = await getIndexedRecord(key);
  if (indexed?.blob) return indexed.blob;
  if (typeof caches === 'undefined') return null;
  try {
    const cache = await caches.open(CACHE_NAME);
    const response = await cache.match(key);
    return response?.ok ? await response.blob() : null;
  } catch {
    return null;
  }
}

async function trimCache(): Promise<void> {
  const db = await openDatabase();
  if (!db) {
    if (typeof caches === 'undefined') return;
    try {
      const cache = await caches.open(CACHE_NAME);
      const keys = [...await cache.keys()];
      while (keys.length > MAX_CACHE_ITEMS) {
        const oldest = keys.shift();
        if (oldest) await cache.delete(oldest);
      }
    } catch {
      // Cache API kotası varsa çevrim içi gösterim çalışmaya devam eder.
    }
    return;
  }
  try {
    const readTransaction = db.transaction(STORE_NAME, 'readonly');
    const records = await new Promise<MediaRecord[]>((resolve, reject) => {
      const request = readTransaction.objectStore(STORE_NAME).getAll();
      request.onsuccess = () => resolve((request.result as MediaRecord[]) ?? []);
      request.onerror = () => reject(request.error);
    });
    records.sort((a, b) => a.savedAt - b.savedAt);
    let totalBytes = records.reduce((sum, record) => sum + record.size, 0);
    const remove: MediaRecord[] = [];
    while (records.length - remove.length > MAX_CACHE_ITEMS || totalBytes > MAX_CACHE_BYTES) {
      const oldest = records[remove.length];
      if (!oldest) break;
      remove.push(oldest);
      totalBytes -= oldest.size;
    }
    if (remove.length) {
      const writeTransaction = db.transaction(STORE_NAME, 'readwrite');
      const store = writeTransaction.objectStore(STORE_NAME);
      for (const record of remove) store.delete(record.key);
      await transactionFinished(writeTransaction);
    }
    if (typeof caches !== 'undefined') {
      const cache = await caches.open(CACHE_NAME);
      await Promise.all(remove.map((record) => cache.delete(record.key)));
      const keys = [...await cache.keys()];
      while (keys.length > MAX_CACHE_ITEMS) {
        const oldest = keys.shift();
        if (oldest) await cache.delete(oldest);
      }
    }
  } catch {
    // Depolama desteği kapalıysa çevrim içi görseller normal şekilde gösterilir.
  }
}

async function storeMedia(key: string, blob: Blob): Promise<void> {
  const db = await openDatabase();
  if (db) {
    try {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      transaction.objectStore(STORE_NAME).put({ key, blob, savedAt: Date.now(), size: blob.size } satisfies MediaRecord);
      await transactionFinished(transaction);
    } catch {
      // Cache API aşağıda bağımsız yedek olarak kullanılabilir.
    }
  }
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(key, new Response(blob, { headers: { 'content-type': blob.type || 'application/octet-stream' } }));
    } catch {
      // IndexedDB kaydı varsa Cache API hatası görseli etkilemez.
    }
  }
  await trimCache();
}

export function cacheMedia(url: string): Promise<void> {
  const key = normalizeKey(url);
  if (!key || (typeof navigator !== 'undefined' && !navigator.onLine)) return Promise.resolve();
  const pending = pendingDownloads.get(key);
  if (pending) return pending;
  const task = (async () => {
    try {
      if (await readCachedMedia(key)) return;
      const response = await fetch(key, { credentials: 'same-origin' });
      if (!response.ok) return;
      const blob = await response.blob();
      if (blob.size > 0) await storeMedia(key, blob);
    } catch {
      // Ağ kesintisi medya gösterimini çökertmez; CachedImage yerel kopyayı dener.
    } finally {
      pendingDownloads.delete(key);
    }
  })();
  pendingDownloads.set(key, task);
  return task;
}

export async function warmSnapshotMedia(snapshot: BoardSnapshot, serverUrl: string): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  const urls = new Set<string>();
  const add = (url?: string | null) => {
    if (url?.trim() && !isBypassUrl(url.trim())) urls.add(resolveMediaUrl(url.trim(), serverUrl));
  };

  add(snapshot.branding.schoolLogoUrl);
  add(snapshot.branding.developerLogoUrl);
  add(snapshot.appearance.backgroundImageUrl);
  snapshot.content.announcements.filter((item) => item.active).forEach((item) => add(item.imageUrl));
  snapshot.content.photos.filter((item) => item.active).forEach((item) => add(item.imageUrl));
  snapshot.content.news.filter((item) => item.active).forEach((item) => add(item.imageUrl));
  snapshot.content.staff.filter((item) => item.active).forEach((item) => add(item.photoUrl));
  snapshot.content.videos.filter((item) => item.active).forEach((item) => add(item.posterUrl));
  (snapshot.appearance.specialDay?.custom ?? []).forEach((day) => add(day.imageUrl));
  snapshot.layout.widgets.filter((widget) => widget.visible).forEach((widget) => {
    add(widget.settings?.panelImageUrl);
    widget.settings?.customBlocks?.filter((block) => block.visible).forEach((block) => block.images?.forEach(add));
  });

  const unique = [...urls];
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(4, unique.length) }, async () => {
    while (cursor < unique.length) {
      const url = unique[cursor++];
      await cacheMedia(url);
    }
  }));
}
