/**
 * Archivio locale dei dati (dispositivo dell'utente), su IndexedDB tramite Dexie.
 *
 * - All'avvio `initDb()` carica tutto in una cache in memoria: le letture restano
 *   istantanee e sincrone.
 * - Ogni modifica aggiorna la cache e salva su IndexedDB solo le righe cambiate,
 *   in una transazione (niente file JSON corrotti, niente limite dei 5 MB).
 * - Al primo avvio i vecchi dati in localStorage vengono migrati automaticamente.
 */
import Dexie, { type Table } from "dexie";
import { stampChanges, type MetaEntry, type SyncMeta } from "./sync-merge";
import type { ConflictRecord, QueueEntry, SyncQueue } from "./sync-conflicts";
import { legacyLevelToPercent } from "./mood";

export type Activity = {
  id: string;
  name: string;
  emoji: string;
  color: string;
  position: number;
};

export type DayActivityRow = {
  id: string;
  activity_id: string;
  day: string;
  done: boolean;
  note: string;
};

export type MoodEntryRow = { id: string; day: string; level: number };

export type DayNoteRow = { day: string; mood_note: string };

export type LocalDb = {
  activities: Activity[];
  dayActivities: DayActivityRow[];
  moodEntries: MoodEntryRow[];
  dayNotes: DayNoteRow[];
};

/** Chiave del vecchio archivio localStorage (letta solo per la migrazione). */
export const STORAGE_KEY = "moodtask.local.v1";
const MIGRATED_KEY = "moodtask.local.v1.migrated";

export function emptyDb(): LocalDb {
  return { activities: [], dayActivities: [], moodEntries: [], dayNotes: [] };
}

class MoodTaskDexie extends Dexie {
  activities!: Table<Activity, string>;
  dayActivities!: Table<DayActivityRow, string>;
  moodEntries!: Table<MoodEntryRow, string>;
  dayNotes!: Table<DayNoteRow, string>;
  syncMeta!: Table<MetaEntry & { k: string }, string>;
  syncQueue!: Table<QueueEntry & { k: string }, string>;
  syncConflicts!: Table<ConflictRecord & { id?: number }, number>;

  constructor() {
    super("MoodTaskDb");
    this.version(1).stores({
      activities: "id, position",
      dayActivities: "id, [day+activity_id], day, activity_id",
      moodEntries: "id, day",
      dayNotes: "day",
    });
    // v2: orari di modifica e cancellazioni, per la sincronizzazione tra dispositivi.
    this.version(2).stores({ syncMeta: "k" });
    // v3: coda persistente delle modifiche non ancora sincronizzate + archivio conflitti.
    this.version(3).stores({ syncQueue: "k", syncConflicts: "++id, at" });
  }
}

/** Snapshot in sola lettura (sessione condivisa): se presente, sostituisce i dati locali. */
let readOnlySnapshot: LocalDb | null = null;

export function setReadOnlySnapshot(db: LocalDb | null) {
  readOnlySnapshot = db;
}

export function isReadOnly(): boolean {
  return readOnlySnapshot !== null;
}

let cache: LocalDb | null = null;
let meta: SyncMeta = {};
let queue: SyncQueue = {};
let dexie: MoodTaskDexie | null = null;
let initPromise: Promise<void> | null = null;
let writeChain: Promise<void> = Promise.resolve();
export type ChangeSource = "local" | "sync";
const listeners = new Set<(source: ChangeSource) => void>();

export function normalize(input: Partial<LocalDb> | null | undefined): LocalDb {
  if (!input) return emptyDb();
  return {
    activities: Array.isArray(input.activities) ? input.activities : [],
    dayActivities: Array.isArray(input.dayActivities) ? input.dayActivities : [],
    moodEntries: Array.isArray(input.moodEntries) ? input.moodEntries : [],
    dayNotes: Array.isArray(input.dayNotes) ? input.dayNotes : [],
  };
}

function hasIndexedDb() {
  return typeof indexedDB !== "undefined";
}

function readLegacy(): LocalDb | null {
  if (typeof window === "undefined" || !window.localStorage) return null;
  try {
    if (window.localStorage.getItem(MIGRATED_KEY)) return null;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? normalize(JSON.parse(raw) as Partial<LocalDb>) : null;
  } catch {
    return null;
  }
}

/** Flag del dispositivo: umore già convertito dalla scala 1–7 alla scala 0–100%. */
export const MOOD_SCALE_KEY = "moodtask.moodScaleVersion";

/**
 * Migrazione una tantum: i vecchi livelli 1–7 diventano percentuali con
 * round((livello - 1) / 6 × 100). Le righe convertite vengono segnate come modifiche,
 * così anche gli altri dispositivi sincronizzati ricevono la nuova scala.
 */
