import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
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
import { getGridColumns } from "./grid";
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
  const ownedBallTypes = Object.keys(collection.balls).length;

  const [detail, setDetail] = useState<SpriteDetail | null>(null);
  const lastTrigger = useRef<HTMLButtonElement | null>(null);
  const openDetail = (trigger: HTMLButtonElement, next: SpriteDetail) => {
    lastTrigger.current = trigger;
    setDetail(next);
  };
  const closeDetail = () => {
    setDetail(null);
    const trigger = lastTrigger.current;
    requestAnimationFrame(() => trigger?.focus());
  };
  useEffect(() => {
    if (!open) setDetail(null);
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex max-h-[92vh] flex-col overflow-hidden sm:max-w-4xl"
        onEscapeKeyDown={(event) => {
          if (detail) {
            event.preventDefault();
            closeDetail();
          }
        }}
      >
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
                <p className="mb-2 rounded-lg bg-card p-3 text-sm text-muted-foreground">
                  Completa un&apos;attività di oggi o di ieri per ricevere la prima ricompensa.
                </p>
              ) : null}
              <SpriteGrid columns={getGridColumns(uniquePokemon)}>
                {filtered.map((entry) => {
                  const count = collection.pokemon[entry.id] ?? 0;
                  const owned = count > 0;
                  const label = owned
                    ? `${entry.displayName}, n. ${dexLabel(entry.dexNumber)}`
                    : `Pokémon non ancora trovato, n. ${dexLabel(entry.dexNumber)}`;
                  return (
                    <SpriteCell
                      key={entry.id}
                      src={pokemonImageUrl(entry)}
                      label={label}
                      owned={owned}
                      dimClass="opacity-20 grayscale"
                      onOpen={(trigger) =>
                        openDetail(trigger, {
                          src: pokemonImageUrl(entry),
                          owned,
                          title: owned ? entry.displayName : "???",
                          rows: [
                            ["Numero", `#${dexLabel(entry.dexNumber)}`],
                            ...(owned && entry.name && entry.name !== entry.displayName
                              ? ([["Nome originale", entry.name]] as [string, string][])
                              : []),
                            ["Rarità", rarityLabel(entry.rarityTier)],
                            ["Probabilità", percentLabel(entry.dropRatePercent)],
                            ["Trovati", owned ? String(count) : "Non ancora trovato"],
                          ],
                        })
                      }
                    />
                  );
                })}
              </SpriteGrid>
              {filtered.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">Nessun Pokémon trovato.</p>
              ) : null}
            </div>
          </>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto rounded-lg border border-border bg-background p-2">
            <SpriteGrid columns={getGridColumns(ownedBallTypes)}>
              {balls.map((entry) => {
                const count = collection.balls[entry.id] ?? 0;
                const owned = count > 0;
                return (
                  <SpriteCell
                    key={entry.id}
                    src={ballImageUrl(entry)}
                    label={`${entry.displayName}, possedute: ${count}`}
                    owned={owned}
                    dimClass="opacity-45"
                    onOpen={(trigger) =>
                      openDetail(trigger, {
                        src: ballImageUrl(entry),
                        owned,
                        title: entry.displayName,
                        rows: [
                          ["Rarità", rarityLabel(entry.rarityTier)],
                          ["Probabilità", percentLabel(entry.dropRatePercent)],
                          ["Possedute", String(count)],
                        ],
                      })
                    }
                  />
                );
              })}
            </SpriteGrid>
          </div>
        )}

        {detail ? <SpriteLightbox detail={detail} onClose={closeDetail} /> : null}
      </DialogContent>
    </Dialog>
  );
}

interface SpriteDetail {
  src: string;
  owned: boolean;
  title: string;
  rows: [string, string][];
}

const RARITY_LABELS: Record<string, string> = {
  common: "Comune",
  uncommon: "Non comune",
  rare: "Rara",
  "very-rare": "Molto rara",
  epic: "Epica",
  legendary: "Leggendaria",
  mythical: "Mitica",
  mythic: "Mitica",
};

function rarityLabel(tier: string): string {
  if (!tier) return "—";
  return RARITY_LABELS[tier.toLowerCase()] ?? tier;
}

function percentLabel(value: number): string {
  return `${value.toLocaleString("it-IT", { maximumFractionDigits: 3 })}%`;
}

function dexLabel(dexNumber: number): string {
  return String(dexNumber).padStart(3, "0");
}

function SpriteGrid({ columns, children }: { columns: number; children: ReactNode }) {
  return (
    <div
      className="grid gap-px"
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
    >
      {children}
    </div>
  );
}

function SpriteCell({
  src,
  label,
  owned,
  dimClass,
  onOpen,
}: {
  src: string;
  label: string;
  owned: boolean;
  dimClass: string;
  onOpen: (trigger: HTMLButtonElement) => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={(event) => onOpen(event.currentTarget)}
      className="block aspect-square w-full min-w-0 appearance-none border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-ring"
      style={{ contentVisibility: "auto", containIntrinsicSize: "64px" }}
    >
      <CachedAssetImage src={src} alt={label} className={`h-full w-full ${owned ? "" : dimClass}`} />
    </button>
  );
}

function SpriteLightbox({ detail, onClose }: { detail: SpriteDetail; onClose: () => void }) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    panel.current?.focus();
  }, []);
  return (
    <div
      ref={panel}
      role="dialog"
      aria-modal="true"
      aria-label={`Dettagli: ${detail.title}`}
      tabIndex={-1}
      onClick={(event) => {
        event.stopPropagation();
        onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " " || event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          onClose();
        }
      }}
      className="absolute inset-0 z-50 flex cursor-pointer flex-col items-center justify-center gap-4 overflow-y-auto bg-background/90 p-6 outline-none backdrop-blur-sm animate-in fade-in-0"
    >
      <div className="aspect-square w-full max-w-[min(60vw,280px)]">
        <CachedAssetImage
          src={detail.src}
          alt={detail.title}
          className={`h-full w-full ${detail.owned ? "" : "opacity-20 grayscale"}`}
        />
      </div>
      <h3 className="text-center text-xl font-semibold text-foreground">{detail.title}</h3>
      <dl className="grid w-full max-w-xs grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        {detail.rows.map(([term, value]) => (
          <div key={term} className="contents">
            <dt className="text-muted-foreground">{term}</dt>
            <dd className="text-right text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted-foreground">Tocca per chiudere</p>
    </div>
  );
}
