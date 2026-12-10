import { describe, expect, it } from "vitest";
import { isCartridge, parsePokemonEntries, type PokemonEntry, type ItemEntry, type BallEntry } from "@/features/pokemon/catalog";
import { emptyCollection, grantActivityReward, parseCollection } from "@/features/pokemon/collection";
import { balancedRewardWeights, duplicateXpTargets, lockReasons, obtainablePokemon, percentLabel, refundXp } from "@/features/pokemon/progression";
import { filteredPokemon, regionalGrids } from "@/features/pokemon/grid";
import { isShopEntry, purchaseCollectible, shopQuote } from "@/features/pokemon/shop";

function mon(id: string, dexNumber: number, extra: Partial<PokemonEntry> = {}): PokemonEntry {
  return { id, dexNumber, name: id, displayName: id, file: `${id}.png`, rarityTier: "common", dropRatePercent: 10, evolvesFromId: null, baseLineId: id, types: ["water"], isStarter: false, kinship: { stage: "base", rank: 1, isMega: false, isGigamax: false, isAlternativeForm: false }, ...extra };
}
const base = mon("eevee", 133);
const branch = (id: string, dex: number) => mon(id, dex, { evolvesFromId: "eevee", baseLineId: "eevee", kinship: { ...base.kinship, stage: "fase1" } });
const water = branch("vaporeon", 134), fire = branch("flareon", 136);
const egg = mon("egg", 0, { rarityTier: "rare", dropRatePercent: 0 });
const secret = mon("question_mark", 0, { rarityTier: "mythical", dropRatePercent: 0 });
const baby = mon("pichu", 172, { kinship: { ...base.kinship, stage: "baby" } });
const kanto = () => ({ ...emptyCollection(), items: { "cartridge-kanto": 1 } as Record<string, number>, activeCartridge: "cartridge-kanto" });
const input = { day: "2026-12-10", today: "2026-12-10", activityId: "a", balls: [], random: () => 0 };
const ball: BallEntry = { id: "net-ball", name: "Net Ball", displayName: "Net Ball", file: "net-ball.png", rarityTier: "common", dropRatePercent: 10 };
const stone: ItemEntry = { id: "water-stone", name: "water-stone", displayName: "Pietraidrica", file: "water-stone.png", category: "stone", rarityTier: "rare", dropRatePercent: 10 };

