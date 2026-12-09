import type { PokemonEntry } from "./catalog";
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
  favorites: Record<string, boolean>,
) {
  return REGIONS.map((region) => {
    const regional = entries.filter((entry) => pokemonGeneration(entry) === region.generation);
    const obtained = regional.filter((entry) => (owned[entry.id] ?? 0) > 0).length;
    return {
      region,
      entries: sortFavorites(regional, favorites),
      obtained,
      total: regional.length,
      percent: regional.length ? Math.round((obtained / regional.length) * 100) : 0,
      columns: getGridColumns(regional.length),
    };
  });
}
