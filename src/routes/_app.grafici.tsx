import { createFileRoute } from "@tanstack/react-router";
import { ChartsView } from "@/components/happitune/ChartsView";

export const Route = createFileRoute("/_app/grafici")({
  head: () => ({
    meta: [
      { title: "Grafici — Mood & Task" },
      { name: "description", content: "Grafici di abitudini e umore." },
      { property: "og:title", content: "Grafici — Mood & Task" },
      { property: "og:description", content: "Grafici di abitudini e umore." },
    ],
  }),
  component: ChartsView,
});
