// Normalizzazione: errori e valori grezzi diventano codici tecnici sicuri (niente dati utente).

const SAFE_VALUE = /^[a-z0-9_.:-]{1,48}$/i;

const ERROR_MAP: Record<string, string> = {
  QuotaExceededError: "quota_exceeded",
  NotAllowedError: "not_allowed",
  SecurityError: "security_error",
  NotSupportedError: "not_supported",
  InvalidStateError: "invalid_state",
  AbortError: "aborted",
  TimeoutError: "timeout",
  DataError: "data_error",
  OperationError: "operation_error",
  NotFoundError: "not_found",
  VersionError: "version_error",
  DatabaseClosedError: "database_closed",
  OpenFailedError: "open_failed",
  NoIndexedDb: "no_indexeddb",
  TypeError: "type_error",
};

function toSnake(s: string): string {
  return s
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^a-z0-9_]/gi, "_")
    .toLowerCase()
    .slice(0, 48);
}

/** Codice snake_case da un errore (o dal suo nome), senza messaggio, stack o contenuto. */
export function normalizeError(err: unknown): string {
  const name =
    typeof err === "string" ? err : err && typeof err === "object" ? (err as { name?: unknown }).name : undefined;
  if (typeof name === "string") {
    const mapped = ERROR_MAP[name];
    if (mapped) return mapped;
    if (SAFE_VALUE.test(name)) return toSnake(name);
  }
  return "unknown_error";
}

/** Solo token tecnici brevi, numeri e booleani; il resto diventa "redacted". */
export function sanitizeFacts(
  data: Record<string, unknown> | undefined,
): Record<string, string | number | boolean> | undefined {
  if (!data) return undefined;
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(data)) {
    if (!SAFE_VALUE.test(k)) continue;
    if (typeof v === "boolean") out[k] = v;
    else if (typeof v === "number" && Number.isFinite(v)) out[k] = Math.round(v * 100) / 100;
    else if (typeof v === "string" && SAFE_VALUE.test(v)) out[k] = v;
    else if (typeof v === "string") out[k] = "redacted";
  }
  return Object.keys(out).length ? out : undefined;
}

/** Browser/sistema solo per famiglia e versione principale, mai lo user agent completo. */
export function coarsePlatform(ua: string): { browser: string; browserMajor: string; os: string } {
  const pick = (re: RegExp) => ua.match(re)?.[1] ?? "";
  let browser = "other";
  let major = "";
  if (/Edg\//.test(ua)) [browser, major] = ["edge", pick(/Edg\/(\d+)/)];
  else if (/Firefox\//.test(ua)) [browser, major] = ["firefox", pick(/Firefox\/(\d+)/)];
  else if (/Chrome\//.test(ua)) [browser, major] = ["chromium", pick(/Chrome\/(\d+)/)];
  else if (/Safari\//.test(ua)) [browser, major] = ["safari", pick(/Version\/(\d+)/)];
  let os = "other";
  if (/Android/.test(ua)) os = "android";
  else if (/iPhone|iPad|iPod/.test(ua)) os = "ios";
  else if (/Windows/.test(ua)) os = "windows";
  else if (/Mac OS X/.test(ua)) os = "macos";
  else if (/Linux/.test(ua)) os = "linux";
  return { browser, browserMajor: major || "unknown", os };
}
