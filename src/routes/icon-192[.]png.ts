import { createFileRoute } from "@tanstack/react-router";
import { ICON_192 } from "@/lib/happitune/icons.generated";

export const Route = createFileRoute("/icon-192.png")({
  server: {
    handlers: {
      GET: () =>
        new Response(Uint8Array.from(atob(ICON_192), (c) => c.charCodeAt(0)), {
          headers: { "content-type": "image/png", "cache-control": "public, max-age=86400" },
        }),
    },
  },
});
