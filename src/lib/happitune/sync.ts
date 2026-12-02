/**
 * Orchestrazione della sincronizzazione: legge la copia cifrata dal server,
 * la unisce ai dati locali e, se serve, carica il risultato (solo browser).
 */
import { canonical, mergeSync, type SyncState } from "./sync-merge";
import { decryptJson, deriveSyncKeys, encryptJson, normalizeSyncCode, type SyncKeys } from "./sync-crypto";
import { resolveConflicts } from "./sync-conflicts";
import {
  ackSyncQueue,
  applySyncedState,
  archiveConflicts,
  flushWrites,
  initDb,
  isStorageWritable,
  isReadOnly,
  normalize,
  readDb,
  readSyncMeta,
  readSyncQueue,
} from "./store";

const KEY = "moodtask.sync.v1";

export type SyncConfig = { code: string; lastSyncAt: string | null };
export type SyncStatus =
  | { kind: "off" }
  | { kind: "idle"; lastSyncAt: string | null }
  | { kind: "syncing" }
  | { kind: "offline"; lastSyncAt: string | null }
  | { kind: "error"; message: string; lastSyncAt: string | null };

export function loadSyncConfig(): SyncConfig | null {
  if (typeof window === "undefined") return null;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as SyncConfig | null;
    return parsed && normalizeSyncCode(parsed.code) ? parsed : null;
  } catch {
    return null;
  }
}

function saveSyncConfig(config: SyncConfig | null) {
  if (config) window.localStorage.setItem(KEY, JSON.stringify(config));
  else window.localStorage.removeItem(KEY);
  keysCache = null;
}

let status: SyncStatus = { kind: "off" };
const statusListeners = new Set<(s: SyncStatus) => void>();
function setStatus(next: SyncStatus) {
  status = next;
  statusListeners.forEach((l) => l(next));
}
export function getSyncStatus(): SyncStatus {
  if (status.kind === "off" && loadSyncConfig()) return { kind: "idle", lastSyncAt: loadSyncConfig()!.lastSyncAt };
  return status;
}
export function subscribeSyncStatus(listener: (s: SyncStatus) => void) {
  statusListeners.add(listener);
  return () => statusListeners.delete(listener);
}

let keysCache: { code: string; keys: Promise<SyncKeys> } | null = null;
function keysFor(code: string) {
  if (!keysCache || keysCache.code !== code) keysCache = { code, keys: deriveSyncKeys(code) };
  return keysCache.keys;
}

class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function api<T>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch("/api/sync", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
    credentials: "same-origin",
  });
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !data) throw new HttpError(res.status, data?.error ?? "Servizio di sincronizzazione non disponibile");
  return data;
}

type Remote = { status: "empty"; version: 0 } | { status: "ok"; version: number; data: string };

let running: Promise<boolean> | null = null;

/** Sincronizza ora. Restituisce true se i dati locali sono cambiati. */
export function syncNow(): Promise<boolean> {
  running ??= runSync().finally(() => {
    running = null;
  });
  return running;
}

async function runSync(): Promise<boolean> {
  const config = loadSyncConfig();
  if (!config || isReadOnly()) {
    setStatus({ kind: "off" });
    return false;
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    setStatus({ kind: "offline", lastSyncAt: config.lastSyncAt });
    return false;
  }
  setStatus({ kind: "syncing" });
  try {
    await initDb();
    // Archivio illeggibile: sincronizzare caricherebbe uno stato vuoto sopra quello remoto.
    if (!isStorageWritable()) {
      setStatus({ kind: "off" });
      return false;
    }
    const { syncId, authKey, key } = await keysFor(config.code);
    let localChanged = false;
    for (let attempt = 0; attempt < 4; attempt++) {
      const sentQueue = { ...readSyncQueue() };
      let local: SyncState = { db: readDb(), meta: readSyncMeta() };
      const remote = await api<Remote>({ action: "get", id: syncId, auth: authKey });
      let remoteState: SyncState | null = null;
      if (remote.status === "ok") {
        const parsed = await decryptJson<SyncState>(key, remote.data);
        remoteState = { db: normalize(parsed.db), meta: parsed.meta ?? {} };
      }
      if (remoteState) {
        const resolved = resolveConflicts(local, remoteState, sentQueue, Date.now());
        if (resolved.conflicts.length) archiveConflicts(resolved.conflicts);
        if (canonical(resolved.local) !== canonical(local)) {
          applySyncedState(resolved.local.db, resolved.local.meta);
          localChanged = true;
        }
        local = resolved.local;
      }
      const merged = remoteState ? mergeSync(local, remoteState) : local;
      const mergedKey = canonical(merged);
      if (mergedKey !== canonical(local)) {
        applySyncedState(merged.db, merged.meta);
        localChanged = true;
        await flushWrites();
      }
      if (remoteState && mergedKey === canonical(remoteState)) {
        ackSyncQueue(sentQueue);
        break;
      }
      try {
        await api({ action: "put", id: syncId, auth: authKey, version: remote.version, data: await encryptJson(key, merged) });
        ackSyncQueue(sentQueue);
        break;
      } catch (error) {
        if (error instanceof HttpError && error.status === 409) continue; // un altro dispositivo ha scritto: riprova
        throw error;
      }
    }
    const lastSyncAt = new Date().toISOString();
    saveSyncConfig({ ...config, lastSyncAt });
    setStatus({ kind: "idle", lastSyncAt });
    return localChanged;
  } catch (error) {
    const message =
      error instanceof HttpError
        ? error.message
        : error instanceof DOMException || (error as Error)?.name === "OperationError"
          ? "Codice non corrispondente ai dati sul server"
          : "Connessione non riuscita";
    setStatus({ kind: "error", message, lastSyncAt: config.lastSyncAt });
    return false;
  }
}

/** Attiva la sincronizzazione con un codice (nuovo o di un altro dispositivo). */
export async function enableSync(code: string): Promise<boolean> {
  const normalized = normalizeSyncCode(code);
  if (!normalized) throw new Error("Codice non valido");
  saveSyncConfig({ code: normalized, lastSyncAt: null });
  return syncNow();
}

/** Smette di sincronizzare su questo dispositivo (i dati locali restano). */
export function disableSync() {
  saveSyncConfig(null);
  setStatus({ kind: "off" });
}

/** Cancella la copia cifrata dal server e disattiva la sincronizzazione. */
export async function deleteRemoteCopy() {
  const config = loadSyncConfig();
  if (!config) return;
  const { syncId, authKey } = await keysFor(config.code);
  await api({ action: "delete", id: syncId, auth: authKey });
  disableSync();
}

export function syncLink(code: string): string {
  return `${window.location.origin}/oggi#sync=${code}`;
}
