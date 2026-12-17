import { PKMN_MODULE_EVENT } from "./pokemonInstaller";
import { PokemonFilterMenu } from "./PokemonFilterMenu";
import {
  EMPTY_FILTERS,
  cartridgeToastBorder,
  filterInventory,
  type PokemonFilters,
} from "./filters";
import { CaptureNotification } from "./CaptureNotification";
import { PixelHeart } from "./PixelHeart";
import { BadgesBoard } from "./BadgesBoard";
import { MEDAL_BOX_ID } from "./badges";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowDown, BarChart3, ShoppingCart, Search } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CartridgeSlot, cartridgeLabel } from "./CartridgeSlot";
import { toast } from "sonner";
import { cachedRewardChances, scheduleChanceRefresh, PKMN_CHANCES_EVENT } from "./chances";
import { stageLabel } from "./labels";
import { StarterOnboarding } from "./StarterOnboarding";
import {
  percentLabel,
  canonicalForms,
  regionForCartridge,
  lockReasons,
  pokemonGeneration,
  setActiveCartridge,
  startAdventure,
  xpCostForRarity,
  evoProgress,
  evoXpFor,
  RARITY_ORDER,
  type LockReason,
} from "./progression";
import { Button } from "@/components/ui/button";
import { CachedAssetImage } from "./CachedAssetImage";
import {
  collectionGrid,
  filteredPokemon,
  visiblePokemon,
  regionalGrids,
  GENERATION_ROMAN,
} from "./grid";
import { isShopEntry, purchaseCollectible, shopQuote } from "./shop";
import { Switch } from "@/components/ui/switch";
import {
  isSecret,
  SEAL_BAG_ID,
  visibleItems,
  uiIconUrl,
  ballImageUrl,
  isCartridge,
  itemImageUrl,
  pokemonImageUrl,
  readBallEntries,
  readItemEntries,
  readItemEvolutions,
  readPokemonEntries,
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
  awardCompletedBadges,
  badgeRegionForState,
  canUnlockBadgeRegion,
  unlockBadgeRegionAndAward,
  isBallActive,
  toggleBall,
  openSealBag,
  sellSealBag,
  type PokemonReward,
  toggleFavorite,
  emptyCollection,
  PKMN_COLLECTION_EVENT,
  readCollection,
  writeCollection,
  type CollectionState,
} from "./collection";

