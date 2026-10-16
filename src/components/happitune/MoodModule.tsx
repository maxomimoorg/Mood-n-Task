import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { MoodBattery, MoodBatteryVertical } from "./MoodBattery";
import { MAX_MOOD_ENTRIES_PER_DAY, moodAverage, moodEmoji } from "@/lib/happitune/mood";
import type { MoodEntry } from "@/lib/happitune/data";
import { X } from "lucide-react";

export function MoodModule({
  moods,
  moodNote,
  onAdd,
  onRemove,
  onNote,
  readOnly = false,
}: {
  moods: MoodEntry[];
  moodNote: string;
  onAdd: (level: number) => void;
  onRemove: (id: string) => void;
  onNote: (note: string) => void;
  readOnly?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(moodNote);
  const average = moodAverage(moods.map((mood) => mood.level));
  const full = readOnly || moods.length >= MAX_MOOD_ENTRIES_PER_DAY;
  const hasNote = moodNote.trim().length > 0;

  useEffect(() => setDraft(moodNote), [moodNote]);

  function saveNote() {
    if (!readOnly && draft !== moodNote) onNote(draft);
  }

  return (
    <section className="flex flex-wrap items-stretch gap-3 md:gap-4">
      <div className="flex min-w-[9rem] flex-1 flex-col items-center justify-center gap-1.5 px-1">
        <div className="flex w-full items-center gap-2">
          <span className="text-2xl leading-none md:text-5xl">{average ? moodEmoji(average) : "🫥"}</span>
          <div className="flex-1">
            <MoodBattery level={average} />
          </div>
        </div>
        <p className="w-full text-center text-xs italic text-muted-foreground md:text-base">livello medio</p>
      </div>

      <button
        type="button"
        onClick={() => setOpen(true)}
        className="relative flex min-w-[13rem] flex-[2] flex-col items-center gap-1.5 rounded-2xl border border-border bg-card px-3 py-2 transition-colors hover:border-primary md:px-6 md:py-6"
      >
        {hasNote ? (
          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-white md:right-3 md:top-3" aria-hidden />
        ) : null}
        <div className="flex min-h-8 w-full flex-wrap items-center justify-center gap-1.5 md:gap-2">
          {moods.length === 0 ? (
            <span className="text-sm text-muted-foreground md:text-lg">Tocca per aggiungere</span>
          ) : (
            moods.slice(0, MAX_MOOD_ENTRIES_PER_DAY).map((mood) => (
              <span key={mood.id} className="text-xl leading-none md:text-4xl">
                {moodEmoji(mood.level)}
              </span>
            ))
          )}
        </div>
        <p className="text-xs italic text-muted-foreground md:text-base">andamento dell'umore della giornata</p>
      </button>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next) saveNote();
          setOpen(next);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Come ti senti?</DialogTitle>
          </DialogHeader>

          <div className="space-y-1 rounded-xl border border-border bg-card p-3">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Note dell'umore</p>
            <textarea
              value={draft}
              rows={3}
              readOnly={readOnly}
              placeholder="Come è andata la giornata…"
              onChange={(event) => setDraft(event.target.value.slice(0, 300))}
              onBlur={saveNote}
              className="w-full resize-none bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
            <p className="text-right text-xs text-muted-foreground">{draft.length}/300</p>
          </div>

          <div className="flex justify-center pt-1">
            <MoodBatteryVertical
              disabled={full}
              onSelect={(level) => {
                if (full) return;
                onAdd(level);
                saveNote();
                setOpen(false);
              }}
            />
          </div>
          {full && !readOnly ? (
            <p className="text-center text-xs text-muted-foreground">
              Hai raggiunto il massimo di {MAX_MOOD_ENTRIES_PER_DAY} misurazioni per oggi.
            </p>
          ) : null}

          {moods.length > 0 ? (
            <div className="space-y-2 pt-2">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                Misurazioni del giorno
              </p>
              <ul className="space-y-1">
                {moods.map((mood) => (
                  <li
                    key={mood.id}
                    className="flex items-center justify-between rounded-lg border border-border px-3 py-1.5"
                  >
                    <span className="text-sm">
                      {moodEmoji(mood.level)} {mood.level}/7
                    </span>
                    {readOnly ? null : (
                    <button
                      type="button"
                      aria-label="Rimuovi misurazione"
                      onClick={() => onRemove(mood.id)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <X className="h-4 w-4" />
                    </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </section>
  );
}
