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
  const lineId = selected.baseLineId || selected.id;
  const family = pokemon.filter((entry) => (entry.baseLineId || entry.id) === lineId);
  if (!family.some((entry) => entry.id === selected.id)) family.push(selected);

  const pokemonById = new Map(pokemon.map((entry) => [entry.id, entry]));
  pokemonById.set(selected.id, selected);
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
