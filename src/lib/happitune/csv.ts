import { dayKey, legacyLevelToPercent, moodAverage, moodEmoji } from "./mood";
import type { Activity } from "./data";

import { collectionIsEmpty, parseCollection, type CollectionState } from "@/features/pokemon/collection";

export const CSV_METADATA_MARKER = "--- Metadata ---";
export const CSV_PKMN_MARKER = "--- Pokemon Collection ---";

export type CsvRow = {
  day: string;
  activities: Map<string, { done: boolean; note: string }>;
  moodAverage: number | null;
  moodValues: number[];
  moodNote: string;
};

export type CsvMetadata = {
  activities: { name: string; emoji: string; color: string; position: number }[];
  sortMode?: string;
  sortDirection?: string;
};

/** Estrae l'emoji iniziale dall'intestazione di colonna ("📖 lettura" -> 📖 + "lettura"). */
function splitEmojiName(raw: string): { emoji: string; name: string } {
  const trimmed = raw.trim();
  const match = trimmed.match(/^(\p{Extended_Pictographic}(?:\uFE0F)?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F)?)*)\s*(.*)$/u);
  if (match && match[2]) return { emoji: match[1]!, name: match[2]!.trim() };
  return { emoji: "", name: trimmed };
}

export type CsvParseResult = {
  rows: CsvRow[];
  metadata: CsvMetadata;
  errors: string[];
  /** Presente solo se il backup contiene la sezione della collezione Pokémon. */
  pokemonCollection?: CollectionState;
};

export type CsvPreview = {
  days: number;
  activities: number;
  moodEntries: number;
  newActivities: number;
  errors: string[];
  pokemonCaptured?: number;
  ballsCount?: number;
  badgesCount?: number;
};

function escapeCsv(value: string): string {
  if (value.includes(",") || value.includes('"') || value.includes("\n") || value.includes("\r")) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Parser CSV conforme a RFC 4180: gestisce campi tra virgolette che contengono
 * virgole, virgolette raddoppiate e ritorni a capo (\n o \r\n).
 */
export function parseCsvRecords(text: string): string[][] {
  const records: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const input = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (inQuotes) {
      if (char === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += char;
      continue;
    }
    if (char === '"') inQuotes = true;
    else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && input[i + 1] === "\n") i++;
      row.push(field);
      records.push(row);
      row = [];
      field = "";
    } else field += char;
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    records.push(row);
  }
  return records;
}

