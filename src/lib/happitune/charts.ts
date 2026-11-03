/** Calcoli puri dei grafici (nessun React): indici per giorno, settimane/mesi e anno. */
import { formatShortDate, formatYearRange, moodAverage } from "./mood";
import type { Activity } from "./data";
import type { DayActivityRow, MoodEntryRow } from "./store";

export type Row = {
  label: string;
  day?: string;
  mood: number | null;
  moodBar: number | null;
  count?: number;
  rangeStart?: string;
  rangeEnd?: string;
  [key: string]: number | string | null | undefined;
};

export type View = {
  label: string;
  rows: Row[];
  doneCount: number;
  totalSlots: number;
  moodAvg: number | null;
};

export type DayIndex = {
  doneByDay: Map<string, string[]>;
  moodsByDay: Map<string, number[]>;
};

export function getRangeData(
  start: Date,
  length: number,
  activities: Activity[],
  index: DayIndex,
  hidden: Set<string>,
): View {
  const days: Row[] = [];
  const { doneByDay, moodsByDay } = index;
  const visibleActivities = activities.filter((a) => !hidden.has(a.id));
  let doneCount = 0;
  const allMoods: number[] = [];

  for (let i = 0; i < length; i++) {
    const date = new Date(start);
    date.setDate(date.getDate() + i);
    const key = dayKey(date);
    const doneIds = new Set(doneByDay.get(key) ?? []);
    allMoods.push(...(moodsByDay.get(key) ?? []));
    const row: Row = {
      label: formatShortDate(key),
      day: key,
      mood: moodAverage(moodsByDay.get(key) ?? []),
      moodBar: null,
    };
    row.moodBar = row.mood === null ? null : -row.mood;
    for (const activity of activities) {
      const done = doneIds.has(activity.id);
      if (done && !hidden.has(activity.id)) doneCount++;
      row[activity.id] = hidden.has(activity.id) ? null : done ? 1 : 0;
    }
    days.push(row);
  }

  const end = new Date(start);
  end.setDate(end.getDate() + length - 1);
  return {
    label: `${formatShortDate(dayKey(start))} – ${formatShortDate(dayKey(end))}`,
    rows: days,
    doneCount,
    totalSlots: visibleActivities.length * length,
    moodAvg: moodAverage(allMoods),
  };
}

/** 52 periodi da 7 giorni: l'ultimo termina ieri ed è fissato a destra. */
export function getYearData(
  offset: number,
  activities: Activity[],
  index: DayIndex,
  hidden: Set<string>,
): View {
  const visibleActivityIds = new Set(activities.filter((a) => !hidden.has(a.id)).map((a) => a.id));
  const { doneByDay, moodsByDay } = index;

  // Fine dell'ultimo periodo: il giorno precedente a quello corrente (spostato dagli offset).
  const lastEnd = new Date();
  lastEnd.setDate(lastEnd.getDate() - 1 + offset * 52 * 7);

  const buckets: Row[] = [];
  let totalDone = 0;
  const allMoods: number[] = [];
  for (let index = 51; index >= 0; index--) {
    const bucketEnd = new Date(lastEnd);
    bucketEnd.setDate(bucketEnd.getDate() - index * 7);
    const bucketStart = new Date(bucketEnd);
    bucketStart.setDate(bucketStart.getDate() - 6);

    let doneCount = 0;
    const moodLevels: number[] = [];
    const cursor = new Date(bucketStart);
    while (cursor <= bucketEnd) {
      const key = dayKey(cursor);
      for (const id of doneByDay.get(key) ?? []) {
        if (visibleActivityIds.has(id)) doneCount++;
      }
      const moods = moodsByDay.get(key);
      if (moods) moodLevels.push(...moods);
      cursor.setDate(cursor.getDate() + 1);
    }

    const bucketMood = moodAverage(moodLevels);
    buckets.push({
      label: formatShortDate(dayKey(bucketStart)),
      mood: bucketMood,
      moodBar: bucketMood === null ? null : -bucketMood,
      count: doneCount / 7,
      rangeStart: dayKey(bucketStart),
      rangeEnd: dayKey(bucketEnd),
    });
    totalDone += doneCount;
    allMoods.push(...moodLevels);
  }

  const first = buckets[0]!;
  const last = buckets[buckets.length - 1]!;
  return {
    label: formatYearRange(first.rangeStart!, last.rangeEnd!),
    rows: buckets,
    doneCount: totalDone,
    totalSlots: visibleActivityIds.size * 52 * 7,
    moodAvg: moodAverage(allMoods),
  };
}

export function dayKey(date: Date): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Indici per giorno costruiti una sola volta (attività completate e livelli d'umore). */
export function buildDayIndex(dayActivities: DayActivityRow[], moodEntries: MoodEntryRow[]): DayIndex {
  const doneByDay = new Map<string, string[]>();
  for (const row of dayActivities) {
    if (!row.done) continue;
    const list = doneByDay.get(row.day);
    if (list) list.push(row.activity_id);
    else doneByDay.set(row.day, [row.activity_id]);
  }
  const moodsByDay = new Map<string, number[]>();
  for (const row of moodEntries) {
    const list = moodsByDay.get(row.day);
    if (list) list.push(row.level);
    else moodsByDay.set(row.day, [row.level]);
  }
  return { doneByDay, moodsByDay };
}
