import "fake-indexeddb/auto";
import Dexie from "dexie";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  __resetStoreForTests,
  StorageUnavailableError,
  applySyncedState,
  getStorageStatus,
  initDb,
  mutateDb,
  readDb,
} from "@/lib/happitune/store";
import { createTapCounter } from "@/lib/diagnostics/activation";
import { normalizeError, sanitizeFacts } from "@/lib/diagnostics/redact";

const realIndexedDb = globalThis.indexedDB;

afterEach(() => {
  globalThis.indexedDB = realIndexedDb;
  vi.restoreAllMocks();
});

describe("avvio protetto dell'archivio", () => {
  it("una lettura fallita non è un primo avvio: le scritture sono rifiutate", async () => {
    __resetStoreForTests(null);
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(Dexie.prototype, "transaction").mockImplementation(() => {
      throw Object.assign(new Error("boom"), { name: "InvalidStateError" });
    });
    await initDb();
    expect(getStorageStatus()).toBe("failed");
    expect(readDb().activities).toEqual([]);
    expect(() => mutateDb((db) => void db.dayNotes.push({ day: "2026-01-01", mood_note: "x" }))).toThrow(
      StorageUnavailableError,
    );
    applySyncedState({ activities: [], dayActivities: [], moodEntries: [], dayNotes: [] }, {});
    expect(getStorageStatus()).toBe("failed");
  }, 15000);

  it("senza IndexedDB le modifiche sono sospese invece di andare perse", async () => {
    __resetStoreForTests(null);
    // @ts-expect-error simulazione browser senza IndexedDB
    globalThis.indexedDB = undefined;
    await initDb();
    expect(getStorageStatus()).toBe("unavailable");
    expect(() => mutateDb(() => {})).toThrow(StorageUnavailableError);
  });

  it("un primo avvio vero resta scrivibile", async () => {
    __resetStoreForTests(null);
    await initDb();
    expect(getStorageStatus()).toBe("ready");
    mutateDb((db) => void db.dayNotes.push({ day: "2026-01-02", mood_note: "ok" }));
    expect(readDb().dayNotes).toHaveLength(1);
  });
});

describe("diagnostica", () => {
  it("si attiva con 5 tocchi ravvicinati, non con tocchi lenti", () => {
    let t = 0;
    const c = createTapCounter({ now: () => t });
    for (let i = 0; i < 4; i++) {
      expect(c.tap()).toBe(false);
      t += 1000;
    }
    t = 10000;
    const results = [0, 1, 2, 3, 4].map(() => ((t += 200), c.tap()));
    expect(results).toEqual([false, false, false, false, true]);
  });

  it("non espone messaggi d'errore né testo libero", () => {
    expect(normalizeError(new Error("nota privata di Mario"))).toBe("error");
    expect(sanitizeFacts({ status: "ready", note: "testo con spazi" })).toEqual({ status: "ready", note: "redacted" });
  });
});
