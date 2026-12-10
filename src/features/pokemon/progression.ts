import { isSecret, type ItemEvolution, type PokemonEntry } from "./catalog";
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
  /** XP investiti per collezionabile non ancora posseduto. */
  assignedXp?: Record<string, number>;
  /** Parte degli XP investiti proveniente dai duplicati, non rimborsabile. */
  boundXp?: Record<string, number>;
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
    if ((state.pokemon[entry.id] ?? 0) > 0) return true;
    return lockReasons(entry, state, all, itemEvolutions, canonical).length === 0;
  });
}

/** Oggetti consumati quando si ottiene per la prima volta il Pokémon. */
export function consumedOnCatch(entry: PokemonEntry, itemEvolutions: ItemEvolution[]): string[] {
  const consumed: string[] = [];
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

/** XP necessari per portare un collezionabile al 100%: (indice rarità + 1) × 100. */
export function xpCostForRarity(tier: string | undefined): number {
  return xpForRarity(tier) * 100;
}

export function assignedXpFor(state: ProgressionState, id: string): number {
  return state.assignedXp?.[id] ?? 0;
}

/** Avanzamento 0–1 verso l'ottenimento garantito. */
export function xpProgress(state: ProgressionState, id: string, tier: string | undefined): number {
  return Math.min(1, assignedXpFor(state, id) / xpCostForRarity(tier));
}

/** Investe `amount` XP liberi; rifiuta se il saldo non basta, se già posseduto o già al 100%. */
export function assignXp<T extends ProgressionState>(
  state: T,
  target: { id: string; rarityTier?: string; kind?: "pokemon" | "ball" | "item" },
  amount: number,
): T {
  const free = state.xp ?? 0;
  const owned =
    target.kind === "ball" || target.kind === "item" ? 0 : (state.pokemon[target.id] ?? 0);
  const current = assignedXpFor(state, target.id);
  const missing = xpCostForRarity(target.rarityTier) - current;
  if (!Number.isInteger(amount) || amount <= 0 || owned > 0 || missing <= 0 || free < amount)
    return state;
  const spent = Math.min(amount, missing);
  return {
    ...state,
    xp: free - spent,
    assignedXp: { ...state.assignedXp, [target.id]: current + spent },
  };
}

/** Restituisce al saldo gli XP investiti su un collezionabile. */
export function refundXp<T extends ProgressionState>(state: T, id: string): T {
  const bound = Math.min(assignedXpFor(state, id), state.boundXp?.[id] ?? 0);
  const refundable = assignedXpFor(state, id) - bound;
  if (refundable <= 0) return state;
  const assignedXp = { ...state.assignedXp };
  if (bound > 0) assignedXp[id] = bound;
  else delete assignedXp[id];
  return { ...state, xp: (state.xp ?? 0) + refundable, assignedXp };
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

/** Tutti gli stadi successivi e le forme alternative raggiungibili, senza cicli. */
export function duplicateXpTargets(entry: PokemonEntry, state: ProgressionState, all: PokemonEntry[], evolutions: ItemEvolution[]): PokemonEntry[] {
  const canonical = canonicalForms(all);
  const descendants = new Set<string>([entry.id]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const candidate of all) {
      if (descendants.has(candidate.id)) continue;
      const base = canonical.get(candidate.id);
      if ((candidate.evolvesFromId && descendants.has(candidate.evolvesFromId)) || (candidate.kinship.isAlternativeForm && base && descendants.has(base.id))) {
        descendants.add(candidate.id);
        changed = true;
      }
    }
  }
  return all.filter(p => p.id !== entry.id && descendants.has(p.id) && !(state.pokemon[p.id] ?? 0) && lockReasons(p, state, all, evolutions, canonical).length === 0);
}

export function percentLabel(value: number): string {
  return `${new Intl.NumberFormat("it-IT", { minimumFractionDigits: 1, maximumFractionDigits: 4 }).format(value)}%`;
}

/** Quote di tier condivise; ogni categoria disponibile riceve la stessa quota del tier. */
export const DROP_TIER_WEIGHTS: Record<string, number> = { common: 60, uncommon: 25, rare: 10, "ultra-rare": 4, legendary: 0.9, mythical: 0.1 };
export function balancedRewardWeights<T extends { rarityTier?: string; dropRatePercent: number; categoryKey: string }>(entries: T[]): T[] {
  const groups = new Map<string, T[]>();
  for (const e of entries) {
    const key = `${e.rarityTier || "common"}:${e.categoryKey}`;
    const group = groups.get(key) ?? [];
    group.push(e); groups.set(key, group);
  }
  return entries.map(e => {
    const tier = e.rarityTier || "common";
    const group = groups.get(`${tier}:${e.categoryKey}`) ?? [];
    const total = group.reduce((sum, row) => sum + row.dropRatePercent, 0);
    const categoryCount = [...groups.keys()].filter(key => key.startsWith(`${tier}:`)).length;
    // Segreti con peso zero nel catalogo originale ricevono un peso di specie medio.
    const mean = total > 0 ? total / Math.max(1, group.filter(row => row.dropRatePercent > 0).length) : 1;
    const effectiveTotal = group.reduce((sum, row) => sum + (row.dropRatePercent || mean), 0);
    return { ...e, dropRatePercent: (DROP_TIER_WEIGHTS[tier] ?? 60) / Math.max(1, categoryCount) * (e.dropRatePercent || mean) / effectiveTotal };
  });
}