function migrateMoodScale() {
  if (typeof window === "undefined" || !window.localStorage || !cache) return;
  try {
    if (window.localStorage.getItem(MOOD_SCALE_KEY) === "2") return;
  } catch {
    return;
  }
  const needs = cache.moodEntries.some((row) => row.level >= 1 && row.level <= 7);
  if (needs) {
    writeDb({
      ...cache,
      moodEntries: cache.moodEntries.map((row) =>
        row.level >= 1 && row.level <= 7
          ? { ...row, level: legacyLevelToPercent(row.level) }
          : row,
      ),
    });
  }
  try {
    window.localStorage.setItem(MOOD_SCALE_KEY, "2");
  } catch {
    /* ignora */
  }
}

async function loadFromIndexedDb(): Promise<void> {
  if (!hasIndexedDb()) {
    cache = readLegacy() ?? emptyDb();
    migrateMoodScale();
    return;
  }
  dexie = new MoodTaskDexie();
  const [activities, dayActivities, moodEntries, dayNotes, metaRows, queueRows] = await Promise.all([
    dexie.activities.toArray(),
    dexie.dayActivities.toArray(),
    dexie.moodEntries.toArray(),
    dexie.dayNotes.toArray(),
    dexie.syncMeta.toArray(),
    dexie.syncQueue.toArray(),
  ]);
  queue = {};
  for (const { k, ...entry } of queueRows) queue[k] = entry;
  meta = {};
  for (const { k, ...entry } of metaRows) meta[k] = entry;
  const loaded: LocalDb = { activities, dayActivities, moodEntries, dayNotes };
  const empty = Object.values(loaded).every((rows) => rows.length === 0);
  const legacy = empty ? readLegacy() : null;
  if (legacy) {
    await persistAll(legacy);
    // Il vecchio archivio resta come copia di sicurezza, ma non viene più riletto.
    try {
      window.localStorage.setItem(MIGRATED_KEY, new Date().toISOString());
    } catch {
      /* ignora */
    }
    cache = legacy;
  } else {
    cache = loaded;
  }
  migrateMoodScale();
  // Chiede al browser di non cancellare i dati quando manca spazio.
  void navigator.storage?.persist?.().catch(() => {});
}

/** Da chiamare (e attendere) prima di leggere: idempotente. */
export function initDb(): Promise<void> {
  if (cache) return Promise.resolve();
  if (typeof window === "undefined") return Promise.resolve();
  initPromise ??= loadFromIndexedDb().catch((error) => {
    console.error("Archivio locale non disponibile", error);
    cache = emptyDb();
  });
  return initPromise;
}

export function readDb(): LocalDb {
  if (readOnlySnapshot) return readOnlySnapshot;
  return cache ?? emptyDb();
}

/** Righe da salvare/eliminare confrontando due versioni di una tabella. */
export function diffRows<T>(prev: T[], next: T[], key: (row: T) => string) {
  const prevSet = new Set(prev);
  const nextKeys = new Set(next.map(key));
  const put = next.filter((row) => !prevSet.has(row));
  const remove = prev.map(key).filter((k) => !nextKeys.has(k));
  return { put, remove };
}

async function persistAll(db: LocalDb) {
  if (!dexie) return;
  await dexie.transaction(
    "rw",
    [dexie.activities, dexie.dayActivities, dexie.moodEntries, dexie.dayNotes],
    async () => {
      await Promise.all([
        dexie!.activities.clear(),
        dexie!.dayActivities.clear(),
        dexie!.moodEntries.clear(),
        dexie!.dayNotes.clear(),
      ]);
      await dexie!.activities.bulkPut(db.activities);
      await dexie!.dayActivities.bulkPut(db.dayActivities);
      await dexie!.moodEntries.bulkPut(db.moodEntries);
      await dexie!.dayNotes.bulkPut(db.dayNotes);
    },
  );
}

async function persistDiff(prev: LocalDb, next: LocalDb) {
  if (!dexie) return;
  const d = dexie;
  const a = diffRows(prev.activities, next.activities, (r) => r.id);
  const da = diffRows(prev.dayActivities, next.dayActivities, (r) => r.id);
  const m = diffRows(prev.moodEntries, next.moodEntries, (r) => r.id);
  const n = diffRows(prev.dayNotes, next.dayNotes, (r) => r.day);
  await d.transaction("rw", [d.activities, d.dayActivities, d.moodEntries, d.dayNotes], async () => {
    if (a.remove.length) await d.activities.bulkDelete(a.remove);
    if (a.put.length) await d.activities.bulkPut(a.put);
    if (da.remove.length) await d.dayActivities.bulkDelete(da.remove);
    if (da.put.length) await d.dayActivities.bulkPut(da.put);
    if (m.remove.length) await d.moodEntries.bulkDelete(m.remove);
    if (m.put.length) await d.moodEntries.bulkPut(m.put);
    if (n.remove.length) await d.dayNotes.bulkDelete(n.remove);
    if (n.put.length) await d.dayNotes.bulkPut(n.put);
  });
}

