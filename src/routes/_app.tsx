import { createFileRoute, Outlet } from "@tanstack/react-router";
import { SessionProvider } from "@/lib/happitune/session";

/** Sessione locale: i dati vivono nel browser, quindi nessun rendering lato server. */
export const Route = createFileRoute("/_app")({
  ssr: false,
  component: LocalSession,
});

function LocalSession() {
  return (
    <SessionProvider value={{ readOnly: false }}>
      <Outlet />
    </SessionProvider>
  );
}

