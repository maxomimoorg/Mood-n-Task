/**
 * Client della condivisione: chiama la Cloudflare Pages Function /api/share (Workers KV).
 * Solo browser (usato da gestori di eventi e useEffect).
 */

/** Durata massima di una condivisione: 2 settimane (14 giorni). */
export const SHARE_DURATION_MS = 14 * 24 * 60 * 60 * 1000;

type Creds = { token: string; secret: string };

async function call<T>(init: RequestInit, query = ""): Promise<T> {
  const res = await fetch(`/api/share${query}`, {
    ...init,
    cache: "no-store",
    credentials: "same-origin",
  });
  const body = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !body) throw new Error(body?.error ?? "Servizio di condivisione non disponibile");
  return body;
}

export function publishSnapshot({ data }: { data: Creds & { payload: unknown } }) {
  return call<{ ok: true; expiresAt: string }>({
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "publish", ...data }),
  });
}

/** Aggiorna i dati di una condivisione attiva mantenendo la stessa scadenza. */
export function updateSnapshot({ data }: { data: Creds & { payload: unknown } }) {
  return call<{ ok: true; expiresAt: string } | { status: "unavailable" }>({
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "update", ...data }),
  });
}

export function revokeSnapshot({ data }: { data: Creds }) {
  return call<{ ok: true }>({
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "revoke", ...data }),
  });
}

export function readSnapshot({ data }: { data: { token: string } }) {
  return call<
    | { status: "ok"; payload: unknown; expiresAt: string }
    | { status: "unavailable"; payload: null; expiresAt: null }
  >({ method: "GET" }, `?token=${encodeURIComponent(data.token)}`);
}
