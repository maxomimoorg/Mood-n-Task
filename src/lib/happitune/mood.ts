export const MOOD_EMOJIS = ["😭", "☹️", "😐", "🙂", "😊", "😄", "😍"] as const;

/** Gradiente rosso → giallo → verde → turchese chiaro (livelli 1→7). */
export const MOOD_COLORS = [
  "#ff1744",
  "#ff6d00",
  "#ffab00",
  "#ffea00",
  "#c6ff00",
  "#00e676",
  "#18ffff",
] as const;

export const MAX_MOOD_ENTRIES_PER_DAY = 7;

export function moodColor(level: number): string {
  const clamped = Math.min(7, Math.max(1, Math.round(level)));
  return MOOD_COLORS[clamped - 1]!;
}

export function moodEmoji(level: number): string {
  const clamped = Math.min(7, Math.max(1, Math.round(level)));
  return MOOD_EMOJIS[clamped - 1]!;
}

/** Interpola la palette dell'umore su un rapporto 0–1 (rosso → turchese). */
export function scaleColor(ratio: number): string {
  const clamped = Math.min(1, Math.max(0, ratio));
  const position = clamped * (MOOD_COLORS.length - 1);
  const from = Math.floor(position);
  const to = Math.min(MOOD_COLORS.length - 1, from + 1);
  const t = position - from;
  const a = hexToRgb(MOOD_COLORS[from]!);
  const b = hexToRgb(MOOD_COLORS[to]!);
  const mix = (x: number, y: number) => Math.round(x + (y - x) * t);
  return rgbToHex(mix(a[0], b[0]), mix(a[1], b[1]), mix(a[2], b[2]));
}

function hexToRgb(hex: string): [number, number, number] {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** Media aritmetica arrotondata per eccesso a partire da .5 (6,4 -> 6; 6,5 -> 7). */
export function moodAverage(levels: number[]): number | null {
  if (levels.length === 0) return null;
  const sum = levels.reduce((total, value) => total + value, 0);
  return Math.round(sum / levels.length + Number.EPSILON);
}

export function todayKey(): string {
  return dayKey(new Date());
}

export function dayKey(date: Date): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const WEEKDAYS = [
  "Domenica",
  "Lunedì",
  "Martedì",
  "Mercoledì",
  "Giovedì",
  "Venerdì",
  "Sabato",
];

const MONTHS = [
  "Gennaio",
  "Febbraio",
  "Marzo",
  "Aprile",
  "Maggio",
  "Giugno",
  "Luglio",
  "Agosto",
  "Settembre",
  "Ottobre",
  "Novembre",
  "Dicembre",
];

export function parseDayKey(key: string): Date {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year!, (month ?? 1) - 1, day ?? 1);
}

export function formatLongDate(key: string): string {
  const date = parseDayKey(key);
  return `${WEEKDAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatShortDate(key: string): string {
  const date = parseDayKey(key);
  return `${`${date.getDate()}`.padStart(2, "0")}/${`${date.getMonth() + 1}`.padStart(2, "0")}`;
}

const WEEKDAYS_SHORT = ["Dom", "Lun", "Mar", "Mer", "Gio", "Ven", "Sab"];

/** "Mer 12 Agosto" */
export function formatCalendarDate(key: string): string {
  const { top, bottom } = formatCalendarDateParts(key);
  return `${top} ${bottom}`;
}

/** { top: "Mer 12", bottom: "Agosto" } */
export function formatCalendarDateParts(key: string): { top: string; bottom: string } {
  const date = parseDayKey(key);
  return {
    top: `${WEEKDAYS_SHORT[date.getDay()]} ${date.getDate()}`,
    bottom: MONTHS[date.getMonth()]!,
  };
}

/** "Mer 12 Agosto 2026" */
export function formatCalendarDateWithYear(key: string): string {
  return `${formatCalendarDate(key)} ${yearOf(key)}`;
}

/** "2025" oppure "2025/2026" quando l'intervallo attraversa due anni. */
export function formatYearRange(startKey: string, endKey: string): string {
  const start = yearOf(startKey);
  const end = yearOf(endKey);
  return start === end ? String(start) : `${start}/${end}`;
}

export function yearOf(key: string): number {
  return parseDayKey(key).getFullYear();
}
