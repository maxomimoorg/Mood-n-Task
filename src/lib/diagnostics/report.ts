import type { CheckResult } from "./checks";
import { coarsePlatform } from "./redact";

export const REPORT_SCHEMA = "moodtask-diagnostics";
export const REPORT_VERSION = 1;

export const REPORT_LIMITS = [
  "Il report descrive solo ciò che questo browser, su questo dispositivo, ha potuto verificare.",
  "Contiene solo codici tecnici e conteggi: nessuna attività, nota, umore o codice di sincronizzazione.",
  "'skip' indica una verifica non eseguibile qui; non equivale a un successo.",
];

export function buildReport(input: {
  appVersion: string;
  userAgent: string;
  generatedAt: number;
  checks: CheckResult[];
}) {
  const count = (s: CheckResult["status"]) => input.checks.filter((c) => c.status === s).length;
  return {
    schema: REPORT_SCHEMA,
    version: REPORT_VERSION,
    generatedAt: new Date(input.generatedAt).toISOString(),
    app: { version: input.appVersion },
    platform: coarsePlatform(input.userAgent),
    checks: input.checks,
    summary: { pass: count("pass"), fail: count("fail"), skip: count("skip") },
    limits: REPORT_LIMITS,
  };
}

export type DiagnosticReport = ReturnType<typeof buildReport>;

export function reportFilename(at: number) {
  const d = new Date(at).toISOString().slice(0, 16).replace(/[:T]/g, "-");
  return `moodtask-diagnostica-${d}.json`;
}
