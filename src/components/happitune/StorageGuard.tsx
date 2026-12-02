import { useEffect, useState, type ReactNode } from "react";
import { getStorageStatus, subscribeStorageStatus, type StorageStatus } from "@/lib/happitune/store";

const MESSAGES: Partial<Record<StorageStatus, string>> = {
  failed:
    "Non riesco a leggere i dati salvati su questo dispositivo. Per proteggerli le modifiche sono sospese: chiudi le altre schede dell'app e ricarica.",
  unavailable:
    "Questo browser non permette di salvare dati (ad esempio in navigazione privata). Puoi consultare, ma le modifiche sono sospese.",
  closed: "L'app è stata aggiornata in un'altra scheda. Ricarica per continuare a modificare.",
};

export function useStorageStatus(): StorageStatus {
  const [status, setStatus] = useState<StorageStatus>(getStorageStatus);
  useEffect(() => {
    setStatus(getStorageStatus());
    return subscribeStorageStatus(setStatus);
  }, []);
  return status;
}

/** Avviso visibile quando l'archivio locale non è scrivibile; il resto dell'app va in sola lettura. */
export function StorageBanner({ status }: { status: StorageStatus }): ReactNode {
  const message = MESSAGES[status];
  if (!message) return null;
  return (
    <div role="alert" className="border-b border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-foreground">
      <div className="mx-auto grid max-w-4xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <p className="min-w-0">{message}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="shrink-0 rounded-md border border-destructive/40 px-3 py-1.5 font-medium"
        >
          Ricarica
        </button>
      </div>
    </div>
  );
}
