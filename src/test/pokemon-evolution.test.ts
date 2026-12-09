import { describe, expect, it } from "vitest";
import {
  parseItemEntries,
  parseItemEvolutions,
  parsePokemonEntries,
  type ItemEntry,
  type PokemonEntry,
} from "@/features/pokemon/catalog";
import { buildEvolutionLine } from "@/features/pokemon/evolution";

function pokemon(
  id: string,
  displayName: string,
  dexNumber: number,
  rank: number,
  evolvesFromId: string | null,
  baseLineId = "pikachu",
): PokemonEntry {
  return {
    id,
    name: id,
    displayName,
    dexNumber,
    file: `${id}.png`,
    rarityTier: "common",
    dropRatePercent: 1,
    evolvesFromId,
    baseLineId,
    types: [],
    kinship: {
      stage: rank === 0 ? "baby" : rank === 1 ? "base" : "fase1",
      rank,
      isMega: false,
      isGigamax: false,
      isAlternativeForm: false,
    },
  };
}

const pichu = pokemon("pichu", "Pichu", 172, 0, null);
const pikachu = pokemon("pikachu", "Pikachu", 25, 1, "pichu");
const raichu = pokemon("raichu", "Raichu", 26, 2, "pikachu");
const thunderStone: ItemEntry = {
  id: "thunder-stone",
  name: "Thunder Stone",
  displayName: "Pietratuono",
  file: "thunder-stone.png",
  category: "stone",
  rarityTier: "",
  dropRatePercent: 0,
};

describe("linea evolutiva Pokémon", () => {
  it("ordina gli stadi e collega Pikachu a Raichu tramite Pietratuono", () => {
    const line = buildEvolutionLine(
      pikachu,
      [raichu, pichu, pikachu],
      [{ from: "pikachu", item: "thunder-stone", to: "raichu" }],
      [thunderStone],
    );

    expect(line.map((stage) => stage.pokemon.id)).toEqual(["pichu", "pikachu", "raichu"]);
    expect(line[2]?.from?.id).toBe("pikachu");
    expect(line[2]?.item?.displayName).toBe("Pietratuono");
  });

  it("mantiene le ramificazioni con il genitore e lo strumento corretti", () => {
    const eevee = pokemon("eevee", "Eevee", 133, 1, null, "eevee");
    const flareon = pokemon("flareon", "Flareon", 136, 2, "eevee", "eevee");
    const vaporeon = pokemon("vaporeon", "Vaporeon", 134, 2, "eevee", "eevee");
    const fireStone: ItemEntry = { ...thunderStone, id: "fire-stone", displayName: "Pietrafocaia" };
    const waterStone: ItemEntry = { ...thunderStone, id: "water-stone", displayName: "Pietraidrica" };

    const line = buildEvolutionLine(
      eevee,
      [flareon, eevee, vaporeon],
      [
        { from: "eevee", item: "fire-stone", to: "flareon" },
        { from: "eevee", item: "water-stone", to: "vaporeon" },
      ],
      [fireStone, waterStone],
    );

    expect(line.map((stage) => stage.pokemon.id)).toEqual(["eevee", "vaporeon", "flareon"]);
    expect(line[1]?.from?.id).toBe("eevee");
    expect(line[1]?.item?.displayName).toBe("Pietraidrica");
    expect(line[2]?.item?.displayName).toBe("Pietrafocaia");
  });

  it("non mescola specie di un'altra famiglia", () => {
    const bulbasaur = pokemon("bulbasaur", "Bulbasaur", 1, 1, null, "bulbasaur");
    const line = buildEvolutionLine(pikachu, [pikachu, bulbasaur], [], []);
    expect(line.map((stage) => stage.pokemon.id)).toEqual(["pikachu"]);
  });
});

describe("catalogo evolutivo", () => {
  it("legge genitore, famiglia e stadio dal catalogo Pokémon", () => {
    const [entry] = parsePokemonEntries(JSON.stringify({
      entries: [{
        id: "raichu",
        name: "raichu",
        displayNameIt: "Raichu",
        dexNumber: 26,
        file: "raichu.png",
        evolvesFromId: "pikachu",
        baseLineId: "pikachu",
        kinship: { stage: "fase1", rank: 2, isMega: false, isGigamax: false },
      }],
    }));

    expect(entry?.evolvesFromId).toBe("pikachu");
    expect(entry?.baseLineId).toBe("pikachu");
    expect(entry?.kinship).toMatchObject({ stage: "fase1", rank: 2, isMega: false });
  });

  it("legge soltanto gli strumenti e i collegamenti evolutivi validi", () => {
    const raw = JSON.stringify({
      entries: [
        { kind: "item", id: "thunder-stone", name: "Thunder Stone", displayNameIt: "Pietratuono", file: "thunder-stone.png", category: "stone" },
        { kind: "ball", id: "poke-ball", name: "Poké Ball", file: "poke-ball.png" },
      ],
      itemEvolutions: [
        { from: "pikachu", item: "thunder-stone", to: "raichu" },
        { from: "pikachu", item: "", to: "raichu" },
      ],
    });

    expect(parseItemEntries(raw)).toEqual([thunderStone]);
    expect(parseItemEvolutions(raw)).toEqual([
      { from: "pikachu", item: "thunder-stone", to: "raichu" },
    ]);
  });
});
