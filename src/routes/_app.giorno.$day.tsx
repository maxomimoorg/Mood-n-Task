import { createFileRoute } from "@tanstack/react-router";
import { DayView } from "@/components/happitune/DayView";

export const Route = createFileRoute("/_app/giorno/$day")({
  head: () => ({
    meta: [
      { title: "Modifica giorno — Mood & Task" },
      { name: "description", content: "Modifica un giorno passato." },
      { property: "og:title", content: "Modifica giorno — Mood & Task" },
      { property: "og:description", content: "Modifica un giorno passato." },
    ],
  }),
  component: DayEdit,
});

function DayEdit() {
  const { day } = Route.useParams();
  return <DayView day={day} editing />;
}
