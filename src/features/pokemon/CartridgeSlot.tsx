import { ChevronDown, Gamepad2, LogOut } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CachedAssetImage } from "./CachedAssetImage";
import { itemImageUrl, type ItemEntry } from "./catalog";
import { regionForCartridge } from "./progression";

export function romanGeneration(generation: number): string {
  return ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX"][generation - 1] ?? String(generation);
}

export function cartridgeLabel(id: string | null): string {
  const region = regionForCartridge(id);
  return region ? `${region.nameIt} · Gen ${romanGeneration(region.generation)}` : "Nessuna cartuccia";
}

/** Slot della cartuccia attiva: mostra la regione e permette di cambiarla o espellerla. */
export function CartridgeSlot({
  activeId,
  owned,
  items,
  onChange,
}: {
  activeId: string | null;
  owned: Record<string, number>;
  items: ItemEntry[];
  onChange: (id: string | null) => void;
}) {
  const cartridges = items.filter((item) => regionForCartridge(item.id) && (owned[item.id] ?? 0) > 0);
  const active = activeId && (owned[activeId] ?? 0) > 0 ? items.find((item) => item.id === activeId) ?? null : null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Cartuccia attiva: ${cartridgeLabel(active?.id ?? null)}. Cambia cartuccia`}
        className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border-2 border-dashed border-border bg-card px-2 py-1 text-left outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:border-primary"
        data-active={active ? "true" : "false"}
      >
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-muted">
          {active ? (
            <CachedAssetImage src={itemImageUrl(active)} alt="" className="h-7 w-7" />
          ) : (
            <Gamepad2 className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[10px] uppercase leading-none tracking-wide text-muted-foreground">Cartuccia</span>
          <span className="block truncate text-sm font-semibold leading-tight text-foreground">
            {cartridgeLabel(active?.id ?? null)}
          </span>
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60">
        <DropdownMenuLabel>Cartucce possedute</DropdownMenuLabel>
        {cartridges.length === 0 ? (
          <p className="px-2 py-1.5 text-sm text-muted-foreground">Nessuna cartuccia.</p>
        ) : (
          cartridges.map((item) => (
            <DropdownMenuItem
              key={item.id}
              onSelect={() => onChange(item.id)}
              className={item.id === active?.id ? "bg-accent font-semibold" : ""}
            >
              <CachedAssetImage src={itemImageUrl(item)} alt="" className="h-6 w-6 shrink-0" />
              <span className="flex-1">{cartridgeLabel(item.id)}</span>
              {item.id === active?.id ? <span className="text-xs text-muted-foreground">inserita</span> : null}
            </DropdownMenuItem>
          ))
        )}
        {active ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => onChange(null)}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Espelli cartuccia
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
