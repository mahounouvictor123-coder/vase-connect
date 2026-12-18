import { GalerieEvenement, GalerieMediaItem } from '../types';

const DB_NAME = 'vases_galerie_vault_v1';
const DB_VERSION = 1;
const STORE_EVENTS = 'evenements';
const STORE_MEDIA = 'media_blobs';

interface StoredMediaRecord {
  id: string;
  storedFileName?: string;
  fileName: string;
  mimeType: string;
  blob: Blob;
  updatedAt: string;
}

function openVaultDB(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_EVENTS)) {
          db.createObjectStore(STORE_EVENTS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_MEDIA)) {
          db.createObjectStore(STORE_MEDIA, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Lecture blob impossible'));
    reader.readAsDataURL(blob);
  });
}

export async function saveEventsToVault(events: GalerieEvenement[]): Promise<void> {
  const db = await openVaultDB();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_EVENTS, 'readwrite');
      const store = tx.objectStore(STORE_EVENTS);
      store.clear();
      events.forEach((evt) => {
        // Strip massive backupDataUrl if already saved inside media_blobs, keeping lightweight metadata
        const compactMedia = evt.media.map((m) => {
          const copy = { ...m };
          if (copy.backupDataUrl && copy.backupDataUrl.length > 180000 && !copy.pendingSync) {
            delete copy.backupDataUrl;
          }
          return copy;
        });
        store.put({ ...evt, media: compactMedia });
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function loadEventsFromVault(): Promise<GalerieEvenement[]> {
  const db = await openVaultDB();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_EVENTS, 'readonly');
      const store = tx.objectStore(STORE_EVENTS);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = Array.isArray(req.result) ? (req.result as GalerieEvenement[]) : [];
        list.sort((a, b) => {
          const dateDiff = (b.date || '').localeCompare(a.date || '');
          if (dateDiff !== 0) return dateDiff;
          return (b.createdAt || '').localeCompare(a.createdAt || '');
        });
        resolve(list);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function saveMediaBlobToVault(
  id: string,
  blob: Blob,
  meta: { storedFileName?: string; fileName: string; mimeType: string }
): Promise<void> {
  const db = await openVaultDB();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_MEDIA, 'readwrite');
      const store = tx.objectStore(STORE_MEDIA);
      const record: StoredMediaRecord = {
        id,
        storedFileName: meta.storedFileName,
        fileName: meta.fileName,
        mimeType: meta.mimeType,
        blob,
        updatedAt: new Date().toISOString(),
      };
      store.put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getMediaBlobFromVault(id: string): Promise<Blob | null> {
  const db = await openVaultDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_MEDIA, 'readonly');
      const store = tx.objectStore(STORE_MEDIA);
      const req = store.get(id);
      req.onsuccess = () => {
        const rec = req.result as StoredMediaRecord | undefined;
        resolve(rec?.blob || null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function deleteMediaBlobFromVault(id: string): Promise<void> {
  const db = await openVaultDB();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_MEDIA, 'readwrite');
      tx.objectStore(STORE_MEDIA).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getVaultMediaCount(): Promise<number> {
  const db = await openVaultDB();
  if (!db) return 0;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_MEDIA, 'readonly');
      const req = tx.objectStore(STORE_MEDIA).count();
      req.onsuccess = () => resolve(typeof req.result === 'number' ? req.result : 0);
      req.onerror = () => resolve(0);
    } catch {
      resolve(0);
    }
  });
}

function renderBitmapToBlob(
  bitmap: ImageBitmap | HTMLImageElement,
  maxSide: number,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      const origW = 'naturalWidth' in bitmap ? bitmap.naturalWidth : bitmap.width;
      const origH = 'naturalHeight' in bitmap ? bitmap.naturalHeight : bitmap.height;
      if (!origW || !origH) {
        resolve(null);
        return;
      }
      const scale = Math.min(1, maxSide / Math.max(origW, origH));
      const targetW = Math.max(1, Math.round(origW * scale));
      const targetH = Math.max(1, Math.round(origH * scale));
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(null);
        return;
      }
      ctx.drawImage(bitmap, 0, 0, targetW, targetH);
      canvas.toBlob((b) => resolve(b), 'image/jpeg', quality);
    } catch {
      resolve(null);
    }
  });
}

function loadImageElement(file: File): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

export async function prepareImageForPermanentStorage(file: File): Promise<{
  uploadFile: File;
  backupDataUrl: string;
}> {
  const isGif = file.type === 'image/gif' || /\.gif$/i.test(file.name);
  if (isGif) {
    const dataUrl = file.size <= 3 * 1024 * 1024 ? await blobToDataUrl(file).catch(() => '') : '';
    return { uploadFile: file, backupDataUrl: dataUrl };
  }

  let source: ImageBitmap | HTMLImageElement | null = null;
  try {
    if (typeof createImageBitmap === 'function') {
      source = await createImageBitmap(file);
    }
  } catch {
    source = null;
  }
  if (!source) {
    source = await loadImageElement(file);
  }

  if (!source) {
    const fallbackUrl = file.size <= 3 * 1024 * 1024 ? await blobToDataUrl(file).catch(() => '') : '';
    return { uploadFile: file, backupDataUrl: fallbackUrl };
  }

  const highResBlob =
    file.size > 450 * 1024 ? await renderBitmapToBlob(source, 1920, 0.86) : null;
  const uploadBlob = highResBlob && highResBlob.size < file.size ? highResBlob : file;
  const cleanBaseName = file.name.replace(/\.[^.]+$/, '') || 'photo';
  const uploadFile =
    uploadBlob === file
      ? file
      : new File([uploadBlob], `${cleanBaseName}.jpg`, { type: 'image/jpeg' });

  // Compact durable backup data URL (~100-250 KB)
  const backupBlob = await renderBitmapToBlob(source, 1280, 0.8);
  if ('close' in source && typeof source.close === 'function') {
    source.close();
  }
  const backupDataUrl = backupBlob
    ? await blobToDataUrl(backupBlob).catch(() => '')
    : uploadFile.size <= 2 * 1024 * 1024
    ? await blobToDataUrl(uploadFile).catch(() => '')
    : '';

  return { uploadFile, backupDataUrl };
}