export function PokemonCollection({ badgesOpen = false, onCloseBadges = () => {} }: { badgesOpen?: boolean; onCloseBadges?: () => void }) {
  const [inventoryTab, setInventoryTab] = useState<"pokemon" | "balls" | "items" | "cartridges">(
    "pokemon",
  );
  const [showUnowned, setShowUnowned] = useState(false);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<PokemonFilters>(EMPTY_FILTERS);
  const changeFilter = (key: "rarity" | "type", value: string) =>
    setFilters((current) => ({ ...current, [key]: value }));
  const [pokemon, setPokemon] = useState<PokemonEntry[]>([]);
  const [balls, setBalls] = useState<BallEntry[]>([]);
  const [items, setItems] = useState<ItemEntry[]>([]);
  const [itemEvolutions, setItemEvolutions] = useState<ItemEvolution[]>([]);
  const [collection, setCollection] = useState<CollectionState>(emptyCollection);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [bagRewards, setBagRewards] = useState<PokemonReward[]>([]);
  const [bagNoticeIndex, setBagNoticeIndex] = useState(0);
  const dismissBagReward = useCallback(() => {
    setBagRewards((queue) => queue.slice(1));
    setBagNoticeIndex((index) => index + 1);
  }, []);
  const openingBag = useRef(false);
  useEffect(() => {
    if (!badgesOpen) return;
    const storage = window.localStorage;
    const state = readCollection(storage);
    const result = awardCompletedBadges(state, badgeRegionForState(state));
    if (result.rewards.length) {
      writeCollection(storage, result.state);
      setBagRewards((queue) => [...queue, ...result.rewards]);
    }
  }, [badgesOpen]);
  const [chances, setChances] = useState<Map<string, number>>(() => new Map());
  useEffect(() => {
    const sync = () => setChances(cachedRewardChances());
    sync();
    window.addEventListener(PKMN_CHANCES_EVENT, sync);
    return () => window.removeEventListener(PKMN_CHANCES_EVENT, sync);
  }, []);
  const chanceLabel = (id: string) => percentLabel(chances.get(id) ?? 0);
  const changeCartridge = (id: string | null) => {
    update((state) => setActiveCartridge(state, id));
    toast(
      id
        ? `${cartridgeLabel(id).replace(" · ", " (")}) inserita`
        : "Cartuccia espulsa • drop limitato a sfere e strumenti",
      {
        style: {
          background: "rgb(9 9 11 / 0.95)",
          color: "rgb(250 250 250)",
          border: cartridgeToastBorder(regionForCartridge(id)?.id),
        },
      },
    );
    scheduleChanceRefresh();
  };
  const onboardingChecked = useRef(false);
  const update = (change: (state: CollectionState) => CollectionState) => {
    const storage = window.localStorage;
    writeCollection(storage, change(readCollection(storage)));
  };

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
    const moduleRefresh = () => { refresh(); scheduleChanceRefresh(); };
    window.addEventListener(PKMN_COLLECTION_EVENT, refresh);
    window.addEventListener(PKMN_MODULE_EVENT, moduleRefresh);
    return () => {
      window.removeEventListener(PKMN_COLLECTION_EVENT, refresh);
      window.removeEventListener(PKMN_MODULE_EVENT, moduleRefresh);
    };
  }, []);

  // Primo avvio: collezione vuota → benvenuto del Professore.
  useEffect(() => {
    if (onboardingChecked.current || pokemon.length === 0) return;
    onboardingChecked.current = true;
    if (Object.keys(collection.pokemon).length === 0) setOnboardingOpen(true);
  }, [pokemon, collection]);

  const canonicalById = useMemo(() => canonicalForms(pokemon), [pokemon]);
  const pokemonById = useMemo(() => new Map(pokemon.map((entry) => [entry.id, entry])), [pokemon]);
  const locksFor = (entry: PokemonEntry): LockReason[] =>
    lockReasons(entry, collection, pokemon, itemEvolutions, canonicalById);

  const filtered = useMemo(
    () => filteredPokemon(pokemon, collection.pokemon, showUnowned, query, filters, collection.favorites),
    [pokemon, query, collection, showUnowned, filters],
  );
  const visibleCatalog = visiblePokemon(pokemon, collection.pokemon);

  const uniquePokemon = Object.keys(collection.pokemon).length;
  const totalBalls = Object.values(collection.balls).reduce((sum, count) => sum + count, 0);
  const pokemonGrid = collectionGrid(visibleCatalog, collection.pokemon, showUnowned);
  const inventoryEntries =
    inventoryTab === "balls"
      ? filterInventory(balls, filters.rarity, query, filters.favoritesOnly, collection.favorites)
      : inventoryTab === "cartridges"
        ? filterInventory(items.filter(isCartridge), "", query, filters.favoritesOnly, collection.favorites)
        : filterInventory(
            visibleItems(items.filter((entry) => !isCartridge(entry)), collection.items),
            filters.rarity,
            query,
            filters.favoritesOnly,
            collection.favorites,
          );
  const inventoryCounts = inventoryTab === "balls" ? collection.balls : collection.items;
  const inventoryGrid = collectionGrid<BallEntry | ItemEntry>(
    inventoryEntries,
    inventoryCounts,
    showUnowned,
  );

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
      id: entry.id,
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
        ["Probabilità", chanceLabel(entry.id)],

        ...(entry.id === "egg"
          ? ([["Effetto", "Sblocca i Baby · consumato alla cattura."]] as [string, ReactNode][])
          : []),
        ...(entry.kinship.stage === "baby"
          ? ([["Requisito", "Uovo · consumato alla cattura."]] as [string, ReactNode][])
          : []),
        ...(owned && entry.id !== "egg"
          ? ([["Duplicati", "50% XP · 50% barra evolutiva."]] as [string, ReactNode][])
          : []),
      ],
    };
  }

  const pokemonName = (id: string) => pokemonById.get(id)?.displayName ?? id;

  /** Informazioni aggiuntive per Sfere, strumenti evolutivi, Lettera e Cartucce. */
  function inventoryInfoRows(entry: BallEntry | ItemEntry): [string, ReactNode][] {
    if (inventoryTab === "balls") {
      const affinity = ("affinity" in entry && entry.affinity) || BALL_AFFINITY[entry.id];
      return affinity ? [["Cattura favorita", affinity]] : [];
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
        [
          "Effetto",
          ("descriptionIt" in entry && entry.descriptionIt) || cartridgeDescription(entry.id),
        ],
        ["Iniziali", regional.map((p) => p.displayName).join(", ") || "—"],
      ];
    }
    const evolutions = itemEvolutions.filter((link) => link.item === entry.id);
    if (evolutions.length === 0) return [];
    return [
      [
        "Evoluzioni",
        <ul className="w-full space-y-0.5">
          {evolutions.map((link) => (
            <li key={`${link.from}-${link.to}`}>
              {pokemonName(link.from)} → {pokemonName(link.to)}
            </li>
          ))}
        </ul>,
      ],
    ];
  }

  const evolutionLine = detail?.pokemon
    ? buildEvolutionLine(detail.pokemon, pokemon, itemEvolutions, items)
    : [];

  function renderPokemonGrid(entries: PokemonEntry[], columns: number) {
    return (
      <SpriteGrid columns={columns}>
        {entries.map((entry) => {
          const owned = (collection.pokemon[entry.id] ?? 0) > 0;
          const locked = !owned && locksFor(entry).length > 0;
          const label = owned
            ? `${entry.displayName}, n. ${dexLabel(entry.dexNumber)}`
            : `Pokémon non ancora trovato, n. ${dexLabel(entry.dexNumber)}`;
          return (
            <SpriteCell
              key={entry.id}
              src={pokemonImageUrl(entry)}
              label={label}
              owned={owned}
              dimClass="pkmn-obtainable"
              locked={locked}
              onOpen={(trigger) => openDetail(trigger, pokemonDetail(entry))}
            />
          );
        })}
      </SpriteGrid>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {badgesOpen ? <BadgesBoard regionId={regionForCartridge(collection.activeCartridge)?.id ?? null} unlocked={Boolean(badgeRegionForState(collection) && collection.unlockedBadgeRegions[badgeRegionForState(collection)!])} unlockedBadges={collection.unlockedBadges} pokemonById={pokemonById} owned={collection.pokemon} locked={(entry) => locksFor(entry).length > 0} onSelect={(trigger, entry) => openDetail(trigger, pokemonDetail(entry))} onClose={onCloseBadges} /> : <>
      <div className="flex items-stretch gap-2">
        <div className="flex min-w-[5rem] shrink-0 flex-col justify-center rounded-lg border border-border bg-card px-2 py-1 text-left">
          <span className="text-[10px] uppercase leading-none tracking-wide text-muted-foreground">
            XP
          </span>
          <span
            className="block w-full text-center text-sm font-semibold leading-tight text-foreground"
            data-testid="free-xp"
          >
            {collection.xp}
          </span>
        </div>
        <CartridgeSlot
          activeId={collection.activeCartridge}
          owned={collection.items}
          items={items}
          onChange={changeCartridge}
        />
      </div>
      <p className="text-xs text-muted-foreground md:text-sm">
        {uniquePokemon}/{visibleCatalog.length} specie e forme · {totalBalls} Sfere
      </p>

      <div className="flex items-center justify-between gap-2">
        <label className="flex min-w-0 items-center gap-1.5 text-xs sm:text-sm">
          Mostra non ottenuti
          <Switch
            checked={showUnowned}
            onCheckedChange={setShowUnowned}
            aria-label="Mostra non ottenuti"
            className="shrink-0"
          />
        </label>
        <div className="flex min-w-0 items-center gap-1">
          <Button type="button" variant="ghost" size="icon" className="h-7 w-7 shrink-0 p-1" aria-label="Solo preferiti" aria-pressed={filters.favoritesOnly} onClick={() => setFilters((current) => ({ ...current, favoritesOnly: !current.favoritesOnly }))}><PixelHeart filled={filters.favoritesOnly} /></Button>
          <PokemonFilterMenu
            kind="rarity"
            value={filters.rarity}
            disabled={inventoryTab === "cartridges"}
            options={RARITY_ORDER}
            onChange={(value) => changeFilter("rarity", value)}
          />
          <PokemonFilterMenu
            kind="type"
            value={filters.type}
            disabled={inventoryTab !== "pokemon"}
            options={[...new Set(pokemon.flatMap((entry) => entry.types))].sort((a, b) =>
              typeStyle(a).label.localeCompare(typeStyle(b).label, "it"),
            )}
            onChange={(value) => changeFilter("type", value)}
          />
        </div>
      </div>
      <div className="grid grid-cols-4 gap-1 sm:gap-2">
        {(
          [
            ["pokemon", "Pokémon"],
            ["balls", "Sfere"],
            ["items", "Oggetti"],
            ["cartridges", "Cartucce"],
          ] as const
        ).map(([key, label]) => (
          <Button
            key={key}
            size="sm"
            variant={inventoryTab === key ? "default" : "outline"}
            aria-pressed={inventoryTab === key}
            onClick={() => setInventoryTab(key)}
            className="h-8 min-w-0 px-1 text-xs sm:h-9 sm:px-3 sm:text-sm"
          >
            {label}
          </Button>
        ))}
      </div>
      {inventoryTab === "pokemon" ? (
        <>
          <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,1fr)] gap-2">
            <label className="relative block min-w-0">
              <span className="sr-only">Cerca nel Pokédex</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Cerca per nome o numero…"
                className="w-full rounded-lg border border-input bg-background py-2 pl-9 pr-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            <Button
              variant="outline"
              className="h-auto min-w-0"
              aria-label="Statistiche"
              onClick={() => setStatsOpen(true)}
            >
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
          <div className="rounded-lg border border-border bg-background p-2">
            {uniquePokemon === 0 ? (
              <p className="mb-2 rounded-lg bg-card p-3 text-sm text-muted-foreground">
                Completa un&apos;attività di oggi o di ieri per ricevere la prima ricompensa.
              </p>
            ) : null}
            {showUnowned ? (
              <Accordion
                key={collection.activeCartridge ?? "none"}
                type="multiple"
                defaultValue={[regionForCartridge(collection.activeCartridge)?.id ?? ""]}
              >
                {regionalGrids(
                  visibleCatalog,
                  collection.pokemon,
                  collection.favorites,
                  filtered,
                ).map((group) => (
                  <AccordionItem key={group.region.id} value={group.region.id}>
                    <AccordionTrigger className="gap-2">
                      <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-2 gap-y-1 pr-2">
                        <span>
                          {group.region.nameIt} · Gen{" "}
                          {GENERATION_ROMAN[group.region.generation - 1]}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {group.obtained} / {group.total} · {group.percent}%
                        </span>
                      </span>
                    </AccordionTrigger>
                    <AccordionContent>
                      {renderPokemonGrid(group.entries, group.columns)}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            ) : (
              renderPokemonGrid(filtered, pokemonGrid.columns)
            )}
            {filtered.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Nessun Pokémon trovato.
              </p>
            ) : null}
          </div>
        </>
      ) : (
        <div className="rounded-lg border border-border bg-background p-2">
          <SpriteGrid
            columns={inventoryTab === "cartridges" ? 3 : inventoryGrid.columns}
            cartridges={inventoryTab === "cartridges"}
          >
            {inventoryGrid.entries.map((entry) => {
              const count = inventoryCounts[entry.id] ?? 0;
              const src = inventoryTab === "balls" ? ballImageUrl(entry) : itemImageUrl(entry);
              const owned = count > 0;
              return (
                <SpriteCell
                  key={entry.id}
                  src={src}
                  label={
                    inventoryTab === "cartridges"
                      ? entry.displayName
                      : `${entry.displayName}, possedute: ${count}`
                  }
                  owned={owned}
                  dimClass="opacity-45"
                  still={inventoryTab === "balls" && !isBallActive(collection, entry.id)}
                  disabledBall={inventoryTab === "balls" && Boolean(collection.disabledBalls[entry.id])}
                  onOpen={(trigger) =>
                    openDetail(trigger, {
                      id: entry.id,
                      src,
                      owned,
                      pokemon: null,
                      inventory: { entry, kind: inventoryTab === "balls" ? "ball" : "item" },
                      title: entry.displayName,
                      rows: [
                        ["Rarità", <RarityBadge tier={entry.rarityTier ?? ""} />],
                        ["Probabilità", chanceLabel(entry.id)],
                        ...inventoryInfoRows(entry),
                        ...(inventoryTab === "cartridges"
                          ? ([
                              ["Stato", owned ? "Ottenuta" : "Non ottenuta"],
                              ["Duplicati", "XP doppi · copia unica."],
                            ] as [string, ReactNode][])
                          : ([
                              [inventoryTab === "balls" ? "Possedute" : "Posseduti", String(count)],
                            ] as [string, ReactNode][])),
                      ],
                    })
                  }
                />
              );
            })}
          </SpriteGrid>
          {inventoryGrid.entries.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Nessun elemento ottenuto.
            </p>
          ) : null}
        </div>
      )}

      </>}

      {detail ? (
        <SpriteLightbox
          detail={
            detail.inventory
              ? {
                  ...detail,
                  owned:
                    (detail.inventory.kind === "ball"
                      ? (collection.balls[detail.id] ?? 0)
                      : (collection.items[detail.id] ?? 0)) > 0,
                  rows: detail.rows.map(([term, value]) => [
                    term,
                    term === "Possedute" || term === "Posseduti"
                      ? String(
                          detail.inventory?.kind === "ball"
                            ? (collection.balls[detail.id] ?? 0)
                            : (collection.items[detail.id] ?? 0),
                        )
                      : value,
                  ]),
                }
              : detail
          }
          shopPanel={
            detail.inventory && isShopEntry(detail.inventory.entry, detail.inventory.kind)
              ? {
                  ...shopQuote(
                    detail.inventory.entry,
                    detail.inventory.kind,
                    pokemon,
                    itemEvolutions,
                    { balls, items },
                  ),
                  free: collection.xp,
                  onBuy: () => {
                    const target = detail.inventory;
                    if (target)
                      update((state) =>
                        purchaseCollectible(
                          state,
                          target.entry,
                          target.kind,
                          pokemon,
                          itemEvolutions,
                          { balls, items },
                        ),
                      );
                  },
                }
              : null
          }
          ballActive={detail.inventory?.kind === "ball" ? isBallActive(collection, detail.id) : undefined}
          medalPanel={detail.id === MEDAL_BOX_ID ? {
            enabled: canUnlockBadgeRegion(collection),
            onUse: () => {
              const state = readCollection(window.localStorage);
              const { state: next, rewards } = unlockBadgeRegionAndAward(state);
              if (next === state) return;
              writeCollection(window.localStorage, next);
              if (rewards.length) setBagRewards((queue) => [...queue, ...rewards]);
              toast(`Bacheca ${regionForCartridge(next.activeCartridge)?.nameIt ?? ""} sbloccata`);
              closeDetail();
            },
          } : null}
          onToggleBall={detail.inventory?.kind === "ball" ? () => {
            update((state) => toggleBall(state, detail.id));
            scheduleChanceRefresh();
          } : undefined}
          bagPanel={detail.id === SEAL_BAG_ID ? {
            count: collection.items[SEAL_BAG_ID] ?? 0,
            busy: bagRewards.length > 0,
            onOpen: () => {
              if (openingBag.current || bagRewards.length > 0) return;
              openingBag.current = true;
              try {
                const storage = window.localStorage;
                const result = openSealBag(readCollection(storage), { pokemon, balls, items, itemEvolutions });
                if (result.rewards.length === 0) return;
                writeCollection(storage, result.state);
                setBagRewards((queue) => [...queue, ...result.rewards]);
                if ((result.state.items[SEAL_BAG_ID] ?? 0) === 0) closeDetail();
                scheduleChanceRefresh();
              } finally { openingBag.current = false; }
            },
            onSell: () => {
              const next = sellSealBag(readCollection(window.localStorage));
              writeCollection(window.localStorage, next);
              if ((next.items[SEAL_BAG_ID] ?? 0) === 0) closeDetail();
            },
          } : null}
          favorite={Boolean(collection.favorites[detail.id])}
          onToggleFavorite={() => update((state) => toggleFavorite(state, detail.id))}
          evolutionLine={evolutionLine}
          ownedPokemon={collection.pokemon}
          xpPanel={
            detail.pokemon && detail.owned
              ? {
                  free: collection.xp,
                  assigned: evoXpFor(collection, detail.pokemon.id),
                  bound: 0,
                  cost: xpCostForRarity(detail.pokemon.rarityTier),
                  progress: evoProgress(collection, detail.pokemon.id, detail.pokemon.rarityTier),
                  onAssign: () => {},
                  onRefund: () => {},
                }
              : null
          }
          onSelectPokemon={(entry) => setDetail(pokemonDetail(entry))}
          onClose={closeDetail}
        />
      ) : null}

      {bagRewards[0] ? <CaptureNotification key={bagNoticeIndex} reward={bagRewards[0]} duration={1200} onClose={dismissBagReward} /> : null}
      <StarterOnboarding
        open={onboardingOpen}
        pokemon={pokemon}
        onStart={(regionId, starterId) => {
          update((state) => startAdventure(state, regionId, starterId));
          scheduleChanceRefresh();
        }}
        onClose={() => setOnboardingOpen(false)}
      />
      <StatsDialog
        open={statsOpen}
        onOpenChange={setStatsOpen}
        pokemon={visibleCatalog}
        owned={collection.pokemon}
        totalBalls={totalBalls}
        xp={collection.xp}
      />
    </div>
  );
}