export function parseCsvLine(line: string): string[] {
  const values: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const next = line[i + 1];
    if (char === '"') {
      if (inQuotes && next === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      values.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  values.push(current);
  return values;
}

function normalizeHeader(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

function parseBoolean(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return normalized === "sì" || normalized === "si" || normalized === "s" || normalized === "yes" || normalized === "y" || normalized === "true" || normalized === "1";
}

export function buildCsv(
  activities: Activity[],
  rows: {
    day: string;
    doneById: Map<string, boolean>;
    noteById: Map<string, string>;
    moods: number[];
    moodNote?: string;
  }[],
  sort?: { mode: string; direction: string },
): string {
  const headerCells = ["Data"];
  for (const activity of activities) {
    headerCells.push(`${activity.emoji} ${activity.name} — valore`);
    headerCells.push(`${activity.emoji} ${activity.name} — note`);
  }
  headerCells.push("umore — valore medio");
  headerCells.push("💗 umore — valori");
  headerCells.push("💗 umore — note");
  const lines: string[] = [headerCells.map(escapeCsv).join(",")];

  for (const row of rows) {
    const cells = [row.day];
    for (const activity of activities) {
      const done = row.doneById.get(activity.id) ?? false;
      cells.push(done ? "Sì" : "No");
      cells.push(row.noteById.get(activity.id) ?? "");
    }
    const average = moodAverage(row.moods);
    cells.push(average !== null ? `${moodEmoji(average)} ${average}%` : "");
    cells.push(row.moods.join(";"));
    cells.push(row.moodNote ?? "");
    lines.push(cells.map(escapeCsv).join(","));
  }

  lines.push("");
  lines.push(CSV_METADATA_MARKER);
  lines.push(["Nome", "Emoji", "Colore", "Ordine"].map(escapeCsv).join(","));
  for (const activity of activities) {
    lines.push(
      [activity.name, activity.emoji, activity.color, String(activity.position)]
        .map(escapeCsv)
        .join(","),
    );
  }

  // L'ordine manuale (colonna "Ordine") resta prioritario: qui salviamo solo la
  // modalità di visualizzazione scelta per ultima.
  if (sort) {
    lines.push("");
    lines.push(["Ordine visualizzazione", sort.mode, sort.direction].map(escapeCsv).join(","));
  }

  return lines.join("\n");
}

export function parseCsv(text: string): CsvParseResult {
  const result: CsvParseResult = { rows: [], metadata: { activities: [] }, errors: [] };
  const allLines = parseCsvRecords(text).filter((cells) => cells.some((c) => c.trim() !== ""));
  // La sezione Pokémon sta sempre in coda: va tolta prima di leggere giorni e metadati.
  const pkmnIndex = allLines.findIndex((cells) => (cells[0] ?? "").trim() === CSV_PKMN_MARKER);
  const lines = pkmnIndex >= 0 ? allLines.slice(0, pkmnIndex) : allLines;
  if (pkmnIndex >= 0) {
    const payload = allLines.slice(pkmnIndex + 1).find((cells) => (cells[0] ?? "").trim().startsWith("{"))?.[0];
    let valid = false;
    try {
      const value: unknown = payload ? JSON.parse(payload) : null;
      valid = Boolean(value) && typeof value === "object" && !Array.isArray(value);
    } catch {
      valid = false;
    }
    if (valid) result.pokemonCollection = parseCollection(payload ?? null);
    else result.errors.push("Collezione Pokémon non leggibile: verrà ignorata.");
  }
  if (lines.length === 0) {
    result.errors.push("Il file CSV è vuoto.");
    return result;
  }

  const metadataIndex = lines.findIndex((cells) => (cells[0] ?? "").trim() === CSV_METADATA_MARKER);
  const dataLines = metadataIndex >= 0 ? lines.slice(0, metadataIndex) : lines;
  const metadataLines = metadataIndex >= 0 ? lines.slice(metadataIndex + 1) : [];

  if (dataLines.length === 0) {
    result.errors.push("Nessuna riga di dati trovata.");
    return result;
  }

  const header = dataLines[0]!;
  const activityColumns: { name: string; emoji: string; valueIndex: number; noteIndex: number }[] = [];
  let moodAverageIndex = -1;
  let moodValuesIndex = -1;
  let moodNoteIndex = -1;
  const dayIndex = 0;

  for (let i = 1; i < header.length; i++) {
    const raw = header[i]!;
    const norm = normalizeHeader(raw);
    if (/umore\s*—\s*valore medio$/.test(norm)) {
      moodAverageIndex = i;
      continue;
    }
    if (/umore\s*—\s*valori$/.test(norm)) {
      moodValuesIndex = i;
      continue;
    }
    if (/umore\s*—\s*note$/.test(norm)) {
      moodNoteIndex = i;
      continue;
    }

    const columnMatch = raw.trim().match(/^(?:attività:\s*)?(.+?)\s*—\s*(valore|note)\s*$/i);
    if (!columnMatch) continue;
    const { emoji, name } = splitEmojiName(columnMatch[1]!);
    if (!name) continue;
    const kind = columnMatch[2]!.toLowerCase();
    const existing = activityColumns.find((col) => col.name === name);
    const target = existing ?? { name, emoji, valueIndex: -1, noteIndex: -1 };
    if (!existing) activityColumns.push(target);
    if (emoji && !target.emoji) target.emoji = emoji;
    if (kind === "valore") target.valueIndex = i;
    else target.noteIndex = i;
  }

  // Le emoji presenti nelle intestazioni diventano metadati delle attività.
  activityColumns.forEach((col, index) => {
    if (col.emoji) {
      result.metadata.activities.push({
        name: col.name,
        emoji: col.emoji,
        color: "",
        position: index,
      });
    }
  });

  if (activityColumns.length === 0 && moodValuesIndex === -1) {
    result.errors.push("Nessuna colonna di attività o umore riconosciuta.");
  }

  for (let rowIndex = 1; rowIndex < dataLines.length; rowIndex++) {
    const cells = dataLines[rowIndex]!;
    const day = cells[dayIndex]?.trim() ?? "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
      result.errors.push(`Riga ${rowIndex + 1}: data non valida "${day}".`);
      continue;
    }
    const activities = new Map<string, { done: boolean; note: string }>();
    for (const col of activityColumns) {
      const name = col.name;
      const done = col.valueIndex >= 0 ? parseBoolean(cells[col.valueIndex] ?? "") : false;
      const note = col.noteIndex >= 0 ? (cells[col.noteIndex] ?? "").trim() : "";
      activities.set(name, { done, note });
    }
    const averageCell = moodAverageIndex >= 0 ? (cells[moodAverageIndex] ?? "") : "";
    // Vecchi backup: la media è scritta come "X/7" e i valori sono livelli 1–7.
    const legacy = /\/\s*7/.test(averageCell);
    const moodValues =
      moodValuesIndex >= 0
        ? (cells[moodValuesIndex] ?? "")
            .split(";")
            .filter((v) => v.trim() !== "")
            .map((v) => Number(v.trim().replace("%", "").replace(",", ".")))
            .filter((v) => (legacy ? v >= 1 && v <= 7 : v >= 0 && v <= 100))
            .map((v) => (legacy ? legacyLevelToPercent(v) : Math.round(v)))
        : [];
    const moodAverageValue = averageCell ? parseMoodAverage(averageCell) : null;
    const moodNote = moodNoteIndex >= 0 ? (cells[moodNoteIndex] ?? "").trim() : "";
    result.rows.push({
      day,
      activities,
      moodAverage: moodAverageValue ?? moodAverage(moodValues),
      moodValues,
      moodNote,
    });
  }

  if (metadataLines.length > 0) {
    const metaHeader = metadataLines[0]!;
    const nameIndex = metaHeader.findIndex((h) => normalizeHeader(h) === "nome");
    const emojiIndex = metaHeader.findIndex((h) => normalizeHeader(h) === "emoji");
    const colorIndex = metaHeader.findIndex((h) => normalizeHeader(h) === "colore");
    const orderIndex = metaHeader.findIndex((h) => normalizeHeader(h) === "ordine");
    for (let i = 1; i < metadataLines.length; i++) {
      const cells = metadataLines[i]!;
      if (normalizeHeader(cells[0] ?? "") === "ordine visualizzazione") {
        result.metadata.sortMode = cells[1]?.trim() ?? "";
        result.metadata.sortDirection = cells[2]?.trim() ?? "";
        continue;
      }
      const name = nameIndex >= 0 ? cells[nameIndex]?.trim() : "";
      const emoji = emojiIndex >= 0 ? cells[emojiIndex]?.trim() : "";
      const color = colorIndex >= 0 ? cells[colorIndex]?.trim() : "";
      const position = orderIndex >= 0 ? Number(cells[orderIndex]) : i - 1;
      if (!name) continue;
      const existing = result.metadata.activities.find((a) => a.name === name);
      if (existing) {
        if (emoji) existing.emoji = emoji;
        if (color) existing.color = color;
        if (!Number.isNaN(position)) existing.position = position;
        continue;
      }
      result.metadata.activities.push({
        name,
        emoji: emoji || "⭐",
        color: color || "",
        position: Number.isNaN(position) ? i - 1 : position,
      });
    }
  }

  return result;
}

/** Media in percentuale: accetta "68%" e i vecchi "5.5/7" (convertiti). */
function parseMoodAverage(value: string): number | null {
  const legacy = value.match(/(\d+(?:[.,]\d+)?)\s*\/\s*7/);
  if (legacy) return legacyLevelToPercent(Number((legacy[1] ?? "").replace(",", ".")));
  const pct = value.match(/(\d+(?:[.,]\d+)?)\s*%/);
  const num = Number((pct ? (pct[1] ?? "") : value.trim()).replace(",", "."));
  if (value.trim() !== "" && !Number.isNaN(num) && num >= 0 && num <= 100) return Math.round(num);
  return null;
}

export function previewImport(
  parsed: CsvParseResult,
  existingActivities: Activity[],
): CsvPreview {
  const existingNames = new Set(existingActivities.map((a) => a.name));
  const metadataNames = new Set(parsed.metadata.activities.map((a) => a.name));
  const dataNames = new Set<string>();
  for (const row of parsed.rows) {
    for (const name of row.activities.keys()) dataNames.add(name);
  }
  const allNames = new Set([...metadataNames, ...dataNames]);
  const newActivities = [...allNames].filter((name) => !existingNames.has(name)).length;

  const collection = parsed.pokemonCollection;
  return {
    days: parsed.rows.length,
    activities: allNames.size,
    moodEntries: parsed.rows.reduce((sum, row) => sum + row.moodValues.length, 0),
    newActivities,
    errors: parsed.errors,
    ...(collection
      ? {
          pokemonCaptured: Object.keys(collection.pokemon).length,
          ballsCount: Object.values(collection.balls).reduce((sum, n) => sum + n, 0),
          badgesCount: Object.keys(collection.unlockedBadges).length,
        }
      : {}),
  };
}

export function downloadCsv(content: string, filename: string) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function buildCsvFromExport(
  activities: Activity[],
  dayActivities: { day: string; activity_id: string; done: boolean; note: string }[],
  moodEntries: { day: string; level: number }[],
  dayNotes: { day: string; mood_note: string }[] = [],
  sort?: { mode: string; direction: string },
  pokemonCollection?: CollectionState | null,
): string {
  const allDays = new Set<string>([
    ...dayActivities.map((d) => d.day),
    ...moodEntries.map((m) => m.day),
    ...dayNotes.filter((n) => n.mood_note.trim() !== "").map((n) => n.day),
  ]);
  const sortedDays = [...allDays].sort();
  const activityById = new Map(activities.map((a) => [a.id, a]));
  const noteByDay = new Map(dayNotes.map((n) => [n.day, n.mood_note]));
  const rows = sortedDays.map((day) => {
    const doneById = new Map<string, boolean>();
    const noteById = new Map<string, string>();
    for (const da of dayActivities) {
      if (da.day !== day) continue;
      const activity = activityById.get(da.activity_id);
      if (!activity) continue;
      doneById.set(activity.id, da.done);
      noteById.set(activity.id, da.note);
    }
    const moods = moodEntries.filter((m) => m.day === day).map((m) => m.level);
    return { day, doneById, noteById, moods, moodNote: noteByDay.get(day) ?? "" };
  });
  const csv = buildCsv(activities, rows, sort);
  if (!pokemonCollection || collectionIsEmpty(pokemonCollection)) return csv;
  return [csv, "", CSV_PKMN_MARKER, "payload", escapeCsv(JSON.stringify(pokemonCollection))].join("\n");
}

export function todayKey(): string {
  return dayKey(new Date());
}
