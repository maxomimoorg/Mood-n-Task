import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CachedAssetImage } from "./CachedAssetImage";
import { pokemonImageUrl, type PokemonEntry } from "./catalog";
import { REGIONS } from "./catalogInfo";
import { romanGeneration } from "./CartridgeSlot";

/** Benvenuto del Professore alla prima apertura del Pokédex. */
export function StarterOnboarding({
  open,
  pokemon,
  onStart,
  onClose,
}: {
  open: boolean;
  pokemon: PokemonEntry[];
  onStart: (regionId: string, starterId: string) => void;
  onClose: () => void;
}) {
  const [regionId, setRegionId] = useState<string>("kanto");
  const [starterId, setStarterId] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const region = REGIONS.find((r) => r.id === regionId) ?? REGIONS[0];
  const byId = new Map(pokemon.map((entry) => [entry.id, entry]));
  const starters = region.starters.flatMap((id) => {
    const entry = byId.get(id);
    return entry ? [entry] : [];
  });

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent className="max-h-[90vh] max-w-sm overflow-y-auto p-4 sm:p-5">
        {done ? (
          <>
            <DialogHeader>
              <DialogTitle>Che l'avventura abbia inizio!</DialogTitle>
              <DialogDescription>Ecco come cresce la tua collezione:</DialogDescription>
            </DialogHeader>
            <ul className="flex flex-col gap-2 text-sm">
              <li className="rounded-full bg-muted px-3 py-2">✅ Completa attività per ottenere Pokémon, sfere e strumenti.</li>
              <li className="rounded-full bg-muted px-3 py-2">🎮 Inserisci le cartucce per sbloccare i Pokémon delle rispettive regioni.</li>
              <li className="rounded-full bg-muted px-3 py-2">🧬 Ottieni le forme base e gli strumenti evolutivi per sbloccare le evoluzioni.</li>
            </ul>
            <Button onClick={onClose}>Apri il Pokédex</Button>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Benvenuto nel mondo dei Pokémon!</DialogTitle>
              <DialogDescription>
                Sono il Professore. Con la mia Lettera puoi scegliere la regione di partenza e il tuo primo compagno.
              </DialogDescription>
            </DialogHeader>
            <fieldset>
              <legend className="mb-1 text-xs font-medium text-muted-foreground">Regione di partenza</legend>
              <div className="flex flex-wrap gap-1">
                {REGIONS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    aria-pressed={r.id === regionId}
                    onClick={() => { setRegionId(r.id); setStarterId(null); }}
                    className={`rounded-full border px-2.5 py-1 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      r.id === regionId ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted"
                    }`}
                  >
                    {r.nameIt} <span className="opacity-70">{romanGeneration(r.generation)}</span>
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="mb-1 text-xs font-medium text-muted-foreground">Scegli lo starter</legend>
              <div className="grid grid-cols-3 gap-2">
                {starters.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    aria-pressed={entry.id === starterId}
                    onClick={() => setStarterId(entry.id)}
                    className={`flex flex-col items-center rounded-lg border p-1 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      entry.id === starterId ? "border-primary bg-primary/10" : "border-border bg-card hover:bg-muted"
                    }`}
                  >
                    <CachedAssetImage src={pokemonImageUrl(entry)} alt="" className="h-14 w-14" />
                    <span className="w-full truncate text-center">{entry.displayName}</span>
                  </button>
                ))}
              </div>
            </fieldset>
            <Button
              disabled={!starterId}
              onClick={() => {
                if (!starterId) return;
                onStart(region.id, starterId);
                setDone(true);
              }}
            >
              Inizia l'avventura
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
