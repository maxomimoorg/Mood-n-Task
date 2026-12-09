import {
  PKMN_ASSETS_BASE_URL,
  PKMN_DATA_KEY,
  PKMN_ITEMS_KEY,
} from "./pokemonInstaller";

export interface PokemonEntry {
  id: string;
  name: string;
  displayName: string;
  dexNumber: number;
  file: string;
  rarityTier: string;
  dropRatePercent: number;
}

export interface BallEntry {
  id: string;
  name: string;
  displayName: string;
  file: string;
  rarityTier: string;
  dropRatePercent: number;
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function number(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

type RawCatalogEntry = {
  id?: unknown;
  name?: unknown;
  displayNameIt?: unknown;
  displayName?: unknown;
  dexNumber?: unknown;
  file?: unknown;
  rarityTier?: unknown;
  dropRatePercent?: unknown;
  kind?: unknown;
};

/** Il catalogo è verificato tramite sha256 durante l'installazione; qui scartiamo righe incomplete. */
export function parsePokemonEntries(raw: string | null): PokemonEntry[] {
  if (!raw) return [];
  try {
    const data = JSON.parse(raw) as { entries?: unknown };
    if (!Array.isArray(data.entries)) return [];
    return data.entries.flatMap((value): PokemonEntry[] => {
      if (!value || typeof value !== "object") return [];
      const row = value as RawCatalogEntry;
      const id = text(row.id);
      const file = text(row.file);
      if (!id || !file) return [];
      const name = text(row.name) || id;
      return [{
        id,
        name,
        displayName: text(row.displayNameIt) || text(row.displayName) || name,
        dexNumber: number(row.dexNumber),
        file,
        rarityTier: text(row.rarityTier),
        dropRatePercent: Math.max(0, number(row.dropRatePercent)),
      }];
    });
  } catch {
    return [];
  }
}

export function parseBallEntries(raw: string | null): BallEntry[] {
  if (!raw) return [];
  try {
    const data = JSON.parse(raw) as { entries?: unknown };
    if (!Array.isArray(data.entries)) return [];
    return data.entries.flatMap((value): BallEntry[] => {
      if (!value || typeof value !== "object") return [];
      const row = value as RawCatalogEntry;
      if (row.kind !== "ball") return [];
      const id = text(row.id);
      const file = text(row.file);
      if (!id || !file) return [];
      const name = text(row.name) || id;
      return [{
        id,
        name,
        displayName: text(row.displayNameIt) || name,
        file,
        rarityTier: text(row.rarityTier),
        dropRatePercent: Math.max(0, number(row.dropRatePercent)),
      }];
    });
  } catch {
    return [];
  }
}

export function readPokemonEntries(storage: Storage): PokemonEntry[] {
  return parsePokemonEntries(storage.getItem(PKMN_DATA_KEY));
}

export function readBallEntries(storage: Storage): BallEntry[] {
  return parseBallEntries(storage.getItem(PKMN_ITEMS_KEY));
}

export function pokemonImageUrl(entry: Pick<PokemonEntry, "file">): string {
  return `${PKMN_ASSETS_BASE_URL}pokemon-icons/${entry.file}`;
}

export function ballImageUrl(entry: Pick<BallEntry, "file">): string {
  return `${PKMN_ASSETS_BASE_URL}ball-icons/${entry.file}`;
}
