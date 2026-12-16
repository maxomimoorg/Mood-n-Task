import { PKMN_ASSETS_BASE_URL, PKMN_DATA_KEY, PKMN_ITEMS_KEY } from "./pokemonInstaller";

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
  /** Generazione di debutto; se manca si ricava dal numero del Pokédex. */
  generation?: number;
  /** Starter ufficiale della regione (solo forma base). */
  isStarter?: boolean;
  catchRate?: number | null;
  baseSpeed?: number | null;
  weightKg?: number | null;
  status?: string;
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
  generation?: unknown;
  isStarter?: unknown;
  catchRate?: unknown;
  baseSpeed?: unknown;
  weightKg?: unknown;
  status?: unknown;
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
      ? data.entries.filter((value): value is RawCatalogEntry =>
          Boolean(value && typeof value === "object"),
        )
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
    const kinship =
      row.kinship && typeof row.kinship === "object" ? (row.kinship as RawKinship) : {};
    return [
      {
        id,
        name,
        displayName: isMissingNo(id) ? "MissingNo" : id === "egg" ? "Uovo Pokémon" : text(row.displayNameIt) || text(row.displayName) || name,
        dexNumber: number(row.dexNumber),
        file,
        rarityTier: id === "egg" ? "rare" : isMissingNo(id) ? "mythical" : text(row.rarityTier),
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
        ...(number(row.generation) > 0 ? { generation: number(row.generation) } : {}),
        catchRate: typeof row.catchRate === "number" ? row.catchRate : null,
        baseSpeed: typeof row.baseSpeed === "number" ? row.baseSpeed : null,
        weightKg: typeof row.weightKg === "number" ? row.weightKg : null,
        status: text(row.status),
        ...(typeof row.isStarter === "boolean" ? { isStarter: row.isStarter } : {}),
      },
    ];
  });
}

export function parseBallEntries(raw: string | null): BallEntry[] {
  return parseEntries(raw).flatMap((row): BallEntry[] => {
    if (row.kind !== "ball") return [];
    const id = text(row.id);
    const file = text(row.file);
    if (!id || !file) return [];
    const name = text(row.name) || id;
    return [
      {
        id,
        name,
        displayName: ballName(id, text(row.displayName) || name),
        file,
        rarityTier: text(row.rarityTier),
        dropRatePercent: Math.max(0, number(row.dropRatePercent)),
        ...(text(row.affinity) ? { affinity: text(row.affinity) } : {}),
      },
    ];
  });
}

export function parseItemEntries(raw: string | null): ItemEntry[] {
  return parseEntries(raw).flatMap((row): ItemEntry[] => {
    if (row.kind !== "item") return [];
    const id = text(row.id);
    const file = text(row.file);
    if (!id || !file) return [];
    const name = text(row.name) || id;
    return [
      {
        id,
        name,
        displayName: text(row.displayNameIt) || text(row.displayName) || name,
        file,
        category: text(row.category),
        rarityTier: text(row.rarityTier),
        dropRatePercent: Math.max(0, number(row.dropRatePercent)),
        ...(text(row.descriptionIt) ? { descriptionIt: text(row.descriptionIt) } : {}),
      },
    ];
  });
}

/** Evoluzioni con pietra scelte dalla community, aggiunte a quelle del catalogo. */
export const COMMUNITY_ITEM_EVOLUTIONS: ItemEvolution[] = [
  { from: "eevee", item: "sun-stone", to: "espeon" },
  { from: "eevee", item: "moon-stone", to: "umbreon" },
  { from: "eevee", item: "shiny-stone", to: "sylveon" },
  { from: "haunter", item: "dusk-stone", to: "gengar" },
  { from: "cosmoem", item: "sun-stone", to: "solgaleo" },
  { from: "cosmoem", item: "moon-stone", to: "lunala" },
  { from: "phantump", item: "dusk-stone", to: "trevenant" },
];

