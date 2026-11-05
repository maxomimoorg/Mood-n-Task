import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { buildCsvFromExport, parseCsv, parseCsvRecords } from "@/lib/happitune/csv";
import { applyCsvImport } from "@/lib/happitune/import";
import {
  MAX_MOOD_ENTRIES_PER_DAY,
  MOOD_EMOJIS,
  MOOD_STOPS,
  batteryCells,
  legacyLevelToPercent,
  moodAverage,
  moodColor,
  moodEmoji,
  snapMood,
} from "@/lib/happitune/mood";
import { buildCalendarDays, yearLabel } from "@/lib/happitune/calendar";
import { buildDayIndex, getRangeData } from "@/lib/happitune/charts";
import {
  __resetStoreForTests,
  diffRows,
  emptyDb,
  flushWrites,
  initDb,
  readDb,
  STORAGE_KEY,
  type LocalDb,
} from "@/lib/happitune/store";
import { setActivityDone, setActivityNote, createActivity, addMood, removeMood } from "@/lib/happitune/data";

const opts = { palette: ["#111111", "#222222"], maxMoodsPerDay: 7 };

function sampleDb(): LocalDb {
  return {
    activities: [{ id: "a1", name: "Lettura", emoji: "📖", color: "#ff0000", position: 0 }],
    dayActivities: [{ id: "r1", activity_id: "a1", day: "2026-01-01", done: true, note: "ok" }],
    moodEntries: [{ id: "m1", day: "2026-01-01", level: 6 }],
    dayNotes: [{ day: "2026-01-01", mood_note: "bella giornata" }],
  };
}

describe("media dell'umore (percentuale)", () => {
  it("è null senza misurazioni", () => expect(moodAverage([])).toBeNull());
  it("arrotonda per eccesso dopo il mezzo punto", () => expect(moodAverage([67, 68])).toBe(68));
  it("arrotonda per difetto sotto il mezzo punto", () => expect(moodAverage([10, 10, 11])).toBe(10));
  it("una media di 0% resta 0 (non vuota)", () => expect(moodAverage([0, 0])).toBe(0));
});

describe("colori continui dell'umore", () => {
  it("rispetta i punti della scala 0/10/30/50/80/100%", () => {
    MOOD_STOPS.forEach(({ at, color }) => expect(moodColor(at)).toBe(color));
  });
  it("interpola tra rosso (10%) e arancione (30%) al 20%", () => {
    expect(moodColor(20)).toBe("#ff4222");
  });
  it("limita i valori fuori scala", () => {
    expect(moodColor(-5)).toBe("#4a0e24");
    expect(moodColor(140)).toBe("#18ffff");
  });
});

describe("emoji, slider e batteria", () => {
  it("assegna un'emoji ogni 10%, con 😍 su 90, 95 e 100", () => {
    expect([0, 5, 10, 15, 45, 50, 85].map(moodEmoji)).toEqual(["💀", "💀", "😭", "😭", "😐", "🙂", "🥰"]);
    expect([90, 95, 100].map(moodEmoji)).toEqual(["😍", "😍", "😍"]);
    expect(MOOD_EMOJIS).toHaveLength(10);
  });
  it("lo slider scatta al 5%", () => {
    expect([0, 2, 3, 47, 98, 120].map(snapMood)).toEqual([0, 0, 5, 45, 100, 100]);
  });
  it("batteria a 5 tacche da 20%", () => {
    expect([0, 1, 20, 21, 40, 41, 80, 81, 99, 100].map(batteryCells)).toEqual([0, 1, 1, 2, 2, 3, 4, 5, 5, 5]);
    expect(batteryCells(null)).toBe(0);
  });
  it("converte i vecchi livelli 1–7", () => {
    expect([1, 4, 5, 7].map(legacyLevelToPercent)).toEqual([0, 50, 67, 100]);
  });
  it("accetta al massimo 9 misurazioni al giorno", () => expect(MAX_MOOD_ENTRIES_PER_DAY).toBe(9));
});

describe("backup CSV con la vecchia scala /7", () => {
  it("converte media e valori in percentuale", () => {
    const csv = "Giorno,💗 umore — valore medio,💗 umore — valori,💗 umore — note\n2025-05-01,🙂 4.5/7,4;5,\n";
    const parsed = parseCsv(csv);
    expect(parsed.rows[0]!.moodValues).toEqual([50, 67]);
    expect(parsed.rows[0]!.moodAverage).toBe(58);
  });
});

describe("parser CSV (RFC 4180)", () => {
  it("legge campi con ritorni a capo, virgole e virgolette", () => {
    const records = parseCsvRecords('a,"riga 1\nriga 2, con ""virgolette""",c\r\nx,y,z');
    expect(records).toEqual([
      ["a", 'riga 1\nriga 2, con "virgolette"', "c"],
      ["x", "y", "z"],
    ]);
  });

  it("export e import conservano una nota su più righe", () => {
    const db = sampleDb();
    db.dayActivities[0]!.note = "Oggi ottima sessione\ndi allenamento, davvero";
    const csv = buildCsvFromExport(db.activities, db.dayActivities, db.moodEntries, db.dayNotes);
    const parsed = parseCsv(csv);
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows).toHaveLength(1);
    expect(parsed.rows[0]!.activities.get("Lettura")).toEqual({
      done: true,
      note: "Oggi ottima sessione\ndi allenamento, davvero",
    });
    expect(parsed.rows[0]!.moodValues).toEqual([6]);
    expect(parsed.rows[0]!.moodNote).toBe("bella giornata");
  });
});

