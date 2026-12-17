import { describe, expect, it } from "vitest";
import type { BallEntry, ItemEvolution, PokemonEntry } from "@/features/pokemon/catalog";
import {
  emptyCollection,
  grantActivityReward,
  type CollectionState,
} from "@/features/pokemon/collection";
import {
  addEvoXp,
  evoProgress,
  evolutionBoosts,
  lockReasons,
  obtainablePokemon,
  startAdventure,
  xpCostForRarity,
} from "@/features/pokemon/progression";

function mon(id: string, dexNumber: number, extra: Partial<PokemonEntry> = {}): PokemonEntry {
  return {
    id,
    name: id,
    displayName: id,
    dexNumber,
    file: `${id}.png`,
    rarityTier: "common",
    dropRatePercent: 10,
    evolvesFromId: null,
    baseLineId: id,
    types: ["normal"],
    kinship: { stage: "base", rank: 1, isMega: false, isGigamax: false, isAlternativeForm: false },
    isStarter: false,
    ...extra,
  };
}

const rattata = mon("rattata", 19);
const raticate = mon("raticate", 20, {
  evolvesFromId: "rattata",
  rarityTier: "uncommon",
  kinship: { stage: "fase1", rank: 2, isMega: false, isGigamax: false, isAlternativeForm: false },
});
const eevee = mon("eevee", 133, { isStarter: true, rarityTier: "rare" });
const vaporeon = mon("vaporeon", 134, {
  evolvesFromId: "eevee",
  kinship: { stage: "fase1", rank: 2, isMega: false, isGigamax: false, isAlternativeForm: false },
});
const chikorita = mon("chikorita", 152);
const all = [rattata, raticate, eevee, vaporeon, chikorita];
const evolutions: ItemEvolution[] = [{ from: "eevee", item: "water-stone", to: "vaporeon" }];
const balls: BallEntry[] = [
  {
    id: "poke-ball",
    name: "Poké Ball",
    displayName: "Poké Ball",
    file: "b.png",
    rarityTier: "common",
    dropRatePercent: 100,
  },
];

function kanto(extra: Partial<CollectionState> = {}): CollectionState {
  return {
    ...emptyCollection(),
    items: { "cartridge-kanto": 1 },
    activeCartridge: "cartridge-kanto",
    ...extra,
  };
}

describe("soglie XP per rarità", () => {
  it("costa (indice rarità + 1) × 100", () => {
    expect(
      ["common", "uncommon", "rare", "ultra-rare", "legendary", "mythical"].map(xpCostForRarity),
    ).toEqual([100, 200, 300, 400, 500, 600]);
  });
});

describe("barra evolutiva", () => {
  it("un duplicato dà rarità × 2 XP, metà al saldo e metà alla barra", () => {
    const state = kanto({ xp: 10, pokemon: { rattata: 1 } });
    const result = grantActivityReward(state, {
      day: "2026-12-09", activityId: "a", today: "2026-12-09", pokemon: [rattata], balls: [], random: () => 0,
    });
    expect(result.reward?.xp).toBe(2);
    expect(result.state.xp).toBe(11);
    expect(result.state.evoXp["rattata"]).toBe(1);
  });

  it("si ferma alla soglia e l'eccesso va al saldo libero", () => {
    const state = addEvoXp(kanto({ xp: 0, evoXp: { rattata: 95 } }), rattata, 10);
    expect(state.evoXp["rattata"]).toBe(100);
    expect(state.xp).toBe(5);
    expect(evoProgress(state, "rattata", "common")).toBe(1);
  });

  it("il boost va alle evoluzioni non possedute, diviso fra i rami", () => {
    const flareon = mon("flareon", 136, { evolvesFromId: "eevee", kinship: vaporeon.kinship });
    const state = kanto({ pokemon: { eevee: 1 }, evoXp: { eevee: 150 } });
    const boosts = evolutionBoosts(state, [eevee, vaporeon, flareon]);
    expect(boosts.get("vaporeon")?.boost).toBeCloseTo(0.25);
    expect(boosts.get("flareon")?.boost).toBeCloseTo(0.25);
    expect(boosts.has("eevee")).toBe(false);
  });

  it("un Pokémon senza evoluzioni da ottenere non dà boost", () => {
    const state = kanto({ pokemon: { raticate: 1 }, evoXp: { raticate: 200 } });
    expect(evolutionBoosts(state, all).size).toBe(0);
  });
});

describe("estrazione e consumo alla cattura", () => {
  const base = {
    day: "2026-12-09",
    activityId: "a",
    today: "2026-12-09",
    pokemon: all,
    balls,
    itemEvolutions: evolutions,
  };

  it("una barra al 100% garantisce l'evoluzione, che eredita gli XP e consuma lo strumento", () => {
    const state = kanto({
      pokemon: { eevee: 1 },
      items: { "cartridge-kanto": 1, "water-stone": 1 },
      evoXp: { eevee: 300, rattata: 30 },
    });
    const result = grantActivityReward(state, { ...base, random: () => 0 });
    expect(result.reward?.id).toBe("vaporeon");
    expect(result.state.evoXp["eevee"]).toBeUndefined();
    expect(result.state.evoXp["vaporeon"]).toBe(100);
    expect(result.state.evoXp["rattata"]).toBe(30);
    expect(result.state.items["water-stone"]).toBeUndefined();
  });

  it("uno starter base consuma la Lettera del Professore", () => {
    const state = kanto({ items: { "cartridge-kanto": 1, "profs-letter": 1 } });
    const result = grantActivityReward(state, { ...base, random: () => 0.99999 });
    expect(result.reward?.id).toBe("eevee");
    expect(result.state.items["profs-letter"]).toBeUndefined();
  });

  it("l'estrazione è limitata alla cartuccia attiva e ai requisiti evolutivi", () => {
    const ids = obtainablePokemon(all, kanto(), evolutions).map((p) => p.id);
    expect(ids).toEqual(["rattata"]);
    expect(lockReasons(chikorita, kanto(), all, evolutions)).toContain("cartridge");
    expect(lockReasons(raticate, kanto(), all, evolutions)).toEqual(["lineage"]);
    expect(lockReasons(vaporeon, kanto({ pokemon: { eevee: 1 } }), all, evolutions)).toEqual([
      "item",
    ]);
    expect(lockReasons(eevee, kanto(), all, evolutions)).toEqual(["letter"]);
  });

  it("un Pokémon bloccato non viene estratto", () => {
    const state = kanto();
    const result = grantActivityReward(state, { ...base, random: () => 0.9 });
    expect(result.reward?.id).toBe("rattata");
  });
});

describe("onboarding", () => {
  it("registra lo starter, inserisce la cartuccia e consuma la Lettera", () => {
    const state = startAdventure<CollectionState>(
      { ...emptyCollection(), items: { "profs-letter": 1 } },
      "kanto",
      "pikachu",
    );
    expect(state.pokemon).toEqual({ pikachu: 1 });
    expect(state.activeCartridge).toBe("cartridge-kanto");
    expect(state.items["cartridge-kanto"]).toBe(1);
    expect(state.items["profs-letter"]).toBeUndefined();
  });
});
