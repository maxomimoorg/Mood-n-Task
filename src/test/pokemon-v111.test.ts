import { describe, expect, it } from "vitest";
import { ASH_CAP_ID, SEAL_BAG_ID, CAP_PIKACHU_IDS, visibleItems, type PokemonEntry, type ItemEntry, type BallEntry } from "@/features/pokemon/catalog";
import { emptyCollection, drawReward, openSealBag, sellSealBag, toggleBall, isBallActive, parseCollection, rewardPool } from "@/features/pokemon/collection";
import { obtainablePokemon, DROP_TIER_WEIGHTS, DROP_TIER_SATURATION } from "@/features/pokemon/progression";
import { isShopEntry } from "@/features/pokemon/shop";
import { PKMN_RELEASE, downloadUrl, isPokemonModuleOutdated, PKMN_VERSION_KEY } from "@/features/pokemon/pokemonInstaller";

const mon = (id: string): PokemonEntry => ({ id, name: id, displayName: id, dexNumber: 25, file: `${id}.png`, rarityTier: "common", dropRatePercent: 10, baseLineId: id, evolvesFromId: null, isStarter: false, types: ["water"], kinship: { stage: "base", rank: 1, isMega: false, isGigamax: false, isAlternativeForm: false } });
const item = (id: string): ItemEntry => ({ id, name: id, displayName: id, file: `${id}.png`, category: "item", rarityTier: "common", dropRatePercent: 10 });
const ball: BallEntry = { id: "net-ball", name: "Net Ball", displayName: "Net Ball", file: "net-ball.png", rarityTier: "common", dropRatePercent: 10 };
const kanto = () => ({ ...emptyCollection(), items: { "cartridge-kanto": 1 }, activeCartridge: "cartridge-kanto" });

