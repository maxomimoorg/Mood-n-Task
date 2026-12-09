import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CachedAssetImage } from "./CachedAssetImage";
import {
  ballImageUrl,
  pokemonImageUrl,
  readBallEntries,
  readPokemonEntries,
  type BallEntry,
  type PokemonEntry,
} from "./catalog";
import {
  emptyCollection,
  PKMN_COLLECTION_EVENT,
  readCollection,
  type CollectionState,
} from "./collection";

export function PokemonCollection({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [tab, setTab] = useState<"pokemon" | "balls">("pokemon");
  const [query, setQuery] = useState("");
  const [pokemon, setPokemon] = useState<PokemonEntry[]>([]);
  const [balls, setBalls] = useState<BallEntry[]>([]);
  const [collection, setCollection] = useState<CollectionState>(emptyCollection);

  useEffect(() => {
    if (!open) return;
    const refresh = () => {
      const storage = window.localStorage;
      setPokemon(readPokemonEntries(storage));
      setBalls(readBallEntries(storage));
      setCollection(readCollection(storage));
    };
    refresh();
    window.addEventListener(PKMN_COLLECTION_EVENT, refresh);
    return () => window.removeEventListener(PKMN_COLLECTION_EVENT, refresh);
  }, [open]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("it");
    return pokemon
      .filter((entry) =>
        !needle || `${entry.dexNumber} ${entry.displayName} ${entry.name}`.toLocaleLowerCase("it").includes(needle),
      )
      .sort((a, b) => {
        const owned = Number(Boolean(collection.pokemon[b.id])) - Number(Boolean(collection.pokemon[a.id]));
        return owned || a.dexNumber - b.dexNumber || a.displayName.localeCompare(b.displayName, "it");
      });
  }, [pokemon, query, collection]);

  const uniquePokemon = Object.keys(collection.pokemon).length;
  const totalBalls = Object.values(collection.balls).reduce((sum, count) => sum + count, 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92vh] flex-col overflow-hidden sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Pokédex</DialogTitle>
          <DialogDescription>
            {uniquePokemon}/{pokemon.length} specie e forme trovate · {totalBalls} Ball nello zaino
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant={tab === "pokemon" ? "default" : "outline"}
            aria-pressed={tab === "pokemon"}
            onClick={() => setTab("pokemon")}
          >
            Collezione
          </Button>
          <Button
            type="button"
            variant={tab === "balls" ? "default" : "outline"}
            aria-pressed={tab === "balls"}
            onClick={() => setTab("balls")}
          >
            Inventario
          </Button>
        </div>

        {tab === "pokemon" ? (
          <>
            <label className="relative block">
              <span className="sr-only">Cerca nel Pokédex</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Cerca per nome o numero…"
                className="w-full rounded-lg border border-input bg-background py-2 pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            <div className="min-h-0 flex-1 overflow-y-auto rounded-lg border border-border bg-background p-2">
              {uniquePokemon === 0 ? (
                <p className="rounded-lg bg-card p-3 text-sm text-muted-foreground">
                  Completa un&apos;attività di oggi o di ieri per ricevere la prima ricompensa.
                </p>
              ) : null}
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6">
                {filtered.map((entry) => {
                  const count = collection.pokemon[entry.id] ?? 0;
                  const owned = count > 0;
                  return (
                    <div
                      key={entry.id}
                      className={`relative min-w-0 rounded-lg border p-2 text-center ${owned ? "border-border bg-card" : "border-border/50"}`}
                      style={{ contentVisibility: "auto", containIntrinsicSize: "112px" }}
                    >
                      {count > 1 ? (
                        <span className="absolute right-1 top-1 rounded-full bg-secondary px-1.5 text-[10px] text-secondary-foreground">
                          ×{count}
                        </span>
                      ) : null}
                      <CachedAssetImage
                        src={pokemonImageUrl(entry)}
                        alt={owned ? entry.displayName : "Pokémon non ancora trovato"}
                        className={`mx-auto h-14 w-14 ${owned ? "" : "opacity-20 grayscale"}`}
                      />
                      <p className="truncate text-[10px] text-muted-foreground">
                        #{String(entry.dexNumber).padStart(3, "0")}
                      </p>
                      <p className={`truncate text-xs ${owned ? "font-medium" : "text-muted-foreground"}`}>
                        {owned ? entry.displayName : "???"}
                      </p>
                    </div>
                  );
                })}
              </div>
              {filtered.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">Nessun Pokémon trovato.</p>
              ) : null}
            </div>
          </>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto rounded-lg border border-border bg-background p-2">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {balls.map((entry) => {
                const count = collection.balls[entry.id] ?? 0;
                return (
                  <div
                    key={entry.id}
                    className={`flex items-center gap-2 rounded-lg border p-2 ${count ? "border-border bg-card" : "border-border/50 opacity-45"}`}
                  >
                    <CachedAssetImage
                      src={ballImageUrl(entry)}
                      alt={entry.displayName}
                      className="h-10 w-10 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium">{entry.displayName}</p>
                      <p className="text-xs text-muted-foreground">Possedute: {count}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
