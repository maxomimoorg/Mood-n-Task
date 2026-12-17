import { contributingBalls } from "./ballAffinity";
import { isPokemonModuleFlagged } from "./pokemonInstaller";
import {
  ASH_CAP_ID,
  CAP_PIKACHU_IDS,
  SEAL_BAG_ID,
  isCartridge,
  isSecretItem,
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
  addEvoXp,
  boostedWeight,
  consumedOnCatch,
  evolutionBoosts,
  evolutionTargets,
  evoXpFor,
  obtainablePokemon,
  xpCostForRarity,
  xpForRarity,
} from "./progression";
import { isLineComplete } from "./evolution";
import { MEDAL_BOX_ID, badgeCompleted, badgesForRegion } from "./badges";
import { cartridgeRegion } from "./catalogInfo";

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
  /** Barra evolutiva per Pokémon posseduto (XP dei duplicati). */
  evoXp: Record<string, number>;
  /** Sfere possedute ma disattivate: non aiutano la cattura e non si consumano. */
  disabledBalls: Record<string, true>;
  unlockedBadges: Record<string, boolean>;
  unlockedBadgeRegions: Record<string, boolean>;
}

export interface PokemonReward {
  kind: "pokemon" | "ball" | "item";
  id: string;
  name: string;
  file: string;
  xp: number;
  duplicate: boolean;
  /** Sfere consumate alla cattura (id). */
  ballsUsed?: string[];
  lineCompleted?: boolean;
  /** Il duplicato ha fruttato un Sacchetto. */
  sealBag?: boolean;
  /** Bonus notices are queued after the primary activity reward. */
  badgeRewards?: PokemonReward[];
  badgeId?: string;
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
    evoXp: {},
    disabledBalls: {},
    unlockedBadges: {},
    unlockedBadgeRegions: {},
  };
}

function parseFavorites(value: unknown): Record<string, boolean> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(([, favorite]) => typeof favorite === "boolean"),
  ) as Record<string, boolean>;
}

/** Attiva o disattiva una sfera; la quantità posseduta non cambia. */
export function toggleBall(state: CollectionState, id: string): CollectionState {
  const disabledBalls = { ...state.disabledBalls };
  if (disabledBalls[id]) delete disabledBalls[id];
  else disabledBalls[id] = true;
  return { ...state, disabledBalls };
}

