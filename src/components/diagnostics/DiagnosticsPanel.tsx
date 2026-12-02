import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { runChecks, type CheckResult } from "@/lib/diagnostics/checks";
import { APP_VERSION } from "@/lib/version";
import { buildReport, reportFilename } from "@/lib/diagnostics/report";

const LABEL: Record<CheckResult["status"], string> = { pass: "OK", fail: "Problema", skip: "Non verificabile" };

export function DiagnosticsPanel({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [checks, setChecks] = useState<CheckResult[] | null>(null);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setChecks(null);
    void runChecks().then((result) => alive && setChecks(result));
    return () => {
      alive = false;
    };
  }, [open]);

  function download() {
    if (!checks) return;
    const now = Date.now();
    const report = buildReport({
      appVersion: APP_VERSION,
      userAgent: navigator.userAgent,
      generatedAt: now,
      checks,
    });
    const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = reportFilename(now);
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Diagnostica</DialogTitle>
          <DialogDescription>
            Controlli eseguiti solo su questo dispositivo. Il report non contiene i tuoi dati.
          </DialogDescription>
          <p className="text-xs text-muted-foreground">Versione {APP_VERSION}</p>
        </DialogHeader>
        {checks ? (
          <ul className="space-y-2" aria-label="Risultati diagnostica">
            {checks.map((c) => (
              <li key={c.id} className="rounded-md border p-3 text-sm">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                  <span className="min-w-0 font-medium">{c.title}</span>
                  <span className={c.status === "fail" ? "shrink-0 text-destructive" : "shrink-0 text-muted-foreground"}>
                    {LABEL[c.status]}
                  </span>
                </div>
                {c.code || c.facts ? (
                  <p className="mt-1 break-all font-mono text-xs text-muted-foreground">
                    {[c.code, ...Object.entries(c.facts ?? {}).map(([k, v]) => `${k}=${String(v)}`)]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Controlli in corso…</p>
        )}
        <Button onClick={download} disabled={!checks}>
          Scarica report
        </Button>
      </DialogContent>
    </Dialog>
  );
}
