import type { ItemEvolution, PokemonEntry } from "./catalog";
import { REGIONS } from "./catalogInfo";

export const PROFS_LETTER_ID = "profs-letter";
export const RARITY_ORDER = ["common", "uncommon", "rare", "ultra-rare", "legendary", "mythical"] as const;

/** Stato minimo che serve alle regole di progressione. */
export interface ProgressionState {
  pokemon: Record<string, number>;
  items: Record<string, number>;
  activeCartridge: string | null;
}

export type LockReason = "cartridge" | "lineage" | "item" | "letter";

/** 1 XP per comune, +1 per ogni grado di rarità (mitico = 6). */
export function xpForRarity(tier: string | undefined): number {
  const index = RARITY_ORDER.indexOf((tier ?? "") as (typeof RARITY_ORDER)[number]);
  return Math.max(0, index) + 1;
}

const GENERATION_LAST_DEX = [151, 251, 386, 493, 649, 721, 809, 905, 1025];

export function pokemonGeneration(entry: Pick<PokemonEntry, "dexNumber" | "generation">): number {
  if (entry.generation && entry.generation > 0) return entry.generation;
  const index = GENERATION_LAST_DEX.findIndex((last) => entry.dexNumber <= last);
  return index === -1 ? GENERATION_LAST_DEX.length : index + 1;
}

export function cartridgeId(regionId: string): string {
  return `cartridge-${regionId}`;
}

export function regionForCartridge(id: string | null) {
  return id ? REGIONS.find((region) => cartridgeId(region.id) === id) ?? null : null;
}

export function isStarterEntry(entry: PokemonEntry): boolean {
  if (entry.kinship.isAlternativeForm) return false;
  if (typeof entry.isStarter === "boolean") return entry.isStarter;
  return REGIONS.some((region) => (region.starters as readonly string[]).includes(entry.id));
}

/** Generazione sbloccata dalla cartuccia inserita (solo se posseduta). */
export function activeGeneration(state: ProgressionState): number | null {
  const id = state.activeCartridge;
  if (!id || (state.items[id] ?? 0) < 1) return null;
  return regionForCartridge(id)?.generation ?? null;
}

export function requiredEvolutionItem(entry: PokemonEntry, itemEvolutions: ItemEvolution[]): string | null {
  return itemEvolutions.find((link) => link.to === entry.id)?.item ?? null;
}

/** Forma canonica di una forma alternativa: stessa specie, non alternativa. */
function canonicalForm(entry: PokemonEntry, all: PokemonEntry[]): PokemonEntry | null {
  return all.find((other) =>
    other.dexNumber === entry.dexNumber && !other.kinship.isAlternativeForm && other.id !== entry.id) ?? null;
}

/** Perché un Pokémon non è (ancora) estraibile. Vuoto = estraibile. */
export function lockReasons(
  entry: PokemonEntry,
  state: ProgressionState,
  all: PokemonEntry[],
  itemEvolutions: ItemEvolution[],
): LockReason[] {
  const reasons: LockReason[] = [];
  const owns = (id: string) => (state.pokemon[id] ?? 0) > 0;
  if (activeGeneration(state) !== pokemonGeneration(entry)) reasons.push("cartridge");
  const stage = entry.kinship.stage;
  let lineage = false;
  if ((stage === "fase1" || stage === "fase2") && entry.evolvesFromId && !owns(entry.evolvesFromId)) lineage = true;
  if (entry.kinship.isAlternativeForm) {
    const base = canonicalForm(entry, all);
    if (base && !owns(base.id)) lineage = true;
  }
  if (lineage) reasons.push("lineage");
  const item = requiredEvolutionItem(entry, itemEvolutions);
  if (item && (state.items[item] ?? 0) < 1) reasons.push("item");
  if (isStarterEntry(entry) && (state.items[PROFS_LETTER_ID] ?? 0) < 1) reasons.push("letter");
  return reasons;
}

/**
 * Pool estraibile: Pokémon della cartuccia inserita. I già posseduti restano (doppi XP),
 * i non posseduti solo se rispettano linea evolutiva, strumento e Lettera.
 */
export function obtainablePokemon(
  all: PokemonEntry[],
  state: ProgressionState,
  itemEvolutions: ItemEvolution[],
): PokemonEntry[] {
  const generation = activeGeneration(state);
  if (generation === null) return [];
  return all.filter((entry) => {
    if (pokemonGeneration(entry) !== generation) return false;
    if ((state.pokemon[entry.id] ?? 0) > 0) return true;
    return lockReasons(entry, state, all, itemEvolutions).length === 0;
  });
}

/** Oggetti consumati quando si ottiene per la prima volta il Pokémon. */
export function consumedOnCatch(entry: PokemonEntry, itemEvolutions: ItemEvolution[]): string[] {
  const consumed: string[] = [];
  const item = requiredEvolutionItem(entry, itemEvolutions);
  if (item) consumed.push(item);
  if (isStarterEntry(entry)) consumed.push(PROFS_LETTER_ID);
  return consumed;
}

export function startersForRegion(regionId: string): string[] {
  const region = REGIONS.find((r) => r.id === regionId);
  return region ? [...region.starters] : [];
}

/** Onboarding: registra lo starter, inserisce la cartuccia della regione e consuma la Lettera. */
export function startAdventure<T extends ProgressionState>(state: T, regionId: string, starterId: string): T {
  if (Object.keys(state.pokemon).length > 0) return state;
  if (!startersForRegion(regionId).includes(starterId)) return state;
  const cartridge = cartridgeId(regionId);
  const items = { ...state.items, [cartridge]: Math.max(1, state.items[cartridge] ?? 0) };
  delete items[PROFS_LETTER_ID];
  return { ...state, pokemon: { [starterId]: 1 }, items, activeCartridge: cartridge };
}

/** Inserisce una cartuccia posseduta, oppure la espelle con null. */
export function setActiveCartridge<T extends ProgressionState>(state: T, id: string | null): T {
  if (id !== null && ((state.items[id] ?? 0) < 1 || !regionForCartridge(id))) return state;
  return { ...state, activeCartridge: id };
}