function StatBar({
  label,
  owned,
  total,
  color,
}: {
  label: ReactNode;
  owned: number;
  total: number;
  color?: string;
}) {
  const pct = total > 0 ? Math.round((owned / total) * 100) : 0;
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-0.5 text-xs">
      <span className="min-w-0 truncate text-foreground">{label}</span>
      <span className="text-muted-foreground">
        {owned}/{total}
      </span>
      <span className="col-span-2 h-1.5 overflow-hidden rounded-full bg-muted">
        <span
          className="block h-full rounded-full bg-primary"
          style={{ width: `${pct}%`, ...(color ? { backgroundColor: color } : {}) }}
        />
      </span>
    </li>
  );
}

function StatsDialog({
  open,
  onOpenChange,
  pokemon,
  owned,
  totalBalls,
  xp,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pokemon: PokemonEntry[];
  owned: Record<string, number>;
  totalBalls: number;
  xp: number;
}) {
  const has = (entry: PokemonEntry) => (owned[entry.id] ?? 0) > 0;
  const count = (list: PokemonEntry[]) => list.filter(has).length;
  const types = [...new Set(pokemon.flatMap((entry) => entry.types))];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-sm overflow-y-auto p-4 sm:p-5">
        <DialogHeader>
          <DialogTitle>Statistiche</DialogTitle>
          <DialogDescription>
            {totalBalls} Sfere nello zaino · {xp} XP
          </DialogDescription>
        </DialogHeader>
        <ul className="space-y-2">
          <StatBar label="Totale" owned={count(pokemon)} total={pokemon.length} />
        </ul>
        <section>
          <h4 className="mb-1 text-xs font-semibold text-muted-foreground">Per regione</h4>
          <ul className="space-y-2">
            {REGIONS.map((region) => {
              const list = pokemon.filter(
                (entry) => pokemonGeneration(entry) === region.generation,
              );
              return (
                <StatBar
                  key={region.id}
                  label={`${region.nameIt} · Gen ${region.generation}`}
                  owned={count(list)}
                  total={list.length}
                />
              );
            })}
          </ul>
        </section>
        <section>
          <h4 className="mb-1 text-xs font-semibold text-muted-foreground">Per rarità</h4>
          <ul className="space-y-2">
            {RARITY_ORDER.map((tier) => {
              const list = pokemon.filter((entry) => entry.rarityTier === tier);
              return (
                <StatBar
                  key={tier}
                  label={<RarityBadge tier={tier} />}
                  color={rarityStyle(tier).background}
                  owned={count(list)}
                  total={list.length}
                />
              );
            })}
          </ul>
        </section>
        <section>
          <h4 className="mb-1 text-xs font-semibold text-muted-foreground">Per tipo</h4>
          <ul className="space-y-2">
            {types.map((type) => {
              const list = pokemon.filter((entry) => entry.types.includes(type));
              return (
                <StatBar
                  key={type}
                  label={<TypeBadges types={[type]} />}
                  owned={count(list)}
                  total={list.length}
                />
              );
            })}
          </ul>
        </section>
      </DialogContent>
    </Dialog>
  );
}

