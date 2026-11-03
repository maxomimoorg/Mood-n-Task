import { createFileRoute } from "@tanstack/react-router";
import { FAVICON_PNG } from "@/lib/happitune/icons.generated";

export const Route = createFileRoute("/favicon.png")({
  server: {
    handlers: {
      GET: () =>
        new Response(Uint8Array.from(atob(FAVICON_PNG), (c) => c.charCodeAt(0)), {
          headers: { "content-type": "image/png", "cache-control": "public, max-age=86400" },
        }),
    },
  },
});
