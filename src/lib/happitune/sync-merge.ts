/**
 * Unione dei dati tra dispositivi (logica pura, senza React).
 *
 * Ogni elemento ha una chiave stabile e un orario di ultima modifica (`meta`).
 * Regola: per ogni chiave vince la modifica più recente; le cancellazioni sono
 * ricordate ("tombstone") così un elemento eliminato non ritorna dall'altro dispositivo.
 */
import type { LocalDb } from "./store";

export type MetaEntry = { t: number; d?: 1 };
export type SyncMeta = Record<string, MetaEntry>;
export type SyncState = { db: LocalDb; meta: SyncMeta };

type TableName = keyof LocalDb;
const TABLES: TableName[] = ["activities", "dayActivities", "moodEntries", "dayNotes"];
const PREFIX: Record<TableName, string> = {
  activities: "a:",
  dayActivities: "da:",
  moodEntries: "m:",
  dayNotes: "n:",
};

/** Chiave stabile di una riga. La spunta di un giorno è identificata da giorno + attività. */
export function rowKey(table: TableName, row: Record<string, unknown>): string {
  switch (table) {
    case "dayActivities":
      return `${PREFIX[table]}${row['day'] as string}|${row['activity_id'] as string}`;
    case "dayNotes":
      return `${PREFIX[table]}${row['day'] as string}`;
    default:
      return `${PREFIX[table]}${row['id'] as string}`;
  }
}

function indexTable(db: LocalDb, table: TableName): Map<string, unknown> {
  const map = new Map<string, unknown>();
  for (const row of db[table] as unknown as Record<string, unknown>[]) {
    map.set(rowKey(table, row), row);
  }
  return map;
}

/**
 * Registra l'orario di modifica per le righe nuove/cambiate e un tombstone per
 * quelle rimosse. Restituisce solo le voci di meta cambiate.
 */
export function stampChanges(prev: LocalDb, next: LocalDb, now: number): SyncMeta {
  const changed: SyncMeta = {};
  for (const table of TABLES) {
    const before = indexTable(prev, table);
    const after = indexTable(next, table);
    for (const [key, row] of after) {
      if (before.get(key) !== row) changed[key] = { t: now };
    }
    for (const key of before.keys()) {
      if (!after.has(key)) changed[key] = { t: now, d: 1 };
    }
  }
  return changed;
}

const stable = (value: unknown) => JSON.stringify(value ?? null);

/** Unisce due stati: deterministico, idempotente e commutativo. */
export function mergeSync(a: SyncState, b: SyncState): SyncState {
  const db: LocalDb = { activities: [], dayActivities: [], moodEntries: [], dayNotes: [] };
  const meta: SyncMeta = {};
  for (const table of TABLES) {
    const rowsA = indexTable(a.db, table);
    const rowsB = indexTable(b.db, table);
    const keys = new Set<string>();
    for (const k of rowsA.keys()) keys.add(k);
    for (const k of rowsB.keys()) keys.add(k);
    for (const k of Object.keys(a.meta)) if (k.startsWith(PREFIX[table])) keys.add(k);
    for (const k of Object.keys(b.meta)) if (k.startsWith(PREFIX[table])) keys.add(k);
    const out: unknown[] = [];
    for (const key of [...keys].sort()) {
      const ma = a.meta[key] ?? { t: 0 };
      const mb = b.meta[key] ?? { t: 0 };
      const ra = ma.d ? undefined : rowsA.get(key);
      const rb = mb.d ? undefined : rowsB.get(key);
      let useA: boolean;
      if (ma.t !== mb.t) useA = ma.t > mb.t;
      else if (ra === undefined && rb === undefined) useA = true;
      else if (ra === undefined || rb === undefined) {
        // stesso orario: una cancellazione esplicita vince, altrimenti si conserva la riga
        if (ma.d || mb.d) useA = !!ma.d;
        else useA = ra !== undefined;
      } else useA = stable(ra) >= stable(rb);
      const winnerRow = useA ? ra : rb;
      const winnerMeta = useA ? ma : mb;
      if (winnerMeta.t > 0 || winnerMeta.d) meta[key] = winnerMeta.d ? { t: winnerMeta.t, d: 1 } : { t: winnerMeta.t };
      if (winnerRow !== undefined) out.push(winnerRow);
    }
    (db[table] as unknown[]) = out;
  }
  return { db, meta };
}

/** Rappresentazione canonica per capire se due stati sono uguali. */
export function canonical(state: SyncState): string {
  const parts: string[] = [];
  for (const table of TABLES) {
    const rows = indexTable(state.db, table);
    for (const key of [...rows.keys()].sort()) parts.push(`${key}=${stable(rows.get(key))}`);
  }
  for (const key of Object.keys(state.meta).sort()) parts.push(`#${key}=${stable(state.meta[key])}`);
  return parts.join("\n");
}
