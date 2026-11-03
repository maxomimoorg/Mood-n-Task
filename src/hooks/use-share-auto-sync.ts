import { useEffect } from "react";
import { updateSnapshot } from "@/lib/happitune/share.functions";
import { loadShareState } from "@/lib/happitune/share-state";
import { readDb, subscribeDb } from "@/lib/happitune/store";

const SYNC_DELAY_MS = 5000;

/**
 * Finché una condivisione è attiva, invia automaticamente i dati aggiornati
 * (qualche secondo dopo l'ultima modifica). La scadenza di 2 settimane non cambia.
 */
export function useShareAutoSync() {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let pending = false;

    const sync = () => {
      timer = undefined;
      const state = loadShareState();
      const active = state?.expiresAt && new Date(state.expiresAt).getTime() > Date.now();
      if (!state || !active) {
        pending = false;
        return;
      }
      if (!navigator.onLine) return; // riprova quando torna la connessione
      pending = false;
      void updateSnapshot({
        data: { token: state.token, secret: state.secret, payload: readDb() },
      }).catch(() => {
        pending = true;
      });
    };

    const schedule = () => {
      pending = true;
      clearTimeout(timer);
      timer = setTimeout(sync, SYNC_DELAY_MS);
    };
    const onOnline = () => pending && sync();

    const unsubscribe = subscribeDb(schedule);
    window.addEventListener("online", onOnline);
    return () => {
      unsubscribe();
      window.removeEventListener("online", onOnline);
      clearTimeout(timer);
    };
  }, []);
}
