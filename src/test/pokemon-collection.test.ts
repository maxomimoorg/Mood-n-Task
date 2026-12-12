import { describe, expect, it } from "vitest";
import type { BallEntry, PokemonEntry } from "@/features/pokemon/catalog";
import {
  emptyCollection,
  grantActivityReward,
  isRewardEligibleDay,
  parseCollection,
  shiftDayKey,
} from "@/features/pokemon/collection";

const pokemon: PokemonEntry[] = [{
  id: "bulbasaur",
  name: "bulbasaur",
  displayName: "Bulbasaur",
  dexNumber: 1,
  file: "bulbasaur.png",
  rarityTier: "rare",
  dropRatePercent: 100,
  evolvesFromId: null,
  baseLineId: "bulbasaur",
  types: ["grass", "poison"],
  kinship: {
    stage: "base",
    rank: 1,
    isMega: false,
    isGigamax: false,
    isAlternativeForm: false,
  },
}];

const balls: BallEntry[] = [{
  id: "poke-ball",
  name: "Poké Ball",
  displayName: "Poké Ball",
  file: "poke-ball.png",
  rarityTier: "common",
  dropRatePercent: 100,
}];

function withKanto() {
  return {
    ...emptyCollection(),
    items: { "cartridge-kanto": 1, "profs-letter": 1 },
    activeCartridge: "cartridge-kanto",
  };
}

function sequence(values: number[]): () => number {
  let index = 0;
  return () => values[Math.min(index++, values.length - 1)] ?? 0;
}

function input(day: string, activityId = "activity-1") {
  return { day, activityId, today: "2026-12-09", pokemon, balls };
}

describe("ricompense della Collezione Pokémon", () => {
  it("eroga una Ball quando la scelta casuale cade nel gruppo Ball", () => {
    const result = grantActivityReward(emptyCollection(), {
      ...input("2026-12-09"),
      random: sequence([0, 0]),
    });
    expect(result.reward).toEqual({
      kind: "ball",
      id: "poke-ball",
      name: "Poké Ball",
      file: "poke-ball.png",
      xp: 1,
      duplicate: false,
    });
    expect(result.state.xp).toBe(1);
    expect(result.state.balls["poke-ball"]).toBe(1);
  });

  it("eroga un Pokémon quando la scelta casuale cade nel gruppo Pokémon", () => {
    const result = grantActivityReward(withKanto(), {
      ...input("2026-12-09"),
      random: sequence([0.999, 0]),
    });
    expect(result.reward?.kind).toBe("pokemon");
    expect(result.reward?.id).toBe("bulbasaur");
    expect(result.reward?.xp).toBe(3);
    expect(result.reward?.duplicate).toBe(false);
    expect(result.state.pokemon["bulbasaur"]).toBe(1);
  });

  it("raddoppia gli XP per un Pokémon già posseduto", () => {
    const state = { ...withKanto(), pokemon: { bulbasaur: 1 } };
    const result = grantActivityReward(state, { ...input("2026-12-09"), random: sequence([0.999, 0]) });
    expect(result.reward?.duplicate).toBe(true);
    expect(result.reward?.xp).toBe(6);
    expect(result.state.pokemon["bulbasaur"]).toBe(1);
  });

  it("senza cartuccia attiva non estrae Pokémon", () => {
    const result = grantActivityReward(emptyCollection(), { ...input("2026-12-09"), random: sequence([0.9, 0]) });
    expect(result.reward?.kind).toBe("ball");
  });

  it("accetta soltanto oggi o ieri", () => {
    expect(isRewardEligibleDay("2026-12-09", "2026-12-09")).toBe(true);
    expect(isRewardEligibleDay("2026-12-08", "2026-12-09")).toBe(true);
    expect(grantActivityReward(emptyCollection(), input("2026-12-07")).reward).toBeNull();
    expect(grantActivityReward(emptyCollection(), input("2026-12-10")).reward).toBeNull();
  });

  it("calcola ieri correttamente al cambio di mese", () => {
    expect(shiftDayKey("2026-03-01", -1)).toBe("2026-02-28");
    expect(isRewardEligibleDay("2026-02-28", "2026-03-01")).toBe(true);
  });

  it("concede al massimo una ricompensa per attività al giorno", () => {
    const first = grantActivityReward(emptyCollection(), {
      ...input("2026-12-09"),
      random: sequence([0, 0]),
    });
    const duplicate = grantActivityReward(first.state, input("2026-12-09"));
    expect(duplicate.reward).toBeNull();
    expect(duplicate.state.balls["poke-ball"]).toBe(1);

    const otherActivity = grantActivityReward(first.state, {
      ...input("2026-12-09", "activity-2"),
      random: sequence([0, 0]),
    });
    expect(otherActivity.state.balls["poke-ball"]).toBe(2);

    const nextDay = grantActivityReward(first.state, {
      ...input("2026-12-08"),
      random: sequence([0, 0]),
    });
    expect(nextDay.reward).not.toBeNull();
  });

  it("recupera uno stato salvato senza perdere i vincoli già usati", () => {
    const restored = parseCollection(JSON.stringify({
      claims: { "2026-12-09:activity-1": true },
      pokemon: { bulbasaur: 2 },
      balls: { "poke-ball": 3 },
    }));
    expect(grantActivityReward(restored, input("2026-12-09")).reward).toBeNull();
    expect(restored.pokemon["bulbasaur"]).toBe(1);
  });
});
