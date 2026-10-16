import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ColorPicker } from "./ColorPicker";
import { EMOJI_CHOICES, EMOJI_VISIBLE_COUNT, randomColor } from "@/lib/happitune/colors";
import { ChevronDown, ChevronUp } from "lucide-react";
import type { Activity } from "@/lib/happitune/data";

export type ActivityDraft = { name: string; emoji: string; color: string };

export function ActivityEditor({
  open,
  activity,
  onOpenChange,
  onSave,
  onDelete,
}: {
  open: boolean;
  activity: Activity | null;
  onOpenChange: (open: boolean) => void;
  onSave: (draft: ActivityDraft) => void;
  onDelete?: () => void;
}) {
  const [draft, setDraft] = useState<ActivityDraft>({ name: "", emoji: "⭐", color: randomColor() });
  const [showAllEmoji, setShowAllEmoji] = useState(false);
  const [custom, setCustom] = useState("");

  useEffect(() => {
    if (!open) return;
    setShowAllEmoji(false);
    setCustom("");
    setDraft(
      activity
        ? { name: activity.name, emoji: activity.emoji, color: activity.color }
        : { name: "", emoji: "⭐", color: randomColor() },
    );
  }, [open, activity]);

  const visibleEmoji = EMOJI_CHOICES.slice(0, EMOJI_VISIBLE_COUNT);
  const hiddenEmoji = EMOJI_CHOICES.slice(EMOJI_VISIBLE_COUNT);
  const shownEmoji = showAllEmoji ? EMOJI_CHOICES : visibleEmoji;
  const extraEmoji =
    !shownEmoji.includes(draft.emoji) && draft.emoji ? [draft.emoji] : [];

  /** Accetta solo emoji: tiene il primo simbolo pittografico digitato. */
  function pickEmoji(value: string) {
    const match = value.match(/\p{Extended_Pictographic}(\uFE0F|\u200D\p{Extended_Pictographic})*/u);
    if (!match) {
      setCustom("");
      return;
    }
    setCustom(match[0]);
    setDraft((current) => ({ ...current, emoji: match[0] }));
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{activity ? "Modifica attività" : "Nuova attività"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-5">
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Nome</p>
            <Input
              value={draft.name}
              maxLength={40}
              placeholder="Es. Meditazione"
              onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
            />
          </div>

          <div className="space-y-2">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Icona</p>
            <div className="grid grid-cols-7 gap-2">
              {[...extraEmoji, ...shownEmoji].map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setDraft((current) => ({ ...current, emoji }))}
                  className={`flex h-9 items-center justify-center rounded-md border text-lg transition-colors ${
                    draft.emoji === emoji ? "border-foreground bg-accent" : "border-border bg-card"
                  }`}
                >
                  {emoji}
                </button>
              ))}
              <input
                value={custom}
                onChange={(event) => pickEmoji(event.target.value)}
                placeholder="＋"
                aria-label="Emoji personalizzata"
                className="h-9 w-full rounded-md border border-dashed border-border bg-card text-center text-lg outline-none focus:border-foreground"
              />
              {hiddenEmoji.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setShowAllEmoji((current) => !current)}
                  aria-label={showAllEmoji ? "Mostra meno emoji" : "Mostra altre emoji"}
                  className="flex h-9 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:text-foreground"
                >
                  {showAllEmoji ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>
              ) : null}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">Colore</p>
            <ColorPicker
              value={draft.color}
              onChange={(color) => setDraft((current) => ({ ...current, color }))}
            />
          </div>
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          {activity && onDelete ? (
            <Button variant="destructive" onClick={onDelete}>
              Elimina
            </Button>
          ) : (
            <span />
          )}
          <Button
            disabled={draft.name.trim().length === 0}
            onClick={() => onSave({ ...draft, name: draft.name.trim() })}
          >
            Salva
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
