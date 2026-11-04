import { createFileRoute } from "@tanstack/react-router";
import { CalendarView } from "@/components/happitune/CalendarView";

export const Route = createFileRoute("/_app/calendario")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Calendario — Mood & Task" },
      { name: "description", content: "Storico delle tue giornate." },
      { property: "og:title", content: "Calendario — Mood & Task" },
      { property: "og:description", content: "Storico delle tue giornate." },
    ],
  }),
  component: CalendarView,
});
