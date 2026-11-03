import { createFileRoute, Outlet } from "@tanstack/react-router";
import { SessionProvider } from "@/lib/happitune/session";
import { initDb } from "@/lib/happitune/store";
import { useShareAutoSync } from "@/hooks/use-share-auto-sync";
import { useAutoSync } from "@/hooks/use-auto-sync";

/** Sessione locale: i dati vivono nel browser, quindi nessun rendering lato server. */
export const Route = createFileRoute("/_app")({
  ssr: false,
  beforeLoad: () => initDb(),
  component: LocalSession,
});

function LocalSession() {
  useShareAutoSync();
  useAutoSync();
  return (
    <SessionProvider value={{ readOnly: false }}>
      <Outlet />
    </SessionProvider>
  );
}
