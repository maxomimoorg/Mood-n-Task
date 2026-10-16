import { useState } from "react";
import { MOOD_COLORS, moodColor, moodEmoji } from "@/lib/happitune/mood";

const CELLS = [1, 2, 3, 4, 5, 6, 7];

type Props = {
  level: number | null;
  /** Colore fisso: se assente si usa la gradazione dell'umore. */
  color?: string;
  size?: "sm" | "md";
  /** "gradient": ogni cella ha il colore del suo livello. "mono": tutte del colore del livello attuale. */
  fillMode?: "gradient" | "mono";
  onSelect?: (level: number) => void;
};

export function MoodBattery({ level, color, size = "md", fillMode = "gradient", onSelect }: Props) {
  const height = size === "sm" ? "h-2.5" : "h-5";

  const fillFor = (cell: number) => {
    if (color) return color;
    if (fillMode === "mono") return level ? moodColor(level) : "var(--color-muted)";
    return MOOD_COLORS[cell - 1]!;
  };

  return (
    <div className="flex items-center gap-[2px]">
      <div
        className={`flex flex-1 items-center gap-[2px] rounded-[4px] border border-border bg-card p-[2px] ${
          size === "sm" ? "w-16" : "w-full"
        }`}
      >
        {CELLS.map((cell) => {
          const active = level !== null && cell <= level;
          const content = (
            <span
              className={`block ${height} w-full rounded-[2px] transition-colors duration-200`}
              style={{ backgroundColor: active ? fillFor(cell) : "var(--color-muted)" }}
            />
          );
          return onSelect ? (
            <button
              key={cell}
              type="button"
              aria-label={`Livello ${cell} su 7`}
              onClick={() => onSelect(cell)}
              className="flex-1 cursor-pointer"
            >
              {content}
            </button>
          ) : (
            <span key={cell} className="flex-1">
              {content}
            </span>
          );
        })}
      </div>
      <span
        className={`${size === "sm" ? "h-2 w-[2px]" : "h-3 w-[3px]"} rounded-r-[2px] bg-border`}
        aria-hidden
      />
    </div>
  );
}

/** Batteria orizzontale a 7 celle usata come selettore dell'umore. */
export function MoodBatteryVertical({
  onSelect,
  disabled = false,
}: {
  onSelect: (level: number) => void;
  disabled?: boolean;
}) {
  const [preview, setPreview] = useState<number | null>(null);

  return (
    <div className="flex w-full items-center justify-center gap-1">
      <div
        className="flex w-full max-w-sm flex-row gap-[3px] rounded-xl border-2 border-border bg-card p-[4px]"
        onMouseLeave={() => setPreview(null)}
      >
        {CELLS.map((cell) => {
          const active = preview !== null && cell <= preview;
          const isTopActive = preview === cell;
          return (
            <button
              key={cell}
              type="button"
              disabled={disabled}
              aria-label={`Livello ${cell} su 7`}
              onMouseEnter={() => setPreview(cell)}
              onFocus={() => setPreview(cell)}
              onTouchStart={() => setPreview(cell)}
              onClick={() => onSelect(cell)}
              className="flex h-12 flex-1 items-center justify-center rounded-[5px] transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50"
              style={{ backgroundColor: active ? MOOD_COLORS[cell - 1]! : "var(--color-muted)" }}
            >
              <span className="text-lg leading-none">{isTopActive ? moodEmoji(cell) : ""}</span>
            </button>
          );
        })}
      </div>
      <span className="h-6 w-1.5 rounded-r-[3px] bg-border" aria-hidden />
    </div>
  );
}
