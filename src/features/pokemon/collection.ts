import { contributingBalls } from "./ballAffinity";
import { isPokemonModuleFlagged } from "./pokemonInstaller";
import {
  isCartridge,
  readBallEntries,
  readItemEntries,
  readItemEvolutions,
  type ItemEntry,
  type ItemEvolution,
  readPokemonEntries,
  type BallEntry,
  type PokemonEntry,
} from "./catalog";
import {
  balancedRewardWeights,
  duplicateXpTargets,
  boostedWeight,
  consumedOnCatch,
  obtainablePokemon,
  xpForRarity,
  xpProgress,
} from "./progression";

export const PKMN_COLLECTION_KEY = "pkmn_collection_v1";
export const PKMN_COLLECTION_EVENT = "pkmn:collection-changed";

export interface CollectionState {
  claims: Record<string, true>;
  favorites: Record<string, boolean>;
  pokemon: Record<string, number>;
  balls: Record<string, number>;
  items: Record<string, number>;
  /** Cartuccia inserita (id oggetto) o null se lo slot è vuoto. */
  activeCartridge: string | null;
  xp: number;
  /** XP investiti sui collezionabili non ancora posseduti. */
  assignedXp: Record<string, number>;
  boundXp: Record<string, number>;
}

export interface PokemonReward {
  kind: "pokemon" | "ball" | "item";
  id: string;
  name: string;
  file: string;
  xp: number;
  duplicate: boolean;
}

export interface RewardInput {
  day: string;
  activityId: string;
  today: string;
  pokemon: PokemonEntry[];
  balls: BallEntry[];
  items?: ItemEntry[];
  itemEvolutions?: ItemEvolution[];
  random?: () => number;
}

export interface GrantResult {
  state: CollectionState;
  reward: PokemonReward | null;
}

export function emptyCollection(): CollectionState {
  return {
    favorites: {},
    claims: {},
    pokemon: {},
    balls: {},
    items: {},
    activeCartridge: null,
    xp: 0,
    assignedXp: {},
    boundXp: {},
  };
}

function parseFavorites(value: unknown): Record<string, boolean> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(([, favorite]) => typeof favorite === "boolean"),
  ) as Record<string, boolean>;
}

export function toggleFavorite(state: CollectionState, id: string): CollectionState {
  return { ...state, favorites: { ...state.favorites, [id]: !state.favorites[id] } };
}

function counts(value: unknown): Record<string, number> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: Record<string, number> = {};
  for (const [id, count] of Object.entries(value)) {
    if (typeof count === "number" && Number.isInteger(count) && count > 0) result[id] = count;
  }
  return result;
}

export function parseCollection(raw: string | null): CollectionState {
  if (!raw) return emptyCollection();
  try {
    const value = JSON.parse(raw) as Partial<CollectionState>;
    const claims: Record<string, true> = {};
    if (value.claims && typeof value.claims === "object" && !Array.isArray(value.claims)) {
      for (const [key, claimed] of Object.entries(value.claims)) {
        if (claimed === true) claims[key] = true;
      }
    }
    return {
      claims,
      favorites: parseFavorites(value.favorites),
      pokemon: Object.fromEntries(Object.keys(counts(value.pokemon)).map(id => [id, 1])),
      balls: counts(value.balls),
      items: Object.fromEntries(Object.entries(counts(value.items)).map(([id, count]) => [id, id.startsWith("cartridge-") || id === "egg" ? 1 : count])),
      activeCartridge: typeof value.activeCartridge === "string" ? value.activeCartridge : null,
      xp:
        typeof value.xp === "number" && Number.isFinite(value.xp) && value.xp > 0
          ? Math.floor(value.xp)
          : 0,
      assignedXp: counts(value.assignedXp),
      boundXp: Object.fromEntries(Object.entries(counts(value.boundXp)).map(([id, count]) => [id, Math.min(count, counts(value.assignedXp)[id] ?? 0)]).filter(([, count]) => Number(count) > 0)),
    };
  } catch {
    return emptyCollection();
  }
}

export function readCollection(storage: Storage): CollectionState {
  return parseCollection(storage.getItem(PKMN_COLLECTION_KEY));
}

export function writeCollection(storage: Storage, state: CollectionState): void {
  storage.setItem(PKMN_COLLECTION_KEY, JSON.stringify(state));
  window.dispatchEvent(new Event(PKMN_COLLECTION_EVENT));
}

