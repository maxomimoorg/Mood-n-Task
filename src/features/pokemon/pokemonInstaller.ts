

/** Endpoint locale che inoltra i file della release GitHub con header CORS. */
export const PKMN_DOWNLOAD_ENDPOINT = "/api/pkmn-download";
export const PKMN_CACHE_NAME = "pkmn-assets-v1";
export const PKMN_ASSETS_BASE_URL = "/pkmn-assets/";
export const PKMN_DATA_KEY = "pkmn_pokemon_data";
export const PKMN_ITEMS_KEY = "pkmn_items_data";
export const PKMN_VERSION_KEY = "pkmn_installed_version";
/** Release pkmn servita da /api/pkmn-download: tenerla uguale a RELEASE_BASE in functions/api/pkmn-download.js. */
export const PKMN_RELEASE = "v1.1.1";
export const PKMN_MODULE_EVENT = "pkmn:module-changed";
/** Spazio indicativo occupato dal modulo (cataloghi + icone). */
export const PKMN_APPROX_SIZE_LABEL = "~2,7 MB";

export interface InstallProgress {
  stage: "manifest" | "data" | "assets-download" | "assets-extract" | "ready";
  percent: number;
  message: string;
}

type ManifestFile = { url: string; sha256: string; sizeBytes?: number };
export interface PokemonManifest {
  schemaVersion: number;
  release: string;
  assets: ManifestFile & { version: string; fileCount?: number };
  data: { pokemon: ManifestFile; items: ManifestFile };
}

export function downloadUrl(file: string): string {
  // La versione nell'indirizzo evita che una copia in cache della release precedente venga riusata.
  return `${PKMN_DOWNLOAD_ENDPOINT}?file=${encodeURIComponent(file)}&v=${PKMN_RELEASE}`;
}

/** Nome del file a partire dall'URL della release indicato nel manifest. */
export function fileNameFromUrl(url: string): string {
  return url.split("?")[0]!.split("/").pop() ?? "";
}

async function sha256Hex(buffer: ArrayBuffer | Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", buffer as BufferSource);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function fetchBytes(
  file: string,
  onChunk?: (loaded: number, total: number) => void,
): Promise<Uint8Array> {
  const res = await fetch(downloadUrl(file), { cache: "no-store" });
  if (!res.ok) throw new Error(`Download di ${file} non riuscito (${res.status})`);
  const total = Number(res.headers.get("content-length") ?? 0);
  if (!res.body || !onChunk) return new Uint8Array(await res.arrayBuffer());
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.byteLength;
    onChunk(loaded, total);
  }
  const out = new Uint8Array(loaded);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

async function verify(bytes: Uint8Array, expected: string, label: string) {
  if ((await sha256Hex(bytes)) !== expected.toLowerCase()) {
    throw new Error(`Verifica integrità fallita: ${label}`);
  }
}

export function isPokemonModuleFlagged(): boolean {
  if (typeof localStorage === "undefined") return false;
  return localStorage.getItem(PKMN_VERSION_KEY) !== null;
}

/** Vero quando il modulo è installato ma con i dati di una release precedente. */
export function isPokemonModuleOutdated(): boolean {
  if (typeof localStorage === "undefined") return false;
  const installed = localStorage.getItem(PKMN_VERSION_KEY);
  return installed !== null && installed !== PKMN_RELEASE;
}

export async function isPokemonModuleInstalled(): Promise<boolean> {
  if (typeof caches === "undefined" || !isPokemonModuleFlagged()) return false;
  const cache = await caches.open(PKMN_CACHE_NAME);
  const match = await cache.match(`${PKMN_ASSETS_BASE_URL}pokedex-frame-1.png`);
  return Boolean(match && localStorage.getItem(PKMN_DATA_KEY));
}

