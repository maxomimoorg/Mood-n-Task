export interface PokemonFilters {
  rarity: string;
  type: string;
}
export const FILTER_RARITY_KEY = "pkmn_filter_rarity";
export const FILTER_TYPE_KEY = "pkmn_filter_type";
export function readPokemonFilters(storage: Pick<Storage, "getItem">): PokemonFilters {
  try {
    return {
      rarity: storage.getItem(FILTER_RARITY_KEY) ?? "",
      type: storage.getItem(FILTER_TYPE_KEY) ?? "",
    };
  } catch {
    return { rarity: "", type: "" };
  }
}
export function savePokemonFilters(
  storage: Pick<Storage, "setItem">,
  filters: PokemonFilters,
): void {
  try {
    storage.setItem(FILTER_RARITY_KEY, filters.rarity);
    storage.setItem(FILTER_TYPE_KEY, filters.type);
  } catch {
    /* Il filtro resta utilizzabile nella sessione. */
  }
}