export function localDayKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function shiftDayKey(day: string, delta: number): string {
  const date = new Date(`${day}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  date.setDate(date.getDate() + delta);
  return localDayKey(date);
}

export function isRewardEligibleDay(day: string, today: string): boolean {
  return day === today || day === shiftDayKey(today, -1);
}

function weightedPick<T extends { dropRatePercent: number }>(
  entries: T[],
  random: () => number,
): T | null {
  const first = entries[0];
  if (!first) return null;
  const total = entries.reduce((sum, entry) => sum + entry.dropRatePercent, 0);
  if (total <= 0) return entries[Math.floor(random() * entries.length)] ?? first;
  const ticket = random() * total;
  let cumulative = 0;
  for (const entry of entries) {
    cumulative += entry.dropRatePercent;
    if (ticket < cumulative) return entry;
  }
  return entries[entries.length - 1] ?? first;
}

function decrement(record: Record<string, number>, id: string): void {
  const left = (record[id] ?? 0) - 1;
  if (left > 0) record[id] = left;
  else delete record[id];
}

/** Logica pura: la chiave giorno+attività rende la ricompensa idempotente. */
export function grantActivityReward(state: CollectionState, input: RewardInput): GrantResult {
  const noReward = { state, reward: null };
  if (!isRewardEligibleDay(input.day, input.today)) return noReward;
  const claim = `${input.day}:${input.activityId}`;
  if (state.claims[claim]) return noReward;

  const random = input.random ?? Math.random;
  const otherEntries = [
    ...input.balls.map((entry) => ({ ...entry, kind: "ball" as const })),
    ...(input.items ?? []).map((entry) => ({
      ...entry,
      dropRatePercent: entry.dropRatePercent ?? 0,
      kind: "item" as const,
    })),
  ];
  const pokemonPool = obtainablePokemon(input.pokemon, state, input.itemEvolutions ?? []);
  const ballContributions = new Map(
    pokemonPool.map((entry) => [
      entry.id,
      contributingBalls(entry, state, input.pokemon, input.itemEvolutions ?? []),
    ]),
  );
  const progressOf = (entry: PokemonEntry) =>
    (state.pokemon[entry.id] ?? 0) > 0 ? 0 : xpProgress(state, entry.id, entry.rarityTier);
  // Un Pokémon estraibile al 100% di XP investiti è garantito.
  const guaranteed = pokemonPool.find((entry) => progressOf(entry) >= 1);
  const weighted = balancedRewardWeights([
    ...otherEntries.map(e => ({ ...e, categoryKey: e.kind === "ball" ? "ball" : "category" in e && isCartridge(e) ? "cartridge" : "item" })),
    ...pokemonPool.map(e => ({ ...e, kind: "pokemon" as const, categoryKey: "pokemon" })),
  ]);
  const poolTotal = weighted.filter(e => e.kind === "pokemon").reduce((sum, e) => sum + e.dropRatePercent, 0);
  const selected = guaranteed
    ? { ...guaranteed, kind: "pokemon" as const }
    : weightedPick(weighted.map(entry => ({
        ...entry,
        dropRatePercent: entry.kind === "pokemon"
          ? boostedWeight(entry.dropRatePercent, (state.pokemon[entry.id] ?? 0) > 0 ? 0 : xpProgress(state, entry.id, entry.rarityTier), poolTotal) *
            (ballContributions.get(entry.id) ?? []).reduce((weight, ball) => weight * ball.multiplier, 1)
          : entry.dropRatePercent,
      })), random);
  if (!selected) return noReward;

  const uniqueItem = selected.kind === "item" && (("category" in selected && isCartridge(selected)) || selected.id === "egg");
  const duplicate = selected.kind === "pokemon" ? (state.pokemon[selected.id] ?? 0) > 0 : uniqueItem && (state.items[selected.id] ?? 0) > 0;
  const baseXp = xpForRarity(selected.rarityTier);
  const reward: PokemonReward = {
    kind: selected.kind,
    id: selected.id,
    name: selected.displayName,
    file: selected.file,
    xp: duplicate ? baseXp * 2 : baseXp,
    duplicate,
  };
  const next: CollectionState = {
    claims: { ...state.claims, [claim]: true },
    pokemon: { ...state.pokemon },
    balls: { ...state.balls },
    items: { ...state.items },
    activeCartridge: state.activeCartridge,
    xp: state.xp + reward.xp,
    assignedXp: { ...state.assignedXp },
    boundXp: { ...state.boundXp },
    favorites: { ...state.favorites },
  };
  if (reward.kind === "ball") next.balls[reward.id] = (next.balls[reward.id] ?? 0) + 1;
  else if (reward.kind === "item") next.items[reward.id] = uniqueItem ? 1 : (next.items[reward.id] ?? 0) + 1;
  else {
    for (const ball of ballContributions.get(selected.id) ?? []) decrement(next.balls, ball.id);
    if (duplicate) {
      next.pokemon[reward.id] = 1;
      const entry = input.pokemon.find(p => p.id === reward.id);
      const targets = entry ? duplicateXpTargets(entry, state, input.pokemon, input.itemEvolutions ?? []) : [];
      if (targets.length) {
        next.xp -= reward.xp;
        for (const target of targets) {
          next.assignedXp[target.id] = (next.assignedXp[target.id] ?? 0) + reward.xp;
          next.boundXp[target.id] = (next.boundXp[target.id] ?? 0) + reward.xp;
        }
      }
      return { state: next, reward };
    }
    next.pokemon[reward.id] = 1;
    delete next.assignedXp[reward.id];
    delete next.boundXp[reward.id];
    const entry = input.pokemon.find((p) => p.id === reward.id);
    for (const used of entry ? consumedOnCatch(entry, input.itemEvolutions ?? []) : []) {
      if (used === "egg") { delete next.pokemon["egg"]; delete next.items["egg"]; }
      else decrement(next.items, used);
    }
  }
  return { state: next, reward };
}

/** Collegamento fra il completamento di un'attività e l'archivio locale della collezione. */
export function awardActivityReward(day: string, activityId: string): PokemonReward | null {
  if (typeof window === "undefined") return null;
  try {
    if (!isPokemonModuleFlagged()) return null;
    const storage = window.localStorage;
    const result = grantActivityReward(readCollection(storage), {
      day,
      activityId,
      today: localDayKey(),
      pokemon: readPokemonEntries(storage),
      balls: readBallEntries(storage),
      items: readItemEntries(storage),
      itemEvolutions: readItemEvolutions(storage),
    });
    if (!result.reward) return null;
    writeCollection(storage, result.state);
    return result.reward;
  } catch {
    // Un problema del gioco non deve mai impedire il salvataggio di un'attività.
    return null;
  }
}
