import { describe, expect, it } from "vitest";
import type { BallEntry, ItemEvolution, PokemonEntry } from "@/features/pokemon/catalog";
import {
  emptyCollection,
  grantActivityReward,
  type CollectionState,
} from "@/features/pokemon/collection";
import {
  assignXp,
  lockReasons,
  obtainablePokemon,
  refundXp,
  startAdventure,
  xpCostForRarity,
  xpProgress,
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

describe("assegnazione XP", () => {
  it("+1, +10 e +100 scalano dal saldo libero", () => {
    let state = kanto({ xp: 150 });
    state = assignXp(state, raticate, 1);
    state = assignXp(state, raticate, 10);
    state = assignXp(state, raticate, 100);
    expect(state.assignedXp["raticate"]).toBe(111);
    expect(state.xp).toBe(39);
    expect(xpProgress(state, "raticate", "uncommon")).toBeCloseTo(0.555);
  });

  it("rifiuta se il saldo non basta o il Pokémon è già posseduto", () => {
    expect(assignXp(kanto({ xp: 5 }), rattata, 10).assignedXp["rattata"]).toBeUndefined();
    expect(assignXp(kanto({ xp: 50, pokemon: { rattata: 1 } }), rattata, 10).xp).toBe(50);
  });

  it("si ferma al 100% e non va oltre", () => {
    let state = assignXp(kanto({ xp: 300 }), rattata, 100);
    expect(xpProgress(state, "rattata", "common")).toBe(1);
    state = assignXp(state, rattata, 10);
    expect(state.assignedXp["rattata"]).toBe(100);
    expect(state.xp).toBe(200);
    const capped = assignXp(kanto({ xp: 300, assignedXp: { rattata: 95 } }), rattata, 100);
    expect(capped.assignedXp["rattata"]).toBe(100);
    expect(capped.xp).toBe(295);
  });

  it("restituisce gli XP investiti", () => {
    const state = refundXp(kanto({ xp: 0, assignedXp: { rattata: 40 } }), "rattata");
    expect(state.xp).toBe(40);
    expect(state.assignedXp["rattata"]).toBeUndefined();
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

  it("un Pokémon al 100% è garantito e consuma XP, sfera, strumento", () => {
    const state = kanto({
      pokemon: { eevee: 1 },
      balls: { "poke-ball": 2, "great-ball": 2 },
      items: { "cartridge-kanto": 1, "water-stone": 1 },
      assignedXp: { vaporeon: 100, rattata: 30 },
    });
    const result = grantActivityReward(state, { ...base, random: () => 0 });
    expect(result.reward?.id).toBe("vaporeon");
    expect(result.state.assignedXp["vaporeon"]).toBeUndefined();
    expect(result.state.assignedXp["rattata"]).toBe(30);
    expect(result.state.balls["great-ball"]).toBe(1);
    expect(result.state.balls["poke-ball"]).toBe(2);
    expect(result.state.items["water-stone"]).toBeUndefined();
  });

  it("uno starter base consuma la Lettera del Professore", () => {
    const state = kanto({
      items: { "cartridge-kanto": 1, "profs-letter": 1 },
      assignedXp: { eevee: 300 },
    });
    const result = grantActivityReward(state, { ...base, random: () => 0 });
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

  it("un Pokémon investito ma bloccato non viene estratto", () => {
    const state = kanto({ assignedXp: { chikorita: 100 } });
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
