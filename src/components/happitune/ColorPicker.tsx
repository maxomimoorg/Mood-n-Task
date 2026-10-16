import { ACTIVITY_COLORS, WHITE_COLOR, randomColor } from "@/lib/happitune/colors";
import { Shuffle } from "lucide-react";

export function ColorPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (color: string) => void;
}) {
  const palette = [...ACTIVITY_COLORS, WHITE_COLOR];
  const isCustom = Boolean(value) && !palette.includes(value.toLowerCase());
  return (
    <div className="grid grid-cols-6 gap-2">
      {isCustom ? (
        <button
          type="button"
          aria-label={`Colore ${value}`}
          className="h-8 w-8 rounded-full ring-2 ring-foreground ring-offset-2 ring-offset-background"
          style={{ backgroundColor: value }}
        />
      ) : null}
      {palette.map((color) => (
        <button
          key={color}
          type="button"
          aria-label={`Colore ${color}`}
          onClick={() => onChange(color)}
          className={`h-8 w-8 rounded-full transition-transform hover:scale-110 ${
            value.toLowerCase() === color ? "ring-2 ring-foreground ring-offset-2 ring-offset-background" : ""
          }`}
          style={{ backgroundColor: color }}
        />
      ))}
      <button
        type="button"
        aria-label="Colore casuale"
        onClick={() => onChange(randomColor())}
        className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-muted text-muted-foreground transition-transform hover:scale-110"
      >
        <Shuffle className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
