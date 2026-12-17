import { readBallEntries, readItemEntries, readItemEvolutions, readPokemonEntries } from "./catalog";
import { readCollection, rewardChances } from "./collection";

export const PKMN_CHANCES_EVENT = "pkmn:chances-changed";
let cached: Map<string, number> | null = null;
let pending = false;

function compute(): Map<string, number> {
  const storage = window.localStorage;
  return rewardChances(readCollection(storage), {
    pokemon: readPokemonEntries(storage),
    balls: readBallEntries(storage),
    items: readItemEntries(storage),
    itemEvolutions: readItemEvolutions(storage),
  });
}

/** Probabilità effettive in cache; calcolate al primo uso, poi solo su refresh esplicito. */
export function cachedRewardChances(): Map<string, number> {
  if (typeof window === "undefined") return new Map();
  if (!cached) {
    try { cached = compute(); } catch { cached = new Map(); }
  }
  return cached;
}

/** Ricalcolo in background: dopo una notifica di ottenimento o un cambio di cartuccia. */
export function scheduleChanceRefresh(): void {
  if (typeof window === "undefined" || pending) return;
  pending = true;
  const run = () => {
    pending = false;
    try { cached = compute(); } catch { return; }
    window.dispatchEvent(new Event(PKMN_CHANCES_EVENT));
  };
  if ("requestIdleCallback" in window) window.requestIdleCallback(run, { timeout: 1000 });
  else setTimeout(run, 0);
}

export function clearChanceCache(): void {
  cached = null;
}
