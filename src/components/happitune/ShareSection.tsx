import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Copy, Link2 } from "lucide-react";
import { publishSnapshot, revokeSnapshot } from "@/lib/happitune/share.functions";
import {
  createShareState,
  formatCountdown,
  loadShareState,
  saveShareState,
  shareUrl,
  type ShareState,
} from "@/lib/happitune/share-state";
import { readDb } from "@/lib/happitune/store";

export function ShareSection() {
  const publish = useServerFn(publishSnapshot);
  const revoke = useServerFn(revokeSnapshot);
  const [state, setState] = useState<ShareState | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const revokeRef = useRef(revoke);
  revokeRef.current = revoke;

  useEffect(() => setState(loadShareState()), []);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const update = useCallback((next: ShareState) => {
    saveShareState(next);
    setState(next);
  }, []);

  const expiresAt = state?.expiresAt ? new Date(state.expiresAt).getTime() : null;
  const active = expiresAt !== null && expiresAt > now;

  // Scaduto: l'interruttore torna su off e l'istantanea viene rimossa.
  useEffect(() => {
    if (!state?.expiresAt) return;
    if (new Date(state.expiresAt).getTime() > now) return;
    const cleared = { ...state, expiresAt: null };
    saveShareState(cleared);
    setState(cleared);
    void revokeRef.current({ data: { token: state.token, secret: state.secret } }).catch(() => {});
    toast("Condivisione scaduta", { description: "Sono passate 48 ore: l'accesso è stato chiuso." });
  }, [now, state]);

  async function toggle(next: boolean) {
    const current = state ?? createShareState();
    if (next && !navigator.onLine) {
      toast("Serve la connessione", {
        description: "La condivisione funziona solo online. Riprova quando sei connesso.",
      });
      return;
    }
    setBusy(true);
    try {
      if (next) {
        const result = await publish({
          data: { token: current.token, secret: current.secret, payload: readDb() },
        });
        update({ ...current, expiresAt: result.expiresAt });
        toast("Condivisione attiva", { description: "Il link resta valido per 48 ore." });
      } else {
        await revoke({ data: { token: current.token, secret: current.secret } });
        update({ ...current, expiresAt: null });
        toast("Condivisione revocata");
      }
    } catch {
      toast("Operazione non riuscita", {
        description: "Controlla la connessione a internet e riprova.",
      });
    } finally {
      setBusy(false);
    }
  }

  function generate() {
    update(createShareState());
  }

  async function copyLink() {
    if (!state) return;
    try {
      await navigator.clipboard.writeText(shareUrl(state.token));
      toast("Link copiato");
    } catch {
      toast("Copia non riuscita");
    }
  }

  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">Condivisione</p>
      <p className="pt-1 text-xs text-muted-foreground">
        Genera un link di sola visualizzazione: chi lo apre vede i tuoi dati senza poterli
        modificare. Richiede internet.
      </p>

      {state ? (
        <div className="space-y-3 pt-3">
          <div className="flex items-center gap-2">
            <input
              readOnly
              value={shareUrl(state.token)}
              onFocus={(event) => event.currentTarget.select()}
              className="min-w-0 flex-1 rounded-md border border-border bg-background px-2 py-1.5 text-xs"
            />
            <Button size="sm" variant="secondary" onClick={copyLink} aria-label="Copia link">
              <Copy className="h-4 w-4" />
            </Button>
          </div>
          <label className="flex items-center justify-between gap-3 text-sm">
            <span className="text-muted-foreground">
              {active ? `Attivo — ${formatCountdown(expiresAt! - now)}` : "Accesso disattivato"}
            </span>
            <Switch checked={active} disabled={busy} onCheckedChange={toggle} />
          </label>
          <Button size="sm" variant="ghost" className="w-full" onClick={generate} disabled={busy}>
            Genera nuovo link
          </Button>
        </div>
      ) : (
        <Button size="sm" variant="secondary" className="mt-3 w-full" onClick={generate}>
          <Link2 className="mr-2 h-4 w-4" /> Crea link di sola visualizzazione
        </Button>
      )}
    </div>
  );
}
