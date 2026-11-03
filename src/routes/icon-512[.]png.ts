import { createFileRoute } from "@tanstack/react-router";
import { ICON_512 } from "@/lib/happitune/icons.generated";

export const Route = createFileRoute("/icon-512.png")({
  server: {
    handlers: {
      GET: () =>
        new Response(Uint8Array.from(atob(ICON_512), (c) => c.charCodeAt(0)), {
          headers: { "content-type": "image/png", "cache-control": "public, max-age=86400" },
        }),
    },
  },
});