describe("importazione CSV", () => {
  const fileDb: LocalDb = {
    activities: [{ id: "f1", name: "Corsa", emoji: "🏃", color: "#00ff00", position: 0 }],
    dayActivities: [{ id: "x", activity_id: "f1", day: "2026-02-01", done: true, note: "" }],
    moodEntries: [{ id: "y", day: "2026-02-01", level: 3 }],
    dayNotes: [],
  };
  const parsed = parseCsv(
    buildCsvFromExport(fileDb.activities, fileDb.dayActivities, fileDb.moodEntries, fileDb.dayNotes),
  );

  it("'Unisci' mantiene giorni, umore e note già presenti", () => {
    const result = applyCsvImport(sampleDb(), parsed, "merge", opts);
    expect(result.activities.map((a) => a.name)).toEqual(["Lettura", "Corsa"]);
    expect(result.dayActivities.find((r) => r.day === "2026-01-01")?.note).toBe("ok");
    expect(result.moodEntries.map((m) => [m.day, m.level])).toEqual([
      ["2026-01-01", 6],
      ["2026-02-01", 3],
    ]);
    expect(result.dayNotes).toEqual([{ day: "2026-01-01", mood_note: "bella giornata" }]);
  });

  it("'Unisci' due volte lo stesso file non duplica l'umore", () => {
    const once = applyCsvImport(sampleDb(), parsed, "merge", opts);
    const twice = applyCsvImport(once, parsed, "merge", opts);
    expect(twice.moodEntries).toHaveLength(2);
    expect(twice.dayActivities).toHaveLength(2);
  });

  it("'Sostituisci' cancella i dati attuali e tiene solo quelli del file", () => {
    const result = applyCsvImport(sampleDb(), parsed, "replace", opts);
    expect(result.activities.map((a) => a.name)).toEqual(["Corsa"]);
    expect(result.dayActivities.map((r) => r.day)).toEqual(["2026-02-01"]);
    expect(result.moodEntries.map((m) => m.level)).toEqual([3]);
    expect(result.dayNotes).toEqual([]);
  });
});

describe("archivio locale (IndexedDB)", () => {
  beforeEach(async () => {
    indexedDB.deleteDatabase("MoodTaskDb");
    window.localStorage.clear();
    __resetStoreForTests(null);
  });

  it("blocca la decima registrazione e consente una nuova dopo la cancellazione", async () => {
    await initDb();
    for (let i = 0; i < 10; i++) await addMood("2026-11-05", 50);
    expect(readDb().moodEntries).toHaveLength(9);
    const first = readDb().moodEntries[0];
    if (!first) throw new Error("Registrazione mancante");
    await removeMood(first.id);
    await addMood("2026-11-05", 80);
    expect(readDb().moodEntries).toHaveLength(9);
    expect(readDb().moodEntries.at(-1)?.level).toBe(80);
    await addMood("2026-11-06", 60);
    expect(readDb().moodEntries.filter((row) => row.day === "2026-11-06")).toHaveLength(1);
    await flushWrites();
  });

  it("migra i vecchi dati da localStorage", async () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sampleDb()));
    await initDb();
    expect(readDb().activities[0]!.name).toBe("Lettura");
    await flushWrites();
    // Ricarica da IndexedDB: i dati ci sono anche senza localStorage.
    window.localStorage.removeItem(STORAGE_KEY);
    __resetStoreForTests(null);
    await initDb();
    expect(readDb().moodEntries).toHaveLength(1);
  });

  it("segnare un'attività non cancella la sua nota", async () => {
    await initDb();
    await createActivity({ name: "Acqua", emoji: "💧", color: "#0000ff", position: 0 });
    const id = readDb().activities[0]!.id;
    await setActivityNote("2026-03-01", id, "due litri");
    await setActivityDone("2026-03-01", id, true);
    await flushWrites();
    __resetStoreForTests(null);
    await initDb();
    expect(readDb().dayActivities).toEqual([
      expect.objectContaining({ day: "2026-03-01", done: true, note: "due litri" }),
    ]);
  });

  it("diffRows individua solo righe nuove/modificate ed eliminate", () => {
    const a = { id: "1" };
    const b = { id: "2" };
    const c = { id: "3" };
    expect(diffRows([a, b], [a, c], (r) => r.id)).toEqual({ put: [c], remove: ["2"] });
  });

  it("migra una volta sola i vecchi livelli 1–7 in percentuale", async () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sampleDb()));
    await initDb();
    expect(readDb().moodEntries[0]!.level).toBe(83);
    await flushWrites();
    __resetStoreForTests(null);
    await initDb();
    expect(readDb().moodEntries[0]!.level).toBe(83);
  });

  it("parte vuoto senza dati", async () => {
    await initDb();
    expect(readDb()).toEqual(emptyDb());
  });
});

describe("calendario e grafici", () => {
  it("genera anche i giorni mancanti fino al più vecchio", () => {
    const days = buildCalendarDays(
      [{ day: "2026-01-01", activityIds: [], moodLevels: [5], hasData: true }],
      "2026-01-03",
    );
    expect(days.map((d) => d.day)).toEqual(["2026-01-03", "2026-01-02", "2026-01-01"]);
  });

  it("mostra due anni quando lo schermo li comprende", () => {
    expect(yearLabel([2026, 2025, 2026])).toBe("2025/2026");
    expect(yearLabel([])).toBeNull();
  });

  it("conta le attività completate della settimana", () => {
    const db = sampleDb();
    const view = getRangeData(
      new Date("2026-01-01T00:00:00"),
      7,
      db.activities,
      buildDayIndex(db.dayActivities, db.moodEntries),
      new Set(),
    );
    expect(view.doneCount).toBe(1);
    expect(view.totalSlots).toBe(7);
    expect(view.moodAvg).toBe(6);
  });
});
