import { createFileRoute } from "@tanstack/react-router";
import { CalendarView } from "@/components/happitune/CalendarView";

export const Route = createFileRoute("/_app/calendario")({
  head: () => ({
    meta: [
      { title: "Calendario — Mood & Task" },
      { name: "description", content: "Storico delle tue giornate." },
      { property: "og:title", content: "Calendario — Mood & Task" },
      { property: "og:description", content: "Storico delle tue giornate." },
    ],
  }),
  component: CalendarView,
});
