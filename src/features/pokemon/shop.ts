import { collectionMeanRank, getAffinityMultiplier } from "./ballAffinity";
import { ASH_CAP_ID, CAP_PIKACHU_IDS, isCartridge, isSecret, isSecretItem, type BallEntry, type ItemEntry, type ItemEvolution, type PokemonEntry } from "./catalog";
import { PROFS_LETTER_ID, isStarterEntry, pokemonGeneration, xpForRarity, type ProgressionState } from "./progression";

export const SHOP_MIN_XP = 9;
export const SHOP_MAX_XP = 666;
export const SHOP_ANCHOR_MIN = "poke-ball";
export const SHOP_ANCHOR_MAX = "laorigin-ball";
export type ShopCatalog = { balls: BallEntry[]; items: ItemEntry[] };
type Kind = "ball" | "item";

/** L'Uovo è un Pokémon: mai in vendita. Le cartucce non si acquistano. */
export function isShopEntry(entry: BallEntry | ItemEntry, kind: Kind) {
  if (entry.id === "egg" || isSecretItem(entry)) return false;
  return !(kind === "item" && "category" in entry && isCartridge(entry));
}

const BASES = [18, 55, 140, 320, 550, 800];

interface ScoreContext {
  species: PokemonEntry[];
  capPikachu: PokemonEntry[];
  byId: Map<string, PokemonEntry>;
  evolutions: ItemEvolution[];
  genSize: Map<number, number>;
  inventory: { pokemon: Record<string, number>; items: Record<string, number>; pokemonDraws: number };
  mean: number;
}

function scoreContext(all: PokemonEntry[], evolutions: ItemEvolution[]): ScoreContext {
  const species = all.filter((p) => !isSecret(p));
  const genSize = new Map<number, number>();
  for (const p of species) {
    if (p.kinship.isAlternativeForm) continue;
    const g = pokemonGeneration(p);
    genSize.set(g, (genSize.get(g) ?? 0) + 1);
  }
  const inventory = { pokemon: Object.fromEntries(species.map((p) => [p.id, 1])), items: Object.fromEntries(evolutions.map((e) => [e.item, 1])), pokemonDraws: 60 };
  return { species, capPikachu: all.filter((p) => CAP_PIKACHU_IDS.has(p.id)), byId: new Map(species.map((p) => [p.id, p])), evolutions, genSize, inventory, mean: collectionMeanRank(species, inventory) };
}

/** K = media sui bersagli di R_tier × (1 + 100 / N_gen). */
export function itemTargetFactor(targets: PokemonEntry[], genSize: Map<number, number>): number {
  if (targets.length === 0) return 1;
  const sum = targets.reduce((acc, p) => acc + xpForRarity(p.rarityTier) * (1 + 100 / Math.max(1, genSize.get(pokemonGeneration(p)) ?? 1)), 0);
  return sum / targets.length;
}

/**
 * Punteggio grezzo:
 * - sfere: S = base × multiplier / √(1 + targets/12)
 * - oggetti: S = base × multiplier × 1.35 × K / √(1 + targets/8)
 */
function rawScore(entry: BallEntry | ItemEntry, kind: Kind, ctx: ScoreContext) {
  const base = BASES[xpForRarity(entry.rarityTier) - 1] ?? 18;
  if (kind === "ball") {
    const affinities = ctx.species
      .map((p) => getAffinityMultiplier(entry.id, p, ctx.inventory, ctx.mean, ctx.byId, ctx.evolutions))
      .filter((m) => m > 1);
    const targets = affinities.length;
    const multiplier = targets ? affinities.reduce((s, m) => s + m, 0) / targets : 1;
    return { score: (base * multiplier) / Math.sqrt(1 + targets / 12), targets, multiplier };
  }
  const targetEntries = entry.id === PROFS_LETTER_ID
    ? ctx.species.filter(isStarterEntry)
    : entry.id === ASH_CAP_ID ? ctx.capPikachu
    : [...new Set(ctx.evolutions.filter((e) => e.item === entry.id).map((e) => e.to))].map((id) => ctx.byId.get(id)).filter((p): p is PokemonEntry => !!p);
  const targets = targetEntries.length;
  const multiplier = 1;
  const k = itemTargetFactor(targetEntries, ctx.genSize);
  return { score: (base * multiplier * 1.35 * k) / Math.sqrt(1 + targets / 8), targets, multiplier };
}

