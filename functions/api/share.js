/**
 * Cloudflare Pages Function: /api/share
 * Binding richiesto: SHARES_KV (Workers KV).
 *
 * GET  /api/share?token=...                       -> lettura (nessun segreto)
 * POST /api/share { action: "publish", token, secret, payload } -> pubblica / rinnova (2 settimane)
 * POST /api/share { action: "update",  token, secret, payload } -> aggiorna i dati, stessa scadenza
 * POST /api/share { action: "revoke",  token, secret }          -> revoca
 */

const TTL_SECONDS = 14 * 24 * 60 * 60; // 2 settimane
const MAX_BODY = 1024 * 1024; // 1 MiB
const TOKEN_RE = /^[A-Za-z0-9_-]{16,64}$/;
const SECRET_RE = /^[A-Za-z0-9_-]{16,128}$/;
const ARRAY_KEYS = ["activities", "dayActivities", "moodEntries", "dayNotes"];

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

function validPayload(p) {
  if (!p || typeof p !== "object" || Array.isArray(p)) return false;
  return ARRAY_KEYS.every((k) => Array.isArray(p[k]));
}

function sameOrigin(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return true; // richieste non-browser
  return origin === new URL(request.url).origin;
}

async function readBody(request) {
  const declared = Number(request.headers.get("Content-Length") || "0");
  if (declared > MAX_BODY) return { tooLarge: true };
  if (!request.body) return { data: null };
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY) {
      await reader.cancel();
      return { tooLarge: true };
    }
    chunks.push(value);
  }
  const buf = new Uint8Array(size);
  let off = 0;
  for (const c of chunks) {
    buf.set(c, off);
    off += c.byteLength;
  }
  try {
    return { data: JSON.parse(new TextDecoder().decode(buf)) };
  } catch {
    return { invalid: true };
  }
}

async function loadRecord(kv, token) {
  const raw = await kv.get(token);
  if (!raw) return null;
  try {
    const rec = JSON.parse(raw);
    if (!rec || typeof rec.expiresAt !== "string") return null;
    if (new Date(rec.expiresAt).getTime() <= Date.now()) return null;
    return rec;
  } catch {
    return null;
  }
}

export async function onRequest(context) {
  const { request, env } = context;
  const kv = env && env.SHARES_KV;
  if (!kv) return fail(500, "Binding SHARES_KV non configurato sul progetto Cloudflare Pages.");

  try {
    if (request.method === "GET") {
      const token = new URL(request.url).searchParams.get("token") || "";
      if (!TOKEN_RE.test(token)) return fail(400, "Token non valido");
      const rec = await loadRecord(kv, token);
      if (!rec) return json({ status: "unavailable", payload: null, expiresAt: null });
      return json({ status: "ok", payload: rec.payload, expiresAt: rec.expiresAt });
    }

    if (request.method !== "POST") return fail(405, "Metodo non consentito");
    if (!sameOrigin(request)) return fail(403, "Origine non consentita");

    const body = await readBody(request);
    if (body.tooLarge) return fail(413, "Dati troppo grandi (massimo 1 MiB)");
    if (body.invalid || !body.data || typeof body.data !== "object") return fail(400, "JSON non valido");

    const { action, token, secret, payload } = body.data;
    if (typeof token !== "string" || !TOKEN_RE.test(token)) return fail(400, "Token non valido");
    if (typeof secret !== "string" || !SECRET_RE.test(secret)) return fail(400, "Segreto non valido");
    const secretHash = await sha256(secret);

    if (action === "publish") {
      if (!validPayload(payload)) return fail(400, "Struttura dei dati non valida");
      const existing = await loadRecord(kv, token);
      if (existing && !safeEqual(existing.secretHash, secretHash)) {
        return fail(403, "Token non disponibile");
      }
      const expiresAt = new Date(Date.now() + TTL_SECONDS * 1000).toISOString();
      await kv.put(token, JSON.stringify({ secretHash, payload, expiresAt }), {
        expirationTtl: TTL_SECONDS,
      });
      return json({ ok: true, expiresAt });
    }

    if (action === "update") {
      if (!validPayload(payload)) return fail(400, "Struttura dei dati non valida");
      const existing = await loadRecord(kv, token);
      if (!existing) return json({ status: "unavailable" });
      if (!safeEqual(existing.secretHash, secretHash)) return fail(403, "Segreto non valido");
      const ttl = Math.floor((new Date(existing.expiresAt).getTime() - Date.now()) / 1000);
      if (ttl < 60) return json({ status: "unavailable" });
      await kv.put(token, JSON.stringify({ secretHash, payload, expiresAt: existing.expiresAt }), {
        expirationTtl: ttl,
      });
      return json({ ok: true, expiresAt: existing.expiresAt });
    }

    if (action === "revoke") {
      const existing = await loadRecord(kv, token);
      if (!existing) return json({ ok: true });
      if (!safeEqual(existing.secretHash, secretHash)) return fail(403, "Segreto non valido");
      await kv.delete(token);
      return json({ ok: true });
    }

    return fail(400, "Azione non valida");
  } catch {
    console.error("share: errore interno");
    return fail(500, "Errore interno del servizio di condivisione");
  }
}
