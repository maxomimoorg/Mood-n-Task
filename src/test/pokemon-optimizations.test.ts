import { describe, expect, it } from "vitest";
import type { PokemonEntry } from "@/features/pokemon/catalog";
import {
  emptyCollection,
  grantActivityReward,
  parseCollection,
  readCollection,
  toggleFavorite,
  writeCollection,
} from "@/features/pokemon/collection";
import { getGridColumns, regionalGrids, sortFavorites } from "@/features/pokemon/grid";
import { canonicalForms, lockReasons } from "@/features/pokemon/progression";

function mon(id: string, dexNumber: number, extra: Partial<PokemonEntry> = {}): PokemonEntry {
  return {
    id,
    dexNumber,
    name: id,
    displayName: id,
    file: `${id}.png`,
    rarityTier: "common",
    dropRatePercent: 10,
    evolvesFromId: null,
    baseLineId: id,
    types: ["water"],
    isStarter: false,
    kinship: { stage: "base", rank: 1, isMega: false, isGigamax: false, isAlternativeForm: false },
    ...extra,
  };
}
const squirtle = mon("squirtle", 7);
const input = {
  day: "2026-12-09",
  today: "2026-12-09",
  activityId: "walk",
  pokemon: [squirtle],
  balls: [],
  random: () => 0.9,
};
const state = () => ({
  ...emptyCollection(),
  activeCartridge: "cartridge-kanto",
  items: { "cartridge-kanto": 1 },
});

describe("preferiti", () => {
  it("salva e recupera i preferiti nel medesimo archivio della collezione", () => {
    localStorage.clear();
    writeCollection(localStorage, toggleFavorite(state(), "squirtle"));
    expect(readCollection(localStorage).favorites).toEqual({ squirtle: true });
    writeCollection(localStorage, toggleFavorite(readCollection(localStorage), "squirtle"));
    expect(readCollection(localStorage).favorites["squirtle"]).toBe(false);
  });
  it("migra gli archivi precedenti senza perdere Pokémon o XP", () => {
    const restored = parseCollection(JSON.stringify({ pokemon: { squirtle: 1 }, xp: 4 }));
    expect(restored.favorites).toEqual({});
    expect(restored.pokemon).toEqual({ squirtle: 1 });
    expect(restored.xp).toBe(4);
  });
  it("ordina i preferiti per primi preservando l’ordine degli altri", () => {
    expect(
      sortFavorites([{ id: "a" }, { id: "b" }, { id: "c" }], { c: true, a: false }).map(
        (e) => e.id,
      ),
    ).toEqual(["c", "a", "b"]);
  });
  it("mantiene i preferiti dopo una ricompensa", () => {
    expect(
      grantActivityReward({ ...state(), favorites: { squirtle: true } }, input).state.favorites,
    ).toEqual({ squirtle: true });
  });
});
describe("sfere contribuenti", () => {
  it("consuma una unità di ogni sfera applicabile e non delle sfere estranee", () => {
    const before = {
      ...state(),
      balls: { "poke-ball": 2, "net-ball": 3, "dive-ball": 1, "great-ball": 4 },
    };
    const result = grantActivityReward(before, input);
    expect(result.reward?.id).toBe("squirtle");
    expect(result.state.balls).toEqual({ "poke-ball": 1, "net-ball": 2, "great-ball": 4 });
    expect(before.balls["dive-ball"]).toBe(1);
  });
  it("consuma le sfere contribuenti anche per catture duplicate", () => {
    const result = grantActivityReward(
      { ...state(), pokemon: { squirtle: 1 }, balls: { "net-ball": 2 } },
      input,
    );
    expect(result.reward?.duplicate).toBe(true);
    expect(result.state.balls["net-ball"]).toBe(1);
  });
  it("non consuma sfere per ricompense oggetto", () => {
    const result = grantActivityReward(
      { ...state(), balls: { "net-ball": 2 } },
      {
        ...input,
        random: () => 0,
        items: [
          {
            id: "water-stone",
            file: "water-stone.png",
            name: "water-stone",
            displayName: "Pietraidrica",
            category: "evolution",
            dropRatePercent: 100,
          },
        ],
      },
    );
    expect(result.reward?.kind).toBe("item");
    expect(result.state.balls["net-ball"]).toBe(2);
  });
  it("non consuma di nuovo per la stessa attività", () => {
    const first = grantActivityReward({ ...state(), balls: { "net-ball": 2 } }, input);
    const second = grantActivityReward(first.state, input);
    expect(second.reward).toBeNull();
    expect(second.state.balls["net-ball"]).toBe(1);
  });
});
describe("regioni e forme canoniche", () => {
  it("raggruppa da Kanto a Paldea e calcola ottenuti, percentuali e densità regionali", () => {
    const johto = mon("chikorita", 152);
    const paldea = mon("sprigatito", 906);
    const groups = regionalGrids(
      [squirtle, mon("wartortle", 8), johto, paldea],
      { squirtle: 1 },
      {},
    );
    expect(groups.map((g) => g.region.id)).toEqual([
      "kanto",
      "johto",
      "hoenn",
      "sinnoh",
      "unova",
      "kalos",
      "alola",
      "galar",
      "paldea",
    ]);
    expect(groups[0]?.entries.map((e) => e.id)).toEqual(["squirtle", "wartortle"]);
    expect(groups[0]?.obtained).toBe(1);
    expect(groups[0]?.percent).toBe(50);
    expect(groups[1]?.entries.map((e) => e.id)).toEqual(["chikorita"]);
    expect(groups[8]?.entries.map((e) => e.id)).toEqual(["sprigatito"]);
    expect(groups[0]?.columns).toBe(getGridColumns(2));
  });
  it("mantiene l’ordine numerico regionale anche con preferiti", () => {
    const groups = regionalGrids(
      [squirtle, mon("wartortle", 8), mon("chikorita", 152)],
      {},
      { wartortle: true, chikorita: true },
    );
    expect(groups[0]?.entries.map((e) => e.id)).toEqual(["squirtle", "wartortle"]);
    expect(groups[1]?.entries.map((e) => e.id)).toEqual(["chikorita"]);
  });
  it("risolve la forma canonica con la mappa precalcolata", () => {
    const alt = mon("squirtle-alt", 7, {
      kinship: { ...squirtle.kinship, isAlternativeForm: true },
    });
    const all = [alt, squirtle];
    const canonical = canonicalForms(all);
    expect(canonical.get(alt.id)?.id).toBe("squirtle");
    expect(lockReasons(alt, state(), all, [], canonical)).toEqual(["lineage"]);
    expect(lockReasons(alt, { ...state(), pokemon: { squirtle: 1 } }, all, [], canonical)).toEqual(
      [],
    );
  });
});
