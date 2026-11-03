import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { subscribeDb } from "@/lib/happitune/store";
import { enableSync, loadSyncConfig, syncNow } from "@/lib/happitune/sync";
import { normalizeSyncCode } from "@/lib/happitune/sync-crypto";

const DELAY_MS = 4000;
const INTERVAL_MS = 2 * 60 * 1000;

/** Sincronizza in automatico: all'avvio, dopo le modifiche, al ritorno online e periodicamente. */
export function useAutoSync() {
  const queryClient = useQueryClient();

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = async () => {
      if (!loadSyncConfig()) return;
      if (await syncNow()) await queryClient.invalidateQueries();
    };
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(run, DELAY_MS);
    };
    const onVisible = () => document.visibilityState === "visible" && void run();

    // Link "collega dispositivo" (#sync=CODICE) aperto da QR code.
    const match = window.location.hash.match(/sync=([A-Za-z0-9-]+)/);
    if (match) {
      history.replaceState(null, "", window.location.pathname + window.location.search);
      const code = normalizeSyncCode(match[1] ?? "");
      if (code && loadSyncConfig()?.code !== code) {
        toast("Collegare questo dispositivo?", {
          description: "I dati di questo dispositivo verranno uniti a quelli sincronizzati.",
          duration: 30000,
          action: {
            label: "Collega",
            onClick: () =>
              void enableSync(code).then(async () => {
                await queryClient.invalidateQueries();
                toast("Dispositivo collegato");
              }),
          },
        });
      }
    }

    void run();
    const unsubscribe = subscribeDb((source) => source === "local" && schedule());
    const interval = window.setInterval(run, INTERVAL_MS);
    window.addEventListener("online", run);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      unsubscribe();
      clearTimeout(timer);
      window.clearInterval(interval);
      window.removeEventListener("online", run);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [queryClient]);
}
