import { createFileRoute } from "@tanstack/react-router";
import { runCfHandler } from "@/lib/happitune/cf-api.server";

// @ts-ignore -- modulo JS condiviso con le Pages Functions
const load = () => import("../../../functions/api/pkmn-download.js");

export const Route = createFileRoute("/api/pkmn-download")({
  server: {
    handlers: {
      GET: ({ request }) => runCfHandler(load, request),
      OPTIONS: ({ request }) => runCfHandler(load, request),
    },
  },
});
