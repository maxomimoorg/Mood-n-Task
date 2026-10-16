import { queryOptions } from "@tanstack/react-query";
import {
  emptyDb,
  isReadOnly,
  mutateDb,
  newId,
  readDb,
  type LocalDb,
} from "./store";

export type Activity = {
  id: string;
  name: string;
  emoji: string;
  color: string;
  position: number;
};

export type DayActivity = {
  id: string;
  activity_id: string;
  done: boolean;
  note: string;
};

export type MoodEntry = { id: string; level: number; day: string };

export type ExportData = {
  activities: Activity[];
  dayActivities: {
    id: string;
    activity_id: string;
    day: string;
    done: boolean;
    note: string;
  }[];
  moodEntries: {
    id: string;
    day: string;
    level: number;
  }[];
  dayNotes: { day: string; mood_note: string }[];
};

export type HistoryDay = {
  day: string;
  activityIds: string[];
  moodLevels: number[];
  hasData?: boolean;
};

function assertWritable() {
  if (isReadOnly()) throw new Error("Sessione di sola lettura: modifiche non consentite.");
}

export const activitiesQuery = () =>
  queryOptions({
    queryKey: ["activities"],
    queryFn: async (): Promise<Activity[]> =>
      [...readDb().activities].sort((a, b) => a.position - b.position),
  });

export const dayQuery = (day: string) =>
  queryOptions({
    queryKey: ["day", day],
    queryFn: async (): Promise<{ entries: DayActivity[]; moods: MoodEntry[]; moodNote: string }> => {
      const db = readDb();
      return {
        entries: db.dayActivities
          .filter((row) => row.day === day)
          .map(({ id, activity_id, done, note }) => ({ id, activity_id, done, note })),
        moods: db.moodEntries.filter((row) => row.day === day),
        moodNote: db.dayNotes.find((row) => row.day === day)?.mood_note ?? "",
      };
    },
  });

export const historyQuery = () =>
  queryOptions({
    queryKey: ["history"],
    queryFn: async (): Promise<HistoryDay[]> => {
      const db = readDb();
      const map = new Map<string, HistoryDay>();
      const ensure = (day: string) => {
        let existing = map.get(day);
        if (!existing) {
          existing = { day, activityIds: [], moodLevels: [], hasData: false };
          map.set(day, existing);
        }
        return existing;
      };
      for (const row of db.dayActivities) {
        if (row.done) {
          const entry = ensure(row.day);
          entry.activityIds.push(row.activity_id);
          entry.hasData = true;
        } else if (row.note?.trim()) {
          ensure(row.day).hasData = true;
        }
      }
      for (const row of db.moodEntries) {
        const entry = ensure(row.day);
        entry.moodLevels.push(row.level);
        entry.hasData = true;
      }
      for (const row of db.dayNotes) {
        if (row.mood_note?.trim()) ensure(row.day).hasData = true;
      }
      return [...map.values()].sort((a, b) => (a.day < b.day ? 1 : -1));
    },
  });

export const allDataQuery = () =>
  queryOptions({
    queryKey: ["all-data"],
    queryFn: async (): Promise<ExportData> => {
      const db = readDb();
      return {
        activities: [...db.activities].sort((a, b) => a.position - b.position),
        dayActivities: [...db.dayActivities].sort((a, b) => (a.day < b.day ? -1 : 1)),
        moodEntries: [...db.moodEntries].sort((a, b) => (a.day < b.day ? -1 : 1)),
        dayNotes: [...db.dayNotes].sort((a, b) => (a.day < b.day ? -1 : 1)),
      };
    },
  });

function upsertRow(db: LocalDb, input: { day: string; activity_id: string; done?: boolean; note?: string }) {
  const existing = db.dayActivities.find(
    (row) => row.day === input.day && row.activity_id === input.activity_id,
  );
  if (existing) {
    const next = { ...existing };
    if (input.done !== undefined) next.done = input.done;
    if (input.note !== undefined) next.note = input.note;
    db.dayActivities = db.dayActivities.map((row) => (row === existing ? next : row));
    return;
  }
  db.dayActivities = [
    ...db.dayActivities,
    {
      id: newId(),
      day: input.day,
      activity_id: input.activity_id,
      done: input.done ?? false,
      note: input.note ?? "",
    },
  ];
}

export async function setActivityDone(day: string, activityId: string, done: boolean) {
  assertWritable();
  mutateDb((db) => upsertRow(db, { day, activity_id: activityId, done }));
}

