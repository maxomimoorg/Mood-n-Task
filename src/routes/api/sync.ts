import { createFileRoute } from "@tanstack/react-router";
import { runCfHandler } from "@/lib/happitune/cf-api.server";

// @ts-ignore -- modulo JS condiviso con le Pages Functions
const load = () => import("../../../functions/api/sync.js");

export const Route = createFileRoute("/api/sync")({
  server: {
    handlers: {
      POST: ({ request }) => runCfHandler(load, request),
    },
  },
});