export function mergeGalerieEventsIdempotently(
  serverEvents: GalerieEvenement[],
  localEvents: GalerieEvenement[]
): {
  merged: GalerieEvenement[];
  eventsMissingOnServer: GalerieEvenement[];
} {
  const serverIds = new Set(serverEvents.map((e) => e.id));
  const serverMap = new Map<string, GalerieEvenement>();
  serverEvents.forEach((e) => serverMap.set(e.id, e));

  const mergedMap = new Map<string, GalerieEvenement>();
  serverEvents.forEach((evt) => mergedMap.set(evt.id, evt));

  const eventsMissingOnServer: GalerieEvenement[] = [];

  localEvents.forEach((localEvt) => {
    if (!localEvt || !localEvt.id) return;
    if (!serverIds.has(localEvt.id)) {
      mergedMap.set(localEvt.id, localEvt);
      eventsMissingOnServer.push(localEvt);
      return;
    }

    const srv = serverMap.get(localEvt.id)!;
    const srvMediaIds = new Set(srv.media.map((m) => m.id));
    const missingMediaOnServer = localEvt.media.filter((m) => !srvMediaIds.has(m.id));
    if (missingMediaOnServer.length > 0) {
      const combinedMedia = [...srv.media, ...missingMediaOnServer];
      const updatedEvt: GalerieEvenement = {
        ...srv,
        media: combinedMedia,
        coverUrl:
          srv.coverUrl ||
          combinedMedia.find((m) => m.type === 'IMAGE')?.url ||
          combinedMedia[0]?.url,
      };
      mergedMap.set(localEvt.id, updatedEvt);
      eventsMissingOnServer.push(updatedEvt);
    }
  });

  const merged = Array.from(mergedMap.values()).sort((a, b) => {
    const dateDiff = (b.date || '').localeCompare(a.date || '');
    if (dateDiff !== 0) return dateDiff;
    return (b.createdAt || '').localeCompare(a.createdAt || '');
  });

  return { merged, eventsMissingOnServer };
}

export async function syncEventsToServer(
  eventsToSync: GalerieEvenement[],
  authHeaders: Record<string, string> = {}
): Promise<GalerieEvenement[] | null> {
  if (eventsToSync.length === 0) return null;
  try {
    const hydrated: GalerieEvenement[] = [];
    for (const evt of eventsToSync) {
      const nextMedia: GalerieMediaItem[] = [];
      for (const m of evt.media) {
        if (m.type === 'IMAGE' && !m.backupDataUrl) {
          const blob = await getMediaBlobFromVault(m.id);
          if (blob) {
            const dataUrl = await blobToDataUrl(blob).catch(() => '');
            if (dataUrl) {
              nextMedia.push({ ...m, backupDataUrl: dataUrl });
              continue;
            }
          }
        }
        nextMedia.push(m);
      }
      hydrated.push({ ...evt, media: nextMedia });
    }

    const res = await fetch('/api/galerie/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify({ evenements: hydrated }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data?.evenements) ? (data.evenements as GalerieEvenement[]) : null;
  } catch {
    return null;
  }
}

export function saveLightweightGalerieLocalStorage(events: GalerieEvenement[]) {
  try {
    const compact = events.map((evt) => ({
      ...evt,
      media: evt.media.map((m) => {
        const copy = { ...m };
        // Keep localStorage under 5MB while storing full binaries in IndexedDB
        if (copy.backupDataUrl && copy.backupDataUrl.length > 60000) {
          delete copy.backupDataUrl;
        }
        return copy;
      }),
    }));
    localStorage.setItem('vases_galerie_events', JSON.stringify(compact));
  } catch {
    // IndexedDB holds the complete archive even if localStorage is full
  }
}

export async function exportGalerieArchiveBundle(events: GalerieEvenement[]): Promise<Blob> {
  const archivedEvents: GalerieEvenement[] = [];
  for (const evt of events) {
    const archivedMedia: GalerieMediaItem[] = [];
    for (const m of evt.media) {
      let dataUrl = m.backupDataUrl || '';
      if (!dataUrl && m.type === 'IMAGE') {
        const localBlob = await getMediaBlobFromVault(m.id);
        if (localBlob) {
          dataUrl = await blobToDataUrl(localBlob).catch(() => '');
        } else if (m.url) {
          try {
            const resp = await fetch(m.url);
            if (resp.ok) {
              const fetchedBlob = await resp.blob();
              dataUrl = await blobToDataUrl(fetchedBlob).catch(() => '');
            }
          } catch {}
        }
      }
      archivedMedia.push(dataUrl ? { ...m, backupDataUrl: dataUrl } : m);
    }
    archivedEvents.push({ ...evt, media: archivedMedia });
  }
  const payload = {
    app: 'Vases Connect - Vases Galerie',
    exportedAt: new Date().toISOString(),
    version: 1,
    evenements: archivedEvents,
  };
  return new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
}
