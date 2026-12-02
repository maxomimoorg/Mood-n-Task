// Controlli automatici sull'archivio locale. Le prove di scrittura usano un database
// separato e temporaneo (DIAG_DB_NAME), mai l'archivio dell'utente.
import Dexie from "dexie";
import { getStorageErrorCode, getStorageStatus, readDb } from "@/lib/happitune/store";
import { normalizeError, sanitizeFacts } from "./redact";

export const DIAG_DB_NAME = "moodtask-diagnostics";

export type CheckStatus = "pass" | "fail" | "skip";
export type CheckResult = {
  id: string;
  title: string;
  status: CheckStatus;
  durationMs: number;
  code?: string;
  facts?: Record<string, string | number | boolean>;
};

type Outcome = { status: CheckStatus; code?: string; facts?: Record<string, unknown> };

async function timed(id: string, title: string, fn: () => Promise<Outcome>): Promise<CheckResult> {
  const start = performance.now();
  let out: Outcome;
  try {
    out = await fn();
  } catch (error) {
    out = { status: "fail", code: normalizeError(error) };
  }
  const facts = sanitizeFacts(out.facts);
  return {
    id,
    title,
    status: out.status,
    durationMs: Math.round(performance.now() - start),
    ...(out.code ? { code: out.code } : {}),
    ...(facts ? { facts } : {}),
  };
}

/** Apre, scrive, rilegge e cancella un database usa e getta. */
export async function isolatedRoundTrip(): Promise<Outcome> {
  if (typeof indexedDB === "undefined") return { status: "fail", code: "no_indexeddb" };
  const db = new Dexie(DIAG_DB_NAME);
  db.version(1).stores({ probe: "k" });
  try {
    const value = `probe-${Date.now()}`;
    await db.table("probe").put({ k: "x", value });
    const back = (await db.table("probe").get("x")) as { value?: string } | undefined;
    return back?.value === value ? { status: "pass" } : { status: "fail", code: "readback_mismatch" };
  } finally {
    db.close();
    await Dexie.delete(DIAG_DB_NAME).catch(() => {});
  }
}

export async function runChecks(): Promise<CheckResult[]> {
  return Promise.all([
    timed("storage.status", "Archivio dell'app", async () => {
      const status = getStorageStatus();
      const code = getStorageErrorCode();
      return {
        status: status === "ready" ? "pass" : "fail",
        ...(code ? { code: normalizeError(code) } : {}),
        facts: { status },
      };
    }),
    timed("storage.rows", "Righe salvate (solo conteggi)", async () => {
      const db = readDb();
      return {
        status: "pass",
        facts: {
          activities: db.activities.length,
          dayActivities: db.dayActivities.length,
          moodEntries: db.moodEntries.length,
          dayNotes: db.dayNotes.length,
        },
      };
    }),
    timed("storage.isolated_roundtrip", "Scrittura di prova su database separato", isolatedRoundTrip),
    timed("storage.quota", "Spazio disponibile", async () => {
      const est = await navigator.storage?.estimate?.();
      if (!est) return { status: "skip", code: "not_supported" };
      return {
        status: "pass",
        facts: { usageMb: (est.usage ?? 0) / 1e6, quotaMb: (est.quota ?? 0) / 1e6 },
      };
    }),
    timed("storage.persisted", "Protezione dalla pulizia automatica", async () => {
      const persisted = await navigator.storage?.persisted?.();
      if (persisted === undefined) return { status: "skip", code: "not_supported" };
      return { status: persisted ? "pass" : "fail", code: persisted ? "persisted" : "best_effort" };
    }),
    timed("pwa.service_worker", "Avvio offline (service worker)", async () => {
      if (!("serviceWorker" in navigator)) return { status: "skip", code: "not_supported" };
      const reg = await navigator.serviceWorker.getRegistration();
      return reg?.active ? { status: "pass" } : { status: "skip", code: "not_registered" };
    }),
    timed("net.online", "Connessione", async () => ({
      status: "pass",
      facts: { online: navigator.onLine },
    })),
  ]);
}
