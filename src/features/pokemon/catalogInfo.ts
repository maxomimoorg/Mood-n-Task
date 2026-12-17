/** Dati informativi del repository pkmn, usati quando il catalogo installato non li riporta. */

/** Pokémon la cui cattura viene favorita da ciascuna Sfera. */
export const BALL_AFFINITY: Record<string, string> = {
  "poke-ball": "Base comuni · ×1,5 (esclusi Baby)",
  "great-ball": "Fase 1 · ×2",
  "ultra-ball": "Fase 2 o rarità rara · ×2,5",
  "master-ball": "Leggendari, misteriosi o catch rate ≤3 · ×10",
  "premier-ball": "Base comuni · ×1,5",
  "net-ball": "Acqua / Coleottero · ×3,5",
  "dive-ball": "Acqua · ×3,5",
  "dusk-ball": "Buio / Spettro / Roccia / Terra · ×3",
  "safari-ball": "Erba / Terra / Coleottero · ×3",
  "sport-ball": "Coleottero · ×4",
  "fast-ball": "Velocità ≥100 · ×3,5",
  "heavy-ball": "Peso ≥100 / 200 / 300 kg · ×2 / 3 / 4",
  "moon-ball": "Linee Pietralunare o Folletto · ×(1,5 + 0,5 per pietra)",
  "level-ball": "Sotto il rango medio: divario ≥0,5 / 1 / 2 · ×1,5 / 2,5 / 4",
  "love-ball": "Folletto o linee con pietre · ×(1,5 + 0,25 per pietra pertinente)",
  "lure-ball": "Acqua · ×3",
  "friend-ball": "Baby o Base · ×2",
  "nest-ball": "Solo Baby · ×3",
  "quick-ball": "Velocità base ≥100 · ×3,5",
  "timer-ball": "Rari ×(1 + min(2, catture/20)) · Ultra rari ×(1 + min(3, catture/15))",
  "repeat-ball": "Tipi elementali già presenti in collezione · ×3",
  "luxury-ball": "Ultra rari · ×3",
  "heal-ball": "Folletto / Psico · ×2",
  "dream-ball": "Psico / Spettro · ×3",
  "beast-ball": "Ultracreature · ×5; altri · ×0,1",
  "cherish-ball": "Misteriosi o status speciale · ×5",
  "park-ball": "Stessa linea evolutiva di un posseduto · ×3; se consumata, XP della cattura ×2",
  "strange-ball": "Forme alternative · ×3",
  "lapoke-ball": "Base comuni · ×1,5 (esclusi Baby)",
  "lagreat-ball": "Fase 1 · ×2",
  "laultra-ball": "Fase 2 o rarità rara · ×2,5",
  "laheavy-ball": "Peso ≥100 kg · ×2",
  "laleaden-ball": "Peso ≥200 kg · ×3",
  "lagigaton-ball": "Peso ≥300 kg · ×4",
  "lafeather-ball": "Volante · ×2",
  "lawing-ball": "Volante · ×3",
  "lajet-ball": "Volante · ×4",
  "laorigin-ball": "Dialga / Palkia · ×10",
};

export const REGIONS = [
  { id: "kanto", nameIt: "Kanto", generation: 1, starters: ["bulbasaur", "charmander", "squirtle", "pikachu", "eevee"] },
  { id: "johto", nameIt: "Johto", generation: 2, starters: ["chikorita", "cyndaquil", "totodile"] },
  { id: "hoenn", nameIt: "Hoenn", generation: 3, starters: ["treecko", "torchic", "mudkip"] },
  { id: "sinnoh", nameIt: "Sinnoh", generation: 4, starters: ["turtwig", "chimchar", "piplup"] },
  { id: "unova", nameIt: "Unima", generation: 5, starters: ["snivy", "tepig", "oshawott"] },
  { id: "kalos", nameIt: "Kalos", generation: 6, starters: ["chespin", "fennekin", "froakie"] },
  { id: "alola", nameIt: "Alola", generation: 7, starters: ["rowlet", "litten", "popplio"] },
  { id: "galar", nameIt: "Galar", generation: 8, starters: ["grookey", "scorbunny", "sobble"] },
  { id: "paldea", nameIt: "Paldea", generation: 9, starters: ["sprigatito", "fuecoco", "quaxly"] },
] as const;

export const PROFS_LETTER_DESCRIPTION =
  "Un invito formale che consente di scegliere o estrarre un Pokémon iniziale.";

export function cartridgeRegion(id: string) {
  return REGIONS.find((region) => `cartridge-${region.id}` === id) ?? null;
}

export function cartridgeDescription(id: string): string {
  const region = cartridgeRegion(id);
  return region
    ? `Cartuccia permanente: quando è inserita si possono estrarre solo i Pokémon di ${region.nameIt} (Gen ${region.generation}).`
    : "";
}
