import { describe, expect, it } from "vitest";
import { filteredPokemon, regionalGrids } from "@/features/pokemon/grid";
import { readPokemonFilters, savePokemonFilters } from "@/features/pokemon/filters";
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
  it("ripristina entrambe le scelte dopo una nuova lettura e permette il reset", () => {
    const values = new Map<string, string>();
    const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } };
    savePokemonFilters(storage, { rarity: "rare", type: "grass" });
    expect(readPokemonFilters(storage)).toEqual({ rarity: "rare", type: "grass" });
    savePokemonFilters(storage, { rarity: "", type: "" });
    expect(readPokemonFilters(storage)).toEqual({ rarity: "", type: "" });
  });
  it("rimane utilizzabile quando lo storage non è disponibile", () => {
    const unavailable = { getItem: () => { throw Error("unavailable"); }, setItem: () => { throw Error("unavailable"); } };
    expect(readPokemonFilters(unavailable)).toEqual({ rarity: "", type: "" });
    expect(() => savePokemonFilters(unavailable, { rarity: "rare", type: "grass" })).not.toThrow();
  });
  it("mantiene Pikachu ed Eevee fra gli starter di Kanto", () => {
    expect(REGIONS.find(r => r.id === "kanto")?.starters).toEqual(expect.arrayContaining(["pikachu", "eevee"]));
  });
  it("l'accensione dura 1,5 secondi e termina accesa", () => {
    expect(POWER_ON_WAVE.reduce((sum, n) => sum + n, 0)).toBe(1500);
    expect(POWER_ON_WAVE.length % 2).toBe(1);
  });
});