export const ACTIVITY_COLORS: string[] = [
  "#ff1744",
  "#ff5252",
  "#ff6e40",
  "#ff9100",
  "#ffab00",
  "#ffd600",
  "#eeff41",
  "#c6ff00",
  "#aeea00",
  "#76ff03",
  "#00e676",
  "#00c853",
  "#1de9b6",
  "#00bfa5",
  "#00e5ff",
  "#00b0ff",
  "#2979ff",
  "#3d5afe",
  "#536dfe",
  "#651fff",
  "#7c4dff",
  "#aa00ff",
  "#d500f9",
  "#e040fb",
  "#ff00a8",
  "#f50057",
  "#ff4081",
  "#8d6e63",
];

export const WHITE_COLOR = "#ffffff";

/** Saturazione e luminosità condivise con la palette (colori vividi su fondo nero). */
const RANDOM_SATURATION = 1;
const RANDOM_LIGHTNESS = 0.55;

function hslToHex(h: number, s: number, l: number): string {
  const chroma = (1 - Math.abs(2 * l - 1)) * s;
  const hp = h / 60;
  const x = chroma * (1 - Math.abs((hp % 2) - 1));
  const [r1, g1, b1] =
    hp < 1
      ? [chroma, x, 0]
      : hp < 2
        ? [x, chroma, 0]
        : hp < 3
          ? [0, chroma, x]
          : hp < 4
            ? [0, x, chroma]
            : hp < 5
              ? [x, 0, chroma]
              : [chroma, 0, x];
  const m = l - chroma / 2;
  const toHex = (v: number) =>
    Math.round(Math.min(255, Math.max(0, (v + m) * 255)))
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(r1)}${toHex(g1)}${toHex(b1)}`;
}

/** Tinta completamente casuale, con saturazione e luminosità costanti. */
export function randomColor(): string {
  return hslToHex(Math.random() * 360, RANDOM_SATURATION, RANDOM_LIGHTNESS);
}

/** Emoji sempre visibili: 12 celle (le ultime 2 della seconda riga sono input e apri/chiudi). */
export const EMOJI_VISIBLE_COUNT = 12;

export const EMOJI_CHOICES = [
  // 12 sempre visibili
  "⭐","🧘","🏃","🏋️","📖","✍️","🎨","🎸","💧","🥗","😴","☀️",
  // 3 righe a scomparsa
  "🚶","🧠","🤸","🚴","🏊","⚽","🎾","🥊",
  "🧗","🎹","🎤","📷","🪴","🍎","🥦","🍵",
  "☕","💊","🚿","🛏️","📵","🧹","🐶","💬",
  "💻","🌍","🎧","🧩","🙏","💤",
];
