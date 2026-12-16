import { isSecret, type PokemonEntry } from "./catalog";
import { REGIONS } from "./catalogInfo";
import { pokemonGeneration } from "./progression";
/** Colonne della griglia in base a quanti collezionabili della scheda sono posseduti. */
export function getGridColumns(ownedCount: number): number {
  const n = Number.isFinite(ownedCount) ? Math.max(0, ownedCount) : 0;
  if (n <= 6) return 3;
  if (n <= 12) return 4;
  if (n <= 35) return 5;
  if (n <= 90) return 6;
  if (n <= 280) return 7;
  if (n <= 960) return 8;
  return 9;
}

/** La ricerca non cambia la densità: conta il catalogo o i soli posseduti. */
export function collectionGrid<T extends { id: string }>(
  entries: T[],
  owned: Record<string, number>,
  showUnowned: boolean,
) {
  const ownedEntries = entries.filter((entry) => (owned[entry.id] ?? 0) > 0);
  return {
    entries: showUnowned ? entries : ownedEntries,
    columns: getGridColumns(showUnowned ? entries.length : ownedEntries.length),
  };
}

export function sortFavorites<T extends { id: string }>(
  entries: T[],
  favorites: Record<string, boolean>,
): T[] {
  return [...entries].sort(
    (a, b) => Number(Boolean(favorites[b.id])) - Number(Boolean(favorites[a.id])),
  );
}

export const GENERATION_ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX"];
export function regionalGrids(
  entries: PokemonEntry[],
  owned: Record<string, number>,
  _favorites: Record<string, boolean>,
  visible?: PokemonEntry[],
) {
  return REGIONS.map((region) => {
    const regional = visiblePokemon(entries, owned).filter(
      (entry) => pokemonGeneration(entry) === region.generation,
    );
    // Con filtri attivi il conteggio riflette il sottoinsieme filtrato della regione.
    const subset = visible
      ? visible.filter((entry) => pokemonGeneration(entry) === region.generation)
      : regional;
    const obtained = subset.filter((entry) => (owned[entry.id] ?? 0) > 0).length;
    return {
      region,
      entries: naturalPokemonOrder(subset),
      obtained,
      total: subset.length,
      percent: subset.length ? Math.round((obtained / subset.length) * 100) : 0,
      columns: getGridColumns(regional.length),
    };
  }).filter((group) => !visible || group.entries.length > 0);
}

export function visiblePokemon(
  entries: PokemonEntry[],
  owned: Record<string, number>,
): PokemonEntry[] {
  return entries.filter((e) => !isSecret(e) || (owned[e.id] ?? 0) > 0);
}
export function naturalPokemonOrder(entries: PokemonEntry[]): PokemonEntry[] {
  return [...entries].sort(
    (a, b) =>
      a.dexNumber - b.dexNumber ||
      Number(a.kinship.isAlternativeForm) - Number(b.kinship.isAlternativeForm) ||
      a.displayName.localeCompare(b.displayName, "it"),
  );
}
export function filteredPokemon(
  entries: PokemonEntry[],
  owned: Record<string, number>,
  showUnowned: boolean,
  query: string,
  filters: { rarity?: string; type?: string; favoritesOnly?: boolean } = {},
  favorites: Record<string, boolean> = {},
): PokemonEntry[] {
  const needle = query
    .trim()
    .toLocaleLowerCase("it")
    .replace(/^#0*(?=\d)/, "");
  return naturalPokemonOrder(
    visiblePokemon(entries, owned).filter(
      (e) =>
        (showUnowned || (owned[e.id] ?? 0) > 0) &&
        (!filters.favoritesOnly || favorites[e.id] === true) &&
        (!filters.rarity || e.rarityTier === filters.rarity) &&
        (!filters.type || e.types.includes(filters.type)) &&
        (!needle ||
          `${String(e.dexNumber).padStart(3, "0")} ${e.dexNumber} ${e.displayName} ${e.name}`
            .toLocaleLowerCase("it")
            .includes(needle)),
    ),
  );
}
