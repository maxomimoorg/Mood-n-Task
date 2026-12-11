import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { PokemonCollection } from "@/features/pokemon/PokemonCollection";
import { finishPokedexFlight } from "@/features/pokemon/pokedexFlight";
import { PokedexIcon } from "@/features/pokemon/PokedexIcon";
import {
  PKMN_POKEDEX_ALERT_KEY,
  PKMN_POKEDEX_CLOSED_KEY,
  setFlag,
} from "@/features/pokemon/pokedexSignal";

export const Route = createFileRoute("/_app/collezione")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Collezione Pokémon — Mood & Task" },
      {
        name: "description",
        content: "La tua collezione di Pokémon, Sfere, oggetti evolutivi e Cartucce.",
      },
      { property: "og:title", content: "Collezione Pokémon — Mood & Task" },
      {
        property: "og:description",
        content: "La tua collezione di Pokémon, Sfere, oggetti evolutivi e Cartucce.",
      },
    ],
  }),
  component: CollectionPage,
});

function CollectionPage() {
  const icon = useRef<HTMLSpanElement>(null);
  const [arrived, setArrived] = useState(false);
  useEffect(() => {
    if (!icon.current) return;
    return finishPokedexFlight(icon.current, () => setArrived(true));
  }, []);
  // Aprire il Pokédex conferma le ricompense: il lampeggio sulla pagina giorno si ferma.
  useEffect(() => setFlag("local", PKMN_POKEDEX_ALERT_KEY, false), []);
  return (
    <main className="mx-auto w-full max-w-xl px-4 pb-16 pt-5 md:max-w-4xl md:px-8">
      <header className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <h1 className="min-w-0 truncate text-2xl font-semibold tracking-tight md:text-4xl">
          Collezione Pokémon
        </h1>
        <Link
          to="/oggi"
          aria-label="Chiudi Pokédex e torna a Umore e attività"
          onClick={() => setFlag("session", PKMN_POKEDEX_CLOSED_KEY, true)}
          className="shrink-0 rounded-lg p-1 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span ref={icon} className="inline-flex" data-testid="pokedex-header">
            <PokedexIcon mode={arrived ? "power-on" : "off"} className="h-9 w-9 md:h-12 md:w-12" />
          </span>
        </Link>
      </header>
      <PokemonCollection />
    </main>
  );
}