export async function setActivityNote(day: string, activityId: string, note: string) {
  assertWritable();
  mutateDb((db) => upsertRow(db, { day, activity_id: activityId, note }));
}

export async function addMood(day: string, level: number) {
  assertWritable();
  mutateDb((db) => {
    db.moodEntries = [...db.moodEntries, { id: newId(), day, level }];
  });
}

export async function removeMood(id: string) {
  assertWritable();
  mutateDb((db) => {
    db.moodEntries = db.moodEntries.filter((row) => row.id !== id);
  });
}

export async function setMoodNote(day: string, moodNote: string) {
  assertWritable();
  mutateDb((db) => {
    const existing = db.dayNotes.find((row) => row.day === day);
    db.dayNotes = existing
      ? db.dayNotes.map((row) => (row.day === day ? { day, mood_note: moodNote } : row))
      : [...db.dayNotes, { day, mood_note: moodNote }];
  });
}

export async function setMoodNotesBatch(inputs: { day: string; mood_note: string }[]) {
  if (inputs.length === 0) return;
  assertWritable();
  mutateDb((db) => {
    const map = new Map(db.dayNotes.map((row) => [row.day, row.mood_note]));
    for (const input of inputs) map.set(input.day, input.mood_note);
    db.dayNotes = [...map.entries()].map(([day, mood_note]) => ({ day, mood_note }));
  });
}

export async function createActivity(input: {
  name: string;
  emoji: string;
  color: string;
  position: number;
}) {
  assertWritable();
  mutateDb((db) => {
    db.activities = [...db.activities, { id: newId(), ...input }];
  });
}

export async function createActivitiesBatch(
  inputs: { name: string; emoji: string; color: string; position: number }[],
) {
  assertWritable();
  mutateDb((db) => {
    db.activities = [...db.activities, ...inputs.map((input) => ({ id: newId(), ...input }))];
  });
}

export async function updateActivity(
  id: string,
  input: Partial<Pick<Activity, "name" | "emoji" | "color">>,
) {
  assertWritable();
  mutateDb((db) => {
    db.activities = db.activities.map((activity) =>
      activity.id === id ? { ...activity, ...input } : activity,
    );
  });
}

export async function deleteActivity(id: string) {
  assertWritable();
  mutateDb((db) => {
    db.activities = db.activities.filter((activity) => activity.id !== id);
    db.dayActivities = db.dayActivities.filter((row) => row.activity_id !== id);
  });
}

export async function reorderActivities(ids: string[]) {
  assertWritable();
  mutateDb((db) => {
    db.activities = db.activities.map((activity) => {
      const index = ids.indexOf(activity.id);
      return index >= 0 ? { ...activity, position: index } : activity;
    });
  });
}

export async function upsertDayActivity(input: {
  day: string;
  activity_id: string;
  done?: boolean;
  note?: string;
}) {
  assertWritable();
  mutateDb((db) => upsertRow(db, input));
}

export async function addMoodEntry(day: string, level: number) {
  await addMood(day, level);
}

export async function upsertDayActivitiesBatch(
  inputs: { day: string; activity_id: string; done?: boolean; note?: string }[],
  onProgress?: (done: number, total: number) => void,
) {
  assertWritable();
  mutateDb((db) => {
    inputs.forEach((input, i) => {
      upsertRow(db, input);
      if ((i + 1) % 500 === 0) onProgress?.(i + 1, inputs.length);
    });
  });
  onProgress?.(inputs.length, inputs.length);
}

export async function addMoodEntriesBatch(
  inputs: { day: string; level: number }[],
  onProgress?: (done: number, total: number) => void,
) {
  assertWritable();
  mutateDb((db) => {
    db.moodEntries = [
      ...db.moodEntries,
      ...inputs.map((input) => ({ id: newId(), day: input.day, level: input.level })),
    ];
  });
  onProgress?.(inputs.length, inputs.length);
}

export async function deleteAllUserData() {
  assertWritable();
  mutateDb((db) => {
    db.dayActivities = [];
    db.moodEntries = [];
  });
}

/** Cancella tutte le attività (con le righe giornaliere collegate). */
export async function deleteAllActivities() {
  assertWritable();
  mutateDb((db) => {
    db.activities = [];
    db.dayActivities = [];
  });
}

/** Reset completo: umore, giorni, note e attività. */
export async function resetAllUserData() {
  assertWritable();
  mutateDb(() => emptyDb());
}
