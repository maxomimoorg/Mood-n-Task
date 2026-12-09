import { createFileRoute, Link } from "@tanstack/react-router";
import { PokemonCollection } from "@/features/pokemon/PokemonCollection";

export const Route = createFileRoute("/_app/collezione")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Collezione Pokémon — Mood & Task" },
      { name: "description", content: "La tua collezione di Pokémon, Sfere, oggetti evolutivi e Cartucce." },
      { property: "og:title", content: "Collezione Pokémon — Mood & Task" },
      { property: "og:description", content: "La tua collezione di Pokémon, Sfere, oggetti evolutivi e Cartucce." },
    ],
  }),
  component: CollectionPage,
});

function CollectionPage() {
  return (
    <main className="mx-auto w-full max-w-xl px-4 pb-16 pt-5 md:max-w-4xl md:px-8">
      <header className="mb-4 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <h1 className="min-w-0 truncate text-2xl font-semibold tracking-tight md:text-4xl">
          Collezione Pokémon
        </h1>
        <Link
          to="/oggi"
          aria-label="Chiudi Pokédex e torna a Umore e attività"
          className="shrink-0 rounded-lg p-1 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <img
            src="/pokedex-frame-on.png"
            alt=""
            width={32}
            height={32}
            className="h-9 w-9 md:h-12 md:w-12"
            style={{ imageRendering: "pixelated" }}
          />
        </Link>
      </header>
      <PokemonCollection />
    </main>
  );
}
