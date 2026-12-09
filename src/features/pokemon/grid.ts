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
