import {
  PKMN_ASSETS_BASE_URL,
  PKMN_DATA_KEY,
  PKMN_ITEMS_KEY,
} from "./pokemonInstaller";

export interface PokemonKinship {
  stage: string;
  rank: number;
  isMega: boolean;
  isGigamax: boolean;
  isAlternativeForm: boolean;
}

export interface PokemonEntry {
  id: string;
  name: string;
  displayName: string;
  dexNumber: number;
  file: string;
  rarityTier: string;
  dropRatePercent: number;
  evolvesFromId: string | null;
  baseLineId: string;
  kinship: PokemonKinship;
  /** Tipi elementali in inglese (es. "grass"), nell'ordine del catalogo. */
  types: string[];
}

export interface BallEntry {
  id: string;
  name: string;
  displayName: string;
  file: string;
  rarityTier: string;
  dropRatePercent: number;
  /** Pokémon favoriti nella cattura, se il catalogo lo riporta. */
  affinity?: string;
}

export interface ItemEntry {
  id: string;
  name: string;
  displayName: string;
  file: string;
  category: string;
  rarityTier?: string;
  dropRatePercent?: number;
  descriptionIt?: string;
}

export interface ItemEvolution {
  from: string;
  item: string;
  to: string;
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function number(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function boolean(value: unknown): boolean {
  return value === true;
}

type RawKinship = {
  stage?: unknown;
  rank?: unknown;
  isMega?: unknown;
  isGigamax?: unknown;
  isAlternativeForm?: unknown;
};

type RawCatalogEntry = {
  id?: unknown;
  name?: unknown;
  displayNameIt?: unknown;
  displayName?: unknown;
  dexNumber?: unknown;
  file?: unknown;
  rarityTier?: unknown;
  dropRatePercent?: unknown;
  category?: unknown;
  kind?: unknown;
  affinity?: unknown;
  descriptionIt?: unknown;
  evolvesFromId?: unknown;
  baseLineId?: unknown;
  kinship?: unknown;
  types?: unknown;
};

type RawItemEvolution = {
  from?: unknown;
  item?: unknown;
  to?: unknown;
};

function parseEntries(raw: string | null): RawCatalogEntry[] {
  if (!raw) return [];
  try {
    const data = JSON.parse(raw) as { entries?: unknown };
    return Array.isArray(data.entries)
      ? data.entries.filter((value): value is RawCatalogEntry => Boolean(value && typeof value === "object"))
      : [];
  } catch {
    return [];
  }
}

/** Il catalogo è verificato tramite sha256 durante l'installazione; qui scartiamo righe incomplete. */
export function parsePokemonEntries(raw: string | null): PokemonEntry[] {
  return parseEntries(raw).flatMap((row): PokemonEntry[] => {
    const id = text(row.id);
    const file = text(row.file);
    if (!id || !file) return [];
    const name = text(row.name) || id;
    const kinship = row.kinship && typeof row.kinship === "object"
      ? row.kinship as RawKinship
      : {};
    return [{
      id,
      name,
      displayName: text(row.displayNameIt) || text(row.displayName) || name,
      dexNumber: number(row.dexNumber),
      file,
      rarityTier: text(row.rarityTier),
      dropRatePercent: Math.max(0, number(row.dropRatePercent)),
      evolvesFromId: text(row.evolvesFromId) || null,
      baseLineId: text(row.baseLineId) || id,
      kinship: {
        stage: text(kinship.stage),
        rank: number(kinship.rank),
        isMega: boolean(kinship.isMega),
        isGigamax: boolean(kinship.isGigamax),
        isAlternativeForm: boolean(kinship.isAlternativeForm),
      },
      types: Array.isArray(row.types)
        ? row.types.filter((t): t is string => typeof t === "string" && t.length > 0)
        : [],
    }];
  });
}

export function parseBallEntries(raw: string | null): BallEntry[] {
  return parseEntries(raw).flatMap((row): BallEntry[] => {
    if (row.kind !== "ball") return [];
    const id = text(row.id);
    const file = text(row.file);
    if (!id || !file) return [];
    const name = text(row.name) || id;
    return [{
      id,
      name,
      displayName: sphereName(text(row.displayNameIt) || name),
      file,
      rarityTier: text(row.rarityTier),
      dropRatePercent: Math.max(0, number(row.dropRatePercent)),
      ...(text(row.affinity) ? { affinity: text(row.affinity) } : {}),
    }];
  });
}

export function parseItemEntries(raw: string | null): ItemEntry[] {
  return parseEntries(raw).flatMap((row): ItemEntry[] => {
    if (row.kind !== "item") return [];
    const id = text(row.id);
    const file = text(row.file);
    if (!id || !file) return [];
    const name = text(row.name) || id;
    return [{
      id,
      name,
      displayName: text(row.displayNameIt) || text(row.displayName) || name,
      file,
      category: text(row.category),
      rarityTier: text(row.rarityTier),
      dropRatePercent: Math.max(0, number(row.dropRatePercent)),
      ...(text(row.descriptionIt) ? { descriptionIt: text(row.descriptionIt) } : {}),
    }];
  });
}

export function parseItemEvolutions(raw: string | null): ItemEvolution[] {
  if (!raw) return [];
  try {
    const data = JSON.parse(raw) as { itemEvolutions?: unknown };
    if (!Array.isArray(data.itemEvolutions)) return [];
    return data.itemEvolutions.flatMap((value): ItemEvolution[] => {
      if (!value || typeof value !== "object") return [];
      const row = value as RawItemEvolution;
      const from = text(row.from);
      const item = text(row.item);
      const to = text(row.to);
      return from && item && to ? [{ from, item, to }] : [];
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

export function readItemEntries(storage: Storage): ItemEntry[] {
  return parseItemEntries(storage.getItem(PKMN_ITEMS_KEY));
}

export function readItemEvolutions(storage: Storage): ItemEvolution[] {
  return parseItemEvolutions(storage.getItem(PKMN_ITEMS_KEY));
}

export function pokemonImageUrl(entry: Pick<PokemonEntry, "file">): string {
  return `${PKMN_ASSETS_BASE_URL}pokemon-icons/${entry.file}`;
}

export function ballImageUrl(entry: Pick<BallEntry, "file">): string {
  return `${PKMN_ASSETS_BASE_URL}ball-icons/${entry.file}`;
}

export function itemImageUrl(entry: Pick<ItemEntry, "file">): string {
  return `${PKMN_ASSETS_BASE_URL}item-icons/${entry.file}`;
}

/** Terminologia italiana condivisa anche dalle ricompense. */
export function sphereName(name: string): string {
  return name.replace(/balls/gi, "Sfere").replace(/ball/gi, "Sfera");
}

export function isCartridge(entry: ItemEntry): boolean {
  return entry.category === "cartridge" || entry.id === "profs-letter";
}
