import { ASH_CAP_ID, CAP_PIKACHU_IDS, isSecret, type ItemEvolution, type PokemonEntry } from "./catalog";
import { REGIONS } from "./catalogInfo";

export const PROFS_LETTER_ID = "profs-letter";
export const RARITY_ORDER = [
  "common",
  "uncommon",
  "rare",
  "ultra-rare",
  "legendary",
  "mythical",
] as const;

/** Stato minimo che serve alle regole di progressione. */
export interface ProgressionState {
  pokemon: Record<string, number>;
  items: Record<string, number>;
  activeCartridge: string | null;
  /** Saldo di XP liberi da investire. */
  xp?: number;
  /** Barra evolutiva dei Pokémon posseduti (XP da duplicati). */
  evoXp?: Record<string, number>;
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
  return id ? (REGIONS.find((region) => cartridgeId(region.id) === id) ?? null) : null;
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

export function requiredEvolutionItem(
  entry: PokemonEntry,
  itemEvolutions: ItemEvolution[],
): string | null {
  return itemEvolutions.find((link) => link.to === entry.id)?.item ?? null;
}

/** Forma canonica di una forma alternativa: stessa specie, non alternativa. */
export function canonicalForms(all: PokemonEntry[]): Map<string, PokemonEntry> {
  const bases = new Map<number, PokemonEntry>();
  for (const entry of all)
    if (!entry.kinship.isAlternativeForm && !bases.has(entry.dexNumber))
      bases.set(entry.dexNumber, entry);
  const result = new Map<string, PokemonEntry>();
  for (const entry of all) {
    const base = bases.get(entry.dexNumber);
    if (base && base.id !== entry.id) result.set(entry.id, base);
  }
  return result;
}

/** Perché un Pokémon non è (ancora) estraibile. Vuoto = estraibile. */
export function lockReasons(
  entry: PokemonEntry,
  state: ProgressionState,
  all: PokemonEntry[],
  itemEvolutions: ItemEvolution[],
  canonical: Map<string, PokemonEntry> = canonicalForms(all),
): LockReason[] {
  const reasons: LockReason[] = [];
  const owns = (id: string) => (state.pokemon[id] ?? 0) > 0;
  if (CAP_PIKACHU_IDS.has(entry.id)) {
    // Pikachu con il berretto: basta una cartuccia inserita, ma serve il Cappello di Ash.
    if (activeGeneration(state) === null) reasons.push("cartridge");
    if ((state.items[ASH_CAP_ID] ?? 0) < 1) reasons.push("item");
    return reasons;
  }
  if (isSecret(entry)) return activeGeneration(state) === null ? ["cartridge"] : [];
  if (activeGeneration(state) !== pokemonGeneration(entry)) reasons.push("cartridge");
  if (entry.kinship.stage === "baby" && (state.pokemon["egg"] ?? state.items["egg"] ?? 0) < 1) reasons.push("item");
  const stage = entry.kinship.stage;
  let lineage = false;
  if ((stage === "fase1" || stage === "fase2") && entry.evolvesFromId && !owns(entry.evolvesFromId))
    lineage = true;
  if (entry.kinship.isAlternativeForm) {
    const base = canonical.get(entry.id);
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
  const canonical = canonicalForms(all);
  return all.filter((entry) => {
    if (!isSecret(entry) && pokemonGeneration(entry) !== generation) return false;
    if (CAP_PIKACHU_IDS.has(entry.id) && (state.items[ASH_CAP_ID] ?? 0) < 1) return false;
    if ((state.pokemon[entry.id] ?? 0) > 0) return true;
    return lockReasons(entry, state, all, itemEvolutions, canonical).length === 0;
  });
}

/** Oggetti consumati quando si ottiene per la prima volta il Pokémon. */
export function consumedOnCatch(entry: PokemonEntry, itemEvolutions: ItemEvolution[]): string[] {
  const consumed: string[] = [];
  if (CAP_PIKACHU_IDS.has(entry.id)) return [ASH_CAP_ID];
  const item = requiredEvolutionItem(entry, itemEvolutions);
  if (item) consumed.push(item);
  if (isStarterEntry(entry)) consumed.push(PROFS_LETTER_ID);
  if (entry.kinship.stage === "baby" && !consumed.includes("egg")) consumed.push("egg");
  return consumed;
}

export function startersForRegion(regionId: string): string[] {
  const region = REGIONS.find((r) => r.id === regionId);
  return region ? [...region.starters] : [];
}

/** Onboarding: registra lo starter, inserisce la cartuccia della regione e consuma la Lettera. */
export function startAdventure<T extends ProgressionState>(
  state: T,
  regionId: string,
  starterId: string,
): T {
  if (Object.keys(state.pokemon).length > 0) return state;
  if (!startersForRegion(regionId).includes(starterId)) return state;
  const cartridge = cartridgeId(regionId);
  const items = { ...state.items, [cartridge]: 1 };
  const letters = (items[PROFS_LETTER_ID] ?? 0) - 1;
  if (letters > 0) items[PROFS_LETTER_ID] = letters;
  else delete items[PROFS_LETTER_ID];
  return { ...state, pokemon: { [starterId]: 1 }, items, activeCartridge: cartridge };
}

/** Inserisce una cartuccia posseduta, oppure la espelle con null. */
export function setActiveCartridge<T extends ProgressionState>(state: T, id: string | null): T {
  if (id !== null && ((state.items[id] ?? 0) < 1 || !regionForCartridge(id))) return state;
  return { ...state, activeCartridge: id };
}

/** Soglia della barra evolutiva: 100 XP per i comuni, +100 per ogni grado di rarità. */
export function xpCostForRarity(tier: string | undefined): number {
  return xpForRarity(tier) * 100;
}

export function evoXpFor(state: ProgressionState, id: string): number {
  return state.evoXp?.[id] ?? 0;
}

/** Avanzamento 0–1 della barra evolutiva di un Pokémon posseduto. */
export function evoProgress(state: ProgressionState, id: string, tier: string | undefined): number {
  return Math.min(1, evoXpFor(state, id) / xpCostForRarity(tier));
}

const childrenCache = new WeakMap<PokemonEntry[], Map<string, PokemonEntry[]>>();
/** Evoluzioni dirette e forme alternative di ogni Pokémon, calcolate una volta per catalogo. */
export function evolutionChildren(all: PokemonEntry[]): Map<string, PokemonEntry[]> {
  const cached = childrenCache.get(all);
  if (cached) return cached;
  const canonical = canonicalForms(all);
  const result = new Map<string, PokemonEntry[]>();
  for (const entry of all) {
    const parent = entry.kinship.isAlternativeForm ? canonical.get(entry.id)?.id : entry.evolvesFromId;
    if (!parent || parent === entry.id) continue;
    const list = result.get(parent) ?? [];
    list.push(entry);
    result.set(parent, list);
  }
  childrenCache.set(all, result);
  return result;
}

/** Evoluzioni successive non ancora possedute: ricevono il boost della barra. */
export function evolutionTargets(entry: PokemonEntry, state: ProgressionState, all: PokemonEntry[]): PokemonEntry[] {
  return (evolutionChildren(all).get(entry.id) ?? []).filter((child) => !(state.pokemon[child.id] ?? 0));
}

/**
 * Boost per evoluzione: ogni barra posseduta si divide in parti uguali fra i rami
 * non posseduti. Il boost non aumenta mai la probabilità del Pokémon stesso.
 */
export function evolutionBoosts(state: ProgressionState, all: PokemonEntry[]): Map<string, { boost: number; contributors: string[] }> {
  const byId = new Map(all.map((p) => [p.id, p]));
  const result = new Map<string, { boost: number; contributors: string[] }>();
  for (const [id, value] of Object.entries(state.evoXp ?? {})) {
    const entry = byId.get(id);
    if (!entry || value <= 0 || !(state.pokemon[id] ?? 0)) continue;
    const targets = evolutionTargets(entry, state, all);
    if (targets.length === 0) continue;
    const share = evoProgress(state, id, entry.rarityTier) / targets.length;
    for (const target of targets) {
      const row = result.get(target.id) ?? { boost: 0, contributors: [] };
      row.boost += share;
      row.contributors.push(id);
      result.set(target.id, row);
    }
  }
  return result;
}

/** Aggiunge XP alla barra di un Pokémon; l'eccedenza oltre la soglia va al saldo libero. */
export function addEvoXp<T extends ProgressionState>(state: T, entry: PokemonEntry, amount: number): T {
  const cap = xpCostForRarity(entry.rarityTier);
  const current = evoXpFor(state, entry.id);
  const bar = Math.min(cap, current + Math.max(0, amount));
  const excess = current + Math.max(0, amount) - bar;
  return { ...state, xp: (state.xp ?? 0) + excess, evoXp: { ...state.evoXp, [entry.id]: bar } };
}

/** Peso di estrazione: base + percentuale investita × peso totale del gruppo. */
export function boostedWeight(base: number, progress: number, groupTotal: number): number {
  return Math.max(0, base) + Math.min(1, Math.max(0, progress)) * Math.max(groupTotal, 1);
}

/** Sfera consumata alla cattura: Poké Ball se presente, altrimenti la più numerosa. */
export function ballForCatch(balls: Record<string, number>): string | null {
  if ((balls["poke-ball"] ?? 0) > 0) return "poke-ball";
  let best: string | null = null;
  let max = 0;
  for (const [id, count] of Object.entries(balls)) {
    if (count > max) {
      best = id;
      max = count;
    }
  }
  return best;
}

export function percentLabel(value: number): string {
  return `${new Intl.NumberFormat("it-IT", { minimumFractionDigits: 1, maximumFractionDigits: 4 }).format(value)}%`;
}

/** Quote di tier: ogni collezionabile ottenibile della stessa rarità ha lo stesso peso, a prescindere dalla tipologia. */
export const DROP_TIER_WEIGHTS: Record<string, number> = {
  common: 70,
  uncommon: 22,
  rare: 5,
  "ultra-rare": 2,
  legendary: 0.7,
  mythical: 0.3,
};

/** Ammortizzatore K per tier: peso singolo = quota / (N + K), così pochi sbloccati non rubano spazio ai comuni. */
export const DROP_TIER_SATURATION: Record<string, number> = {
  common: 0,
  uncommon: 20,
  rare: 10,
  "ultra-rare": 5,
  legendary: 20,
  mythical: 40,
};

export function balancedRewardWeights<T extends { rarityTier?: string; dropRatePercent: number; categoryKey: string }>(entries: T[]): T[] {
  const counts = new Map<string, number>();
  for (const e of entries) {
    const tier = e.rarityTier || "common";
    counts.set(tier, (counts.get(tier) ?? 0) + 1);
  }
  return entries.map(e => {
    const tier = e.rarityTier || "common";
    return { ...e, dropRatePercent: (DROP_TIER_WEIGHTS[tier] ?? 70) / Math.max(1, (counts.get(tier) ?? 1) + (DROP_TIER_SATURATION[tier] ?? 0)) };
  });
}