interface XpPanel {
  free: number;
  assigned: number;
  bound: number;
  cost: number;
  progress: number;
  onAssign: (amount: number) => void;
  onRefund: () => void;
}

interface SpriteDetail {
  id: string;
  src: string;
  owned: boolean;
  pokemon: PokemonEntry | null;
  inventory?: { entry: BallEntry | ItemEntry; kind: "ball" | "item" };
  title: string;
  rows: [string, ReactNode][];
}

function dexLabel(dexNumber: number): string {
  return String(dexNumber).padStart(3, "0");
}

function SpriteGrid({
  columns,
  children,
  cartridges = false,
}: {
  columns: number;
  children: ReactNode;
  cartridges?: boolean;
}) {
  return (
    <div
      className={cartridges ? "grid grid-cols-3 gap-3" : "grid gap-px"}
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
  locked = false,
  still = false,
  disabledBall = false,
  onOpen,
}: {
  src: string;
  label: string;
  owned: boolean;
  dimClass: string;
  locked?: boolean;
  still?: boolean;
  disabledBall?: boolean;
  onOpen: (trigger: HTMLButtonElement) => void;
}) {
  return (
    <Button
      variant="ghost"
      type="button"
      aria-label={locked ? `${label}, non ottenibile` : label}
      title={label}
      data-locked={locked ? "true" : undefined}
      onClick={(event) => onOpen(event.currentTarget)}
      className="relative block h-auto aspect-square w-full min-w-0 rounded-none appearance-none border-0 bg-transparent p-0 hover:bg-transparent outline-none focus-visible:ring-2 focus-visible:ring-ring"
      style={{ contentVisibility: "auto", containIntrinsicSize: "64px" }}
    >
      <CachedAssetImage
        src={src}
        alt={label}
        still={locked || still}
        className={`h-full w-full ${owned ? "" : locked ? "pkmn-locked-sprite" : dimClass}`}
      />
      {disabledBall ? <CachedAssetImage src={uiIconUrl("x")} alt="Sfera disattivata" still className="pointer-events-none absolute inset-0 h-full w-full" /> : null}
    </Button>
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
        className={`flex w-full cursor-pointer items-center gap-2 rounded-lg border p-1.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring ${
          selected ? "border-primary bg-primary/10" : "border-border bg-card hover:bg-muted"
        }`}
      >
        <CachedAssetImage
          src={pokemonImageUrl(entry)}
          alt={entry.displayName}
          className={`h-9 w-9 shrink-0 ${owned ? "" : "pkmn-locked-sprite"}`}
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-foreground">
            {entry.displayName}
          </span>
          <span className="block text-xs text-muted-foreground">{stageLabel(entry)}</span>
        </span>
        <span className="shrink-0 text-xs text-muted-foreground">
          {owned ? "Ottenuto" : "Non trovato"}
        </span>
      </button>
    </div>
  );
}