describe("sfere attivabili", () => {
  it("toggle persistente senza modificare la quantità", () => {
    const active = { ...emptyCollection(), balls: { "net-ball": 3 } };
    const off = toggleBall(active, "net-ball");
    expect(isBallActive(off, "net-ball")).toBe(false);
    expect(parseCollection(JSON.stringify(off)).disabledBalls).toEqual({ "net-ball": true });
    expect(toggleBall(off, "net-ball").balls).toEqual(active.balls);
    expect(isBallActive(toggleBall(off, "net-ball"), "net-ball")).toBe(true);
    expect(isBallActive(emptyCollection(), "net-ball")).toBe(false);
  });
  it("una sfera disattivata non contribuisce né viene consumata, neppure su duplicato", () => {
    const p = mon("test");
    const state = { ...kanto(), pokemon: { test: 1 }, balls: { "net-ball": 2 } };
    const input = { pokemon: [p], balls: [], random: () => 0 };
    expect(rewardPool(state, input).ballContributions.get(p.id)).toEqual([{ id: "net-ball", multiplier: 3.5 }]);
    const off = toggleBall(state, "net-ball");
    expect(rewardPool(off, input).ballContributions.get(p.id)).toEqual([]);
    expect(drawReward(off, input).state.balls["net-ball"]).toBe(2);
    expect(drawReward(state, input).state.balls["net-ball"]).toBe(1);
  });
  it("una sfera disattivata continua ad accumularsi", () => {
    const state = toggleBall({ ...emptyCollection(), balls: { "net-ball": 2 } }, "net-ball");
    const result = drawReward(state, { pokemon: [], balls: [ball], random: () => 0 });
    expect(result.state.balls["net-ball"]).toBe(3);
    expect(isBallActive(result.state, "net-ball")).toBe(false);
  });
});
describe("Cappello di Ash", () => {
  it("tutte le 8 forme richiedono il cappello anche se già possedute", () => {
    const all = [...CAP_PIKACHU_IDS].map(mon);
    expect(all).toHaveLength(8);
    const state = { ...kanto(), pokemon: Object.fromEntries(all.map((p) => [p.id, 1])) };
    expect(obtainablePokemon(all, state, [])).toEqual([]);
    expect(obtainablePokemon(all, { ...state, items: { ...state.items, [ASH_CAP_ID]: 1 } }, [])).toHaveLength(8);
  });
  it.each([false, true])("consuma esattamente un cappello alla cattura, duplicato=%s", (duplicate) => {
    const p = mon("pikachu__world");
    const state = { ...kanto(), items: { "cartridge-kanto": 1, [ASH_CAP_ID]: 2 }, pokemon: duplicate ? { [p.id]: 1 } : {} };
    const result = drawReward(state, { pokemon: [p], balls: [], random: () => 0 });
    expect(result.reward?.id).toBe(p.id);
    expect(result.state.items[ASH_CAP_ID]).toBe(1);
  });
});
describe("Sacchetto", () => {
  const p = mon("test");
  const input = { pokemon: [p], balls: [], items: [item(SEAL_BAG_ID)], random: () => 0 };
  it("si ottiene solo su duplicato con barra già piena e nessuna evoluzione mancante", () => {
    const state = { ...kanto(), pokemon: { test: 1 }, evoXp: { test: 100 } };
    const result = drawReward(state, input);
    expect(result.state.items[SEAL_BAG_ID]).toBe(1);
    expect(result.reward?.sealBag).toBe(true);
    expect(drawReward({ ...state, evoXp: { test: 99 } }, input).state.items[SEAL_BAG_ID]).toBeUndefined();
    const child = { ...mon("child"), evolvesFromId: "test", baseLineId: "test", dexNumber: 26 };
    expect(drawReward(state, { ...input, pokemon: [p, child] }).state.items[SEAL_BAG_ID]).toBeUndefined();
  });
  it("è nascosto a quantità zero, escluso da estrazioni ordinarie e shop", () => {
    expect(visibleItems([item(SEAL_BAG_ID)], {})).toEqual([]);
    expect(visibleItems([item(SEAL_BAG_ID)], { [SEAL_BAG_ID]: 1 })).toHaveLength(1);
    expect(rewardPool(emptyCollection(), input).entries).toEqual([]);
    expect(isShopEntry(item(SEAL_BAG_ID), "item")).toBe(false);
  });
  it("Apri consuma uno e dà 10 estrazioni solo sfere/oggetti preservando la cartuccia", () => {
    const state = { ...kanto(), items: { "cartridge-kanto": 1, [SEAL_BAG_ID]: 1 } };
    const result = openSealBag(state, { pokemon: [p], balls: [ball], items: [item("stone")], random: () => 0 });
    expect(result.rewards).toHaveLength(10);
    expect(result.rewards.every((r) => r.kind !== "pokemon")).toBe(true);
    expect(result.state.items[SEAL_BAG_ID]).toBeUndefined();
    expect(result.state.balls["net-ball"]).toBe(10);
    expect(result.state.activeCartridge).toBe("cartridge-kanto");
    expect(result.state.claims).toEqual({});
    expect(openSealBag(result.state, input).rewards).toEqual([]);
  });
  it("Vendi consuma uno e accredita esattamente 100 XP, senza doppia vendita", () => {
    const state = { ...emptyCollection(), xp: 7, items: { [SEAL_BAG_ID]: 1 } };
    const next = sellSealBag(state);
    expect(next.xp).toBe(107);
    expect(next.items[SEAL_BAG_ID]).toBeUndefined();
    expect(sellSealBag(next)).toBe(next);
  });
});
describe("release e bilanciamento", () => {
  it("mantiene le quote e gli ammortizzatori scelti", () => {
    expect(Object.values(DROP_TIER_WEIGHTS)).toEqual([70, 22, 5, 2, 0.7, 0.3]);
    expect(Object.values(DROP_TIER_SATURATION)).toEqual([0, 20, 10, 5, 20, 40]);
  });
  it("riconosce il modulo precedente e usa download versionati", () => {
    localStorage.setItem(PKMN_VERSION_KEY, "v1.0.0");
    expect(isPokemonModuleOutdated()).toBe(true);
    expect(downloadUrl("items.json")).toContain("v=v1.1.1");
    localStorage.setItem(PKMN_VERSION_KEY, PKMN_RELEASE);
    expect(isPokemonModuleOutdated()).toBe(false);
    localStorage.removeItem(PKMN_VERSION_KEY);
  });
});
