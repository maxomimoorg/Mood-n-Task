/** Logica pura del calendario (nessun React): facile da testare. */
import type { HistoryDay } from "./data";

export function toDayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate(),
  ).padStart(2, "0")}`;
}

/**
 * Elenco completo dei giorni, dal più recente al più vecchio registrato.
 * I giorni senza dati vengono generati vuoti; eventuali giorni futuri restano in cima.
 */
export function buildCalendarDays(history: HistoryDay[], today: string): HistoryDay[] {
  const byDay = new Map(history.map((entry) => [entry.day, entry]));
  const oldest = history.reduce<string | null>(
    (min, entry) => (min === null || entry.day < min ? entry.day : min),
    null,
  );
  const rows: HistoryDay[] = [];
  const cursor = new Date(`${today}T00:00:00`);
  const limit = new Date(`${oldest && oldest < today ? oldest : today}T00:00:00`);
  while (cursor >= limit) {
    const key = toDayKey(cursor);
    rows.push(byDay.get(key) ?? { day: key, activityIds: [], moodLevels: [], hasData: false });
    cursor.setDate(cursor.getDate() - 1);
  }
  const extra = history
    .filter((entry) => entry.day > today)
    .sort((a, b) => (a.day < b.day ? 1 : -1));
  return [...extra, ...rows];
}

/** Etichetta dell'anno visibile: "2026" oppure "2025/2026" quando lo schermo ne mostra due. */
export function yearLabel(years: number[]): string | null {
  if (years.length === 0) return null;
  const sorted = [...new Set(years)].sort((a, b) => a - b);
  return sorted.length > 1 ? `${sorted[0]}/${sorted[sorted.length - 1]}` : String(sorted[0]);
}
