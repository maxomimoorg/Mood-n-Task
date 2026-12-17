import { describe, expect, it } from "vitest";
import { isSecret, parseItemEvolutions } from "@/features/pokemon/catalog";
import { balancedRewardWeights } from "@/features/pokemon/progression";

describe("regole community", () => {
  it("a inizio gioco un singolo non comune non supera un singolo comune", () => {
    const pool = [
      ...Array.from({ length: 60 }, (_, i) => ({ id: `c${i}`, rarityTier: "common", dropRatePercent: 0, categoryKey: "pokemon" })),
      ...Array.from({ length: 8 }, (_, i) => ({ id: `u${i}`, rarityTier: "uncommon", dropRatePercent: 0, categoryKey: "pokemon" })),
    ];
    const w = balancedRewardWeights(pool);
    expect(w.find((e) => e.id === "u0")!.dropRatePercent).toBeLessThan(w.find((e) => e.id === "c0")!.dropRatePercent);
  });
  it("i Pikachu col berretto sono segreti", () => {
    expect(isSecret({ id: "pikachu__world" })).toBe(true);
    expect(isSecret({ id: "pikachu__cosplay" })).toBe(false);
  });
  it("aggiunge le 7 evoluzioni con pietra", () => {
    const evos = parseItemEvolutions(JSON.stringify({ itemEvolutions: [{ from: "pikachu", item: "thunder-stone", to: "raichu" }] }));
    expect(evos).toContainEqual({ from: "eevee", item: "sun-stone", to: "espeon" });
    expect(evos).toContainEqual({ from: "phantump", item: "dusk-stone", to: "trevenant" });
    expect(evos).toHaveLength(8);
  });
});
