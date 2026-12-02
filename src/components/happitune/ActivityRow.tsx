import { useEffect, useRef, useState } from "react";
import { useAutosaveNote } from "@/hooks/use-autosave-note";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronUp, GripVertical, MessageCircle, MoreHorizontal } from "lucide-react";
import { Confetti } from "./Confetti";
import type { Activity, DayActivity } from "@/lib/happitune/data";

export function ActivityRow({
  activity,
  entry,
  onToggle,
  onNote,
  onEdit,
  compact = false,
  readOnly = false,
  sortable = true,
}: {
  activity: Activity;
  entry: DayActivity | undefined;
  onToggle: (done: boolean) => void;
  onNote: (note: string) => void;
  onEdit: () => void;
  compact?: boolean;
  readOnly?: boolean;
  sortable?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: activity.id,
    disabled: readOnly || !sortable,
  });

  const done = entry?.done ?? false;
  const note = entry?.note ?? "";
  const [open, setOpen] = useState(false);
  const { draft, setDraft, flush: flushNote } = useAutosaveNote(note, onNote, {
    disabled: readOnly,
  });
  const [celebrate, setCelebrate] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function toggle() {
    if (readOnly) return;
    const next = !done;
    onToggle(next);
    if (next) {
      setCelebrate(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCelebrate(false), 2000);
    }
  }

  function limitNote(value: string) {
    const lines = value.split("\n").slice(0, 7).join("\n");
    return lines.slice(0, 300);
  }

  const accent = done
    ? activity.color
    : `color-mix(in oklab, ${activity.color} 35%, var(--color-muted-foreground))`;
  const borderColor = done
    ? `color-mix(in oklab, ${activity.color} 70%, transparent)`
    : "var(--color-border)";
  const dotSize = compact ? "h-3 w-3 md:h-5 md:w-5" : "h-4 w-4 md:h-6 md:w-6";

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, borderColor }}
      className={`overflow-hidden rounded-xl border bg-card ${isDragging ? "z-10 opacity-80" : ""}`}
    >
      <div
        className={`flex items-center gap-1 px-2 md:gap-3 md:px-5 ${compact ? "py-1 md:py-2" : "py-2 md:py-4"}`}
      >
        {readOnly || !sortable ? null : (
        <button
          type="button"
          aria-label="Riordina"
          style={{ touchAction: "none" }}
          className="cursor-grab p-1 text-foreground opacity-50 md:p-2"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-4 w-4 md:h-7 md:w-7" />
        </button>
        )}


        <span className={`relative flex shrink-0 items-center justify-center ${dotSize}`}>
          <span
            className={`block h-full w-full rounded-full transition-opacity ${done ? "opacity-100" : "opacity-0"}`}
            style={{
              backgroundColor: activity.color,
              animation: celebrate ? "hap-pop 0.5s ease-out" : undefined,
            }}
          />
          {celebrate ? <Confetti color={activity.color} /> : null}
        </span>

        <button
          type="button"
          onClick={toggle}
          className={`relative flex shrink-0 items-center justify-center leading-none transition-colors ${
            compact
              ? "h-8 w-8 text-lg md:h-12 md:w-12 md:text-3xl"
              : "h-9 w-9 text-xl md:h-16 md:w-16 md:text-4xl"
          }`}
          aria-pressed={done}
          aria-label={`${done ? "Annulla" : "Completa"} ${activity.name}`}
        >
          <span className={done ? "" : "opacity-60 grayscale"}>{activity.emoji}</span>
        </button>

        <button type="button" onClick={toggle} className="min-w-0 flex-1 truncate px-1 text-left md:px-3">
          <span
            className={`font-medium transition-colors ${compact ? "text-sm md:text-xl" : "md:text-2xl"}`}
            style={{ color: accent }}
          >
            {activity.name}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-label="Note"
          className="relative shrink-0 rounded-full p-2 transition-colors md:p-3"
          style={{ color: accent }}
        >
          <MessageCircle className={compact ? "h-4 w-4 md:h-6 md:w-6" : "h-4 w-4 md:h-7 md:w-7"} />
          {note.length > 0 ? (
            <span
              className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: activity.color }}
            />
          ) : null}
        </button>

        {readOnly ? null : (
        <button
          type="button"
          onClick={onEdit}
          aria-label="Opzioni attività"
          className="shrink-0 rounded-full p-2 transition-colors md:p-3"
          style={{ color: accent }}
        >
          <MoreHorizontal className={compact ? "h-4 w-4 md:h-6 md:w-6" : "h-4 w-4 md:h-7 md:w-7"} />
        </button>
        )}
      </div>

      {open ? (
        <div className="border-t border-border bg-popover px-3 py-2 md:px-5 md:py-3">
          <textarea
            value={draft}
            rows={4}
            readOnly={readOnly}
            autoFocus
            placeholder="Nota del giorno…"
            onChange={(event) => setDraft(limitNote(event.target.value))}
            onFocus={(event) => {
              const end = event.currentTarget.value.length;
              event.currentTarget.setSelectionRange(end, end);
            }}
            onBlur={flushNote}
            className="w-full resize-none bg-transparent text-sm outline-none placeholder:text-muted-foreground md:text-lg"
          />
          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-muted-foreground">{draft.length}/300</span>
            <button
              type="button"
              aria-label="Chiudi note"
              onClick={() => {
                flushNote();
                setOpen(false);
              }}
              className="rounded-full p-1 text-muted-foreground hover:text-foreground"
            >
              <ChevronUp className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : null}
    </li>
  );
}
