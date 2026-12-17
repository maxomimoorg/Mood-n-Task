import { describe, expect, it } from "vitest";
import { BADGES, BADGE_MEMBER_CLASS, badgeImageUrl, badgeMemberState, badgesForRegion, invalidBadgeTeams, MEDAL_BOX_ID } from "@/features/pokemon/badges";
import { awardCompletedBadges, canUnlockBadgeRegion, drawReward, emptyCollection, grantActivityReward, parseCollection, rewardNotifications, unlockBadgeRegion, unlockBadgeRegionAndAward } from "@/features/pokemon/collection";
import { SEAL_BAG_ID, type PokemonEntry } from "@/features/pokemon/catalog";
import { filteredPokemon } from "@/features/pokemon/grid";
import { filterInventory } from "@/features/pokemon/filters";
import { BADGE_CATALOG_FIXTURE } from "./pokemon-badge-catalog.fixture";

const kanto = () => ({ ...emptyCollection(), activeCartridge: "cartridge-kanto", items: { "cartridge-kanto": 1, [MEDAL_BOX_ID]: 2 } });
const boulder = badgesForRegion("kanto")[0]!;
const ownedTeam = Object.fromEntries(boulder.team.map((id) => [id, 1]));
const mon = (id: string): PokemonEntry => ({ id, name: id, displayName: id, dexNumber: 74, generation: 1, file: `${id}.png`, rarityTier: "common", dropRatePercent: 1, evolvesFromId: null, baseLineId: id, types: ["rock"], isStarter: false, kinship: { stage: "base", rank: 1, isMega: false, isGigamax: false, isAlternativeForm: false } });

