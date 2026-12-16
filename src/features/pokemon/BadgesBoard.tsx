import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import type { PokemonEntry } from "./catalog";
import { pokemonImageUrl } from "./catalog";
import { REGIONS } from "./catalogInfo";
import { badgeImageUrl, badgesForRegion } from "./badges";
import { CachedAssetImage } from "./CachedAssetImage";

export function BadgesBoard({ regionId, unlocked, unlockedBadges, pokemonById, owned, locked, onSelect, onClose }: {
  regionId: string | null;
  unlocked: boolean;
  unlockedBadges: Record<string, boolean>;
  pokemonById: ReadonlyMap<string, PokemonEntry>;
  owned: Record<string, number>;
  locked: (entry: PokemonEntry) => boolean;
  onSelect: (trigger: HTMLButtonElement, entry: PokemonEntry) => void;
  onClose: () => void;
}) {
  const region = REGIONS.find((entry) => entry.id === regionId);
  return (
    <section aria-label="Bacheca medaglie" className="mx-auto w-full max-w-xl">
      <header className="mb-3 flex items-center gap-2">
        <Button variant="ghost" size="icon" aria-label="Torna alla collezione" onClick={onClose}><ArrowLeft className="h-5 w-5" /></Button>
        <h2 className="text-lg font-semibold">{region?.nameIt ?? "Medaglie"}</h2>
      </header>
      {!unlocked ? <p role="status" className="mb-3 rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted-foreground">Inserisci una cartuccia e usa un Portamedaglie per sbloccare questa bacheca.</p> : null}
      <div className={unlocked ? "" : "opacity-50"}>
        {badgesForRegion(regionId ?? "").map((badge) => (
          <div key={badge.id} role="group" aria-label={badge.leader} className="grid grid-cols-7 items-center gap-1" data-testid={`badge-${badge.id}`}>
            <span className="aspect-square min-w-0" title={badge.leader}>
              <CachedAssetImage src={badgeImageUrl(badge)} alt={`${badge.leader} · ${unlockedBadges[badge.id] ? "Medaglia ottenuta" : "Medaglia non ottenuta"}`} still className={`h-full w-full ${unlockedBadges[badge.id] ? "" : "brightness-[0.09] grayscale"}`} />
            </span>
            {badge.team.map((id) => {
              const entry = pokemonById.get(id);
              if (!entry) return <span key={id} className="aspect-square" aria-label={`Pokémon non disponibile: ${id}`} />;
              const isOwned = (owned[id] ?? 0) > 0;
              const isLocked = !isOwned && (!unlocked || locked(entry));
              return <button key={id} type="button" aria-label={`Dettagli medaglia: ${entry.displayName}`} data-state={isOwned ? "owned" : isLocked ? "locked" : "missing"} className="aspect-square min-w-0 rounded-sm focus-visible:outline-2 focus-visible:outline-ring" onClick={(event) => onSelect(event.currentTarget, entry)}>
                <CachedAssetImage src={pokemonImageUrl(entry)} alt={entry.displayName} still={isLocked} className={`h-full w-full ${isLocked ? "brightness-[0.09] grayscale" : ""}`} />
              </button>;
            })}
          </div>
        ))}
      </div>
    </section>
  );
}