import { createTapCounter } from "@/lib/diagnostics/activation";
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { NavAction, useSession } from "@/lib/happitune/session";

// Fuori dal percorso critico di /oggi: caricati in idle dopo il primo render (precache SW = offline ok).
const loadSettings = () => import("./SettingsDialog");
const loadDiagnostics = () => import("@/components/diagnostics/DiagnosticsPanel");
const loadCapture = () => import("@/features/pokemon/CaptureNotification");
const SettingsDialog = lazy(() => loadSettings().then((m) => ({ default: m.SettingsDialog })));
const DiagnosticsPanel = lazy(() =>
  loadDiagnostics().then((m) => ({ default: m.DiagnosticsPanel })),
);
const CaptureNotification = lazy(() =>
  loadCapture().then((m) => ({ default: m.CaptureNotification })),
);
import {
  DndContext,
  closestCenter,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";
import { SortableContext, arrayMove, verticalListSortingStrategy } from "@dnd-kit/sortable";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BarChart3,
  CalendarDays,
  Plus,
  Settings,
  X,
} from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { MoodModule } from "./MoodModule";
import { ActivityRow } from "./ActivityRow";
import { ActivityEditor, type ActivityDraft } from "./ActivityEditor";
import {
  activitiesQuery,
  addMood,
  createActivity,
  dayQuery,
  deleteActivity,
  removeMood,
  reorderActivities,
  setActivityDone,
  setActivityNote,
  setMoodNote,
  updateActivity,
  type Activity,
} from "@/lib/happitune/data";
import { formatLongDate } from "@/lib/happitune/mood";
import {
  SORT_LABELS,
  SORT_MODES,
  loadSortPreference,
  saveSortPreference,
  sortActivities,
  type SortMode,
  type SortPreference,
} from "@/lib/happitune/sort";
import { usePokemonModuleActive } from "@/features/pokemon/usePokemonModuleActive";
import { awardActivityReward, rewardNotifications, type PokemonReward } from "@/features/pokemon/collection";
import { beginPokedexFlight, cancelPokedexFlight } from "@/features/pokemon/pokedexFlight";
import { PokedexIcon, type PokedexIconMode } from "@/features/pokemon/PokedexIcon";
import {
  PKMN_POKEDEX_ALERT_KEY,
  PKMN_POKEDEX_CLOSED_KEY,
  PKMN_POKEDEX_SEEN_KEY,
  readFlag,
  setFlag,
  takeFlag,
} from "@/features/pokemon/pokedexSignal";

