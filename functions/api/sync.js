/**
 * Cloudflare Pages Function: /api/sync — copia cifrata per la sincronizzazione tra dispositivi.
 * Binding richiesto: SHARES_KV (Workers KV, lo stesso della condivisione).
 * Il server riceve solo dati già cifrati sul dispositivo: non può leggerli.
 *
 * POST { action: "get",    id, auth }                 -> { status: "empty" | "ok", version, data? }
 * POST { action: "put",    id, auth, version, data }  -> { ok, version } | 409 conflict
 * POST { action: "delete", id, auth }                 -> { ok }
 */

const MAX_BODY = 2 * 1024 * 1024; // 2 MiB
const ID_RE = /^[0-9a-f]{32}$/;
const AUTH_RE = /^[0-9a-f]{64}$/;
const DATA_RE = /^[A-Za-z0-9+/=]+$/;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

const fail = (status, error) => json({ error }, status);

async function sha256(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function sameOrigin(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return true;
  return origin === new URL(request.url).origin;
}

async function readBody(request) {
  const declared = Number(request.headers.get("Content-Length") || "0");
  if (declared > MAX_BODY) return { tooLarge: true };
  const text = await request.text();
  if (text.length > MAX_BODY) return { tooLarge: true };
  try {
    return { data: JSON.parse(text) };
  } catch {
    return { invalid: true };
  }
}

async function loadRecord(kv, id) {
  const raw = await kv.get(`sync:${id}`);
  if (!raw) return null;
  try {
    const rec = JSON.parse(raw);
    return rec && typeof rec.authHash === "string" ? rec : null;
  } catch {
    return null;
  }
}

export async function onRequest(context) {
  const { request, env } = context;
  const kv = env && env.SHARES_KV;
  if (!kv) return fail(500, "Binding SHARES_KV non configurato sul progetto Cloudflare Pages.");
  if (request.method !== "POST") return fail(405, "Metodo non consentito");
  if (!sameOrigin(request)) return fail(403, "Origine non consentita");

  try {
    const body = await readBody(request);
    if (body.tooLarge) return fail(413, "Dati troppo grandi (massimo 2 MiB)");
    if (body.invalid || !body.data || typeof body.data !== "object") return fail(400, "JSON non valido");

    const { action, id, auth, version, data } = body.data;
    if (typeof id !== "string" || !ID_RE.test(id)) return fail(400, "Identificativo non valido");
    if (typeof auth !== "string" || !AUTH_RE.test(auth)) return fail(400, "Chiave non valida");
    const authHash = await sha256(auth);
    const existing = await loadRecord(kv, id);
    if (existing && !safeEqual(existing.authHash, authHash)) return fail(403, "Accesso negato");

    if (action === "get") {
      if (!existing) return json({ status: "empty", version: 0 });
      return json({ status: "ok", version: existing.version, data: existing.data });
    }

    if (action === "put") {
      if (typeof data !== "string" || !DATA_RE.test(data)) return fail(400, "Dati non validi");
      if (!Number.isInteger(version) || version < 0) return fail(400, "Versione non valida");
      const current = existing ? existing.version : 0;
      if (version !== current) return json({ status: "conflict", version: current }, 409);
      const next = current + 1;
      await kv.put(
        `sync:${id}`,
        JSON.stringify({ authHash, version: next, data, updatedAt: new Date().toISOString() }),
      );
      return json({ ok: true, version: next });
    }

    if (action === "delete") {
      if (existing) await kv.delete(`sync:${id}`);
      return json({ ok: true });
    }

    return fail(400, "Azione non valida");
  } catch {
    console.error("sync: errore interno");
    return fail(500, "Errore interno del servizio di sincronizzazione");
  }
}
