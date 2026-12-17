export interface PokemonFilters {
  rarity: string;
  type: string;
  favoritesOnly: boolean;
}
/** I filtri vivono solo nello stato del componente: ogni apertura del Pokédex riparte vuota. */
export const EMPTY_FILTERS: PokemonFilters = { rarity: "", type: "", favoritesOnly: false };

/** Filtra sfere e oggetti per rarità e testo; il tipo non si applica all'inventario. */
export function filterInventory<T extends { id: string; displayName: string; rarityTier?: string }>(
  entries: readonly T[],
  rarity: string,
  query: string,
  favoritesOnly = false,
  favorites: Record<string, boolean> = {},
): T[] {
  const q = query.trim().toLocaleLowerCase("it");
  return entries.filter(
    (entry) =>
      (!favoritesOnly || favorites[entry.id] === true) &&
      (!rarity || entry.rarityTier === rarity) &&
      (!q || entry.displayName.toLocaleLowerCase("it").includes(q) || entry.id.includes(q)),
  );
}

export const CARTRIDGE_COLORS: Record<string, string> = {
  kanto: "#dc3232",
  johto: "#dcb428",
  hoenn: "#28965a",
  sinnoh: "#466edc",
  unova: "#e6c85a",
  kalos: "#3caad2",
  alola: "#f0823c",
  galar: "#b42878",
  paldea: "#8c46be",
};
export const NEUTRAL_TOAST_BORDER = "1px solid rgb(39 39 42)";
export function cartridgeToastBorder(regionId: string | null | undefined): string {
  const color = regionId ? CARTRIDGE_COLORS[regionId] : undefined;
  return color ? `1px solid ${color}` : NEUTRAL_TOAST_BORDER;
}
