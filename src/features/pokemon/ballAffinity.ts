import type { BallEntry, PokemonEntry, ItemEvolution } from "./catalog";
import type { CollectionState } from "./collection";
type AffinityInventory = Pick<CollectionState, "pokemon" | "items"> & { pokemonDraws: number };
export function collectionMeanRank(entries: PokemonEntry[], inventory: AffinityInventory): number {
  const owned = new Set(Object.keys(inventory.pokemon));
  const ranks = entries
    .filter((e) => owned.has(e.id) && e.kinship)
    .map((e) => e.kinship?.rank ?? 0);
  return ranks.length ? ranks.reduce((a, b) => a + b, 0) / ranks.length : 0;
}
/** Game affinities, not battle capture formulae. Only quantities >0 and active switches apply. */
/** Elemental types of every owned Pokémon (Repeat Ball rule). */
export function ownedTypes(
  inventory: AffinityInventory,
  byId?: Map<string, PokemonEntry>,
): Set<string> {
  const out = new Set<string>();
  if (!byId) return out;
  for (const id of Object.keys(inventory.pokemon))
    for (const t of byId.get(id)?.types ?? []) out.add(t);
  return out;
}
/** Park Ball rule: the species' line (baseLineId) or direct pre-evolution is already owned. */
export function sharesOwnedLine(
  p: PokemonEntry,
  inventory: AffinityInventory,
  byId?: Map<string, PokemonEntry>,
): boolean {
  const owned = new Set(Object.keys(inventory.pokemon));
  if (p.evolvesFromId && owned.has(p.evolvesFromId)) return true;
  if (owned.has(p.baseLineId) && p.baseLineId !== p.id) return true;
  if (!byId) return false;
  for (const id of owned) {
    const o = byId.get(id);
    if (o && o.id !== p.id && o.baseLineId === p.baseLineId) return true;
  }
  return false;
}
export const PARK_BALL_XP_MULTIPLIER = 2;
export function getAffinityMultiplier(
  ball: BallEntry | string,
  p: PokemonEntry,
  inventory: AffinityInventory,
  meanRank = 0,
  entriesById?: Map<string, PokemonEntry>,
  itemEvolutions: ItemEvolution[] = [],
): number {
  const id = typeof ball === "string" ? ball : ball.id;
  const stage = p.kinship?.stage;
  const type = (...t: string[]) => t.some((v) => p.types.includes(v));
  const ordinary = !p.kinship?.isAlternativeForm;
  switch (id) {
    case "poke-ball":
    case "premier-ball":
    case "lapoke-ball":
      return ordinary && stage === "base" && p.rarityTier === "common" ? 1.5 : 1;
    case "nest-ball":
      return ordinary && stage === "baby" ? 3 : 1;
    case "great-ball":
    case "lagreat-ball":
      return stage === "fase1" ? 2 : 1;
    case "ultra-ball":
    case "laultra-ball":
      return stage === "fase2" || p.rarityTier === "rare" ? 2.5 : 1;
    case "master-ball":
      return p.rarityTier === "legendary" ||
        p.rarityTier === "mythical" ||
        (p.catchRate != null && p.catchRate <= 3)
        ? 10
        : 1;
    case "net-ball":
      return type("water", "bug") ? 3.5 : 1;
    case "dive-ball":
      return type("water") ? 3.5 : 1;
    case "dusk-ball":
      return type("dark", "ghost", "rock", "ground") ? 3 : 1;
    case "safari-ball":
      return type("grass", "ground", "bug") ? 3 : 1;
    case "sport-ball":
      return type("bug") ? 4 : 1;
    case "fast-ball":
      return (p.baseSpeed ?? 0) >= 100 ? 3.5 : 1;
    case "heavy-ball":
      return (p.weightKg ?? 0) >= 300
        ? 4
        : (p.weightKg ?? 0) >= 200
          ? 3
          : (p.weightKg ?? 0) >= 100
            ? 2
            : 1;
    case "moon-ball": {
      const related = itemEvolutions.some(
        (e) => e.item === "moon-stone" && (e.from === p.id || e.to === p.id),
      );
      return related || type("fairy") ? 1.5 + 0.5 * (inventory.items["moon-stone"] ?? 0) : 1;
    }
    case "love-ball": {
      const stoneIds = new Set(
        itemEvolutions
          .filter((e) => e.from === p.id || e.to === p.id)
          .map((e) => e.item)
          .filter((i) => i.endsWith("-stone")),
      );
      if (type("fairy")) stoneIds.add("moon-stone");
      return stoneIds.size
        ? 1.5 + 0.25 * [...stoneIds].reduce((s, i) => s + (inventory.items[i] ?? 0), 0)
        : 1;
    }
    case "level-ball": {
      const diff = meanRank - (p.kinship?.rank ?? 0);
      return diff >= 2 ? 4 : diff >= 1 ? 2.5 : diff >= 0.5 ? 1.5 : 1;
    }
    case "lure-ball":
      return type("water") ? 3 : 1;
    case "friend-ball":
      return stage === "base" || stage === "baby" ? 2 : 1;
    case "quick-ball":
      return (p.baseSpeed ?? 0) >= 100 ? 3.5 : 1;
    case "timer-ball":
      return p.rarityTier === "rare"
        ? 1 + Math.min(2, inventory.pokemonDraws / 20)
        : p.rarityTier === "ultra-rare"
          ? 1 + Math.min(3, inventory.pokemonDraws / 15)
          : 1;
    case "repeat-ball":
      return p.types.some((t) => ownedTypes(inventory, entriesById).has(t)) ? 3 : 1;
    case "luxury-ball":
      return p.rarityTier === "ultra-rare" ? 3 : 1;
    case "heal-ball":
      return type("fairy", "psychic") ? 2 : 1;
    case "dream-ball":
      return type("psychic", "ghost") ? 3 : 1;
    case "beast-ball":
      return p.status === "ultra-beast" ? 5 : 0.1;
    case "cherish-ball":
      return p.rarityTier === "mythical" || p.status === "special" ? 5 : 1;
    case "park-ball":
      return sharesOwnedLine(p, inventory, entriesById) ? 3 : 1;
    case "strange-ball":
      return p.kinship?.isAlternativeForm ? 3 : 1;
    case "laheavy-ball":
      return (p.weightKg ?? 0) >= 100 ? 2 : 1;
    case "laleaden-ball":
      return (p.weightKg ?? 0) >= 200 ? 3 : 1;
    case "lagigaton-ball":
      return (p.weightKg ?? 0) >= 300 ? 4 : 1;
    case "lafeather-ball":
      return type("flying") ? 2 : 1;
    case "lawing-ball":
      return type("flying") ? 3 : 1;
    case "lajet-ball":
      return type("flying") ? 4 : 1;
    case "laorigin-ball":
      return p.dexNumber === 483 || p.dexNumber === 484 ? 10 : 1;
    default:
      return 1;
  }
}

/** Only balls actually boosting this species contribute to its catch. */
export function contributingBalls(
  entry: PokemonEntry,
  state: CollectionState,
  all: PokemonEntry[],
  evolutions: ItemEvolution[],
): { id: string; multiplier: number }[] {
  const inventory = {
    pokemon: state.pokemon,
    items: state.items,
    pokemonDraws: Object.keys(state.claims).length,
  };
  const byId = new Map(all.map((p) => [p.id, p]));
  const mean = collectionMeanRank(all, inventory);
  return Object.entries(state.balls)
    // Una sfera disattivata vale come non posseduta: niente boost, niente consumo.
    .filter(([id, count]) => count > 0 && !state.disabledBalls[id])
    .flatMap(([id]) => {
      const multiplier = getAffinityMultiplier(id, entry, inventory, mean, byId, evolutions);
      return multiplier > 1 ? [{ id, multiplier }] : [];
    });
}
