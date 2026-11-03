import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import QRCode from "qrcode";
import { toast } from "sonner";
import { Copy, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { generateSyncCode, normalizeSyncCode } from "@/lib/happitune/sync-crypto";
import {
  deleteRemoteCopy,
  disableSync,
  enableSync,
  getSyncStatus,
  loadSyncConfig,
  subscribeSyncStatus,
  syncLink,
  syncNow,
  type SyncConfig,
  type SyncStatus,
} from "@/lib/happitune/sync";
import { initDb, pendingSyncCount, subscribeDb } from "@/lib/happitune/store";

function statusText(status: SyncStatus): string {
  const time = (iso: string | null) =>
    iso ? new Date(iso).toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" }) : null;
  switch (status.kind) {
    case "syncing":
      return "Sincronizzazione in corso…";
    case "offline":
      return "In attesa di connessione";
    case "error":
      return `Errore: ${status.message}`;
    case "idle":
      return status.lastSyncAt ? `Sincronizzato il ${time(status.lastSyncAt)}` : "Non ancora sincronizzato";
    default:
      return "Disattivata";
  }
}

export function SyncSection() {
  const queryClient = useQueryClient();
  const [config, setConfig] = useState<SyncConfig | null>(null);
  const [status, setStatus] = useState<SyncStatus>({ kind: "off" });
  const [qr, setQr] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [input, setInput] = useState("");
  const [showCode, setShowCode] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(0);

  useEffect(() => {
    void initDb().then(() => setPending(pendingSyncCount()));
    return subscribeDb(() => setPending(pendingSyncCount()));
  }, []);

  useEffect(() => {
    setConfig(loadSyncConfig());
    setStatus(getSyncStatus());
    const unsubscribe = subscribeSyncStatus((s) => {
      setStatus(s);
      setConfig(loadSyncConfig());
    });
    return () => {
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!config || !showCode) return setQr(null);
    void QRCode.toDataURL(syncLink(config.code), { margin: 1, width: 200 }).then(setQr);
  }, [config, showCode]);

  async function start(code: string) {
    if (!navigator.onLine) {
      toast("Serve la connessione", { description: "Riprova quando sei connesso a internet." });
      return;
    }
    setBusy(true);
    try {
      const changed = await enableSync(code);
      if (changed) await queryClient.invalidateQueries();
      setConfig(loadSyncConfig());
      setJoining(false);
      setInput("");
    } catch {
      toast("Codice non valido");
    } finally {
      setBusy(false);
    }
  }

  async function manualSync() {
    setBusy(true);
    if (await syncNow()) await queryClient.invalidateQueries();
    setBusy(false);
  }

  async function removeRemote() {
    setBusy(true);
    try {
      await deleteRemoteCopy();
      setConfig(null);
      toast("Copia sul server eliminata");
    } catch {
      toast("Eliminazione non riuscita", { description: "Controlla la connessione e riprova." });
    } finally {
      setBusy(false);
      setConfirmDelete(false);
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast("Copiato");
    } catch {
      toast("Copia non riuscita");
    }
  }

  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">Sincronizzazione</p>
      <p className="pt-1 text-xs text-muted-foreground">
        Usa l'app su più dispositivi. I dati vengono cifrati qui prima di partire: il server non
        può leggerli. Il codice segreto è l'unica chiave, conservalo con cura.
      </p>

      {config ? (
        <div className="space-y-3 pt-3">
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="text-muted-foreground">
              {statusText(status)}
              {pending > 0 && status.kind !== "syncing"
                ? ` · ${pending} ${pending === 1 ? "modifica in attesa" : "modifiche in attesa"}`
                : ""}
            </span>
            <Button size="sm" variant="secondary" onClick={manualSync} disabled={busy} aria-label="Sincronizza ora">
              <RefreshCw className={`h-4 w-4 ${status.kind === "syncing" ? "animate-spin" : ""}`} />
            </Button>
          </div>

          {showCode ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <code className="min-w-0 flex-1 break-all rounded-md border border-border bg-background px-2 py-1.5 text-xs">
                  {config.code}
                </code>
                <Button size="sm" variant="secondary" onClick={() => copy(config.code)} aria-label="Copia codice">
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
              {qr ? (
                <img src={qr} alt="QR code per collegare un altro dispositivo" className="mx-auto h-40 w-40 rounded-md" />
              ) : null}
              <p className="text-center text-xs text-muted-foreground">
                Inquadra il QR con l'altro dispositivo, oppure inserisci il codice.
              </p>
              <Button size="sm" variant="ghost" className="w-full" onClick={() => setShowCode(false)}>
                Nascondi codice
              </Button>
            </div>
          ) : (
            <Button size="sm" variant="secondary" className="w-full" onClick={() => setShowCode(true)}>
              Mostra codice e QR per un altro dispositivo
            </Button>
          )}

          {confirmDelete ? (
            <div className="grid grid-cols-2 gap-2">
              <Button size="sm" variant="destructive" onClick={removeRemote} disabled={busy}>
                Conferma eliminazione
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setConfirmDelete(false)}>
                Annulla
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  disableSync();
                  setConfig(null);
                }}
              >
                Disattiva qui
              </Button>
              <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setConfirmDelete(true)}>
                Elimina dal server
              </Button>
            </div>
          )}
        </div>
      ) : joining ? (
        <div className="space-y-2 pt-3">
          <input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XX"
            autoCapitalize="characters"
            className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-xs"
          />
          <div className="grid grid-cols-2 gap-2">
            <Button
              size="sm"
              onClick={() => start(input)}
              disabled={busy || !normalizeSyncCode(input)}
            >
              Collega
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setJoining(false)}>
              Annulla
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid gap-2 pt-3">
          <Button size="sm" variant="secondary" onClick={() => start(generateSyncCode())} disabled={busy}>
            Attiva sincronizzazione
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setJoining(true)}>
            Collega a un dispositivo esistente
          </Button>
        </div>
      )}
    </div>
  );
}
