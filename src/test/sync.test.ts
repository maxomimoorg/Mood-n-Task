import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { canonical, mergeSync, stampChanges, type SyncState } from "@/lib/happitune/sync-merge";
import {
  decryptJson,
  deriveSyncKeys,
  encryptJson,
  generateSyncCode,
  normalizeSyncCode,
} from "@/lib/happitune/sync-crypto";
import { __resetStoreForTests, emptyDb, readSyncMeta, writeDb, type LocalDb } from "@/lib/happitune/store";

const act = (id: string, name: string) => ({ id, name, emoji: "⭐", color: "#000000", position: 0 });

function state(db: Partial<LocalDb>, meta: SyncState["meta"] = {}): SyncState {
  return { db: { ...emptyDb(), ...db }, meta };
}

describe("unione tra dispositivi", () => {
  it("vince la modifica più recente sullo stesso elemento", () => {
    const a = state({ activities: [act("x", "Corsa")] }, { "a:x": { t: 100 } });
    const b = state({ activities: [act("x", "Corsa lunga")] }, { "a:x": { t: 200 } });
    expect(mergeSync(a, b).db.activities[0]?.name).toBe("Corsa lunga");
    expect(mergeSync(b, a).db.activities[0]?.name).toBe("Corsa lunga");
  });

  it("unisce elementi diversi senza perderne nessuno", () => {
    const a = state({ moodEntries: [{ id: "m1", day: "2026-01-01", level: 3 }] }, { "m:m1": { t: 1 } });
    const b = state({ moodEntries: [{ id: "m2", day: "2026-01-01", level: 6 }] }, { "m:m2": { t: 2 } });
    expect(mergeSync(a, b).db.moodEntries.map((m) => m.id)).toEqual(["m1", "m2"]);
  });

  it("un elemento cancellato non ritorna dall'altro dispositivo", () => {
    const a = state({}, { "a:x": { t: 300, d: 1 } });
    const b = state({ activities: [act("x", "Corsa")] }, { "a:x": { t: 200 } });
    expect(mergeSync(a, b).db.activities).toEqual([]);
    expect(mergeSync(b, a).db.activities).toEqual([]);
  });

  it("la stessa spunta su due dispositivi non si duplica", () => {
    const row = (id: string) => ({ id, activity_id: "x", day: "2026-01-02", done: true, note: "" });
    const a = state({ dayActivities: [row("r1")] }, { "da:2026-01-02|x": { t: 5 } });
    const b = state({ dayActivities: [row("r2")] }, { "da:2026-01-02|x": { t: 9 } });
    expect(mergeSync(a, b).db.dayActivities).toHaveLength(1);
  });

  it("è idempotente", () => {
    const a = state({ activities: [act("x", "A")] }, { "a:x": { t: 1 } });
    const b = state({ activities: [act("y", "B")] }, { "a:y": { t: 2 } });
    const once = mergeSync(a, b);
    expect(canonical(mergeSync(once, b))).toBe(canonical(once));
  });

  it("registra modifiche e cancellazioni", () => {
    const prev = { ...emptyDb(), activities: [act("x", "A")] };
    const next = { ...emptyDb(), activities: [act("y", "B")] };
    expect(stampChanges(prev, next, 42)).toEqual({ "a:y": { t: 42 }, "a:x": { t: 42, d: 1 } });
  });
});

describe("archivio locale", () => {
  beforeEach(() => __resetStoreForTests());
  it("ogni scrittura aggiorna gli orari di modifica", () => {
    writeDb({ ...emptyDb(), activities: [act("x", "A")] });
    expect(readSyncMeta()["a:x"]?.t).toBeGreaterThan(0);
  });
});

describe("cifratura", () => {
  it("codice generato valido e accettato anche in minuscolo senza trattini", () => {
    const code = generateSyncCode();
    expect(normalizeSyncCode(code.toLowerCase().replace(/-/g, ""))).toBe(code);
    expect(normalizeSyncCode("ABC")).toBeNull();
  });

  it("cifra e decifra con lo stesso codice; un codice diverso viene rifiutato", async () => {
    const code = generateSyncCode();
    const keys = await deriveSyncKeys(code);
    const cipher = await encryptJson(keys.key, { hello: "mondo" });
    expect(cipher).not.toContain("mondo");
    expect(await decryptJson(keys.key, cipher)).toEqual({ hello: "mondo" });
    const other = await deriveSyncKeys(generateSyncCode());
    await expect(decryptJson(other.key, cipher)).rejects.toBeTruthy();
    expect((await deriveSyncKeys(code)).syncId).toBe(keys.syncId);
  });
});