export async function installPokemonModule(
  onProgress?: (p: InstallProgress) => void,
): Promise<void> {
  onProgress?.({ stage: "manifest", percent: 5, message: "Verifica versione…" });
  const manifest = JSON.parse(
    new TextDecoder().decode(await fetchBytes("manifest.json")),
  ) as PokemonManifest;
  if (!manifest?.data?.pokemon || !manifest?.data?.items || !manifest?.assets || manifest.release !== PKMN_RELEASE) throw new Error("Manifest non valido o versione inattesa");

  onProgress?.({ stage: "data", percent: 15, message: "Download cataloghi Pokémon e strumenti…" });
  const [pkmnBuf, itemsBuf] = await Promise.all([
    fetchBytes(fileNameFromUrl(manifest.data.pokemon.url)),
    fetchBytes(fileNameFromUrl(manifest.data.items.url)),
  ]);
  await verify(pkmnBuf, manifest.data.pokemon.sha256, "catalogo Pokémon");
  await verify(itemsBuf, manifest.data.items.sha256, "catalogo strumenti");

  onProgress?.({ stage: "assets-download", percent: 30, message: "Download icone…" });
  const zip = await fetchBytes(fileNameFromUrl(manifest.assets.url), (loaded, total) => {
    const size = total || manifest.assets.sizeBytes || 2_000_000;
    const pct = 30 + Math.min(1, loaded / size) * 40;
    onProgress?.({
      stage: "assets-download",
      percent: Math.round(pct),
      message: `Download icone… ${(loaded / 1048576).toFixed(1)} MB`,
    });
  });
  await verify(zip, manifest.assets.sha256, "pacchetto icone");

  onProgress?.({ stage: "assets-extract", percent: 75, message: "Estrazione icone…" });
  const { unzipSync } = await import("fflate");
  const unzipped = unzipSync(zip);
  const entries = Object.entries(unzipped).filter(([path]) => !path.endsWith("/"));
  const stagingName = `${PKMN_CACHE_NAME}-staging`;
  await caches.delete(stagingName);
  const cache = await caches.open(stagingName);
  try {
  let done = 0;
  const BATCH = 100;
  for (let i = 0; i < entries.length; i += BATCH) {
    await Promise.all(
      entries.slice(i, i + BATCH).map(([path, content]) =>
        cache.put(
          `${PKMN_ASSETS_BASE_URL}${path}`,
          new Response(content as BufferSource, {
            headers: {
              "Content-Type": path.endsWith(".png") ? "image/png" : "application/octet-stream",
              "Cache-Control": "public, max-age=31536000, immutable",
            },
          }),
        ),
      ),
    );
    done += Math.min(BATCH, entries.length - i);
    onProgress?.({
      stage: "assets-extract",
      percent: Math.round(75 + (done / entries.length) * 23),
      message: `Estrazione icone… ${done}/${entries.length}`,
    });
  }

  // Commit only after all staged assets are available. Keep a disk backup for rollback.
  const backupName = `${PKMN_CACHE_NAME}-backup`;
  await caches.delete(backupName);
  const live = await caches.open(PKMN_CACHE_NAME);
  const backup = await caches.open(backupName);
  const oldKeys = await live.keys();
  for (const key of oldKeys) {
    const response = await live.match(key);
    if (response) await backup.put(key, response);
  }
  const dataKeys = [PKMN_DATA_KEY, PKMN_ITEMS_KEY, PKMN_VERSION_KEY];
  const oldData = dataKeys.map((key) => localStorage.getItem(key));
  try {
    for (const key of await cache.keys()) {
      const response = await cache.match(key);
      if (response) await live.put(key, response);
    }
    localStorage.setItem(PKMN_DATA_KEY, new TextDecoder().decode(pkmnBuf));
    localStorage.setItem(PKMN_ITEMS_KEY, new TextDecoder().decode(itemsBuf));
    localStorage.setItem(PKMN_VERSION_KEY, manifest.release);
  } catch (error) {
    await caches.delete(PKMN_CACHE_NAME);
    const restored = await caches.open(PKMN_CACHE_NAME);
    for (const key of await backup.keys()) {
      const response = await backup.match(key);
      if (response) await restored.put(key, response);
    }
    dataKeys.forEach((key, index) => {
      const value = oldData[index];
      if (value == null) localStorage.removeItem(key); else localStorage.setItem(key, value);
    });
    throw error;
  } finally { await caches.delete(backupName); }
  window.dispatchEvent(new Event(PKMN_MODULE_EVENT));
  onProgress?.({ stage: "ready", percent: 100, message: "Modulo installato" });
  } finally { await caches.delete(stagingName); }
}

export async function uninstallPokemonModule(): Promise<void> {
  if (typeof caches !== "undefined") await caches.delete(PKMN_CACHE_NAME);
  localStorage.removeItem(PKMN_DATA_KEY);
  localStorage.removeItem(PKMN_ITEMS_KEY);
  localStorage.removeItem(PKMN_VERSION_KEY);
}
