import type { Activity } from "./data";

export type SortMode = "manual" | "color" | "name" | "state";
export type SortDirection = "asc" | "desc";
export type SortPreference = { mode: SortMode; direction: SortDirection };

export const SORT_STORAGE_KEY = "mood-task:sort";

export const SORT_LABELS: Record<SortMode, string> = {
  manual: "Manuale",
  color: "Colore",
  name: "Nome",
  state: "Stato",
};

export const SORT_MODES: SortMode[] = ["manual", "color", "name", "state"];

export function loadSortPreference(): SortPreference {
  if (typeof window === "undefined") return { mode: "manual", direction: "asc" };
  try {
    const raw = window.localStorage.getItem(SORT_STORAGE_KEY);
    if (!raw) return { mode: "manual", direction: "asc" };
    const parsed = JSON.parse(raw) as Partial<SortPreference>;
    const mode = SORT_MODES.includes(parsed.mode as SortMode) ? (parsed.mode as SortMode) : "manual";
    const direction = parsed.direction === "desc" ? "desc" : "asc";
    return { mode, direction };
  } catch {
    return { mode: "manual", direction: "asc" };
  }
}

export function saveSortPreference(preference: SortPreference) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SORT_STORAGE_KEY, JSON.stringify(preference));
  } catch {
    /* storage non disponibile */
  }
}

/** Tinta del colore, per ordinare cromaticamente la lista. */
function hueOf(hex: string): number {
  const clean = hex.replace("#", "");
  if (clean.length < 6) return 0;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  if (delta === 0) return -1;
  let hue: number;
  if (max === r) hue = ((g - b) / delta) % 6;
  else if (max === g) hue = (b - r) / delta + 2;
  else hue = (r - g) / delta + 4;
  return (hue * 60 + 360) % 360;
}

export function sortActivities(
  activities: Activity[],
  preference: SortPreference,
  doneById: Map<string, boolean>,
): Activity[] {
  if (preference.mode === "manual" && preference.direction === "asc") return activities;
  const list = [...activities];
  if (preference.mode === "manual") return list.reverse();
  list.sort((a, b) => {
    if (preference.mode === "color") return hueOf(a.color) - hueOf(b.color);
    if (preference.mode === "name") return a.name.localeCompare(b.name, "it");
    const aDone = doneById.get(a.id) ? 1 : 0;
    const bDone = doneById.get(b.id) ? 1 : 0;
    return bDone - aDone;
  });
  return preference.direction === "desc" ? list.reverse() : list;
}
