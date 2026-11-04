import { createFileRoute } from "@tanstack/react-router";
import { ChartsView } from "@/components/happitune/ChartsView";

export const Route = createFileRoute("/_app/grafici")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Grafici — Mood & Task" },
      { name: "description", content: "Grafici di abitudini e umore." },
      { property: "og:title", content: "Grafici — Mood & Task" },
      { property: "og:description", content: "Grafici di abitudini e umore." },
    ],
  }),
  component: ChartsView,
});