describe("bacheche regionali", () => {
  it("contiene 68 medaglie uniche, sei membri unici ciascuna e nessun cross-gen nel catalogo v1.1.1", () => {
    expect(BADGES).toHaveLength(68);
    expect(new Set(BADGES.map((badge) => badge.id)).size).toBe(68);
    for (const badge of BADGES) {
      expect(badge.team).toHaveLength(6);
      expect(new Set(badge.team).size).toBe(6);
      expect(badgeImageUrl(badge)).toBe(`/pkmn-assets/badge-icons/${badge.id}.png`);
    }
    expect(Object.fromEntries(["kanto", "johto", "hoenn", "sinnoh", "unova", "kalos", "galar", "paldea"].map((id) => [id, badgesForRegion(id).length]))).toEqual({ kanto: 8, johto: 8, hoenn: 8, sinnoh: 8, unova: 10, kalos: 8, galar: 10, paldea: 8 });
    expect(invalidBadgeTeams(BADGE_CATALOG_FIXTURE)).toEqual([]);
    expect(invalidBadgeTeams(BADGE_CATALOG_FIXTURE.filter((entry) => entry.id !== "geodude"))).toContain("kanto-boulder:geodude");
    expect(invalidBadgeTeams(BADGE_CATALOG_FIXTURE.map((entry) => entry.id === "geodude" ? { ...entry, generation: 2 } : entry))).toContain("kanto-boulder:geodude");
  });
  it("consuma una custodia solo con cartuccia posseduta e regione supportata, una volta sola", () => {
    const state = kanto();
    expect(canUnlockBadgeRegion(state)).toBe(true);
    const next = unlockBadgeRegion(state);
    expect(next.items[MEDAL_BOX_ID]).toBe(1);
    expect(next.unlockedBadgeRegions).toEqual({ kanto: true });
    expect(unlockBadgeRegion(next)).toBe(next);
    for (const invalid of [{ ...state, activeCartridge: null }, { ...state, items: { [MEDAL_BOX_ID]: 1 } }, { ...state, items: { "cartridge-kanto": 1 } }, { ...state, activeCartridge: "cartridge-alola", items: { "cartridge-alola": 1, [MEDAL_BOX_ID]: 1 } }]) {
      expect(canUnlockBadgeRegion(invalid)).toBe(false);
      expect(unlockBadgeRegion(invalid)).toBe(invalid);
    }
    expect(state.items[MEDAL_BOX_ID]).toBe(2);
  });
  it("sblocca regioni indipendenti senza sovrascrivere la precedente", () => {
    const first = unlockBadgeRegion(kanto());
    const second = unlockBadgeRegion({ ...first, activeCartridge: "cartridge-johto", items: { ...first.items, "cartridge-johto": 1 } });
    expect(second.unlockedBadgeRegions).toEqual({ kanto: true, johto: true });
    expect(second.items[MEDAL_BOX_ID]).toBeUndefined();
  });
  it("retroattività al primo accesso, un Sacchetto per medaglia, nessun XP e nessuna duplicazione dopo reload", () => {
    const ready = { ...unlockBadgeRegion(kanto()), pokemon: ownedTeam, xp: 17 };
    expect(ready.unlockedBadges).toEqual({});
    const result = awardCompletedBadges(ready, "kanto");
    expect(result.state.items[SEAL_BAG_ID]).toBe(1);
    expect(result.state.xp).toBe(17);
    expect(result.rewards).toMatchObject([{ id: SEAL_BAG_ID, badgeId: "kanto-boulder", xp: 0 }]);
    const restored = parseCollection(JSON.stringify(result.state));
    expect(restored.unlockedBadgeRegions).toEqual({ kanto: true });
    expect(restored.unlockedBadges).toEqual({ "kanto-boulder": true });
    expect(awardCompletedBadges(restored, "kanto")).toEqual({ state: restored, rewards: [] });
    expect(ready.items[SEAL_BAG_ID]).toBeUndefined();
  });
  it("non assegna medaglie con cinque membri o regione bloccata", () => {
    const state = { ...kanto(), pokemon: ownedTeam };
    expect(awardCompletedBadges(state, "kanto").rewards).toEqual([]);
    const five = { ...unlockBadgeRegion(kanto()), pokemon: Object.fromEntries(boulder.team.slice(1).map((id) => [id, 1])) };
    expect(awardCompletedBadges(five, "kanto").rewards).toEqual([]);
  });
  it("assegna tutte le medaglie retroattive completate con quantità esatta", () => {
    const pokemon = Object.fromEntries(badgesForRegion("kanto").flatMap((badge) => badge.team.map((id) => [id, 1])));
    const ready = { ...unlockBadgeRegion(kanto()), pokemon, items: { ...kanto().items, [SEAL_BAG_ID]: 2 } };
    const result = awardCompletedBadges(ready, "kanto");
    expect(result.rewards).toHaveLength(8);
    expect(result.state.items[SEAL_BAG_ID]).toBe(10);
  });
  it("il sesto Pokémon catturato da attività accoda il premio, senza duplicarlo alla stessa attività o alla ricattura", () => {
    const state = { ...unlockBadgeRegion(kanto()), pokemon: Object.fromEntries(boulder.team.slice(1).map((id) => [id, 1])) };
    const input = { pokemon: [mon("geodude")], balls: [], random: () => 0, day: "2026-12-16", today: "2026-12-16", activityId: "first" };
    const result = grantActivityReward(state, input);
    expect(result.state.unlockedBadges["kanto-boulder"]).toBe(true);
    expect(result.state.items[SEAL_BAG_ID]).toBe(1);
    expect(rewardNotifications(result.reward!).map((reward) => reward.id)).toEqual(["geodude", SEAL_BAG_ID]);
    expect(grantActivityReward(result.state, input).reward).toBeNull();
    const duplicate = drawReward(result.state, input);
    expect(duplicate.reward?.badgeRewards).toBeUndefined();
    expect(duplicate.state.items[SEAL_BAG_ID]).toBe(1);
  });
  it("tre stati dei membri: posseduto pieno, ottenibile semitrasparente, bloccato in silhouette", () => {
    expect(badgeMemberState(true, true, false)).toBe("owned");
    expect(badgeMemberState(true, false, true)).toBe("owned");
    expect(badgeMemberState(false, true, false)).toBe("missing");
    expect(badgeMemberState(false, true, true)).toBe("locked");
    expect(badgeMemberState(false, false, false)).toBe("locked");
    expect(BADGE_MEMBER_CLASS).toEqual({ owned: "", missing: "pkmn-obtainable", locked: "pkmn-locked-sprite" });
  });
  it("usare il Portamedaglie assegna subito le medaglie già complete, una volta sola", () => {
    const state = { ...kanto(), pokemon: ownedTeam, xp: 5 };
    const result = unlockBadgeRegionAndAward(state);
    expect(result.state.items[MEDAL_BOX_ID]).toBe(1);
    expect(result.state.unlockedBadgeRegions).toEqual({ kanto: true });
    expect(result.state.unlockedBadges).toEqual({ "kanto-boulder": true });
    expect(result.state.items[SEAL_BAG_ID]).toBe(1);
    expect(result.state.xp).toBe(5);
    expect(result.rewards).toMatchObject([{ id: SEAL_BAG_ID, badgeId: "kanto-boulder" }]);
    expect(unlockBadgeRegionAndAward(result.state)).toEqual({ state: result.state, rewards: [] });
    expect(awardCompletedBadges(result.state, "kanto").rewards).toEqual([]);
    const none = unlockBadgeRegionAndAward(kanto());
    expect(none.rewards).toEqual([]);
    expect(none.state.unlockedBadgeRegions).toEqual({ kanto: true });
  });
  it("migra lo stato precedente con mappe vuote mantenendo tutti i progressi", () => {
    const restored = parseCollection(JSON.stringify({ pokemon: { geodude: 1 }, items: { [MEDAL_BOX_ID]: 3 }, favorites: { geodude: true }, xp: 25 }));
    expect(restored).toMatchObject({ pokemon: { geodude: 1 }, items: { [MEDAL_BOX_ID]: 3 }, favorites: { geodude: true }, xp: 25, unlockedBadges: {}, unlockedBadgeRegions: {} });
  });
});

describe("preferiti combinati nelle quattro schede", () => {
  it("Pokémon: AND con rarità, tipo, testo e visibilità senza riordinare", () => {
    const entries = [mon("geodude"), { ...mon("onix"), dexNumber: 95, rarityTier: "rare" }];
    const favorites = { geodude: true, onix: true };
    expect(filteredPokemon(entries, {}, true, "", { favoritesOnly: true, rarity: "rare", type: "rock" }, favorites).map((entry) => entry.id)).toEqual(["onix"]);
    expect(filteredPokemon(entries, {}, false, "", { favoritesOnly: true }, favorites)).toEqual([]);
    expect(filteredPokemon(entries, ownedTeam, true, "geodude", { favoritesOnly: true, type: "water" }, favorites)).toEqual([]);
    expect(filteredPokemon(entries, ownedTeam, true, "", { favoritesOnly: true }, { onix: true }).map((entry) => entry.id)).toEqual(["onix"]);
  });
  it.each(["Sfere", "Oggetti", "Cartucce"])("%s: AND con preferiti, rarità applicabile e ricerca", (tab) => {
    const entries = [{ id: "a", displayName: "Alpha", rarityTier: "common" }, { id: "b", displayName: "Beta", rarityTier: "rare" }];
    expect(filterInventory(entries, tab === "Cartucce" ? "" : "rare", "beta", true, { b: true }).map((entry) => entry.id)).toEqual(["b"]);
    expect(filterInventory(entries, "", "alpha", true, { b: true })).toEqual([]);
    expect(filterInventory(entries, "common", "", true, { b: true })).toEqual([]);
  });
});