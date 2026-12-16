import { CultePresenceRecord, TribeMember } from '../types';
import { normalizeText, phonesMatch } from './presenceUtils';

export const PENDING_PRESENCES_STORAGE_KEY = 'vases_pending_cultes_presences';
export const CULTES_PRESENCES_STORAGE_KEY = 'vases_cultes_presences';

const IDB_NAME = 'vases-connect-offline-db';
const IDB_VERSION = 1;
const IDB_STORE = 'pending_cultes_presences';

export function isSamePresenceSlot(a: CultePresenceRecord, b: CultePresenceRecord): boolean {
  if (a.id && b.id && a.id === b.id) return true;
  if (a.dateDimanche !== b.dateDimanche || a.culte !== b.culte) return false;
  if (a.memberId && b.memberId && a.memberId === b.memberId) return true;
  if (phonesMatch(a.telephone, b.telephone)) return true;

  const aNom = normalizeText(a.nom);
  const aPrenom = normalizeText(a.prenom);
  const bNom = normalizeText(b.nom);
  const bPrenom = normalizeText(b.prenom);
  if (!aNom || !bNom) return false;

  return (
    (aNom === bNom && aPrenom === bPrenom) ||
    (aNom === bPrenom && aPrenom === bNom)
  );
}

function openOfflineDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writePendingToIDB(records: CultePresenceRecord[]): Promise<void> {
  const db = await openOfflineDB();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.clear();
      records.forEach((rec) => {
        store.put(rec);
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore IDB write error
  } finally {
    db.close();
  }
}

async function readPendingFromIDB(): Promise<CultePresenceRecord[]> {
  const db = await openOfflineDB();
  if (!db) return [];
  try {
    return await new Promise<CultePresenceRecord[]>((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  } finally {
    db.close();
  }
}

export function getPendingOfflinePresences(): CultePresenceRecord[] {
  try {
    const raw = localStorage.getItem(PENDING_PRESENCES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePendingOfflinePresences(records: CultePresenceRecord[]): void {
  try {
    if (records.length === 0) {
      localStorage.removeItem(PENDING_PRESENCES_STORAGE_KEY);
    } else {
      localStorage.setItem(PENDING_PRESENCES_STORAGE_KEY, JSON.stringify(records));
    }
  } catch {
    // Ignore storage quota errors
  }
  void writePendingToIDB(records);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('vases:pending-presences-changed', {
        detail: { count: records.length, records },
      })
    );
  }
}

export async function hydratePendingFromIDB(): Promise<CultePresenceRecord[]> {
  const local = getPendingOfflinePresences();
  const idb = await readPendingFromIDB();
  if (idb.length === 0) return local;
  const merged = [...local];
  idb.forEach((rec) => {
    if (!merged.some((m) => isSamePresenceSlot(m, rec))) {
      merged.push(rec);
    }
  });
  if (merged.length !== local.length) {
    savePendingOfflinePresences(merged);
  }
  return merged;
}

export function enqueuePendingOfflinePresence(record: CultePresenceRecord): CultePresenceRecord[] {
  const queuedRecord: CultePresenceRecord = {
    ...record,
    syncStatus: 'pending_offline',
    offlineQueuedAt: record.offlineQueuedAt || new Date().toISOString(),
  };
  const current = getPendingOfflinePresences();
  const filtered = current.filter((item) => !isSamePresenceSlot(item, queuedRecord));
  const next = [queuedRecord, ...filtered];
  savePendingOfflinePresences(next);
  return next;
}

export function removePendingOfflinePresenceByIdOrSlot(
  target: string | CultePresenceRecord
): CultePresenceRecord[] {
  const current = getPendingOfflinePresences();
  const next = current.filter((item) => {
    if (typeof target === 'string') {
      return item.id !== target;
    }
    return !isSamePresenceSlot(item, target);
  });
  savePendingOfflinePresences(next);
  return next;
}

export function reconcilePendingWithServerPresences(
  serverPresences: CultePresenceRecord[]
): CultePresenceRecord[] {
  const pending = getPendingOfflinePresences();
  if (pending.length === 0) return [];

  const remaining = pending.filter((pendingRec) => {
    const matchedOnServer = serverPresences.find((srvRec) => isSamePresenceSlot(srvRec, pendingRec));
    if (!matchedOnServer) return true;
    // Si la fiche serveur est aussi récente ou plus récente (ex: synchro via Service Worker Background Sync)
    const pendingTime = new Date(pendingRec.confirmeAt || 0).getTime();
    const serverTime = new Date(matchedOnServer.confirmeAt || 0).getTime();
    return pendingTime > serverTime;
  });

  if (remaining.length !== pending.length) {
    savePendingOfflinePresences(remaining);
  }
  return remaining;
}

export function mergePresencesWithPending(
  serverPresences: CultePresenceRecord[],
  pendingPresences: CultePresenceRecord[] = getPendingOfflinePresences()
): CultePresenceRecord[] {
  if (pendingPresences.length === 0) return serverPresences;

  const result = [...serverPresences];
  pendingPresences.forEach((pendingRec) => {
    const idx = result.findIndex((srvRec) => isSamePresenceSlot(srvRec, pendingRec));
    if (idx !== -1) {
      const pendingTime = new Date(pendingRec.confirmeAt || 0).getTime();
      const serverTime = new Date(result[idx].confirmeAt || 0).getTime();
      if (pendingTime > serverTime) {
        result[idx] = { ...pendingRec, syncStatus: 'pending_offline' };
      }
    } else {
      result.unshift({ ...pendingRec, syncStatus: 'pending_offline' });
    }
  });
  return result;
}

export interface FlushOfflinePresencesResult {
  syncedCount: number;
  syncedRecords: CultePresenceRecord[];
  createdMembers: TribeMember[];
  serverPresences?: CultePresenceRecord[];
  remainingPending: CultePresenceRecord[];
}

let inFlightFlush: Promise<FlushOfflinePresencesResult> | null = null;

export async function flushPendingOfflinePresences(): Promise<FlushOfflinePresencesResult> {
  if (inFlightFlush) return inFlightFlush;

  inFlightFlush = (async () => {
    const pending = await hydratePendingFromIDB();
    if (pending.length === 0) {
      return {
        syncedCount: 0,
        syncedRecords: [],
        createdMembers: [],
        remainingPending: [],
      };
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return {
        syncedCount: 0,
        syncedRecords: [],
        createdMembers: [],
        remainingPending: pending,
      };
    }

    try {
      const res = await fetch('/api/pastor/cultes-presences/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ presences: pending }),
      });

      if (!res.ok) {
        return {
          syncedCount: 0,
          syncedRecords: [],
          createdMembers: [],
          remainingPending: pending,
        };
      }

      const data = await res.json();
      const syncedIds: string[] = Array.isArray(data?.syncedIds) ? data.syncedIds : [];
      const syncedRecords: CultePresenceRecord[] = Array.isArray(data?.syncedRecords)
        ? data.syncedRecords
        : [];
      const createdMembers: TribeMember[] = Array.isArray(data?.createdMembers)
        ? data.createdMembers
        : [];
      const serverPresences: CultePresenceRecord[] | undefined = Array.isArray(data?.cultesPresences)
        ? data.cultesPresences
        : undefined;

      // Retirer de la file d'attente uniquement ce qui a bien été pris en compte par le serveur
      const latestPending = getPendingOfflinePresences();
      const remaining = latestPending.filter((item) => {
        if (syncedIds.includes(item.id)) return false;
        if (syncedRecords.some((sr) => isSamePresenceSlot(sr, item))) return false;
        return true;
      });
      savePendingOfflinePresences(remaining);

      const syncedCount = syncedRecords.length || pending.length - remaining.length;

      if (syncedCount > 0 && typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('vases:presences-synced', {
            detail: { syncedCount, syncedRecords },
          })
        );
      }

      return {
        syncedCount,
        syncedRecords,
        createdMembers,
        serverPresences,
        remainingPending: remaining,
      };
    } catch {
      return {
        syncedCount: 0,
        syncedRecords: [],
        createdMembers: [],
        remainingPending: getPendingOfflinePresences(),
      };
    }
  })().finally(() => {
    inFlightFlush = null;
  });

  return inFlightFlush;
}
