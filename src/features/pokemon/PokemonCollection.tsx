import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowDown, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CachedAssetImage } from "./CachedAssetImage";
import { collectionGrid } from "./grid";
import { Switch } from "@/components/ui/switch";
import {
  ballImageUrl,
  isCartridge,
  itemImageUrl,
  pokemonImageUrl,
  readBallEntries,
  readItemEntries,
  readItemEvolutions,
  readPokemonEntries,
  sphereName,
  type BallEntry,
  type ItemEntry,
  type ItemEvolution,
  type PokemonEntry,
} from "./catalog";
import {
  BALL_AFFINITY,
  cartridgeDescription,
  cartridgeRegion,
  PROFS_LETTER_DESCRIPTION,
  REGIONS,
} from "./catalogInfo";
import { rarityStyle, typeStyle } from "./labels";
import { buildEvolutionLine, type EvolutionStage } from "./evolution";
import {
  emptyCollection,
  PKMN_COLLECTION_EVENT,
  readCollection,
  type CollectionState,
} from "./collection";

export function PokemonCollection() {
  const [inventoryTab, setInventoryTab] = useState<"pokemon" | "balls" | "items" | "cartridges">("pokemon");
  const [showUnowned, setShowUnowned] = useState(false);
  const [query, setQuery] = useState("");
  const [pokemon, setPokemon] = useState<PokemonEntry[]>([]);
  const [balls, setBalls] = useState<BallEntry[]>([]);
  const [items, setItems] = useState<ItemEntry[]>([]);
  const [itemEvolutions, setItemEvolutions] = useState<ItemEvolution[]>([]);
  const [collection, setCollection] = useState<CollectionState>(emptyCollection);

  useEffect(() => {
    const refresh = () => {
      const storage = window.localStorage;
      setPokemon(readPokemonEntries(storage));
      setBalls(readBallEntries(storage));
      setItems(readItemEntries(storage));
      setItemEvolutions(readItemEvolutions(storage));
      setCollection(readCollection(storage));
    };
    refresh();
    window.addEventListener(PKMN_COLLECTION_EVENT, refresh);
    return () => window.removeEventListener(PKMN_COLLECTION_EVENT, refresh);
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("it");
    return collectionGrid(pokemon, collection.pokemon, showUnowned).entries
      .filter((entry) =>
        !needle || `${entry.dexNumber} ${entry.displayName} ${entry.name}`.toLocaleLowerCase("it").includes(needle),
      )
      .sort((a, b) => {
        const owned = Number(Boolean(collection.pokemon[b.id])) - Number(Boolean(collection.pokemon[a.id]));
        return owned || a.dexNumber - b.dexNumber || a.displayName.localeCompare(b.displayName, "it");
      });
  }, [pokemon, query, collection, showUnowned]);

  const uniquePokemon = Object.keys(collection.pokemon).length;
  const totalBalls = Object.values(collection.balls).reduce((sum, count) => sum + count, 0);
  const pokemonGrid = collectionGrid(pokemon, collection.pokemon, showUnowned);
  const inventoryEntries = inventoryTab === "balls" ? balls : items.filter((entry) =>
    inventoryTab === "cartridges" ? isCartridge(entry) : !isCartridge(entry));
  const inventoryCounts = inventoryTab === "balls" ? collection.balls : collection.items;
  const inventoryGrid = collectionGrid<BallEntry | ItemEntry>(inventoryEntries, inventoryCounts, showUnowned);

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

  function pokemonDetail(entry: PokemonEntry): SpriteDetail {
    const count = collection.pokemon[entry.id] ?? 0;
    const owned = count > 0;
    return {
      src: pokemonImageUrl(entry),
      owned,
      pokemon: entry,
      title: owned ? entry.displayName : "???",
      rows: [
        ["Numero", `#${dexLabel(entry.dexNumber)}`],
        ...(owned && entry.name && entry.name !== entry.displayName
          ? ([["Nome originale", entry.name]] as [string, ReactNode][])
          : []),
        ["Rarità", <RarityBadge tier={entry.rarityTier ?? ""} />],
        ...(entry.types.length > 0
          ? ([["Tipo", <TypeBadges types={entry.types} />]] as [string, ReactNode][])
          : []),
        ["Probabilità", percentLabel(entry.dropRatePercent ?? 0)],
        ["Trovati", owned ? String(count) : "Non ancora trovato"],
      ],
    };
  }

  const pokemonById = new Map(pokemon.map((entry) => [entry.id, entry]));
  const pokemonName = (id: string) => pokemonById.get(id)?.displayName ?? id;

  /** Informazioni aggiuntive per Sfere, strumenti evolutivi, Lettera e Cartucce. */
  function inventoryInfoRows(entry: BallEntry | ItemEntry): [string, ReactNode][] {
    if (inventoryTab === "balls") {
      const affinity = ("affinity" in entry && entry.affinity) || BALL_AFFINITY[entry.id];
      return affinity ? [["Cattura favorita", sphereName(affinity)]] : [];
    }
    if (entry.id === "profs-letter") {
      const starters = REGIONS.flatMap((region) => region.starters.map(pokemonName));
      return [
        ["Effetto", ("descriptionIt" in entry && entry.descriptionIt) || PROFS_LETTER_DESCRIPTION],
        ["Iniziali", <span className="block">{starters.join(", ")}</span>],
      ];
    }
    const region = cartridgeRegion(entry.id);
    if (region) {
      const regional = pokemon.filter((p) => region.starters.some((s) => s === p.id));
      return [
        ["Regione", `${region.nameIt} · Gen ${region.generation}`],
        ["Effetto", ("descriptionIt" in entry && entry.descriptionIt) || cartridgeDescription(entry.id)],
        ["Iniziali", regional.map((p) => p.displayName).join(", ") || "—"],
      ];
    }
    const evolutions = itemEvolutions.filter((link) => link.item === entry.id);
    if (evolutions.length === 0) return [];
    return [[
      "Evoluzioni",
      <ul className="w-full space-y-0.5">
        {evolutions.map((link) => (
          <li key={`${link.from}-${link.to}`}>{pokemonName(link.from)} → {pokemonName(link.to)}</li>
        ))}
      </ul>,
    ]];
  }

  const evolutionLine = detail?.pokemon
    ? buildEvolutionLine(detail.pokemon, pokemon, itemEvolutions, items)
    : [];

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground md:text-lg">
        {uniquePokemon}/{pokemon.length} specie e forme trovate · {totalBalls} Sfere nello zaino
      </p>

        <label className="flex items-center justify-between gap-3 text-sm">
          Mostra non ottenuti
          <Switch checked={showUnowned} onCheckedChange={setShowUnowned} aria-label="Mostra non ottenuti" />
        </label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {([ ["pokemon", "Pokémon"], ["balls", "Sfere"], ["items", "Oggetti"], ["cartridges", "Cartucce"] ] as const).map(([key, label]) => (
              <Button key={key} variant={inventoryTab === key ? "default" : "outline"} aria-pressed={inventoryTab === key} onClick={() => setInventoryTab(key)}>{label}</Button>
            ))}
        </div>
        {inventoryTab === "pokemon" ? (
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
            <div className="rounded-lg border border-border bg-background p-2">
              {uniquePokemon === 0 ? (
                <p className="mb-2 rounded-lg bg-card p-3 text-sm text-muted-foreground">
                  Completa un&apos;attività di oggi o di ieri per ricevere la prima ricompensa.
                </p>
              ) : null}
              <SpriteGrid columns={pokemonGrid.columns}>
                {filtered.map((entry) => {
                  const owned = (collection.pokemon[entry.id] ?? 0) > 0;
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
                      onOpen={(trigger) => openDetail(trigger, pokemonDetail(entry))}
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
          <div className="rounded-lg border border-border bg-background p-2">
            <SpriteGrid columns={inventoryGrid.columns}>
              {inventoryGrid.entries.map((entry) => {
                const count = inventoryCounts[entry.id] ?? 0;
                const src = inventoryTab === "balls" ? ballImageUrl(entry) : itemImageUrl(entry);
                const owned = count > 0;
                return (
                  <SpriteCell
                    key={entry.id}
                    src={src}
                    label={`${entry.displayName}, possedute: ${count}`}
                    owned={owned}
                    dimClass="opacity-45"
                    onOpen={(trigger) =>
                      openDetail(trigger, {
                        src,
                        owned,
                        pokemon: null,
                        title: entry.displayName,
                        rows: [
                          ["Rarità", <RarityBadge tier={entry.rarityTier ?? ""} />],
                          ["Probabilità", percentLabel(entry.dropRatePercent ?? 0)],
                          ...inventoryInfoRows(entry),
                          [inventoryTab === "balls" ? "Possedute" : "Posseduti", String(count)],
                        ],
                      })
                    }
                  />
                );
              })}
            </SpriteGrid>
            {inventoryGrid.entries.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">Nessun elemento ottenuto.</p> : null}
          </div>
        )}

        {detail ? (
          <SpriteLightbox
            detail={detail}
            evolutionLine={evolutionLine}
            ownedPokemon={collection.pokemon}
            onSelectPokemon={(entry) => setDetail(pokemonDetail(entry))}
            onClose={closeDetail}
          />
        ) : null}
    </div>
  );
}

interface SpriteDetail {
  src: string;
  owned: boolean;
  pokemon: PokemonEntry | null;
  title: string;
  rows: [string, ReactNode][];
}

const STAGE_LABELS: Record<string, string> = {
  baby: "Baby",
  base: "Base",
  fase1: "Fase 1",
  fase2: "Fase 2",
};

function stageLabel(entry: PokemonEntry): string {
  const labels = [STAGE_LABELS[entry.kinship.stage] ?? entry.kinship.stage ?? "Forma"];
  if (entry.kinship.isMega) labels.push("Mega");
  if (entry.kinship.isGigamax) labels.push("Gigamax");
  if (entry.kinship.isAlternativeForm && !entry.kinship.isMega && !entry.kinship.isGigamax) {
    labels.push("Forma alternativa");
  }
  return labels.join(" · ");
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

function EvolutionStageButton({
  stage,
  selected,
  count,
  onSelect,
}: {
  stage: EvolutionStage;
  selected: boolean;
  count: number;
  onSelect: (entry: PokemonEntry) => void;
}) {
  const entry = stage.pokemon;
  const owned = count > 0;
  return (
    <div>
      {stage.from ? (
        <div className="flex min-h-7 flex-wrap items-center justify-center gap-x-2 gap-y-1 py-1 text-xs text-muted-foreground">
          <ArrowDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Da {stage.from.displayName}</span>
          {stage.item ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2 py-0.5 text-foreground">
              <CachedAssetImage
                src={itemImageUrl(stage.item)}
                alt={stage.item.displayName}
                className="h-5 w-5"
              />
              {stage.item.displayName}
            </span>
          ) : null}
        </div>
      ) : null}
      <button
        type="button"
        aria-label={`Mostra ${entry.displayName}`}
        aria-current={selected ? "true" : undefined}
        onClick={(event) => {
          event.stopPropagation();
          onSelect(entry);
        }}
        className={`flex w-full cursor-pointer items-center gap-3 rounded-lg border p-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring ${
          selected ? "border-primary bg-primary/10" : "border-border bg-card hover:bg-muted"
        }`}
      >
        <CachedAssetImage
          src={pokemonImageUrl(entry)}
          alt={entry.displayName}
          className={`h-12 w-12 shrink-0 ${owned ? "" : "opacity-20 grayscale"}`}
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-foreground">{entry.displayName}</span>
          <span className="block text-xs text-muted-foreground">{stageLabel(entry)}</span>
        </span>
        <span className="shrink-0 text-xs text-muted-foreground">
          {owned ? `Trovati: ${count}` : "Non trovato"}
        </span>
      </button>
    </div>
  );
}

function SpriteLightbox({
  detail,
  evolutionLine,
  ownedPokemon,
  onSelectPokemon,
  onClose,
}: {
  detail: SpriteDetail;
  evolutionLine: EvolutionStage[];
  ownedPokemon: Record<string, number>;
  onSelectPokemon: (entry: PokemonEntry) => void;
  onClose: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    panel.current?.focus();
  }, []);
  const evolutionStages = evolutionLine.filter((stage) => !stage.pokemon.kinship.isAlternativeForm);
  const formStages = evolutionLine.filter((stage) => stage.pokemon.kinship.isAlternativeForm);
  const selectedForm = Boolean(detail.pokemon?.kinship.isAlternativeForm);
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
        if (event.target !== event.currentTarget) return;
        if (event.key === "Enter" || event.key === " " || event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex cursor-pointer overflow-y-auto bg-background/90 p-6 outline-none backdrop-blur-sm animate-in fade-in-0"
    >
      <div className="m-auto flex w-full flex-col items-center gap-4">
        <div className="aspect-square w-full max-w-[min(60vw,280px)] shrink-0">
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
              <dd className="flex flex-wrap justify-end gap-1 text-right text-foreground">{value}</dd>
            </div>
          ))}
        </dl>

        {detail.pokemon && evolutionLine.length > 0 ? (
          <section className="w-full max-w-md border-t border-border pt-4" aria-labelledby="evolution-line-title">
            <h4 id="evolution-line-title" className="text-center text-sm font-semibold text-foreground">
              Linea evolutiva
            </h4>
            <p className="pb-3 pt-1 text-center text-xs text-muted-foreground">
              Tocca uno stadio per aprirne i dettagli.
            </p>
            <div>
              {evolutionStages.map((stage) => (
                <EvolutionStageButton
                  key={stage.pokemon.id}
                  stage={stage}
                  selected={detail.pokemon?.id === stage.pokemon.id}
                  count={ownedPokemon[stage.pokemon.id] ?? 0}
                  onSelect={onSelectPokemon}
                />
              ))}
            </div>
            {formStages.length > 0 ? (
              <details
                open={selectedForm}
                onClick={(event) => event.stopPropagation()}
                className="mt-3 rounded-lg border border-border bg-background p-2"
              >
                <summary className="cursor-pointer text-center text-xs font-medium text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  Forme e trasformazioni ({formStages.length})
                </summary>
                <div className="pt-2">
                  {formStages.map((stage) => (
                    <EvolutionStageButton
                      key={stage.pokemon.id}
                      stage={stage}
                      selected={detail.pokemon?.id === stage.pokemon.id}
                      count={ownedPokemon[stage.pokemon.id] ?? 0}
                      onSelect={onSelectPokemon}
                    />
                  ))}
                </div>
              </details>
            ) : null}
          </section>
        ) : null}
        <p className="text-xs text-muted-foreground">Tocca per chiudere</p>
      </div>
    </div>
  );
}

function RarityBadge({ tier }: { tier: string }) {
  const style = rarityStyle(tier);
  return (
    <span
      className="inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold"
      style={{ backgroundColor: style.background, color: style.color }}
    >
      {style.label}
    </span>
  );
}

function TypeBadges({ types }: { types: string[] }) {
  return (
    <>
      {types.map((type) => {
        const style = typeStyle(type);
        return (
          <span
            key={type}
            className="inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold"
            style={{ backgroundColor: style.background, color: style.color }}
          >
            {style.label}
          </span>
        );
      })}
    </>
  );
}
