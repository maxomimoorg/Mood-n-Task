/**
 * Applicazione di un backup CSV ai dati locali (funzione pura, senza React).
 *
 * - "replace": i dati attuali (attività, giorni, umore, note) vengono sostituiti dal file.
 * - "merge":   i dati attuali restano; per ogni giorno presente nel file, i valori del
 *              file aggiornano attività/note e sostituiscono le misurazioni dell'umore
 *              di quel giorno (così un doppio import non duplica i valori).
 */
import type { CsvParseResult } from "./csv";
import { emptyDb, newId, type Activity, type LocalDb } from "./store";

import { mergeCollectionStates, type CollectionState } from "@/features/pokemon/collection";

export type ImportMode = "replace" | "merge";

/** Collezione Pokémon dopo l'import; `null` = backup senza sezione Pokémon, non toccare nulla. */
export function applyCollectionImport(
  current: CollectionState,
  parsed: CsvParseResult,
  mode: ImportMode,
): CollectionState | null {
  const imported = parsed.pokemonCollection;
  if (!imported) return null;
  return mode === "replace" ? imported : mergeCollectionStates(current, imported);
}

export function applyCsvImport(
  current: LocalDb,
  parsed: CsvParseResult,
  mode: ImportMode,
  options: { palette: readonly string[]; maxMoodsPerDay: number; makeId?: () => string },
): LocalDb {
  const makeId = options.makeId ?? newId;
  const base = mode === "replace" ? emptyDb() : current;
  const activities: Activity[] = [...base.activities];
  const nameToId = new Map(activities.map((a) => [a.name, a.id]));
  const metadata = new Map(parsed.metadata.activities.map((a) => [a.name, a]));

  // Attività mancanti: create con emoji/colore dai metadati, altrimenti dalla tavolozza.
  const missing: string[] = [];
  for (const row of parsed.rows) {
    for (const name of row.activities.keys()) {
      if (!nameToId.has(name) && !missing.includes(name)) missing.push(name);
    }
  }
  missing.forEach((name, index) => {
    const meta = metadata.get(name);
    const activity: Activity = {
      id: makeId(),
      name,
      emoji: meta?.emoji || "⭐",
      color: meta?.color || options.palette[(activities.length + index) % options.palette.length]!,
      position: activities.length,
    };
    activities.push(activity);
    nameToId.set(name, activity.id);
  });

  const importedDays = new Set(parsed.rows.map((row) => row.day));

  // Righe giornaliere delle attività: aggiorna se esiste (giorno+attività), altrimenti crea.
  const dayActivities = [...base.dayActivities];
  const indexByKey = new Map(dayActivities.map((row, i) => [`${row.day}|${row.activity_id}`, i]));
  for (const row of parsed.rows) {
    for (const [name, { done, note }] of row.activities) {
      const activityId = nameToId.get(name);
      if (!activityId) continue;
      const key = `${row.day}|${activityId}`;
      const existing = indexByKey.get(key);
      if (existing !== undefined) {
        dayActivities[existing] = { ...dayActivities[existing]!, done, note };
      } else {
        indexByKey.set(key, dayActivities.length);
        dayActivities.push({ id: makeId(), day: row.day, activity_id: activityId, done, note });
      }
    }
  }

  // Umore: le misurazioni dei giorni importati vengono sostituite da quelle del file.
  const moodEntries = base.moodEntries.filter((entry) => !importedDays.has(entry.day));
  for (const row of parsed.rows) {
    for (const level of row.moodValues.slice(0, options.maxMoodsPerDay)) {
      moodEntries.push({ id: makeId(), day: row.day, level });
    }
  }

  // Note dell'umore: il file vince solo se contiene una nota per quel giorno.
  const notes = new Map(base.dayNotes.map((row) => [row.day, row.mood_note]));
  for (const row of parsed.rows) {
    if (row.moodNote.trim() || mode === "replace") notes.set(row.day, row.moodNote);
  }
  const dayNotes = [...notes.entries()]
    .filter(([, note]) => note.trim() !== "")
    .map(([day, mood_note]) => ({ day, mood_note }));

  return { activities, dayActivities, moodEntries, dayNotes };
}
