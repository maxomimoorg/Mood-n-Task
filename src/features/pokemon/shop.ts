import { collectionMeanRank, getAffinityMultiplier } from "./ballAffinity";
import { isCartridge, isSecret, type BallEntry, type ItemEntry, type ItemEvolution, type PokemonEntry } from "./catalog";
import { PROFS_LETTER_ID, isStarterEntry, xpForRarity, type ProgressionState } from "./progression";

/** Prezzi stabili sul catalogo, non sullo stato temporaneo dello zaino. */
export function shopQuote(entry: BallEntry | ItemEntry, kind: "ball" | "item", all: PokemonEntry[], evolutions: ItemEvolution[]) {
  const species = all.filter(p => !isSecret(p));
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
      : entry.id === "egg" ? species.filter(p => p.kinship.stage === "baby").length
      : new Set(evolutions.filter(e => e.item === entry.id).map(e => e.to)).size;
  }
  const bases = [18, 55, 140, 320, 550, 800];
  const base = bases[xpForRarity(entry.rarityTier) - 1] ?? 18;
  const cost = Math.min(999, Math.max(9, Math.round(base * multiplier / Math.sqrt(1 + targets / 12))));
  return { cost, targets, multiplier };
}

export function purchaseCollectible<T extends ProgressionState & { balls: Record<string, number> }>(state: T, entry: BallEntry | ItemEntry, kind: "ball" | "item", all: PokemonEntry[], evolutions: ItemEvolution[]): T {
  if (kind === "item" && "category" in entry && isCartridge(entry)) return state;
  const { cost } = shopQuote(entry, kind, all, evolutions);
  if ((state.xp ?? 0) < cost) return state;
  if (kind === "ball") return { ...state, xp: (state.xp ?? 0) - cost, balls: { ...state.balls, [entry.id]: (state.balls[entry.id] ?? 0) + 1 } };
  if (entry.id === "egg" && (state.pokemon["egg"] ?? state.items["egg"] ?? 0) > 0) return state;
  return { ...state, xp: (state.xp ?? 0) - cost, items: { ...state.items, [entry.id]: entry.id === "egg" ? 1 : (state.items[entry.id] ?? 0) + 1 } };
}