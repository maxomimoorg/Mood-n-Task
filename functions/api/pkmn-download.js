/**
 * Cloudflare Pages Function: /api/pkmn-download?file=...
 * GitHub Releases non invia header CORS: questo endpoint scarica il file lato server
 * dalla release maxomimoorg/pkmn v1.0.0 e lo inoltra al browser con CORS e cache pubblica.
 * Solo i file in ALLOWED sono accettati (niente proxy aperto).
 */
const RELEASE_BASE = "https://github.com/maxomimoorg/pkmn/releases/download/v1.0.0/";
const ALLOWED = {
  "manifest.json": "application/json; charset=utf-8",
  "pokemon.json": "application/json; charset=utf-8",
  "items.json": "application/json; charset=utf-8",
  "pkmn-assets-v1.zip": "application/zip",
};

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

export async function onRequest({ request }) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (request.method !== "GET") {
    return new Response("Metodo non consentito", { status: 405, headers: CORS });
  }
  const file = new URL(request.url).searchParams.get("file") ?? "";
  const type = Object.prototype.hasOwnProperty.call(ALLOWED, file) ? ALLOWED[file] : null;
  if (!type) return new Response("File non disponibile", { status: 400, headers: CORS });

  let upstream;
  try {
    upstream = await fetch(RELEASE_BASE + file, { redirect: "follow" });
  } catch {
    return new Response("GitHub non raggiungibile", { status: 502, headers: CORS });
  }
  if (!upstream.ok || !upstream.body) {
    return new Response(`GitHub ha risposto ${upstream.status}`, { status: 502, headers: CORS });
  }
  const headers = {
    ...CORS,
    "Content-Type": type,
    // Il manifest può cambiare; i file della release sono immutabili.
    "Cache-Control":
      file === "manifest.json" ? "public, max-age=3600" : "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
  };
  const length = upstream.headers.get("content-length");
  if (length) headers["Content-Length"] = length;
  return new Response(upstream.body, { status: 200, headers });
}
