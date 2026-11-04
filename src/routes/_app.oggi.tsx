import { createFileRoute } from "@tanstack/react-router";
import { DayView } from "@/components/happitune/DayView";
import { todayKey } from "@/lib/happitune/mood";

export const Route = createFileRoute("/_app/oggi")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Oggi — Mood & Task" },
      {
        name: "description",
        content: "La tua giornata di abitudini e umore.",
      },
      { property: "og:title", content: "Oggi — Mood & Task" },
      { property: "og:description", content: "La tua giornata di abitudini e umore." },
    ],
  }),
  component: () => <DayView day={todayKey()} />,
});