export interface ShopPrices {
  prices: Map<string, number>;
  info: Map<string, { targets: number; multiplier: number }>;
  min: number;
  max: number;
  ceiling: number;
  ctx: ScoreContext;
}

function interpolate(id: string, score: number, min: number, max: number, ceiling: number): number {
  if (id === SHOP_ANCHOR_MIN) return SHOP_MIN_XP;
  if (id === SHOP_ANCHOR_MAX) return SHOP_MAX_XP;
  const t = max > min ? (score - min) / (max - min) : 0;
  const cost = Math.round(SHOP_MIN_XP + Math.min(1, Math.max(0, t)) * (SHOP_MAX_XP - SHOP_MIN_XP));
  // La Origin Ball, se presente nel catalogo, resta l'unico prezzo a 666 XP.
  return Math.min(ceiling, Math.max(SHOP_MIN_XP, cost));
}

const cache = new WeakMap<PokemonEntry[], { evolutions: ItemEvolution[]; balls: BallEntry[]; items: ItemEntry[]; value: ShopPrices }>();

/** Precalcola una volta per catalogo tutti i prezzi in una Map<id, XP>. */
export function shopPrices(all: PokemonEntry[], evolutions: ItemEvolution[], catalog: ShopCatalog): ShopPrices {
  const hit = cache.get(all);
  if (hit && hit.evolutions === evolutions && hit.balls === catalog.balls && hit.items === catalog.items) return hit.value;
  const ctx = scoreContext(all, evolutions);
  const rows = [
    ...catalog.balls.filter((b) => isShopEntry(b, "ball")).map((b) => ({ id: b.id, ...rawScore(b, "ball", ctx) })),
    ...catalog.items.filter((i) => isShopEntry(i, "item")).map((i) => ({ id: i.id, ...rawScore(i, "item", ctx) })),
  ];
  const scores = rows.map((r) => r.score);
  const min = scores.length ? Math.min(...scores) : 0;
  const max = scores.length ? Math.max(...scores) : 0;
  const ceiling = rows.some((r) => r.id === SHOP_ANCHOR_MAX) ? SHOP_MAX_XP - 1 : SHOP_MAX_XP;
  const prices = new Map<string, number>();
  const info = new Map<string, { targets: number; multiplier: number }>();
  for (const r of rows) {
    prices.set(r.id, interpolate(r.id, r.score, min, max, ceiling));
    info.set(r.id, { targets: r.targets, multiplier: r.multiplier });
  }
  const value = { prices, info, min, max, ceiling, ctx };
  cache.set(all, { evolutions, balls: catalog.balls, items: catalog.items, value });
  return value;
}

/** Lettura O(1) dalla mappa precalcolata. */
export function shopQuote(entry: BallEntry | ItemEntry, kind: Kind, all: PokemonEntry[], evolutions: ItemEvolution[], catalog?: ShopCatalog) {
  const table = shopPrices(all, evolutions, catalog ?? { balls: kind === "ball" ? [entry as BallEntry] : [], items: kind === "item" ? [entry as ItemEntry] : [] });
  const cost = table.prices.get(entry.id);
  const info = table.info.get(entry.id);
  if (cost !== undefined && info) return { cost, ...info };
  // Voce fuori catalogo: stesso intervallo, senza ricalcolare il resto.
  const own = rawScore(entry, kind, table.ctx);
  return { cost: interpolate(entry.id, own.score, table.min, table.max, table.ceiling), targets: own.targets, multiplier: own.multiplier };
}

export function purchaseCollectible<T extends ProgressionState & { balls: Record<string, number> }>(state: T, entry: BallEntry | ItemEntry, kind: Kind, all: PokemonEntry[], evolutions: ItemEvolution[], catalog?: ShopCatalog): T {
  if (!isShopEntry(entry, kind)) return state;
  const { cost } = shopQuote(entry, kind, all, evolutions, catalog);
  if ((state.xp ?? 0) < cost) return state;
  if (kind === "ball") return { ...state, xp: (state.xp ?? 0) - cost, balls: { ...state.balls, [entry.id]: (state.balls[entry.id] ?? 0) + 1 } };
  return { ...state, xp: (state.xp ?? 0) - cost, items: { ...state.items, [entry.id]: (state.items[entry.id] ?? 0) + 1 } };
}
