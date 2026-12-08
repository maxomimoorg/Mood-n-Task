/// <reference lib="webworker" />
/**
 * Service worker dell'app: rende possibile aprire e usare l'app senza connessione.
 * - Le risorse statiche (script, stili, icone) sono salvate al primo avvio.
 * - Le pagine principali vengono salvate subito dopo l'installazione (best effort).
 * - Senza rete si usa la copia salvata; la pagina ospite /v/ resta online.
 */
import { precacheAndRoute, cleanupOutdatedCaches } from "workbox-precaching";

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: Array<unknown> };

const HTML_CACHE = "html-shell";
const ASSET_CACHE = "assets";
const SHELL_PAGES = ["/oggi", "/calendario", "/grafici"];
const FALLBACK_PAGE = "/oggi";

precacheAndRoute(self.__WB_MANIFEST as never);
cleanupOutdatedCaches();

async function cacheShellPages() {
  const cache = await caches.open(HTML_CACHE);
  await Promise.allSettled(
    SHELL_PAGES.map(async (page) => {
      try {
        const response = await fetch(page, { cache: "reload", credentials: "same-origin" });
        if (response.ok) await cache.put(page, response.clone());
      } catch {
        // senza rete durante l'installazione: si riproverà alla prima visita
      }
    }),
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(cacheShellPages().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

function normalizePath(url: URL): string {
  const path = url.pathname.replace(/\/+$/, "");
  return path === "" ? "/" : path;
}

async function handleNavigation(request: Request): Promise<Response> {
  const cache = await caches.open(HTML_CACHE);
  const url = new URL(request.url);
  const key = normalizePath(url);
  try {
    const network = await fetch(request);
    if (network.ok) {
      void cache.put(key, network.clone());
      void cacheShellPages();
    }
    return network;
  } catch {
    return (
      (await cache.match(key)) ??
      (await cache.match(FALLBACK_PAGE)) ??
      new Response("Offline", { status: 503, headers: { "content-type": "text/plain" } })
    );
  }
}

async function handleAsset(request: Request): Promise<Response> {
  const cache = await caches.open(ASSET_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) void cache.put(request, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/_serverFn") || url.pathname.startsWith("/api")) return;

  if (request.mode === "navigate") {
    // La sessione ospite richiede sempre internet.
    if (url.pathname.startsWith("/v/")) return;
    event.respondWith(handleNavigation(request));
    return;
  }

  if (["script", "style", "font", "image"].includes(request.destination)) {
    event.respondWith(handleAsset(request));
// Nel Service Worker di Mood n Task (sw.js / workbox)
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.pathname.startsWith('/pkmn-assets/')) {
    event.respondWith(
      caches.open('pkmn-assets-v1').then((cache) =>
        cache.match(event.request).then((res) => res || fetch(event.request))
      )
    );
  }
});
