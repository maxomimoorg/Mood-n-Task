import { createFileRoute } from "@tanstack/react-router";
import { runCfHandler } from "@/lib/happitune/cf-api.server";

// @ts-ignore -- modulo JS condiviso con le Pages Functions
const load = () => import("../../../functions/api/share.js");

export const Route = createFileRoute("/api/share")({
  server: {
    handlers: {
      GET: ({ request }) => runCfHandler(load, request),
      POST: ({ request }) => runCfHandler(load, request),
    },
  },
});