function SpriteLightbox({
  favorite,
  onToggleFavorite,
  detail,
  evolutionLine,
  ownedPokemon,
  xpPanel,
  shopPanel,
  ballActive,
  onToggleBall,
  bagPanel,
  medalPanel,
  onSelectPokemon,
  onClose,
}: {
  ballActive?: boolean | undefined;
  onToggleBall?: (() => void) | undefined;
  bagPanel: { count: number; busy: boolean; onOpen: () => void; onSell: () => void } | null;
  medalPanel: { enabled: boolean; onUse: () => void } | null;
  favorite: boolean;
  onToggleFavorite: () => void;
  detail: SpriteDetail;
  evolutionLine: EvolutionStage[];
  ownedPokemon: Record<string, number>;
  xpPanel: XpPanel | null;
  shopPanel: {
    free: number;
    cost: number;
    targets: number;
    multiplier: number;
    onBuy: () => void;
  } | null;
  onSelectPokemon: (entry: PokemonEntry) => void;
  onClose: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    panel.current?.focus();
  }, []);
  const evolutionStages = evolutionLine.filter((stage) => !stage.pokemon.kinship.isAlternativeForm);
  const formStages = evolutionLine.filter((stage) => stage.pokemon.kinship.isAlternativeForm && (!isSecret(stage.pokemon) || (ownedPokemon[stage.pokemon.id] ?? 0) > 0));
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
      <div className="m-auto flex w-full flex-col items-center gap-2">
        <div className="relative aspect-square w-full max-w-[min(42vw,180px)] shrink-0">
          <CachedAssetImage
            src={detail.src}
            still={ballActive === false}
            alt={detail.title}
            className={`h-full w-full ${detail.owned ? "" : "pkmn-locked-sprite"}`}
          />
          {ballActive === false && detail.owned ? <CachedAssetImage src={uiIconUrl("x")} alt="Sfera disattivata" still className="pointer-events-none absolute inset-0 h-full w-full" /> : null}
        </div>
        {onToggleBall && detail.owned ? <Button size="sm" variant="outline" aria-pressed={ballActive} onClick={(event) => { event.stopPropagation(); onToggleBall(); }}>{ballActive ? "Disattiva sfera" : "Attiva sfera"}</Button> : null}
        {bagPanel ? <div className="flex gap-2" onClick={(event) => event.stopPropagation()}>
          <Button size="sm" disabled={bagPanel.count < 1 || bagPanel.busy} onClick={bagPanel.onOpen}>Apri</Button>
          <Button size="sm" variant="outline" disabled={bagPanel.count < 1 || bagPanel.busy} onClick={bagPanel.onSell}>Vendi · 100 XP</Button>
        </div> : null}
        <div className="flex items-center gap-3">
          <h3 className="text-center text-xl font-semibold text-foreground">{detail.title}</h3>
          {detail.owned ? (
            <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
              Ottenuto
            </span>
          ) : null}
          <Button
            variant="ghost"
            size="icon"
            aria-label={favorite ? "Rimuovi dai preferiti" : "Aggiungi ai preferiti"}
            aria-pressed={favorite}
            title={favorite ? "Rimuovi dai preferiti" : "Aggiungi ai preferiti"}
            onClick={(event) => {
              event.stopPropagation();
              onToggleFavorite();
            }}
          >
            <PixelHeart filled={favorite} />
          </Button>
        </div>
        <dl className="grid w-full max-w-xs grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
          {detail.rows.map(([term, value]) => (
            <div key={term} className="contents">
              <dt className="text-muted-foreground">{term}</dt>
              <dd className="flex flex-wrap justify-end gap-1 text-right text-foreground">
                {value}
              </dd>
            </div>
          ))}
        </dl>

        {shopPanel ? (
          <section
            className="w-full max-w-xs cursor-default border-t border-border pt-2"
            aria-label="Acquista con XP"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground">{shopPanel.free} XP</span>
              <Button
                size="sm"
                disabled={shopPanel.free < shopPanel.cost}
                onClick={shopPanel.onBuy}
              >
                <ShoppingCart className="h-4 w-4" aria-hidden="true" /> Acquista · {shopPanel.cost}{" "}
                XP
              </Button>
            </div>
            <p className="mt-1 text-[10px] text-muted-foreground">
              {shopPanel.targets} Pokémon favoriti o sbloccabili
              {shopPanel.multiplier > 1
                ? ` · affinità media ×${shopPanel.multiplier.toLocaleString("it-IT", { maximumFractionDigits: 2 })}`
                : ""}
            </p>
          </section>
        ) : null}

        {medalPanel ? <section className="w-full max-w-xs" onClick={(event) => event.stopPropagation()} aria-label="Portamedaglie"><Button className="w-full" size="sm" disabled={!medalPanel.enabled} onClick={medalPanel.onUse}>Usa / Sblocca bacheca</Button></section> : null}

        {xpPanel ? (
          <section
            className="w-full max-w-xs cursor-default rounded-lg border border-border bg-card p-2"
            aria-label="Barra evolutiva"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-foreground">Barra evolutiva</span>
              <span className="text-muted-foreground" data-testid="xp-progress">
                {xpPanel.assigned}/{xpPanel.cost} · {Math.round(xpPanel.progress * 100)}%
              </span>
            </div>
            <div
              className="mt-1 h-2 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(xpPanel.progress * 100)}
              aria-label="Probabilità garantita"
            >
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${xpPanel.progress * 100}%` }}
              />
            </div>
            <p className="mt-1 text-[10px] text-muted-foreground">
              I duplicati favoriscono le evoluzioni successive.
            </p>
          </section>
        ) : null}

        {detail.pokemon && evolutionLine.length > 0 ? (
          <section
            className="w-full max-w-md border-t border-border pt-2"
            aria-labelledby="evolution-line-title"
          >
            <h4
              id="evolution-line-title"
              className="text-center text-sm font-semibold text-foreground"
            >
              Linea evolutiva
            </h4>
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