describe("quote bilanciate", () => {
  it("assegna quote cumulative uguali alle quattro categorie di ogni tier", () => {
    const entries = ["pokemon", "ball", "item", "cartridge"].flatMap((categoryKey, i) => Array.from({ length: i + 1 }, () => ({ categoryKey, rarityTier: "uncommon", dropRatePercent: 1 })));
    const result = balancedRewardWeights(entries);
    for (const category of ["pokemon", "ball", "item", "cartridge"]) expect(result.filter(e => e.categoryKey === category).reduce((sum, e) => sum + e.dropRatePercent, 0)).toBeCloseTo(6.25);
  });
  it("senza cartuccia redistribuisce il tier tra le tre categorie disponibili", () => {
    const result = balancedRewardWeights(["ball", "item", "cartridge"].map(categoryKey => ({ categoryKey, rarityTier: "rare", dropRatePercent: 10 })));
    expect(result.map(e => e.dropRatePercent)).toEqual([10 / 3, 10 / 3, 10 / 3]);
  });
});
describe("segreti e uovo", () => {
  it("classifica i record #000 del catalogo come Rara e Mitica", () => {
    const parsed = parsePokemonEntries(JSON.stringify({ entries: [{ id: "egg", file: "egg.png" }, { id: "question_mark", file: "question_mark.png" }] }));
    expect(parsed.map(e => [e.dexNumber, e.rarityTier, e.displayName])).toEqual([[0, "rare", "Uovo Pokémon"], [0, "mythical", "MissingNo"]]);
  });
  it("sblocca entrambi con qualsiasi cartuccia posseduta, non con slot vuoto", () => {
    for (const region of ["kanto", "johto", "paldea"]) {
      const state = { ...emptyCollection(), activeCartridge: `cartridge-${region}`, items: { [`cartridge-${region}`]: 1 } };
      expect(obtainablePokemon([egg, secret], state, []).map(p => p.id)).toEqual(["egg", "question_mark"]);
    }
    expect(obtainablePokemon([egg, secret], emptyCollection(), [])).toEqual([]);
  });
  it("nasconde completamente i segreti non ottenuti anche con ricerca e mostra non ottenuti", () => {
    expect(filteredPokemon([base, egg, secret], {}, true, "").map(p => p.id)).toEqual(["eevee"]);
    expect(filteredPokemon([egg, secret], { egg: 1 }, true, "").map(p => p.id)).toEqual(["egg"]);
  });
  it("estrae i segreti anche se il catalogo aveva peso zero", () => {
    expect(grantActivityReward(kanto(), { ...input, pokemon: [egg, secret] }).reward?.id).toBe("egg");
  });
  it("richiede un Uovo per un Baby e lo consuma rimuovendolo dalla griglia", () => {
    const state = { ...emptyCollection(), activeCartridge: "cartridge-johto", items: { "cartridge-johto": 1 } };
    expect(lockReasons(baby, state, [baby, egg], [])).toContain("item");
    const result = grantActivityReward({ ...state, pokemon: { egg: 1 }, assignedXp: { pichu: 100 } }, { ...input, pokemon: [baby, egg] });
    expect(result.reward?.id).toBe("pichu");
    expect(result.state.pokemon["egg"]).toBeUndefined();
    expect(filteredPokemon([egg], result.state.pokemon, true, "")).toEqual([]);
  });
  it("Uovo e cartucce non si accumulano negli archivi precedenti", () => {
    const restored = parseCollection(JSON.stringify({ pokemon: { egg: 5, eevee: 7 }, items: { "cartridge-kanto": 4, egg: 3, "water-stone": 2 } }));
    expect(restored.pokemon).toEqual({ egg: 1, eevee: 1 });
    expect(restored.items).toEqual({ "cartridge-kanto": 1, egg: 1, "water-stone": 2 });
  });
});
describe("duplicati e investimenti evolutivi", () => {
  it("raddoppia gli XP di una cartuccia senza aggiungere copie", () => {
    const item = { ...stone, id: "cartridge-kanto", category: "cartridge", rarityTier: "uncommon" };
    const result = grantActivityReward(kanto(), { ...input, pokemon: [], items: [item] });
    expect(result.reward?.xp).toBe(4);
    expect(result.reward?.duplicate).toBe(true);
    expect(result.state.items["cartridge-kanto"]).toBe(1);
  });
  it("Uovo duplicato unico: 6 XP senza seconda copia", () => {
    const result = grantActivityReward({ ...kanto(), pokemon: { egg: 1 } }, { ...input, pokemon: [egg] });
    expect(result.reward?.xp).toBe(6);
    expect(result.state.pokemon["egg"]).toBe(1);
  });
  it("accredita XP doppi interi su ciascuna evoluzione parallela sbloccata, non sul saldo", () => {
    const state = { ...kanto(), xp: 10, pokemon: { eevee: 1 } };
    const result = grantActivityReward(state, { ...input, pokemon: [base, water, fire] });
    expect(result.reward?.id).toBe("eevee");
    expect(result.reward?.xp).toBe(2);
    expect(result.state.xp).toBe(10);
    expect(result.state.assignedXp).toEqual({ vaporeon: 2, flareon: 2 });
    expect(result.state.boundXp).toEqual({ vaporeon: 2, flareon: 2 });
    expect(result.state.pokemon["eevee"]).toBe(1);
  });
  it("non investe in evoluzioni già ottenute o bloccate", () => {
    const state = { ...kanto(), pokemon: { eevee: 1, vaporeon: 1 } };
    const links = [{ from: "eevee", item: "fire-stone", to: "flareon" }];
    expect(duplicateXpTargets(base, state, [base, water, fire], links)).toEqual([]);
    const result = grantActivityReward(state, { ...input, pokemon: [base, water, fire], itemEvolutions: links });
    expect(result.state.xp).toBe(2);
    expect(result.state.assignedXp).toEqual({});
  });
  it("include forme alternative sbloccate nella stessa linea", () => {
    const alt = mon("eevee-alt", 133, { kinship: { ...base.kinship, isAlternativeForm: true } });
    expect(duplicateXpTargets(base, { ...kanto(), pokemon: { eevee: 1 } }, [base, alt], []).map(p => p.id)).toEqual(["eevee-alt"]);
  });
  it("rimborsa solo XP liberi investiti e mantiene quelli vincolati dopo rilettura", () => {
    const state = parseCollection(JSON.stringify({ ...kanto(), xp: 5, assignedXp: { vaporeon: 32 }, boundXp: { vaporeon: 12 } }));
    const refunded = refundXp(state, "vaporeon");
    expect(refunded.xp).toBe(25);
    expect(refunded.assignedXp["vaporeon"]).toBe(12);
    expect(refundXp(refunded, "vaporeon").xp).toBe(25);
  });
  it("consuma tutti gli XP vincolati al momento dell’ottenimento", () => {
    const result = grantActivityReward({ ...kanto(), pokemon: { eevee: 1 }, assignedXp: { vaporeon: 100 }, boundXp: { vaporeon: 100 } }, { ...input, pokemon: [base, water] });
    expect(result.reward?.id).toBe("vaporeon");
    expect(result.state.assignedXp["vaporeon"]).toBeUndefined();
    expect(result.state.boundXp["vaporeon"]).toBeUndefined();
  });
});
describe("negozio XP", () => {
  const tiers = ["common", "uncommon", "rare", "ultra-rare", "legendary", "mythical"];
  const catalog = { balls: tiers.map(rarityTier => ({ ...ball, id: `ball-${rarityTier}`, rarityTier })), items: [stone, { ...stone, id: "egg", displayName: "Uovo" }] };
  it("interpola rigidamente i costi tra 9 e 666 XP sul catalogo", () => {
    const costs = catalog.balls.map(b => shopQuote(b, "ball", [base, water], [], catalog).cost);
    expect(Math.min(...costs)).toBe(9);
    expect(Math.max(...costs)).toBe(666);
    for (const cost of costs) { expect(cost).toBeGreaterThanOrEqual(9); expect(cost).toBeLessThanOrEqual(666); }
    expect([...costs].sort((x, y) => x - y)).toEqual(costs);
  });
  it("più target rendono il costo inferiore", () => {
    const small = shopQuote(stone, "item", [base, water], [{ from: "eevee", item: stone.id, to: water.id }], catalog);
    const many = shopQuote(stone, "item", [base, water], Array.from({ length: 100 }, (_, i) => ({ from: "eevee", item: stone.id, to: `target-${i}` })), catalog);
    expect(many.cost).toBeLessThan(small.cost);
  });
  it("rarità e moltiplicatori alti aumentano il prezzo a parità di target", () => {
    const low = shopQuote({ ...ball, id: "lure-ball" }, "ball", [base], [], catalog);
    const high = shopQuote({ ...ball, rarityTier: "rare" }, "ball", [base], [], catalog);
    expect(high.cost).toBeGreaterThan(low.cost);
  });
  it("l’Uovo non è in vendita e non influenza il range", () => {
    const egg: ItemEntry = { ...stone, id: "egg", displayName: "Uovo" };
    expect(isShopEntry(egg, "item")).toBe(false);
    const state = { ...kanto(), xp: 999 };
    expect(purchaseCollectible(state, egg, "item", [base], [], catalog)).toBe(state);
    const withoutEgg = { ...catalog, items: [stone] };
    expect(shopQuote(stone, "item", [base], [], catalog).cost).toBe(shopQuote(stone, "item", [base], [], withoutEgg).cost);
  });
  it("acquista sfere e oggetti con XP liberi, rifiuta saldo insufficiente e cartucce", () => {
    const state = { ...kanto(), xp: 999, assignedXp: { vaporeon: 25 } };
    const price = shopQuote(ball, "ball", [base], []).cost;
    const bought = purchaseCollectible(state, ball, "ball", [base], []);
    expect(bought.balls[ball.id]).toBe(1); expect(bought.xp).toBe(999 - price);
    expect(bought.assignedXp).toEqual({ vaporeon: 25 });
    expect(purchaseCollectible({ ...state, xp: price - 1 }, ball, "ball", [base], []).balls).toEqual({});
    const item = purchaseCollectible(state, stone, "item", [], []);
    expect(item.items[stone.id]).toBe(1);
    expect(item.xp).toBe(999 - shopQuote(stone, "item", [], []).cost);
    expect(purchaseCollectible(state, { ...stone, category: "cartridge", id: "cartridge-johto" }, "item", [], [])).toBe(state);
  });
  it("classifica Lettera del Professore tra gli Oggetti", () => {
    expect(isCartridge({ ...stone, id: "profs-letter", category: "cartridge" })).toBe(false);
  });
});
describe("ordinamento e filtri", () => {
  it("tiene ottenuti e preferiti nella posizione numerica originale", () => {
    const entries = [fire, base, water];
    const filtered = filteredPokemon(entries, { flareon: 1 }, true, "");
    expect(regionalGrids(entries, { flareon: 1 }, { flareon: true }, filtered)[0]?.entries.map(p => p.id)).toEqual(["eevee", "vaporeon", "flareon"]);
  });
  it("rimuove le regioni senza corrispondenze per nome o numero", () => {
    const entries = [base, baby];
    for (const query of ["pichu", "172", "#172"]) {
      const filtered = filteredPokemon(entries, {}, true, query);
      expect(regionalGrids(entries, {}, {}, filtered).map(g => g.region.id)).toEqual(["johto"]);
    }
    expect(regionalGrids(entries, {}, {}, filteredPokemon(entries, {}, true, "nessuno"))).toEqual([]);
  });
  it("mantiene quattro decimali delle probabilità molto piccole", () => {
    expect(percentLabel(0.0001)).toBe("0,0001%");
    expect(percentLabel(1)).toBe("1,0%");
  });
});