export function parseItemEvolutions(raw: string | null): ItemEvolution[] {
  const base = parseCatalogItemEvolutions(raw);
  if (base.length === 0) return base;
  const seen = new Set(base.map((e) => `${e.from}|${e.item}|${e.to}`));
  return [...base, ...COMMUNITY_ITEM_EVOLUTIONS.filter((e) => !seen.has(`${e.from}|${e.item}|${e.to}`))];
}

function parseCatalogItemEvolutions(raw: string | null): ItemEvolution[] {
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

/** Nomi originali delle sfere (validi anche in italiano); "sfera" resta il termine generico. */
export const BALL_NAMES: Record<string, string> = {
  "poke-ball": "Poké Ball",
  "great-ball": "Great Ball",
  "ultra-ball": "Ultra Ball",
  "master-ball": "Master Ball",
  "premier-ball": "Premier Ball",
  "net-ball": "Net Ball",
  "dive-ball": "Dive Ball",
  "dusk-ball": "Dusk Ball",
  "safari-ball": "Safari Ball",
  "sport-ball": "Sport Ball",
  "fast-ball": "Fast Ball",
  "heavy-ball": "Heavy Ball",
  "moon-ball": "Moon Ball",
  "level-ball": "Level Ball",
  "love-ball": "Love Ball",
  "lure-ball": "Lure Ball",
  "friend-ball": "Friend Ball",
  "nest-ball": "Nest Ball",
  "quick-ball": "Quick Ball",
  "timer-ball": "Timer Ball",
  "repeat-ball": "Repeat Ball",
  "luxury-ball": "Luxury Ball",
  "heal-ball": "Heal Ball",
  "dream-ball": "Dream Ball",
  "beast-ball": "Beast Ball",
  "cherish-ball": "Cherish Ball",
  "park-ball": "Park Ball",
  "strange-ball": "Strange Ball",
  "lapoke-ball": "Poké Ball (Hisui)",
  "lagreat-ball": "Great Ball (Hisui)",
  "laultra-ball": "Ultra Ball (Hisui)",
  "laheavy-ball": "Heavy Ball (Hisui)",
  "laleaden-ball": "Leaden Ball",
  "lagigaton-ball": "Gigaton Ball",
  "lafeather-ball": "Feather Ball",
  "lawing-ball": "Wing Ball",
  "lajet-ball": "Jet Ball",
  "laorigin-ball": "Origin Ball",
};

export function ballName(id: string, fallback = id): string {
  return BALL_NAMES[id] ?? fallback;
}

export function isCartridge(entry: ItemEntry): boolean {
  return entry.id !== "profs-letter" && (entry.category === "cartridge" || entry.id.startsWith("cartridge-"));
}

export function isMissingNo(id: string): boolean {
  return ["question_mark", "missingno", "missing-no"].includes(id.toLowerCase());
}
/** Pikachu con il berretto di Ash: segreti come Uovo e MissingNo. */
export const CAP_PIKACHU_IDS = new Set(
  ["original", "hoenn", "sinnoh", "unova", "kalos", "alola", "partner", "world"].map((form) => `pikachu__${form}`),
);
/** Oggetto che sblocca i Pikachu con il berretto; si consuma alla loro cattura. */
export const ASH_CAP_ID = "ash-cap";
/** Sacchetto: oggetto segreto, mai nelle estrazioni ordinarie né in vendita. */
export const SEAL_BAG_ID = "seal-bag";
export function isSecretItem(entry: { id: string }): boolean {
  return entry.id === SEAL_BAG_ID;
}
/** Oggetti mostrati in griglia: quelli segreti solo se posseduti. */
export function visibleItems<T extends { id: string }>(entries: T[], owned: Record<string, number>): T[] {
  return entries.filter((entry) => !isSecretItem(entry) || (owned[entry.id] ?? 0) > 0);
}
export function uiIconUrl(name: string): string {
  return `${PKMN_ASSETS_BASE_URL}ui-icons/${name}.png`;
}
export function isSecret(entry: Pick<PokemonEntry, "id">): boolean {
  return entry.id === "egg" || isMissingNo(entry.id) || CAP_PIKACHU_IDS.has(entry.id);
}
