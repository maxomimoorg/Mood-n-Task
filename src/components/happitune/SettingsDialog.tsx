import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useEffect, useRef, useState } from "react";
import { allDataQuery, importCsv, resetAllUserData } from "@/lib/happitune/data";
import {
  buildCsvFromExport,
  downloadCsv,
  parseCsv,
  previewImport,
  type CsvParseResult,
  type CsvPreview,
} from "@/lib/happitune/csv";
import { applyCollectionImport } from "@/lib/happitune/import";
import { readCollection, writeCollection } from "@/features/pokemon/collection";
import { ACTIVITY_COLORS } from "@/lib/happitune/colors";
import { MAX_MOOD_ENTRIES_PER_DAY } from "@/lib/happitune/mood";
import { ShareSection } from "./ShareSection";
import { SyncSection } from "./SyncSection";
import { PokemonSettings } from "@/features/pokemon/PokemonSettings";

/** Nome del file di backup: Mood-Task-backup-GG-MM-AAAA.csv */
function backupFileName(date = new Date()): string {
  const pad = (value: number) => `${value}`.padStart(2, "0");
  return `Mood-Task-backup-${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()}.csv`;
}

export function SettingsDialog({
  open,
  onOpenChange,
  readOnly = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  readOnly?: boolean;
}) {
  const queryClient = useQueryClient();
  const { data: allData } = useQuery({ ...allDataQuery(), enabled: open });
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [preview, setPreview] = useState<CsvPreview | null>(null);
  const [parsed, setParsed] = useState<CsvParseResult | null>(null);
  const [importMode, setImportMode] = useState<"replace" | "merge">("replace");
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) return;
    setPreview(null);
    setParsed(null);
    setConfirmReset(false);
  }, [open]);

  async function handleReset() {
    setResetting(true);
    try {
      await resetAllUserData();
      await queryClient.invalidateQueries();
      setConfirmReset(false);
      onOpenChange(false);
    } finally {
      setResetting(false);
    }
  }

  function handleExport() {
    if (!allData) return;
    const csv = buildCsvFromExport(
      allData.activities,
      allData.dayActivities,
      allData.moodEntries,
      allData.dayNotes,
      undefined,
      readCollection(window.localStorage),
    );
    downloadCsv(csv, backupFileName());
  }

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    if (!allData) return;
    const file = event.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const text = await file.text();
      const parsed = parseCsv(text);
      const preview = previewImport(parsed, allData.activities);
      setPreview(preview);
      setParsed(parsed);
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function confirmImport() {
    if (!parsed || (parsed.rows.length === 0 && !parsed.pokemonCollection)) return;
    setImporting(true);
    try {
      const total = parsed.rows.length;
      setProgress({ done: 0, total });
      // Un file con la sola collezione non deve azzerare giorni e attività.
      if (total > 0) {
        await importCsv(parsed, importMode, {
          palette: ACTIVITY_COLORS,
          maxMoodsPerDay: MAX_MOOD_ENTRIES_PER_DAY,
        });
      }
      const collection = applyCollectionImport(readCollection(window.localStorage), parsed, importMode);
      if (collection) writeCollection(window.localStorage, collection);
      setProgress({ done: total, total });

      await queryClient.invalidateQueries();
      setPreview(null);
      setParsed(null);
      onOpenChange(false);
    } finally {
      setImporting(false);
      setProgress(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Impostazioni</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {readOnly ? (
            <div className="rounded-xl border border-border bg-card p-3">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                Sola visualizzazione
              </p>
              <p className="pt-1 text-sm text-muted-foreground">
                Stai guardando dati condivisi: import, export, modifiche e azzeramento non sono
                disponibili.
              </p>
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-border bg-card p-3">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Dati</p>
                <p className="pt-1 text-xs text-muted-foreground">
                  I dati sono salvati su questo dispositivo.
                </p>
                <div className="grid grid-cols-2 gap-2 pt-2">
                  <Button variant="secondary" onClick={handleExport} disabled={!allData}>
                    Esporta CSV
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => fileRef.current?.click()}
                    disabled={!allData}
                  >
                    Importa CSV
                  </Button>
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={handleFileChange}
                />

                {preview ? (
                  <div className="mt-3 space-y-2 rounded-lg bg-background p-3">
                    <p className="text-sm font-medium">Riepilogo import</p>
                    <ul className="text-sm text-muted-foreground">
                      <li>{preview.days} giorni</li>
                      <li>{preview.activities} attività</li>
                      <li>{preview.moodEntries} misurazioni umore</li>
                      <li>{preview.newActivities} nuove attività</li>
                      {preview.pokemonCaptured !== undefined ? (
                        <li data-testid="import-pokemon-summary">
                          Include collezione Pokémon: {preview.pokemonCaptured} Pokémon,{" "}
                          {preview.ballsCount ?? 0} sfere, {preview.badgesCount ?? 0} medaglie
                        </li>
                      ) : null}
                      {preview.errors.length > 0 ? (
                        <li className="text-destructive">{preview.errors.length} avvisi</li>
                      ) : null}
                    </ul>
                    {preview.errors.length > 0 ? (
                      <ul className="max-h-24 overflow-y-auto text-xs text-destructive">
                        {preview.errors.map((err, i) => (
                          <li key={i}>{err}</li>
                        ))}
                      </ul>
                    ) : null}
                    <div className="space-y-1">
                      <p className="text-xs uppercase tracking-wide text-muted-foreground">
                        Attività
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          size="sm"
                          variant={importMode === "replace" ? "default" : "outline"}
                          onClick={() => setImportMode("replace")}
                        >
                          Sovrascrivi
                        </Button>
                        <Button
                          size="sm"
                          variant={importMode === "merge" ? "default" : "outline"}
                          onClick={() => setImportMode("merge")}
                        >
                          Aggiungi
                        </Button>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        className="flex-1"
                        disabled={importing}
                        onClick={confirmImport}
                      >
                        {progress
                          ? `Importazione ${progress.done}/${progress.total}…`
                          : importing
                            ? "Attendi…"
                            : "Conferma"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1"
                        onClick={() => {
                          setPreview(null);
                          setParsed(null);
                        }}
                      >
                        Annulla
                      </Button>
                    </div>
                  </div>
                ) : null}
              </div>

              <SyncSection />

              <ShareSection />

              <PokemonSettings />

              <div className="rounded-xl border border-destructive/40 bg-card p-3">
                <p className="text-xs uppercase tracking-wide text-destructive">Zona pericolosa</p>
                <p className="pt-1 text-xs text-muted-foreground">
                  Cancella attività, giorni, note e misurazioni umore. Operazione irreversibile.
                </p>
                {confirmReset ? (
                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <Button variant="destructive" disabled={resetting} onClick={handleReset}>
                      {resetting ? "Azzeramento…" : "Confermi?"}
                    </Button>
                    <Button variant="outline" onClick={() => setConfirmReset(false)}>
                      Annulla
                    </Button>
                  </div>
                ) : (
                  <Button
                    variant="destructive"
                    className="mt-2 w-full"
                    onClick={() => setConfirmReset(true)}
                  >
                    Azzera tutti i dati
                  </Button>
                )}
              </div>
            </>
          )}

          <div className="space-y-2 pt-1 text-[11px] leading-snug text-muted-foreground">
            <img
              src="https://mirrors.creativecommons.org/presskit/buttons/88x31/svg/by-nc-sa.eu.svg"
              alt="Licenza Creative Commons BY-NC-SA 4.0"
              width={88}
              height={31}
              loading="lazy"
            />
            <p>Mood &amp; Task è un&apos;opera di Max Omimo</p>
            <p>
              Quest&apos;opera è distribuita con licenza Creative Commons
              Attribuzione-NonCommercial-CondividiAlloStessoModo 4.0 Internazionale. Per vedere una
              copia di questa licenza, visita{" "}
              <a
                href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.it"
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                creativecommons.org/licenses/by-nc-sa/4.0/deed.it
              </a>
              . L&apos;utilizzo di quest&apos;opera deve essere in conformità con i termini della
              licenza, che includono l&apos;obbligo di fornire attribuzione al titolare del
              copyright originale, di non utilizzare l&apos;opera a scopo commerciale e di
              distribuire le eventuali modifiche all&apos;opera originale sotto la stessa licenza.
            </p>
            <a
              href="https://maxomimo.org"
              target="_blank"
              rel="noreferrer"
              className="inline-block text-[#e040fb] hover:underline"
            >
              maxomimo.org
            </a>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
