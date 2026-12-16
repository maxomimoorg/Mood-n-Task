import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { useEffect, useState } from "react";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import {
  installPokemonModule,
  isPokemonModuleInstalled,
  isPokemonModuleOutdated,
  PKMN_RELEASE,
  PKMN_APPROX_SIZE_LABEL,
  PKMN_MODULE_EVENT,
  uninstallPokemonModule,
  type InstallProgress,
} from "./pokemonInstaller";

export function PokemonSettings() {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [active, setActive] = useState(false);
  const [outdated, setOutdated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<InstallProgress | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    void isPokemonModuleInstalled().then((installed) => {
      if (current) { setActive(installed); setOutdated(isPokemonModuleOutdated()); }
    });
    return () => {
      current = false;
    };
  }, []);

  async function changeModule(next: boolean) {
    if (busy) return;
    setBusy(true);
    setError("");
    setProgress(next ? { stage: "manifest", percent: 0, message: "Preparazione…" } : null);
    try {
      if (next) await installPokemonModule(setProgress);
      else await uninstallPokemonModule();
      setActive(next);
      setOutdated(isPokemonModuleOutdated());
      window.dispatchEvent(new Event(PKMN_MODULE_EVENT));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Operazione non riuscita. Riprova.");
      setProgress(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="rounded-xl border border-border bg-card p-3"
      aria-labelledby="pokemon-settings-title"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p
            id="pokemon-settings-title"
            className="text-xs uppercase tracking-wide text-muted-foreground"
          >
            Modalità Collezione Pokémon
          </p>
          <p className="pt-1 text-xs text-muted-foreground">
            Completa le attività e ottieni Pokémon, Sfere, oggetti o Cartucce. Download on-demand:{" "}
            {PKMN_APPROX_SIZE_LABEL}.
          </p>
        </div>
        <Switch
          checked={active}
          disabled={busy}
          onCheckedChange={(next) => (next ? void changeModule(true) : setConfirmOpen(true))}
          aria-label="Attiva Modalità Collezione Pokémon"
        />
      </div>

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Disinstallare il modulo Pokémon?</AlertDialogTitle>
            <AlertDialogDescription>
              I tuoi progressi e la collezione rimarranno salvati, ma i dati grafici scaricati
              verranno rimossi da questo dispositivo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Annulla</AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={busy}
              onClick={async () => {
                await changeModule(false);
                setConfirmOpen(false);
              }}
            >
              Conferma disinstallazione
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {progress ? (
        <div className="space-y-1 pt-3" aria-live="polite">
          <Progress value={progress.percent} aria-label="Avanzamento installazione Pokémon" />
          <div className="flex justify-between gap-2 text-xs text-muted-foreground">
            <span>{progress.message}</span>
            <span className="shrink-0">{progress.percent}%</span>
          </div>
        </div>
      ) : null}

      {outdated ? <Button size="sm" variant="outline" className="mt-2" disabled={busy} onClick={() => void changeModule(true)}>Aggiorna modulo · {PKMN_RELEASE}</Button> : null}
      {active && !busy ? (
        <p className="pt-2 text-xs text-muted-foreground">
          Modulo attivo. Puoi aprire il Pokédex dalla pagina del giorno.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="pt-2 text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </section>
  );
}
