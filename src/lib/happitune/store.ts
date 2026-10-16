/**
 * Archivio locale dei dati (dispositivo dell'utente).
 * Nessun accesso di rete: tutto vive in localStorage, così l'app funziona offline.
 */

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

export const STORAGE_KEY = "moodtask.local.v1";

export function emptyDb(): LocalDb {
  return { activities: [], dayActivities: [], moodEntries: [], dayNotes: [] };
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

function normalize(input: Partial<LocalDb> | null | undefined): LocalDb {
  const base = emptyDb();
  if (!input) return base;
  return {
    activities: Array.isArray(input.activities) ? input.activities : [],
    dayActivities: Array.isArray(input.dayActivities) ? input.dayActivities : [],
    moodEntries: Array.isArray(input.moodEntries) ? input.moodEntries : [],
    dayNotes: Array.isArray(input.dayNotes) ? input.dayNotes : [],
  };
}

export function readDb(): LocalDb {
  if (readOnlySnapshot) return readOnlySnapshot;
  if (cache) return cache;
  if (typeof window === "undefined") return emptyDb();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    cache = normalize(raw ? (JSON.parse(raw) as Partial<LocalDb>) : null);
  } catch {
    cache = emptyDb();
  }
  return cache;
}

export function writeDb(next: LocalDb) {
  if (readOnlySnapshot) throw new Error("Sessione di sola lettura: modifiche non consentite.");
  cache = next;
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // memoria piena o storage non disponibile: i dati restano almeno in memoria
  }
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

export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `id-${Math.random().toString(36).slice(2)}-${Date.now()}`;
}
