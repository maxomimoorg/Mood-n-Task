import type {
  ItemEntry,
  ItemEvolution,
  PokemonEntry,
} from "./catalog";

export interface EvolutionStage {
  pokemon: PokemonEntry;
  from: PokemonEntry | null;
  item: ItemEntry | null;
}

export const lineIdOf = (entry: PokemonEntry) => entry.baseLineId || entry.id;

const indexCache = new WeakMap<PokemonEntry[], { lines: Map<string, PokemonEntry[]>; byId: Map<string, PokemonEntry> }>();
/** Indice per baseLineId e per id, costruito una sola volta per catalogo. */
export function evolutionIndex(pokemon: PokemonEntry[]) {
  const cached = indexCache.get(pokemon);
  if (cached) return cached;
  const lines = new Map<string, PokemonEntry[]>();
  for (const entry of pokemon) {
    const list = lines.get(lineIdOf(entry)) ?? [];
    list.push(entry);
    lines.set(lineIdOf(entry), list);
  }
  const index = { lines, byId: new Map(pokemon.map((entry) => [entry.id, entry])) };
  indexCache.set(pokemon, index);
  return index;
}

/** Vero quando ogni membro della linea evolutiva risulta posseduto. */
export function isLineComplete(entry: PokemonEntry, pokemon: PokemonEntry[], owned: Record<string, number>): boolean {
  const family = evolutionIndex(pokemon).lines.get(lineIdOf(entry)) ?? [entry];
  return family.every((member) => (owned[member.id] ?? 0) > 0);
}

/**
 * Ricostruisce tutta la famiglia della specie, incluse ramificazioni e forme.
 * Ogni stadio conserva il genitore reale e l'eventuale strumento del passaggio.
 */
export function buildEvolutionLine(
  selected: PokemonEntry,
  pokemon: PokemonEntry[],
  itemEvolutions: ItemEvolution[],
  items: ItemEntry[],
): EvolutionStage[] {
  const index = evolutionIndex(pokemon);
  const family = [...(index.lines.get(lineIdOf(selected)) ?? [])];
  if (!family.some((entry) => entry.id === selected.id)) family.push(selected);
  const pokemonById = index.byId;
  const itemsById = new Map(items.map((item) => [item.id, item]));

  return family
    .map((entry): EvolutionStage => {
      const fromId = entry.evolvesFromId;
      const link = fromId
        ? itemEvolutions.find((evolution) => evolution.from === fromId && evolution.to === entry.id)
        : undefined;
      return {
        pokemon: entry,
        from: fromId ? pokemonById.get(fromId) ?? null : null,
        item: link ? itemsById.get(link.item) ?? null : null,
      };
    })
    .sort((a, b) =>
      a.pokemon.kinship.rank - b.pokemon.kinship.rank
      || a.pokemon.dexNumber - b.pokemon.dexNumber
      || a.pokemon.displayName.localeCompare(b.pokemon.displayName, "it")
    );
}