export function isBallActive(state: CollectionState, id: string): boolean {
  return (state.balls[id] ?? 0) > 0 && !state.disabledBalls[id];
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

function flags(value: unknown): Record<string, true> {
  const result: Record<string, true> = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return result;
  for (const [key, on] of Object.entries(value)) if (on === true) result[key] = true;
  return result;
}

export function parseCollection(raw: string | null): CollectionState {
  if (!raw) return emptyCollection();
  try {
    const value = JSON.parse(raw) as Partial<CollectionState> & { assignedXp?: unknown };
    // Migrazione: gli XP investiti manualmente tornano nel saldo libero.
    const legacyXp = Object.values(counts(value.assignedXp)).reduce((sum, n) => sum + n, 0);
    const claims = flags(value.claims);
    return {
      claims,
      favorites: parseFavorites(value.favorites),
      pokemon: Object.fromEntries(Object.keys(counts(value.pokemon)).map(id => [id, 1])),
      balls: counts(value.balls),
      items: Object.fromEntries(Object.entries(counts(value.items)).map(([id, count]) => [id, id.startsWith("cartridge-") || id === "egg" ? 1 : count])),
      activeCartridge: typeof value.activeCartridge === "string" ? value.activeCartridge : null,
      xp:
        (typeof value.xp === "number" && Number.isFinite(value.xp) && value.xp > 0
          ? Math.floor(value.xp)
          : 0) + legacyXp,
      evoXp: counts(value.evoXp),
      disabledBalls: flags(value.disabledBalls),
      unlockedBadges: flags(value.unlockedBadges),
      unlockedBadgeRegions: flags(value.unlockedBadgeRegions),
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

/** Only a supported, owned and inserted cartridge can unlock its own board. */
export function badgeRegionForState(state: CollectionState): string | null {
  const region = state.activeCartridge ? cartridgeRegion(state.activeCartridge) : null;
  return region && region.id !== "alola" && (state.items[state.activeCartridge!] ?? 0) > 0
    ? region.id : null;
}

export function canUnlockBadgeRegion(state: CollectionState): boolean {
  const regionId = badgeRegionForState(state);
  return Boolean(regionId && !state.unlockedBadgeRegions[regionId] && (state.items[MEDAL_BOX_ID] ?? 0) > 0);
}

export function unlockBadgeRegion(state: CollectionState): CollectionState {
  const regionId = badgeRegionForState(state);
  if (!regionId || !canUnlockBadgeRegion(state)) return state;
  const items = { ...state.items };
  decrement(items, MEDAL_BOX_ID);
  return { ...state, items, unlockedBadgeRegions: { ...state.unlockedBadgeRegions, [regionId]: true } };
}

/** Persistent medal ids make both retroactive and capture-time rewards idempotent. */
export function awardCompletedBadges(state: CollectionState, regionId: string | null): { state: CollectionState; rewards: PokemonReward[] } {
  if (!regionId || !state.unlockedBadgeRegions[regionId]) return { state, rewards: [] };
  const completed = badgesForRegion(regionId).filter((badge) => !state.unlockedBadges[badge.id] && badgeCompleted(badge, state.pokemon));
  if (completed.length === 0) return { state, rewards: [] };
  const unlockedBadges = { ...state.unlockedBadges };
  for (const badge of completed) unlockedBadges[badge.id] = true;
  return {
    state: { ...state, unlockedBadges, items: { ...state.items, [SEAL_BAG_ID]: (state.items[SEAL_BAG_ID] ?? 0) + completed.length } },
    rewards: completed.map((badge) => ({ kind: "item", id: SEAL_BAG_ID, name: "Sacchetto", file: "seal-bag.png", xp: 0, duplicate: false, badgeId: badge.id })),
  };
}

/** Using the Portamedaglie unlocks the board and awards already completed teams in one transition. */
export function unlockBadgeRegionAndAward(state: CollectionState): { state: CollectionState; rewards: PokemonReward[] } {
  const unlocked = unlockBadgeRegion(state);
  if (unlocked === state) return { state, rewards: [] };
  return awardCompletedBadges(unlocked, badgeRegionForState(unlocked));
}

function maxCounts(a: Record<string, number>, b: Record<string, number>): Record<string, number> {
  const result = { ...a };
  for (const [id, count] of Object.entries(b)) result[id] = Math.max(result[id] ?? 0, count);
  return result;
}

export function collectionIsEmpty(state: CollectionState): boolean {
  return state.xp === 0 && state.activeCartridge === null &&
    [state.claims, state.favorites, state.pokemon, state.balls, state.items, state.evoXp, state.disabledBalls, state.unlockedBadges, state.unlockedBadgeRegions]
      .every((map) => Object.keys(map).length === 0);
}

/** Backup merge: never lowers a count or XP, so importing the same file twice changes nothing. */
export function mergeCollectionStates(local: CollectionState, imported: CollectionState): CollectionState {
  const favorites = { ...local.favorites };
  for (const [id, on] of Object.entries(imported.favorites)) if (on) favorites[id] = true;
  return {
    claims: { ...local.claims, ...imported.claims },
    favorites,
    pokemon: maxCounts(local.pokemon, imported.pokemon),
    balls: maxCounts(local.balls, imported.balls),
    items: maxCounts(local.items, imported.items),
    activeCartridge: local.activeCartridge ?? imported.activeCartridge,
    xp: Math.max(local.xp, imported.xp),
    evoXp: maxCounts(local.evoXp, imported.evoXp),
    disabledBalls: { ...local.disabledBalls, ...imported.disabledBalls },
    unlockedBadges: { ...local.unlockedBadges, ...imported.unlockedBadges },
    unlockedBadgeRegions: { ...local.unlockedBadgeRegions, ...imported.unlockedBadgeRegions },
  };
}

function finishReward(state: CollectionState, reward: PokemonReward): GrantResult {
  const result = awardCompletedBadges(state, badgeRegionForState(state));
  return { state: result.state, reward: result.rewards.length ? { ...reward, badgeRewards: result.rewards } : reward };
}

export function rewardNotifications(reward: PokemonReward): PokemonReward[] {
  return [reward, ...(reward.badgeRewards ?? [])];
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

type WeightedReward =
  | (BallEntry & { kind: "ball"; categoryKey: string })
  | (ItemEntry & { kind: "item"; dropRatePercent: number; categoryKey: string })
  | (PokemonEntry & { kind: "pokemon"; categoryKey: string });

/** Pool reale con pesi finali (tier bilanciati, affinità sfere, boost evolutivi). */
export type CatalogInput = Omit<RewardInput, "day" | "activityId" | "today" | "random">;
export function rewardPool(state: CollectionState, input: CatalogInput) {
  const evolutions = input.itemEvolutions ?? [];
  const pokemonPool = obtainablePokemon(input.pokemon, state, evolutions);
  const ballContributions = new Map(pokemonPool.map((entry) => [entry.id, contributingBalls(entry, state, input.pokemon, evolutions)]));
  const boosts = evolutionBoosts(state, input.pokemon);
  const boostOf = (id: string) => ((state.pokemon[id] ?? 0) > 0 ? 0 : boosts.get(id)?.boost ?? 0);
  const weighted = balancedRewardWeights<WeightedReward>([
    ...input.balls.map((e) => ({ ...e, kind: "ball" as const, categoryKey: "ball" })),
    ...(input.items ?? []).filter((e) => !isSecretItem(e)).map((e) => ({ ...e, dropRatePercent: e.dropRatePercent ?? 0, kind: "item" as const, categoryKey: isCartridge(e) ? "cartridge" : "item" })),
    ...pokemonPool.map((e) => ({ ...e, kind: "pokemon" as const, categoryKey: "pokemon" })),
  ]);
  const poolTotal = weighted.filter((e) => e.kind === "pokemon").reduce((sum, e) => sum + e.dropRatePercent, 0);
  // Un'evoluzione con boost pieno (100%) è garantita.
  const guaranteed = pokemonPool.find((entry) => boostOf(entry.id) >= 1) ?? null;
  const entries = weighted.map((entry) => ({
    ...entry,
    dropRatePercent: entry.kind === "pokemon"
      ? boostedWeight(entry.dropRatePercent, boostOf(entry.id), poolTotal) *
        (ballContributions.get(entry.id) ?? []).reduce((w, ball) => w * ball.multiplier, 1)
      : entry.dropRatePercent,
  })) as WeightedReward[];
  return { entries, guaranteed, ballContributions, boosts };
}

/** Probabilità effettive (0–100) normalizzate sul pool reale. */
export function rewardChances(state: CollectionState, input: CatalogInput): Map<string, number> {
  const { entries, guaranteed } = rewardPool(state, input);
  if (guaranteed) return new Map([[guaranteed.id, 100]]);
  const total = entries.reduce((sum, e) => sum + e.dropRatePercent, 0);
  const result = new Map<string, number>();
  for (const e of entries) result.set(e.id, total > 0 ? (e.dropRatePercent / total) * 100 : 0);
  return result;
}

/** Una estrazione dal pool reale, con tutti gli effetti sulla collezione (senza chiave di attività). */
export function drawReward(state: CollectionState, input: CatalogInput & { random?: () => number }): GrantResult {
  const random = input.random ?? Math.random;
  const { entries, guaranteed, ballContributions, boosts } = rewardPool(state, input);
  const selected: WeightedReward | null = guaranteed
    ? { ...guaranteed, kind: "pokemon", categoryKey: "pokemon" }
    : weightedPick(entries, random);
  if (!selected) return { state, reward: null };

  const uniqueItem = selected.kind === "item" && (isCartridge(selected) || selected.id === "egg");
  const duplicate = selected.kind === "pokemon" ? (state.pokemon[selected.id] ?? 0) > 0 : uniqueItem && (state.items[selected.id] ?? 0) > 0;
  const baseXp = xpForRarity(selected.rarityTier);
  const reward: PokemonReward = {
    kind: selected.kind,
    id: selected.id,
    name: selected.displayName,
    file: selected.file,
    // Duplicato: rarità × 2, sempre pari.
    xp: duplicate ? baseXp * 2 : baseXp,
    duplicate,
  };
  let next: CollectionState = {
    ...state,
    pokemon: { ...state.pokemon },
    balls: { ...state.balls },
    items: { ...state.items },
    xp: state.xp + reward.xp,
    evoXp: { ...state.evoXp },
  };
  if (reward.kind === "ball") next.balls[reward.id] = (next.balls[reward.id] ?? 0) + 1;
  else if (reward.kind === "item") next.items[reward.id] = uniqueItem ? 1 : (next.items[reward.id] ?? 0) + 1;
  else {
    const entry = selected as PokemonEntry;
    const used = (ballContributions.get(entry.id) ?? []).map((ball) => ball.id).filter((id) => (next.balls[id] ?? 0) > 0);
    for (const id of used) decrement(next.balls, id);
    reward.ballsUsed = used;
    if (CAP_PIKACHU_IDS.has(entry.id)) decrement(next.items, ASH_CAP_ID);
    if (duplicate) {
      // 50% al saldo, 50% alla barra evolutiva del Pokémon.
      const half = reward.xp / 2;
      next.xp -= half;
      // Barra già piena e nessuna evoluzione a cui lasciarla: il duplicato frutta un Sacchetto.
      if (
        (input.items ?? []).some((item) => item.id === SEAL_BAG_ID) &&
        evoXpFor(next, entry.id) >= xpCostForRarity(entry.rarityTier) &&
        evolutionTargets(entry, next, input.pokemon).length === 0
      ) {
        next.items[SEAL_BAG_ID] = (next.items[SEAL_BAG_ID] ?? 0) + 1;
        reward.sealBag = true;
      }
      next = addEvoXp(next, entry, half);
      return finishReward(next, reward);
    }
    next.pokemon[entry.id] = 1;
    for (const item of consumedOnCatch(entry, input.itemEvolutions ?? [])) {
      if (item === "egg") { delete next.pokemon["egg"]; delete next.items["egg"]; }
      else if (item !== ASH_CAP_ID) decrement(next.items, item);
    }
    // Eredità: le barre che hanno dato il boost passano al nuovo Pokémon.
    const boost = boosts.get(entry.id);
    if (boost && boost.boost > 0) {
      let inherited = 0;
      for (const id of boost.contributors) { inherited += next.evoXp[id] ?? 0; delete next.evoXp[id]; }
      next = addEvoXp(next, entry, inherited);
    }
    reward.lineCompleted = isLineComplete(entry, input.pokemon, next.pokemon);
  }
  return finishReward(next, reward);
}

/** Logica pura: la chiave giorno+attività rende la ricompensa idempotente. */
export function grantActivityReward(state: CollectionState, input: RewardInput): GrantResult {
  const noReward = { state, reward: null };
  if (!isRewardEligibleDay(input.day, input.today)) return noReward;
  const claim = `${input.day}:${input.activityId}`;
  if (state.claims[claim]) return noReward;
  const result = drawReward(state, input);
  if (!result.reward) return noReward;
  return { state: { ...result.state, claims: { ...state.claims, [claim]: true } }, reward: result.reward };
}

export const SEAL_BAG_DRAWS = 10;
export const SEAL_BAG_SELL_XP = 100;

/** Toglie un Sacchetto dall'inventario; null se non ce ne sono. */
export function takeSealBag(state: CollectionState): CollectionState | null {
  if ((state.items[SEAL_BAG_ID] ?? 0) < 1) return null;
  const items = { ...state.items };
  decrement(items, SEAL_BAG_ID);
  return { ...state, items };
}

/** Una estrazione del Sacchetto: pool senza cartuccia inserita, quella attiva resta al suo posto. */
export function sealBagDraw(state: CollectionState, input: CatalogInput & { random?: () => number }): GrantResult {
  const result = drawReward({ ...state, activeCartridge: null }, input);
  return { state: { ...result.state, activeCartridge: state.activeCartridge }, reward: result.reward };
}

/** Apre un Sacchetto: lo consuma ed esegue le 10 estrazioni. */
export function openSealBag(state: CollectionState, input: CatalogInput & { random?: () => number }): { state: CollectionState; rewards: PokemonReward[] } {
  let next = takeSealBag(state);
  if (!next) return { state, rewards: [] };
  const rewards: PokemonReward[] = [];
  for (let i = 0; i < SEAL_BAG_DRAWS; i++) {
    const result = sealBagDraw(next, input);
    next = result.state;
    if (result.reward) rewards.push(...rewardNotifications(result.reward));
  }
  return { state: next, rewards };
}

/** Vende un Sacchetto per 100 XP. */
export function sellSealBag(state: CollectionState): CollectionState {
  const next = takeSealBag(state);
  return next ? { ...next, xp: next.xp + SEAL_BAG_SELL_XP } : state;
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
