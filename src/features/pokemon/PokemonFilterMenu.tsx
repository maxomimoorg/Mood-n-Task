import { ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { rarityStyle, typeStyle } from "./labels";
export function PokemonFilterMenu({
  kind,
  value,
  options,
  onChange,
  disabled = false,
}: {
  kind: "rarity" | "type";
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const label = kind === "rarity" ? "Rarità" : "Tipo";
  const styleFor = kind === "rarity" ? rarityStyle : typeStyle;
  const selected = value && !disabled ? styleFor(value) : null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={disabled}
        aria-label={`Filtra per ${label.toLowerCase()}: ${selected?.label ?? "Tutti"}`}
        className={`pkmn-filter-pill${disabled ? " cursor-not-allowed opacity-40" : ""}`}
        style={selected ? { background: selected.background, color: selected.color } : undefined}
      >
        <span className="truncate">{selected?.label ?? label}</span>
        <ChevronDown className="h-3 w-3 shrink-0" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="pkmn-filter-menu">
        <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
          <DropdownMenuRadioItem value="">Tutti</DropdownMenuRadioItem>
          {options.map((option) => {
            const badge = styleFor(option);
            return (
              <DropdownMenuRadioItem key={option} value={option}>
                <span
                  className="rounded-full px-2 py-0.5 text-xs font-semibold"
                  style={{ backgroundColor: badge.background, color: badge.color }}
                >
                  {badge.label}
                </span>
              </DropdownMenuRadioItem>
            );
          })}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
