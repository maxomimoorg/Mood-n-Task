import { createFileRoute, Outlet } from "@tanstack/react-router";
import { InstallPrompt } from "@/components/happitune/InstallPrompt";
import { SessionProvider } from "@/lib/happitune/session";
import { initDb } from "@/lib/happitune/store";
import { useShareAutoSync } from "@/hooks/use-share-auto-sync";
import { useAutoSync } from "@/hooks/use-auto-sync";
import { StorageBanner, useStorageStatus } from "@/components/happitune/StorageGuard";

/** Sessione locale: i dati vivono nel browser, quindi nessun rendering lato server. */
export const Route = createFileRoute("/_app")({
  ssr: false,
  beforeLoad: () => initDb(),
  component: LocalSession,
});

function LocalSession() {
  useShareAutoSync();
  useAutoSync();
  const status = useStorageStatus();
  return (
    <SessionProvider value={{ readOnly: status !== "ready" }}>
      <StorageBanner status={status} />
      <Outlet />
      <InstallPrompt />
    </SessionProvider>
  );
}