async function persistMeta(changed: SyncMeta) {
  if (!dexie) return;
  const rows = Object.entries(changed).map(([k, entry]) => ({ k, ...entry }));
  if (rows.length) await dexie.syncMeta.bulkPut(rows);
}

async function persistQueue(changed: SyncQueue) {
  if (!dexie) return;
  const rows = Object.entries(changed).map(([k, entry]) => ({ k, ...entry }));
  if (rows.length) await dexie.syncQueue.bulkPut(rows);
}

function commit(next: LocalDb, changedMeta: SyncMeta, source: ChangeSource) {
  const prev = cache ?? emptyDb();
  const queued: SyncQueue = {};
  if (source === "local") {
    for (const [k, entry] of Object.entries(changedMeta)) {
      // `base` = orario dell'ultima versione nota prima della modifica locale
      queued[k] = { t: entry.t, base: queue[k]?.base ?? meta[k]?.t ?? 0 };
    }
    queue = { ...queue, ...queued };
  }
  cache = next;
  meta = { ...meta, ...changedMeta };
  writeChain = writeChain
    .then(() => persistDiff(prev, next))
    .then(() => persistMeta(changedMeta))
    .then(() => persistQueue(queued))
    .catch((error) => console.error("Salvataggio locale non riuscito", error));
  listeners.forEach((listener) => listener(source));
}

export function writeDb(next: LocalDb) {
  if (readOnlySnapshot) throw new Error("Sessione di sola lettura: modifiche non consentite.");
  commit(next, stampChanges(cache ?? emptyDb(), next, Date.now()), "local");
}

/** Orari di modifica correnti (per la sincronizzazione). */
export function readSyncMeta(): SyncMeta {
  return meta;
}

/** Applica dati uniti con un altro dispositivo, senza segnarli come modifiche locali. */
export function applySyncedState(next: LocalDb, nextMeta: SyncMeta) {
  if (readOnlySnapshot) return;
  const changed: SyncMeta = {};
  for (const [k, entry] of Object.entries(nextMeta)) {
    const cur = meta[k];
    if (!cur || cur.t !== entry.t || cur.d !== entry.d) changed[k] = entry;
  }
  commit(next, changed, "sync");
}

/** Modifiche locali in attesa di sincronizzazione (persistono anche dopo il riavvio). */
export function readSyncQueue(): SyncQueue {
  return queue;
}

export function pendingSyncCount(): number {
  return Object.keys(queue).length;
}

/** Toglie dalla coda le modifiche caricate (solo se non sono cambiate nel frattempo). */
export function ackSyncQueue(sent: SyncQueue) {
  const done = Object.keys(sent).filter((k) => queue[k] && queue[k]?.t === sent[k]?.t);
  if (!done.length) return;
  const nextQueue = { ...queue };
  for (const k of done) delete nextQueue[k];
  queue = nextQueue;
  writeChain = writeChain
    .then(() => dexie?.syncQueue.bulkDelete(done))
    .catch((error) => console.error("Coda di sincronizzazione non aggiornata", error));
  listeners.forEach((listener) => listener("sync"));
}

/** Conserva le versioni scartate durante un conflitto (mai perse). */
export function archiveConflicts(records: ConflictRecord[]) {
  if (!records.length) return;
  writeChain = writeChain
    .then(() => dexie?.syncConflicts.bulkAdd(records))
    .then(() => undefined)
    .catch((error) => console.error("Archivio conflitti non salvato", error));
}

export async function readConflicts(): Promise<ConflictRecord[]> {
  await initDb();
  return dexie ? dexie.syncConflicts.orderBy("at").reverse().toArray() : [];
}

/** Attende che tutte le scritture in corso siano su disco. */
export function flushWrites(): Promise<void> {
  return writeChain;
}

/** Notifica ogni modifica ai dati locali (usato ad es. per aggiornare la condivisione). */
export function subscribeDb(listener: (source: ChangeSource) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function mutateDb(updater: (db: LocalDb) => LocalDb | void): LocalDb {
  const current = readDb();
  const copy: LocalDb = {
    activities: [...current.activities],
    dayActivities: [...current.dayActivities],
    moodEntries: [...current.moodEntries],
    dayNotes: [...current.dayNotes],
  };
  const result = updater(copy) ?? copy;
  writeDb(result);
  return result;
}

/** Solo per i test: azzera lo stato in memoria. */
export function __resetStoreForTests(db: LocalDb | null = emptyDb()) {
  cache = db;
  meta = {};
  queue = {};
  dexie = null;
  initPromise = null;
  readOnlySnapshot = null;
  writeChain = Promise.resolve();
}

export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `id-${Math.random().toString(36).slice(2)}-${Date.now()}`;
}
