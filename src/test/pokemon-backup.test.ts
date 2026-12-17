import { describe, expect, it } from "vitest";
import { buildCsvFromExport, CSV_PKMN_MARKER, parseCsv, previewImport } from "@/lib/happitune/csv";
import { applyCollectionImport, applyCsvImport } from "@/lib/happitune/import";
import { emptyCollection, mergeCollectionStates, type CollectionState } from "@/features/pokemon/collection";
import { emptyDb } from "@/lib/happitune/store";

const activities = [{ id: "a1", name: "Lettura", emoji: "📖", color: "#fff", position: 0 }];
const dayActivities = [{ day: "2026-12-01", activity_id: "a1", done: true, note: 'riga 1\nriga "2", fine' }];
const moods = [{ day: "2026-12-01", level: 60 }];
const collection = (): CollectionState => ({
  ...emptyCollection(),
  claims: { "2026-12-01:a1": true },
  favorites: { geodude: true, onix: false },
  pokemon: { geodude: 1, onix: 1 },
  balls: { "poke-ball": 4, "great-ball": 2 },
  items: { "cartridge-kanto": 1, "seal-bag": 3, 'strano",\nnome': 2 },
  activeCartridge: "cartridge-kanto",
  xp: 137,
  evoXp: { geodude: 40 },
  disabledBalls: { "great-ball": true },
  unlockedBadges: { "kanto-boulder": true },
  unlockedBadgeRegions: { kanto: true },
});
const build = (state?: CollectionState | null) => buildCsvFromExport(activities, dayActivities, moods, [], undefined, state);

describe("backup CSV con collezione Pokémon", () => {
  it("round-trip esatto di XP, preferiti, bacheche, medaglie e inventario", () => {
    const csv = build(collection());
    expect(csv).toContain(CSV_PKMN_MARKER);
    const parsed = parseCsv(csv);
    expect(parsed.errors).toEqual([]);
    expect(parsed.pokemonCollection).toEqual(collection());
    expect(parsed.rows).toHaveLength(1);
    expect(parsed.rows[0]!.activities.get("Lettura")).toEqual({ done: true, note: 'riga 1\nriga "2", fine' });
    expect(parsed.metadata.activities.map((a) => a.name)).toEqual(["Lettura"]);
  });
  it("l'anteprima riporta Pokémon, sfere e medaglie del file", () => {
    expect(previewImport(parseCsv(build(collection())), [])).toMatchObject({ days: 1, pokemonCaptured: 2, ballsCount: 6, badgesCount: 1 });
  });
  it("una collezione vuota o assente non aggiunge la sezione", () => {
    expect(build(emptyCollection())).toBe(build());
    expect(build(null)).not.toContain(CSV_PKMN_MARKER);
  });
  it("i backup senza sezione Pokémon si importano come prima e non toccano la collezione", () => {
    const parsed = parseCsv(build());
    expect(parsed.pokemonCollection).toBeUndefined();
    expect(previewImport(parsed, []).pokemonCaptured).toBeUndefined();
    expect(applyCollectionImport(collection(), parsed, "replace")).toBeNull();
    expect(applyCollectionImport(collection(), parsed, "merge")).toBeNull();
    const db = applyCsvImport(emptyDb(), parsed, "replace", { palette: ["#000"], maxMoodsPerDay: 10 });
    expect(db.dayActivities).toHaveLength(1);
    expect(db.moodEntries.map((m) => m.level)).toEqual([60]);
  });
  it("una sezione Pokémon illeggibile viene segnalata e ignorata, il resto si importa", () => {
    const parsed = parseCsv(`${build()}\n\n${CSV_PKMN_MARKER}\npayload\n{rotto`);
    expect(parsed.pokemonCollection).toBeUndefined();
    expect(parsed.errors).toHaveLength(1);
    expect(parsed.rows).toHaveLength(1);
  });
  it("'Sovrascrivi' sostituisce la collezione con quella del file", () => {
    const local = { ...emptyCollection(), pokemon: { mew: 1 }, xp: 999 };
    expect(applyCollectionImport(local, parseCsv(build(collection())), "replace")).toEqual(collection());
  });
  it("'Aggiungi' tiene il massimo posseduto, unisce preferiti e medaglie e non raddoppia al secondo import", () => {
    const local: CollectionState = {
      ...emptyCollection(),
      favorites: { mew: true },
      pokemon: { mew: 1 },
      balls: { "poke-ball": 9, "ultra-ball": 1 },
      items: { "seal-bag": 1 },
      xp: 50,
      evoXp: { geodude: 70 },
      unlockedBadges: { "johto-zephyr": true },
      unlockedBadgeRegions: { johto: true },
    };
    const parsed = parseCsv(build(collection()));
    const merged = applyCollectionImport(local, parsed, "merge")!;
    expect(merged.pokemon).toEqual({ mew: 1, geodude: 1, onix: 1 });
    expect(merged.balls).toEqual({ "poke-ball": 9, "ultra-ball": 1, "great-ball": 2 });
    expect(merged.items["seal-bag"]).toBe(3);
    expect(merged.favorites).toEqual({ mew: true, geodude: true });
    expect(merged.xp).toBe(137);
    expect(merged.evoXp).toEqual({ geodude: 70 });
    expect(merged.activeCartridge).toBe("cartridge-kanto");
    expect(merged.unlockedBadges).toEqual({ "johto-zephyr": true, "kanto-boulder": true });
    expect(merged.unlockedBadgeRegions).toEqual({ johto: true, kanto: true });
    expect(applyCollectionImport(merged, parsed, "merge")).toEqual(merged);
    expect(mergeCollectionStates(merged, emptyCollection())).toEqual(merged);
  });
});