export function DayView({ day, editing = false }: { day: string; editing?: boolean }) {
  const { readOnly } = useSession();
  const [rewards, setRewards] = useState<PokemonReward[]>([]);
  const [noticeIndex, setNoticeIndex] = useState(0);
  const dismissReward = useCallback(() => {
    setRewards((queue) => queue.slice(1));
    setNoticeIndex((index) => index + 1);
  }, []);
  const [diagOpen, setDiagOpen] = useState(false);
  const tapCounter = useRef(createTapCounter());
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: activities } = useSuspenseQuery(activitiesQuery());
  const { data: dayData } = useSuspenseQuery(dayQuery(day));
  const [order, setOrder] = useState<string[] | null>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);
  const [sort, setSort] = useState<SortPreference>({ mode: "manual", direction: "asc" });
  const [sortOpen, setSortOpen] = useState(false);
  const pokemonActive = usePokemonModuleActive();
  const [settingsMounted, setSettingsMounted] = useState(false);
  const [diagMounted, setDiagMounted] = useState(false);
  useEffect(() => {
    if (settingsOpen) setSettingsMounted(true);
  }, [settingsOpen]);
  useEffect(() => {
    if (diagOpen) setDiagMounted(true);
  }, [diagOpen]);
  // Prefetch in idle: il primo tap su Impostazioni o una ricompensa non attende il download.
  useEffect(() => {
    const warm = () => {
      void loadSettings();
      if (pokemonActive) void loadCapture();
    };
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(warm, { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = globalThis.setTimeout(warm, 1500);
    return () => globalThis.clearTimeout(id);
  }, [pokemonActive]);
  const { go: sharedGo } = useSession();
  // The shared read-only viewer navigates in-place, so the collection page stays local-only.
  const showPokedex = pokemonActive && !sharedGo;

  useEffect(() => setSort(loadSortPreference()), []);

  // Segnale del Pokédex: accensione al primo ingresso, spegnimento al ritorno, lampeggio dopo una ricompensa.
  const [pokedexMode, setPokedexMode] = useState<PokedexIconMode>("off");
  useEffect(() => {
    if (!showPokedex) return;
    if (readFlag(PKMN_POKEDEX_ALERT_KEY)) {
      takeFlag("session", PKMN_POKEDEX_CLOSED_KEY);
      setPokedexMode("alert");
    } else if (takeFlag("session", PKMN_POKEDEX_CLOSED_KEY)) {
      setPokedexMode("power-off");
    } else if (!readFlag(PKMN_POKEDEX_SEEN_KEY)) {
      setFlag("local", PKMN_POKEDEX_SEEN_KEY, true);
      setPokedexMode("power-on");
    }
  }, [showPokedex]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { distance: 4 } }),
  );

  const ids = order ?? activities.map((activity) => activity.id);
  const manualOrdered = ids
    .map((id) => activities.find((activity) => activity.id === id))
    .filter((activity): activity is Activity => Boolean(activity));

  const doneById = useMemo(
    () => new Map(dayData.entries.map((entry) => [entry.activity_id, entry.done])),
    [dayData.entries],
  );
  const ordered = useMemo(
    () => sortActivities(manualOrdered, sort, doneById),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [manualOrdered.map((a) => a.id).join(","), sort, doneById],
  );

  function chooseSort(mode: SortMode) {
    const next: SortPreference =
      sort.mode === mode
        ? { mode, direction: sort.direction === "asc" ? "desc" : "asc" }
        : { mode, direction: "asc" };
    setSort(next);
    saveSortPreference(next);
  }

  const refreshDay = () => queryClient.invalidateQueries({ queryKey: ["day", day] });
  const compact = activities.length > 6;
  const refreshAll = () => {
    void queryClient.invalidateQueries({ queryKey: ["activities"] });
    void queryClient.invalidateQueries({ queryKey: ["history"] });
    void refreshDay();
  };

  const toggle = useMutation({
    mutationFn: ({ activityId, done }: { activityId: string; done: boolean }) =>
      setActivityDone(day, activityId, done),
    onSuccess: (_data, variables) => {
      if (variables.done) {
        const reward = awardActivityReward(day, variables.activityId);
        if (reward) {
          setFlag("local", PKMN_POKEDEX_ALERT_KEY, true);
          setPokedexMode("alert");
          setRewards((queue) => [...queue, ...rewardNotifications(reward)]);
        }
      }
      void refreshDay();
      void queryClient.invalidateQueries({ queryKey: ["history"] });
    },
  });

  const note = useMutation({
    mutationFn: ({ activityId, value }: { activityId: string; value: string }) =>
      setActivityNote(day, activityId, value),
    onSuccess: refreshDay,
  });

  const mood = useMutation({
    mutationFn: (level: number) => addMood(day, level),
    onSuccess: () => {
      void refreshDay();
      void queryClient.invalidateQueries({ queryKey: ["history"] });
    },
  });

  const moodDelete = useMutation({
    mutationFn: (id: string) => removeMood(id),
    onSuccess: () => {
      void refreshDay();
      void queryClient.invalidateQueries({ queryKey: ["history"] });
    },
  });

  const moodNote = useMutation({
    mutationFn: (value: string) => setMoodNote(day, value),
    onSuccess: refreshDay,
  });

  const saveActivity = useMutation({
    mutationFn: async (draft: ActivityDraft) => {
      if (editingActivity) {
        await updateActivity(editingActivity.id, draft);
        return;
      }
      await createActivity({ ...draft, position: activities.length });
    },
    onSuccess: () => {
      setEditorOpen(false);
      setOrder(null);
      refreshAll();
    },
  });

  const removeActivity = useMutation({
    mutationFn: async () => {
      if (editingActivity) await deleteActivity(editingActivity.id);
    },
    onSuccess: () => {
      setEditorOpen(false);
      setOrder(null);
      refreshAll();
    },
  });

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (readOnly || sort.mode !== "manual") return;
    if (!over || active.id === over.id) return;

    const next = arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
    setOrder(next);
    void reorderActivities(next).then(() =>
      queryClient.invalidateQueries({ queryKey: ["activities"] }),
    );
  }

  function shiftDay(delta: number) {
    const date = new Date(`${day}T00:00:00`);
    date.setDate(date.getDate() + delta);
    const next = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    const today = new Date();
    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    if (next > todayKey) return;
    void navigate({ to: "/giorno/$day", params: { day: next } });
  }

  function onTouchStart(event: React.TouchEvent) {
    const t = event.touches[0];
    if (!t || t.clientX < 20 || t.clientX > window.innerWidth - 20) return;
    touchStart.current = { x: t.clientX, y: t.clientY };
  }

  function onTouchEnd(event: React.TouchEvent) {
    if (!touchStart.current) return;
    const t = event.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - touchStart.current.x;
    const dy = t.clientY - touchStart.current.y;
    touchStart.current = null;
    if (Math.abs(dx) < 50 || Math.abs(dy) > Math.abs(dx)) return;
    shiftDay(dx > 0 ? -1 : 1);
  }

  return (
    <main
      className="mx-auto w-full max-w-xl px-4 pb-16 pt-5 md:max-w-4xl md:px-8"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {rewards[0] ? (
        <Suspense fallback={null}>
          <CaptureNotification key={noticeIndex} reward={rewards[0]} onClose={dismissReward} />
        </Suspense>
      ) : null}
      <header className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1
              className="select-none text-2xl font-semibold tracking-tight md:text-4xl"
              onClick={() => tapCounter.current.tap() && setDiagOpen(true)}
            >
              Umore e attività
            </h1>
            <Popover open={sortOpen} onOpenChange={setSortOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  aria-label="Ordina attività"
                  className="rounded-full p-1.5 text-muted-foreground hover:text-foreground md:p-2"
                >
                  <ArrowUpDown className="h-4 w-4 md:h-6 md:w-6" />
                </button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-52 p-1">
                <p className="px-2 py-1 text-xs uppercase tracking-wide text-muted-foreground">
                  Ordina per
                </p>
                {SORT_MODES.map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => chooseSort(mode)}
                    className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-accent ${
                      sort.mode === mode ? "text-foreground" : "text-muted-foreground"
                    }`}
                  >
                    <span>{SORT_LABELS[mode]}</span>
                    {sort.mode === mode ? (
                      sort.direction === "asc" ? (
                        <ArrowUp className="h-4 w-4" />
                      ) : (
                        <ArrowDown className="h-4 w-4" />
                      )
                    ) : null}
                  </button>
                ))}
              </PopoverContent>
            </Popover>
          </div>
          <p className="pt-1 text-sm text-muted-foreground md:text-lg">{formatLongDate(day)}</p>
          {editing ? (
            <p className="pt-1 text-xs uppercase tracking-wide text-primary">Modifica giorno</p>
          ) : null}
        </div>
        <nav className="flex items-center gap-1 pt-1">
          {editing ? (
            <NavAction
              target={{ view: "calendario" }}
              label="Chiudi"
              className="rounded-full p-2 text-muted-foreground hover:text-foreground md:p-3"
            >
              <X className="h-5 w-5 md:h-7 md:w-7" />
            </NavAction>
          ) : (
            <NavAction
              target={{ view: "calendario" }}
              label="Calendario"
              className="rounded-full p-2 text-muted-foreground hover:text-foreground md:p-3"
            >
              <CalendarDays className="h-5 w-5 md:h-7 md:w-7" />
            </NavAction>
          )}
          <NavAction
            target={{ view: "grafici" }}
            label="Grafici"
            className="rounded-full p-2 text-muted-foreground hover:text-foreground md:p-3"
          >
            <BarChart3 className="h-5 w-5 md:h-7 md:w-7" />
          </NavAction>
          <button
            type="button"
            aria-label="Impostazioni"
            onClick={() => setSettingsOpen(true)}
            className="rounded-full p-2 text-muted-foreground hover:text-foreground md:p-3"
          >
            <Settings className="h-5 w-5 md:h-7 md:w-7" />
          </button>
        </nav>
      </header>

      <div className="pt-4">
        <MoodModule
          readOnly={readOnly}
          moods={dayData.moods}
          moodNote={dayData.moodNote}
          onAdd={(level) => mood.mutate(level)}
          onRemove={(id) => moodDelete.mutate(id)}
          onNote={(value) => moodNote.mutate(value)}
        />
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={[restrictToVerticalAxis]}
        onDragEnd={handleDragEnd}
      >
        <SortableContext
          items={ordered.map((activity) => activity.id)}
          strategy={verticalListSortingStrategy}
        >
          <ul className={`pt-4 md:space-y-3 ${compact ? "space-y-1" : "space-y-2"}`}>
            {ordered.map((activity) => (
              <ActivityRow
                key={activity.id}
                activity={activity}
                compact={compact}
                readOnly={readOnly}
                sortable={sort.mode === "manual"}

                entry={dayData.entries.find((entry) => entry.activity_id === activity.id)}
                onToggle={(done) => toggle.mutate({ activityId: activity.id, done })}
                onNote={(value) => note.mutate({ activityId: activity.id, value })}
                onEdit={() => {
                  setEditingActivity(activity);
                  setEditorOpen(true);
                }}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>

      {activities.length === 0 ? (
        <p className="pt-6 text-center text-sm text-muted-foreground">
          Nessuna attività. Aggiungi la prima con il pulsante +.
        </p>
      ) : null}

      {readOnly && !showPokedex ? null : (
        <div className="mt-4 flex gap-2">
          {readOnly ? null : (
            <button
              type="button"
              onClick={() => {
                setEditingActivity(null);
                setEditorOpen(true);
              }}
              className="flex min-w-0 flex-[3] items-center justify-center gap-2 rounded-xl border border-dashed border-border py-3 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-foreground md:py-6 md:text-xl"
            >
              <Plus className="h-4 w-4 shrink-0 md:h-6 md:w-6" />{" "}
              <span className="truncate">Nuova attività</span>
            </button>
          )}
          {showPokedex ? (
            <button
              type="button"
              aria-label="Apri Collezione Pokémon"
              onClick={(event) => {
                const icon = event.currentTarget.querySelector<HTMLElement>("[data-lit]");
                if (icon) beginPokedexFlight(icon);
                void navigate({ to: "/collezione" }).catch(() => cancelPokedexFlight());
              }}
              className="relative flex min-w-0 flex-1 items-center justify-center border-none py-0 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <PokedexIcon mode={pokedexMode} className="absolute inset-y-0 aspect-square h-full" />
            </button>
          ) : null}
        </div>
      )}

      {readOnly ? null : (
        <ActivityEditor
          open={editorOpen}
          activity={editingActivity}
          onOpenChange={setEditorOpen}
          onSave={(draft) => saveActivity.mutate(draft)}
          onDelete={() => removeActivity.mutate()}
        />
      )}
      <Suspense fallback={null}>
        {settingsMounted ? (
          <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} readOnly={readOnly} />
        ) : null}
        {diagMounted ? <DiagnosticsPanel open={diagOpen} onOpenChange={setDiagOpen} /> : null}
      </Suspense>
    </main>
  );
}
