import { BATTERY_CELLS, batteryCells, moodColor, moodEmoji } from "@/lib/happitune/mood";

const CELLS = Array.from({ length: BATTERY_CELLS }, (_, i) => i + 1);

type Props = {
  /** Percentuale media 0–100 (null = nessuna misurazione). */
  level: number | null;
  size?: "sm" | "md";
};

/**
 * Batteria orizzontale a 5 tacche (20% ciascuna). Tutte le tacche accese hanno il
 * colore continuo del valore; a 0% e 100% anche il contorno prende il colore estremo.
 */
export function MoodBattery({ level, size = "md" }: Props) {
  const lit = batteryCells(level);
  const color = level !== null ? moodColor(level) : undefined;
  const outline = level === 0 || level === 100 ? color : undefined;
  const rounded = level !== null ? Math.round(level) : null;
  const height = size === "sm" ? "h-2.5" : "h-5";

  return (
    <div className="flex items-center gap-[2px]" aria-label={level !== null ? `Umore ${rounded}%` : "Nessuna misurazione"}>
      <div
        className={`flex flex-1 items-center gap-[2px] ${size === "sm" ? "w-16 rounded-md p-[3px]" : "w-full rounded-xl p-1"} bg-battery-outline`}
        style={{ backgroundColor: outline }}
      >
        {CELLS.map((cell) => (
          <span
            key={cell}
            className={`block ${height} flex-1 rounded-full transition-colors duration-200`}
            style={{ backgroundColor: cell <= lit && color ? color : "var(--color-battery-empty)" }}
          />
        ))}
      </div>
      <span
        className={`${size === "sm" ? "h-2 w-[3px]" : "h-3 w-1"} rounded-r-full bg-battery-outline`}
        style={{ backgroundColor: outline }}
        aria-hidden
      />
    </div>
  );
}

/** Badge con l'emoji del valore (puntino grigio se vuoto). */
export function MoodBadge({ level, size = "md" }: { level: number | null; size?: "sm" | "md" }) {
  const dim = size === "sm" ? "h-7 w-7 text-base" : "h-12 w-12 text-2xl md:h-14 md:w-14 md:text-3xl";
  return (
    <span
      className={`flex shrink-0 items-center justify-center leading-none ${dim}`}
    >
      {level !== null ? (
        moodEmoji(level)
      ) : (
        <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground" aria-hidden />
      )}
    </span>
  );
}
