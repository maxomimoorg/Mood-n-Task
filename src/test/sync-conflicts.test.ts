import { describe, expect, it } from "vitest";
import { MERGE_SEPARATOR, mergeText, resolveConflicts } from "@/lib/happitune/sync-conflicts";
import { mergeSync, type SyncState } from "@/lib/happitune/sync-merge";
import { __resetStoreForTests, ackSyncQueue, emptyDb, mutateDb, pendingSyncCount, readSyncQueue } from "@/lib/happitune/store";

const state = (note: string | null, t: number, d?: 1): SyncState => ({
  db: { ...emptyDb(), dayNotes: note === null ? [] : [{ day: "2026-11-01", mood_note: note }] },
  meta: { "n:2026-11-01": d ? { t, d } : { t } },
});

describe("conflitti di sincronizzazione", () => {
  it("unisce le note modificate su due dispositivi senza perderne nessuna", () => {
    const local = state("scritto offline", 200);
    const remote = state("scritto sul pc", 150);
    const { local: fixed } = resolveConflicts(local, remote, { "n:2026-11-01": { t: 200, base: 100 } }, 300);
    const merged = mergeSync(fixed, remote);
    expect(merged.db.dayNotes[0]?.mood_note).toBe(`scritto offline${MERGE_SEPARATOR}scritto sul pc`);
  });

  it("una modifica vince su una cancellazione concorrente", () => {
    const local = state("tengo questa", 200);
    const remote = state(null, 250, 1);
    const { local: fixed } = resolveConflicts(local, remote, { "n:2026-11-01": { t: 200, base: 100 } }, 300);
    expect(mergeSync(fixed, remote).db.dayNotes[0]?.mood_note).toBe("tengo questa");
  });

  it("nessun conflitto se l'altro dispositivo non ha toccato la riga", () => {
    const local = state("nuova", 200);
    const remote = state("vecchia", 100);
    const { conflicts, local: fixed } = resolveConflicts(local, remote, { "n:2026-11-01": { t: 200, base: 100 } }, 300);
    expect(conflicts).toHaveLength(0);
    expect(fixed.meta["n:2026-11-01"]?.t).toBe(200);
  });

  it("mergeText non duplica testi già contenuti", () => {
    expect(mergeText("ciao mondo", "ciao")).toBe("ciao mondo");
  });

  it("le modifiche locali restano in coda finché non vengono caricate", () => {
    __resetStoreForTests(emptyDb());
    mutateDb((db) => void db.dayNotes.push({ day: "2026-11-02", mood_note: "x" }));
    expect(pendingSyncCount()).toBe(1);
    ackSyncQueue({ ...readSyncQueue() });
    expect(pendingSyncCount()).toBe(0);
  });
});
