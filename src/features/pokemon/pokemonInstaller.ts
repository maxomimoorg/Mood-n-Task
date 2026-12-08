import { unzipSync } from 'fflate';

export const PKMN_MANIFEST_URL =
  'https://github.com/maxomimoorg/pkmn/releases/download/v1.0.0/manifest.json';
export const PKMN_CACHE_NAME = 'pkmn-assets-v1';
export const PKMN_ASSETS_BASE_URL = '/pkmn-assets/';

export interface InstallProgress {
  stage: 'manifest' | 'data' | 'assets-download' | 'assets-extract' | 'ready';
  percent: number;
  message: string;
}

export interface PokemonManifest {
  manifestVersion: number;
  releaseTag: string;
  files: {
    pokemonData: { url: string; sha256: string };
    itemsData: { url: string; sha256: string };
    assetsPackage: { url: string; sha256: string; version: string };
  };
}

async function sha256Hex(buffer: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function isPokemonModuleInstalled(): Promise<boolean> {
  const cache = await caches.open(PKMN_CACHE_NAME);
  const match = await cache.match(`${PKMN_ASSETS_BASE_URL}pokemon-icons/1.png`);
  const hasData = localStorage.getItem('pkmn_pokemon_data') !== null;
  return Boolean(match && hasData);
}

export async function installPokemonModule(
  onProgress?: (p: InstallProgress) => void
): Promise<void> {
  // 1. Lettura Manifest
  onProgress?.({ stage: 'manifest', percent: 10, message: 'Verifica versione...' });
  const manifestRes = await fetch(PKMN_MANIFEST_URL);
  if (!manifestRes.ok) throw new Error('Impossibile recuperare il manifest di PKMN');
  const manifest: PokemonManifest = await manifestRes.json();

  // 2. Download e verifica dati JSON
  onProgress?.({ stage: 'data', percent: 25, message: 'Download catalogo Pokémon...' });
  const [pkmnRes, itemsRes] = await Promise.all([
    fetch(manifest.files.pokemonData.url),
    fetch(manifest.files.itemsData.url),
  ]);

  const [pkmnBuf, itemsBuf] = await Promise.all([
    pkmnRes.arrayBuffer(),
    itemsRes.arrayBuffer(),
  ]);

  if ((await sha256Hex(pkmnBuf)) !== manifest.files.pokemonData.sha256) {
    throw new Error('Integrità catalogo Pokémon fallita');
  }
  if ((await sha256Hex(itemsBuf)) !== manifest.files.itemsData.sha256) {
    throw new Error('Integrità catalogo strumenti fallita');
  }

  // Salvataggio cataloghi (LocalStorage o Dexie/IndexedDB)
  localStorage.setItem('pkmn_pokemon_data', new TextDecoder().decode(pkmnBuf));
  localStorage.setItem('pkmn_items_data', new TextDecoder().decode(itemsBuf));

  // 3. Download archivio grafiche (~1.9 MB)
  onProgress?.({ stage: 'assets-download', percent: 50, message: 'Download icone (~1.9 MB)...' });
  const zipRes = await fetch(manifest.files.assetsPackage.url);
  const zipBuf = await zipRes.arrayBuffer();

  if ((await sha256Hex(zipBuf)) !== manifest.files.assetsPackage.sha256) {
    throw new Error('Integrità pacchetto asset fallita');
  }

  // 4. Decompressione nella Cache API
  onProgress?.({ stage: 'assets-extract', percent: 80, message: 'Estrazione 1.492 icone...' });
  const unzipped = unzipSync(new Uint8Array(zipBuf));
  const cache = await caches.open(PKMN_CACHE_NAME);

  const putPromises: Promise<void>[] = [];
  for (const [path, content] of Object.entries(unzipped)) {
    if (!path.endsWith('/')) {
      const mime = path.endsWith('.png') ? 'image/png' : 'application/octet-stream';
      const response = new Response(content, {
        headers: {
          'Content-Type': mime,
          'Content-Length': content.byteLength.toString(),
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      });
      putPromises.push(cache.put(`${PKMN_ASSETS_BASE_URL}${path}`, response));
    }
  }

  await Promise.all(putPromises);
  localStorage.setItem('pkmn_installed_version', manifest.releaseTag);

  onProgress?.({ stage: 'ready', percent: 100, message: 'Modulo installato con successo!' });
}

export async function uninstallPokemonModule(): Promise<void> {
  await caches.delete(PKMN_CACHE_NAME);
  localStorage.removeItem('pkmn_pokemon_data');
  localStorage.removeItem('pkmn_items_data');
  localStorage.removeItem('pkmn_installed_version');
}
