/** 10 emoji, una ogni 10% (0–9% 💀 … 90–100% 😍). */
export const MOOD_EMOJIS = ["💀", "😭", "☹️", "😞", "😐", "🙂", "😊", "😄", "🥰", "😍"] as const;

/** Punti di colore della scala 0–100% (interpolazione continua tra un punto e l'altro). */
export const MOOD_STOPS = [
  { at: 0, color: "#4a0e24" }, // rosso-prugna scuro
  { at: 10, color: "#ff1744" }, // rosso
  { at: 30, color: "#ff6d00" }, // arancione
  { at: 50, color: "#ffd600" }, // giallo
  { at: 80, color: "#00e676" }, // verde
  { at: 100, color: "#18ffff" }, // turchese
] as const;

export const MAX_MOOD_ENTRIES_PER_DAY = 10;
/** Passo dello slider di misurazione (le medie restano all'1%). */
export const MOOD_STEP = 5;
export const BATTERY_CELLS = 5;

const clampPct = (value: number) => Math.min(100, Math.max(0, value));

/** Colore continuo per una percentuale 0–100. */
export function moodColor(percent: number): string {
  return scaleColor(clampPct(percent) / 100);
}

export function moodEmoji(percent: number): string {
  const index = Math.min(9, Math.floor(Math.round(clampPct(percent)) / 10));
  return MOOD_EMOJIS[index]!;
}

/** Tacche accese della batteria a 5 livelli: 0% → 0, 1–20% → 1, …, 81–100% → 5. */
export function batteryCells(percent: number | null): number {
  if (percent === null) return 0;
  const value = Math.round(clampPct(percent));
  return value === 0 ? 0 : Math.ceil(value / 20);
}

/** Arrotonda un valore al passo dello slider (5%). */
export function snapMood(percent: number): number {
  return clampPct(Math.round(percent / MOOD_STEP) * MOOD_STEP);
}

/** Conversione dei vecchi livelli 1–7 nella scala percentuale. */
export function legacyLevelToPercent(level: number): number {
  return Math.round(((Math.min(7, Math.max(1, level)) - 1) / 6) * 100);
}

/** Interpola la palette dell'umore su un rapporto 0–1 (prugna → turchese). */
export function scaleColor(ratio: number): string {
  const at = Math.min(1, Math.max(0, ratio)) * 100;
  let i = 0;
  while (i < MOOD_STOPS.length - 2 && at > MOOD_STOPS[i + 1]!.at) i++;
  const from = MOOD_STOPS[i]!;
  const to = MOOD_STOPS[i + 1]!;
  const t = (at - from.at) / (to.at - from.at);
  const a = hexToRgb(from.color);
  const b = hexToRgb(to.color);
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

/** Media in percentuale, arrotondata all'intero (67,5 → 68). */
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
