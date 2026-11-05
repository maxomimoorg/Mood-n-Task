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
  const rounded = level !== null ? Math.round(level) : null;
  const edgeColor = rounded === 0 || rounded === 100 ? color : undefined;
  const height = size === "sm" ? "h-2.5" : "h-5";

  return (
    <div className="flex items-center gap-[2px]" aria-label={level !== null ? `Umore ${rounded}%` : "Nessuna misurazione"}>
      <div
        className={`flex flex-1 items-center gap-[2px] rounded-[4px] border bg-card p-[2px] ${
          size === "sm" ? "w-16" : "w-full"
        } ${edgeColor ? "" : "border-border"}`}
        style={edgeColor ? { borderColor: edgeColor } : undefined}
      >
        {CELLS.map((cell) => (
          <span
            key={cell}
            className={`block ${height} flex-1 rounded-[2px] transition-colors duration-200`}
            style={{ backgroundColor: cell <= lit && color ? color : "var(--color-muted)" }}
          />
        ))}
      </div>
      <span
        className={`${size === "sm" ? "h-2 w-[2px]" : "h-3 w-[3px]"} rounded-r-[2px] ${edgeColor ? "" : "bg-border"}`}
        style={edgeColor ? { backgroundColor: edgeColor } : undefined}
        aria-hidden
      />
    </div>
  );
}

/** Badge circolare tratteggiato con l'emoji del valore (puntino grigio se vuoto). */
export function MoodBadge({ level, size = "md" }: { level: number | null; size?: "sm" | "md" }) {
  const dim = size === "sm" ? "h-7 w-7 text-base" : "h-12 w-12 text-2xl md:h-14 md:w-14 md:text-3xl";
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full border-2 border-dashed leading-none ${dim}`}
      style={{ borderColor: level !== null ? moodColor(level) : "var(--color-border)" }}
    >
      {level !== null ? (
        moodEmoji(level)
      ) : (
        <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground" aria-hidden />
      )}
    </span>
  );
}
