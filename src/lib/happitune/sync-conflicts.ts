/**
 * Gestione dei conflitti di sincronizzazione (logica pura, senza React).
 *
 * Un conflitto c'è quando la stessa riga è stata modificata su questo dispositivo
 * (è nella coda delle modifiche in attesa) e, nel frattempo, anche su un altro
 * dispositivo (l'orario remoto è diverso da quello di partenza della modifica locale).
 *
 * Regole, per non perdere nulla:
 * - testi (note): si uniscono le due versioni;
 * - modifica contro cancellazione: vince la modifica (la riga resta);
 * - altri campi: vince la più recente, ma la versione scartata è archiviata.
 */
import type { LocalDb } from "./store";
import { rowKey, type SyncMeta, type SyncState } from "./sync-merge";

export type QueueEntry = { t: number; base: number };
export type SyncQueue = Record<string, QueueEntry>;
export type ConflictRecord = { key: string; at: number; kept: unknown; discarded: unknown };

type TableName = keyof LocalDb;
const TABLES: TableName[] = ["activities", "dayActivities", "moodEntries", "dayNotes"];
const TEXT_FIELD: Partial<Record<TableName, string>> = { dayNotes: "mood_note", dayActivities: "note" };
const PREFIX: Record<TableName, string> = { activities: "a:", dayActivities: "da:", moodEntries: "m:", dayNotes: "n:" };
export const MERGE_SEPARATOR = "\n\n— altro dispositivo —\n";

/** Unisce due testi senza perdere nessuna delle due versioni. */
export function mergeText(mine: string, theirs: string): string {
  const a = mine.trim();
  const b = theirs.trim();
  if (!a) return theirs;
  if (!b) return mine;
  if (a.includes(b)) return mine;
  if (b.includes(a)) return theirs;
  return `${mine}${MERGE_SEPARATOR}${theirs}`;
}

const stable = (v: unknown) => JSON.stringify(v ?? null);

/**
 * Prepara lo stato locale prima dell'unione: per ogni conflitto calcola la
 * versione risolta e le assegna un orario più recente di entrambe, così vince
 * in `mergeSync` e viene caricata sugli altri dispositivi.
 */
export function resolveConflicts(
  local: SyncState,
  remote: SyncState,
  queue: SyncQueue,
  now: number,
): { local: SyncState; conflicts: ConflictRecord[] } {
  const db: LocalDb = {
    activities: [...local.db.activities],
    dayActivities: [...local.db.dayActivities],
    moodEntries: [...local.db.moodEntries],
    dayNotes: [...local.db.dayNotes],
  };
  const meta: SyncMeta = { ...local.meta };
  const conflicts: ConflictRecord[] = [];

  for (const table of TABLES) {
    const localRows = new Map<string, Record<string, unknown>>();
    for (const r of db[table] as unknown as Record<string, unknown>[]) localRows.set(rowKey(table, r), r);
    const remoteRows = new Map<string, Record<string, unknown>>();
    for (const r of remote.db[table] as unknown as Record<string, unknown>[]) remoteRows.set(rowKey(table, r), r);

    for (const [key, q] of Object.entries(queue)) {
      if (!key.startsWith(PREFIX[table])) continue;
      const lm = local.meta[key];
      const rm = remote.meta[key];
      if (!lm || !rm || rm.t === q.base || rm.t === lm.t) continue; // nessuna modifica remota concorrente
      const mine = lm.d ? undefined : localRows.get(key);
      const theirs = rm.d ? undefined : remoteRows.get(key);
      if (stable(mine) === stable(theirs)) continue;

      let resolved: Record<string, unknown> | undefined;
      let discarded: unknown = null;
      const field = TEXT_FIELD[table];
      if (mine && theirs) {
        resolved = lm.t >= rm.t ? { ...theirs, ...mine } : { ...mine, ...theirs };
        if (field) resolved[field] = mergeText(String(mine[field] ?? ""), String(theirs[field] ?? ""));
        const loser = lm.t >= rm.t ? theirs : mine;
        const { [field ?? "_"]: _omit, ...restResolved } = resolved;
        const { [field ?? "_"]: _omit2, ...restLoser } = loser;
        if (stable(restResolved) !== stable(restLoser)) discarded = loser;
      } else {
        resolved = mine ?? theirs; // modifica contro cancellazione: la riga resta
      }
      if (!resolved) continue;

      const list = db[table] as unknown as Record<string, unknown>[];
      const idx = list.findIndex((r) => rowKey(table, r) === key);
      if (idx >= 0) list[idx] = resolved;
      else list.push(resolved);
      meta[key] = { t: Math.max(lm.t, rm.t, now) + 1 };
      if (discarded) conflicts.push({ key, at: now, kept: resolved, discarded });
    }
  }
  return { local: { db, meta }, conflicts };
}
