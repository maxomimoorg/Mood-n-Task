import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { useAutosaveNote } from "@/hooks/use-autosave-note";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { MoodBadge, MoodBattery } from "./MoodBattery";
import {
  MAX_MOOD_ENTRIES_PER_DAY,
  MOOD_STEP,
  moodAverage,
  moodColor,
  moodEmoji,
  snapMood,
} from "@/lib/happitune/mood";
import type { MoodEntry } from "@/lib/happitune/data";
import { Lock, NotebookPen, X } from "lucide-react";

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
  const [moodOpen, setMoodOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const { draft, setDraft, flush: saveNote } = useAutosaveNote(moodNote, onNote, {
    disabled: readOnly,
  });
  const average = moodAverage(moods.map((mood) => mood.level));
  const full = moods.length >= MAX_MOOD_ENTRIES_PER_DAY;
  const preview = moodNote.trim();

  return (
    <section className="grid grid-cols-5 gap-3 md:gap-4">
      <button
        type="button"
        onClick={() => setMoodOpen(true)}
        className="flex min-w-0 items-center gap-2 col-span-2 rounded-2xl bg-card px-3 py-2 text-left transition-colors hover:bg-muted md:gap-4 md:px-5 md:py-4"
      >
        <div className="min-w-0 flex-1 space-y-1.5">
          <MoodBattery level={average} />
          <p className="text-xs italic text-muted-foreground md:text-base">livello medio umore di oggi</p>
        </div>
        <MoodBadge level={average} />
      </button>

      <button
        type="button"
        onClick={() => setNoteOpen(true)}
        className="flex min-w-0 items-center gap-2 col-span-3 rounded-2xl bg-card px-3 py-2 text-left transition-colors hover:bg-muted md:gap-4 md:px-5 md:py-4"
      >
        <p
          className={`line-clamp-3 min-w-0 flex-1 whitespace-pre-line break-words text-xs md:text-base ${
            preview ? "text-foreground" : "italic text-muted-foreground"
          }`}
        >
          {preview || "Scrivi com'è andata la giornata…"}
        </p>
        <NotebookPen className="h-6 w-6 shrink-0 text-muted-foreground md:h-8 md:w-8" />
      </button>

      <Dialog
        open={noteOpen}
        onOpenChange={(next) => {
          if (!next) saveNote();
          setNoteOpen(next);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="uppercase tracking-wide">Diario di oggi</DialogTitle>
          </DialogHeader>
          <div className="space-y-1 rounded-xl border border-border bg-card p-3">
            <textarea
              value={draft}
              rows={8}
              readOnly={readOnly}
              placeholder="Come è andata la giornata..."
              onChange={(event) => setDraft(event.target.value.slice(0, 300))}
              onBlur={saveNote}
              className="w-full resize-none bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
            <p className="text-right text-xs text-muted-foreground">{draft.length}/300</p>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={moodOpen} onOpenChange={setMoodOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="sr-only">Misurazioni dell'umore</DialogTitle>
          </DialogHeader>
          <div className="flex items-stretch justify-center gap-6 pt-2">
            <div className="flex flex-col items-center gap-2">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Come sto adesso</p>
              <MoodSlider
                average={average}
                locked={full}
                disabled={readOnly || full}
                onRecord={onAdd}
              />
            </div>
            <div className="flex w-36 flex-col gap-2">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Misurazioni del giorno</p>
              <ul className="flex flex-1 flex-col-reverse justify-start gap-1.5">
                {moods.slice(0, MAX_MOOD_ENTRIES_PER_DAY).map((mood, index) => (
                  <li
                    key={mood.id}
                    className="flex items-center justify-between rounded-full px-3 py-1 text-sm font-medium"
                    style={{
                      backgroundColor: moodColor(mood.level),
                      color: textOn(moodColor(mood.level)),
                    }}
                  >
                    <span>
                      {Math.round(mood.level)}% {moodEmoji(mood.level)}
                    </span>
                    {readOnly ? null : (
                      <button
                        type="button"
                        aria-label={`Rimuovi misurazione N${index + 1}`}
                        onClick={() => onRemove(mood.id)}
                        className="ml-1 rounded-full opacity-80 hover:opacity-100"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </li>
                ))}
                {moods.length === 0 ? (
                  <li className="text-xs italic text-muted-foreground">Nessuna misurazione</li>
                ) : null}
              </ul>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}

/**
 * Grande batteria verticale con cursore a scatti del 5%.
 * La misurazione viene registrata al rilascio del dito/mouse.
 */
function MoodSlider({
  average,
  locked,
  disabled,
  onRecord,
}: {
  average: number | null;
  locked: boolean;
  disabled: boolean;
  onRecord: (value: number) => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<number | null>(null);

  const valueAt = (clientY: number) => {
    const rect = trackRef.current!.getBoundingClientRect();
    return snapMood((1 - (clientY - rect.top) / rect.height) * 100);
  };

  const onDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag(valueAt(event.clientY));
  };
  const onMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (drag === null) return;
    setDrag(valueAt(event.clientY));
  };
  const onUp = () => {
    if (drag === null) return;
    onRecord(drag);
    setDrag(null);
  };

  const shown = drag ?? average;
  const position = shown ?? 50;
  const color = shown !== null ? moodColor(shown) : "var(--color-muted-foreground)";
  const active = drag !== null;

  return (
    <div className="flex flex-col items-center">
      <span className="h-2 w-10 rounded-t-md bg-border" aria-hidden />
      <div className="rounded-2xl border-2 border-border bg-card p-2">
        <div
          ref={trackRef}
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-label="Come sto adesso"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={shown ?? undefined}
          aria-disabled={disabled}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={() => setDrag(null)}
          onKeyDown={(event) => {
            if (disabled) return;
            if (event.key === "ArrowUp" || event.key === "ArrowDown") {
              event.preventDefault();
              const base = drag ?? average ?? 50;
              setDrag(snapMood(base + (event.key === "ArrowUp" ? MOOD_STEP : -MOOD_STEP)));
            } else if (event.key === "Enter" && drag !== null) {
              onUp();
            }
          }}
          className={`relative h-72 w-20 touch-none select-none rounded-xl bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            disabled ? "cursor-not-allowed" : "cursor-pointer"
          }`}
        >
          <div
            className="absolute inset-x-0 bottom-0 rounded-xl transition-[height] duration-75"
            style={{
              height: shown !== null ? `${position}%` : "0%",
              backgroundColor: color,
              opacity: active ? 0.9 : shown !== null ? 0.45 : 0.2,
            }}
          />
          <div
            className="absolute left-1/2 flex -translate-x-1/2 translate-y-1/2 items-center"
            style={{ bottom: `${position}%` }}
          >
            <span
              className={`flex h-12 w-12 items-center justify-center rounded-full bg-card text-2xl leading-none ${
                active ? "scale-110" : ""
              } transition-transform`}
            >
              {shown !== null ? (
                moodEmoji(shown)
              ) : (
                <span className="h-2 w-2 rounded-full bg-muted-foreground" aria-hidden />
              )}
            </span>
            <span className="absolute right-full mr-3 flex flex-col items-center text-sm font-semibold">
              <span style={{ color: shown !== null ? color : undefined }}>
                {shown !== null ? `${Math.round(shown)}%` : "-"}
              </span>
              {locked ? <Lock className="mt-0.5 h-4 w-4 text-muted-foreground" aria-label="Limite raggiunto" /> : null}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Testo scuro o chiaro in base alla luminanza del colore di sfondo. */
function textOn(hex: string): string {
  const v = parseInt(hex.slice(1), 16);
  const lum = (0.299 * ((v >> 16) & 255) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255)) / 255;
  return lum > 0.55 ? "#111111" : "#ffffff";
}
