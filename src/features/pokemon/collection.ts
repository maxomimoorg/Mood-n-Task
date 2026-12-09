import {
  isPokemonModuleFlagged,
} from "./pokemonInstaller";
import {
  readBallEntries,
  readItemEntries,
  sphereName,
  type ItemEntry,
  readPokemonEntries,
  type BallEntry,
  type PokemonEntry,
} from "./catalog";

export const PKMN_COLLECTION_KEY = "pkmn_collection_v1";
export const PKMN_COLLECTION_EVENT = "pkmn:collection-changed";

export interface CollectionState {
  claims: Record<string, true>;
  pokemon: Record<string, number>;
  balls: Record<string, number>;
  items: Record<string, number>;
}

export interface PokemonReward {
  kind: "pokemon" | "ball" | "item";
  id: string;
  name: string;
  file: string;
}

export interface RewardInput {
  day: string;
  activityId: string;
  today: string;
  pokemon: PokemonEntry[];
  balls: BallEntry[];
  items?: ItemEntry[];
  random?: () => number;
}

export interface GrantResult {
  state: CollectionState;
  reward: PokemonReward | null;
}

export function emptyCollection(): CollectionState {
  return { claims: {}, pokemon: {}, balls: {}, items: {} };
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
    return { claims, pokemon: counts(value.pokemon), balls: counts(value.balls), items: counts(value.items) };
  } catch {
    return emptyCollection();
  }
}

export function readCollection(storage: Storage): CollectionState {
  return parseCollection(storage.getItem(PKMN_COLLECTION_KEY));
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

/** Logica pura: la chiave giorno+attività rende la ricompensa idempotente. */
export function grantActivityReward(state: CollectionState, input: RewardInput): GrantResult {
  const noReward = { state, reward: null };
  if (!isRewardEligibleDay(input.day, input.today)) return noReward;
  const claim = `${input.day}:${input.activityId}`;
  if (state.claims[claim]) return noReward;

  const random = input.random ?? Math.random;
  const otherEntries = [
    ...input.balls.map((entry) => ({ ...entry, kind: "ball" as const })),
    ...(input.items ?? []).map((entry) => ({ ...entry, dropRatePercent: entry.dropRatePercent ?? 0, kind: "item" as const })),
  ];
  const preferOther = random() < 0.5;
  const chooseOther = (preferOther && otherEntries.length > 0) || input.pokemon.length === 0;
  const selected = chooseOther
    ? weightedPick(otherEntries, random)
    : weightedPick(input.pokemon.map((entry) => ({ ...entry, kind: "pokemon" as const })), random);
  if (!selected) return noReward;

  const reward: PokemonReward = {
    kind: selected.kind,
    id: selected.id,
    name: selected.kind === "ball" ? sphereName(selected.displayName) : selected.displayName,
    file: selected.file,
  };
  const next: CollectionState = {
    claims: { ...state.claims, [claim]: true },
    pokemon: { ...state.pokemon },
    balls: { ...state.balls },
    items: { ...state.items },
  };
  if (reward.kind === "ball") next.balls[reward.id] = (next.balls[reward.id] ?? 0) + 1;
  else if (reward.kind === "item") next.items[reward.id] = (next.items[reward.id] ?? 0) + 1;
  else next.pokemon[reward.id] = (next.pokemon[reward.id] ?? 0) + 1;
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
    });
    if (!result.reward) return null;
    storage.setItem(PKMN_COLLECTION_KEY, JSON.stringify(result.state));
    window.dispatchEvent(new Event(PKMN_COLLECTION_EVENT));
    return result.reward;
  } catch {
    // Un problema del gioco non deve mai impedire il salvataggio di un'attività.
    return null;
  }
}
