import { describe, expect, it } from "vitest";
import { filteredPokemon, regionalGrids } from "@/features/pokemon/grid";
import { EMPTY_FILTERS, cartridgeToastBorder, filterInventory } from "@/features/pokemon/filters";
import { POWER_ON_WAVE } from "@/features/pokemon/pokedexSignal";
import { REGIONS } from "@/features/pokemon/catalogInfo";
import { type PokemonEntry } from "@/features/pokemon/catalog";

const pokemon: PokemonEntry[] = [
  { id: "bulbasaur", name: "bulbasaur", displayName: "Bulbasaur", dexNumber: 1, file: "bulbasaur.png", rarityTier: "rare", dropRatePercent: 1, evolvesFromId: null, baseLineId: "bulbasaur", types: ["grass", "poison"], kinship: { stage: "base", rank: 1, isMega: false, isGigamax: false, isAlternativeForm: false } },
  { id: "chikorita", name: "chikorita", displayName: "Chikorita", dexNumber: 152, file: "chikorita.png", rarityTier: "common", dropRatePercent: 1, evolvesFromId: null, baseLineId: "chikorita", types: ["grass"], kinship: { stage: "base", rank: 1, isMega: false, isGigamax: false, isAlternativeForm: false } },
];
describe("filtri Pokémon", () => {
  it("combina rarità, tipo e ricerca senza riordinare il Pokédex", () => {
    expect(filteredPokemon(pokemon, {}, true, "", { type: "grass" }).map(p => p.id)).toEqual(["bulbasaur", "chikorita"]);
    expect(filteredPokemon(pokemon, {}, true, "#001", { rarity: "rare", type: "poison" }).map(p => p.id)).toEqual(["bulbasaur"]);
    expect(filteredPokemon(pokemon, {}, true, "", { rarity: "common", type: "poison" })).toEqual([]);
  });
  it("rispetta la vista dei soli posseduti e nasconde le regioni vuote", () => {
    expect(filteredPokemon(pokemon, { bulbasaur: 1 }, false, "", { rarity: "common" })).toEqual([]);
    const found = filteredPokemon(pokemon, {}, true, "", { rarity: "common", type: "grass" });
    expect(regionalGrids(pokemon, {}, {}, found).map(g => g.region.id)).toEqual(["johto"]);
  });
  it("i filtri partono vuoti a ogni apertura e non usano localStorage", () => {
    expect(EMPTY_FILTERS).toEqual({ rarity: "", type: "", favoritesOnly: false });
  });
  it("i conteggi regionali riflettono il sottoinsieme filtrato", () => {
    const found = filteredPokemon(pokemon, { bulbasaur: 1 }, true, "", { type: "grass" });
    const kanto = regionalGrids(pokemon, { bulbasaur: 1 }, {}, found).find(g => g.region.id === "kanto");
    expect(kanto).toMatchObject({ obtained: 1, total: 1, percent: 100 });
    const poison = filteredPokemon(pokemon, {}, true, "", { type: "poison" });
    expect(regionalGrids(pokemon, {}, {}, poison).map(g => g.total)).toEqual([1]);
  });
  it("il filtro rarità si applica a sfere e oggetti", () => {
    const inv = [
      { id: "poke-ball", displayName: "Poké Ball", rarityTier: "common" },
      { id: "ultra-ball", displayName: "Ultra Ball", rarityTier: "rare" },
    ];
    expect(filterInventory(inv, "rare", "").map(e => e.id)).toEqual(["ultra-ball"]);
    expect(filterInventory(inv, "", "poké").map(e => e.id)).toEqual(["poke-ball"]);
    expect(filterInventory(inv, "", "")).toHaveLength(2);
  });
  it("il bordo del toast segue il colore della cartuccia, neutro all'espulsione", () => {
    expect(cartridgeToastBorder("kanto")).toBe("1px solid #dc3232");
    expect(cartridgeToastBorder(null)).toBe("1px solid rgb(39 39 42)");
  });
  it("mantiene Pikachu ed Eevee fra gli starter di Kanto", () => {
    expect(REGIONS.find(r => r.id === "kanto")?.starters).toEqual(expect.arrayContaining(["pikachu", "eevee"]));
  });
  it("l'accensione dura 1,5 secondi e termina accesa", () => {
    expect(POWER_ON_WAVE.reduce((sum, n) => sum + n, 0)).toBe(1500);
    expect(POWER_ON_WAVE.length % 2).toBe(1);
  });
});