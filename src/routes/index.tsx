import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Mood & Task — Diario di umore e abitudini" },
      { name: "description", content: "Il tuo diario personale di umore e abitudini quotidiane." },
      { property: "og:title", content: "Mood & Task — Diario di umore e abitudini" },
      { property: "og:description", content: "Il tuo diario personale di umore e abitudini quotidiane." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/oggi", replace: true });
  },
});
