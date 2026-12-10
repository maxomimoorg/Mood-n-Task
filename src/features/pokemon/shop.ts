import { collectionMeanRank, getAffinityMultiplier } from "./ballAffinity";
import { isCartridge, isSecret, type BallEntry, type ItemEntry, type ItemEvolution, type PokemonEntry } from "./catalog";
import { PROFS_LETTER_ID, isStarterEntry, xpForRarity, type ProgressionState } from "./progression";

export const SHOP_MIN_XP = 9;
export const SHOP_MAX_XP = 666;
export type ShopCatalog = { balls: BallEntry[]; items: ItemEntry[] };

/** L'Uovo è un Pokémon: mai in vendita. Le cartucce non si acquistano. */
export function isShopEntry(entry: BallEntry | ItemEntry, kind: "ball" | "item") {
  if (entry.id === "egg") return false;
  return !(kind === "item" && "category" in entry && isCartridge(entry));
}

/** Punteggio grezzo S = (base × multiplier) / √(1 + targets / 12). */
function rawScore(entry: BallEntry | ItemEntry, kind: "ball" | "item", species: PokemonEntry[], evolutions: ItemEvolution[]) {
  let targets = 0;
  let multiplier = 1;
  if (kind === "ball") {
    const inventory = { pokemon: Object.fromEntries(species.map(p => [p.id, 1])), items: Object.fromEntries(evolutions.map(e => [e.item, 1])), pokemonDraws: 60 };
    const byId = new Map(species.map(p => [p.id, p]));
    const mean = collectionMeanRank(species, inventory);
    const affinities = species.map(p => getAffinityMultiplier(entry.id, p, inventory, mean, byId, evolutions)).filter(m => m > 1);
    targets = affinities.length;
    multiplier = affinities.length ? affinities.reduce((sum, m) => sum + m, 0) / affinities.length : 1;
  } else {
    targets = entry.id === PROFS_LETTER_ID
      ? species.filter(isStarterEntry).length
      : new Set(evolutions.filter(e => e.item === entry.id).map(e => e.to)).size;
  }
  const bases = [18, 55, 140, 320, 550, 800];
  const base = bases[xpForRarity(entry.rarityTier) - 1] ?? 18;
  return { score: (base * multiplier) / Math.sqrt(1 + targets / 12), targets, multiplier };
}

/** Prezzi stabili sul catalogo: interpolazione lineare di S tra S_min → 9 XP e S_max → 666 XP. */
export function shopQuote(entry: BallEntry | ItemEntry, kind: "ball" | "item", all: PokemonEntry[], evolutions: ItemEvolution[], catalog?: ShopCatalog) {
  const species = all.filter(p => !isSecret(p));
  const own = rawScore(entry, kind, species, evolutions);
  const pool = [
    ...(catalog?.balls ?? []).filter(b => isShopEntry(b, "ball")).map(b => rawScore(b, "ball", species, evolutions).score),
    ...(catalog?.items ?? []).filter(i => isShopEntry(i, "item")).map(i => rawScore(i, "item", species, evolutions).score),
    own.score,
  ];
  const min = Math.min(...pool), max = Math.max(...pool);
  const t = max > min ? (own.score - min) / (max - min) : 0;
  const cost = Math.round(SHOP_MIN_XP + t * (SHOP_MAX_XP - SHOP_MIN_XP));
  return { cost, targets: own.targets, multiplier: own.multiplier };
}

export function purchaseCollectible<T extends ProgressionState & { balls: Record<string, number> }>(state: T, entry: BallEntry | ItemEntry, kind: "ball" | "item", all: PokemonEntry[], evolutions: ItemEvolution[], catalog?: ShopCatalog): T {
  if (!isShopEntry(entry, kind)) return state;
  const { cost } = shopQuote(entry, kind, all, evolutions, catalog);
  if ((state.xp ?? 0) < cost) return state;
  if (kind === "ball") return { ...state, xp: (state.xp ?? 0) - cost, balls: { ...state.balls, [entry.id]: (state.balls[entry.id] ?? 0) + 1 } };
  return { ...state, xp: (state.xp ?? 0) - cost, items: { ...state.items, [entry.id]: (state.items[entry.id] ?? 0) + 1 } };
}