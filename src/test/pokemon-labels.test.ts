import { describe, expect, it } from "vitest";
import { rarityStyle, typeStyle } from "@/features/pokemon/labels";
import { parsePokemonEntries } from "@/features/pokemon/catalog";

describe("pokemon labels", () => {
  it("translates every catalog rarity tier to Italian", () => {
    expect(rarityStyle("common").label).toBe("Comune");
    expect(rarityStyle("uncommon").label).toBe("Non comune");
    expect(rarityStyle("rare").label).toBe("Rara");
    expect(rarityStyle("ultra-rare").label).toBe("Ultra rara");
    expect(rarityStyle("legendary").label).toBe("Leggendaria");
    expect(rarityStyle("mythical").label).toBe("Mitica");
  });

  it("uses official Italian type names and game colors", () => {
    expect(typeStyle("grass")).toMatchObject({ label: "Erba", background: "#7AC74C" });
    expect(typeStyle("electric")).toMatchObject({ label: "Elettro", background: "#F7D02C" });
    expect(typeStyle("fairy").label).toBe("Folletto");
  });

  it("reads elemental types from the catalog", () => {
    const raw = JSON.stringify({ entries: [{ id: "bulbasaur", file: "b.png", types: ["grass", "poison", 3] }] });
    expect(parsePokemonEntries(raw)[0]?.types).toEqual(["grass", "poison"]);
  });
});
