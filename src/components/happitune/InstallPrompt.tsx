import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Download, X } from "lucide-react";

export const INSTALL_DISMISSED_KEY = "moodtask:install-dismissed";
interface NativeInstallEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** Uses the browser's install capability, never a link or a simulated installation. */
export function InstallPrompt() {
  const [request, setRequest] = useState<NativeInstallEvent | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const standalone = () => window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    const dismissed = () => {
      try { return localStorage.getItem(INSTALL_DISMISSED_KEY) === "1"; }
      catch { return false; }
    };
    const available = (event: Event) => {
      if (standalone() || dismissed()) return;
      event.preventDefault();
      setRequest(event as NativeInstallEvent);
    };
    const installed = () => setRequest(null);
    window.addEventListener("beforeinstallprompt", available);
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener("beforeinstallprompt", available);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);

  const dismiss = () => {
    try { localStorage.setItem(INSTALL_DISMISSED_KEY, "1"); } catch { /* Session dismissal still works. */ }
    setRequest(null);
  };
  async function install() {
    if (!request || busy) return;
    setBusy(true);
    setError("");
    try {
      await request.prompt();
      const choice = await request.userChoice;
      if (choice.outcome === "dismissed") dismiss();
      else setRequest(null);
    } catch { setError("Installazione non avviata. Riprova dal browser."); setRequest(null); }
    finally { setBusy(false); }
  }
  if (!request && !error) return null;
  return (
    <aside aria-label="Installa Mood & Task" className="fixed inset-x-3 top-3 z-50 mx-auto max-w-md rounded-2xl border border-border bg-card p-3 text-card-foreground shadow-lg">
      <div className="flex items-center gap-3">
        <Download className="h-5 w-5 shrink-0" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Mood & Task sempre a portata di mano</p>
          <p className="text-xs text-muted-foreground">Installa l’app per aprirla anche senza connessione.</p>
        </div>
        <Button size="icon" variant="ghost" aria-label="Non mostrare più l’avviso di installazione" disabled={busy} onClick={dismiss}><X className="h-4 w-4" /></Button>
      </div>
      {request ? <Button size="sm" className="mt-2 w-full" disabled={busy} onClick={() => void install()}>{busy ? "Installazione…" : "Installa app"}</Button> : null}
      {error ? <p role="alert" className="mt-2 text-xs text-destructive">{error}</p> : null}
    </aside>
  );
}
