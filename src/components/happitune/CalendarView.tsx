import { useEffect, useMemo, useRef, useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { BarChart3, Circle, Eye, EyeOff, Settings, Star, X } from "lucide-react";
import { activitiesQuery, historyQuery } from "@/lib/happitune/data";
import {
  formatCalendarDateParts,
  moodAverage,
  moodEmoji,
  todayKey,
  yearOf,
} from "@/lib/happitune/mood";
import { MoodBattery } from "./MoodBattery";
import { SettingsDialog } from "./SettingsDialog";
import { NavAction, useSession } from "@/lib/happitune/session";

type MarkMode = "dots" | "emoji";

export function CalendarView() {
  const { readOnly } = useSession();
  const { data: activities } = useSuspenseQuery(activitiesQuery());
  const { data: history } = useSuspenseQuery(historyQuery());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const today = todayKey();
  const listRef = useRef<HTMLUListElement>(null);
  const [visibleYear, setVisibleYear] = useState<string>(String(yearOf(today)));

  // Visualizzazione dei segni: emoji (predefinito) o pallini, con modalità lampeggio.
  const [markMode, setMarkMode] = useState<MarkMode>("emoji");
  const [hideEmpty, setHideEmpty] = useState(false);
  const [blinking, setBlinking] = useState(false);
  const [blinkOn, setBlinkOn] = useState(false);
  const longPress = useRef<number | undefined>(undefined);
  const longFired = useRef(false);

  useEffect(() => {
    if (!blinking) return;
    const id = window.setInterval(() => setBlinkOn((value) => !value), 500);
    return () => window.clearInterval(id);
  }, [blinking]);

  // Uscendo dalla schermata si torna sempre ai pallini.
  useEffect(
    () => () => {
      window.clearTimeout(longPress.current);
    },
    [],
  );

  function startPress() {
    longFired.current = false;
    window.clearTimeout(longPress.current);
    longPress.current = window.setTimeout(() => {
      longFired.current = true;
      setBlinking(true);
      setBlinkOn(false);
    }, 1000);
  }

  function endPress() {
    window.clearTimeout(longPress.current);
    if (longFired.current) return;
    if (blinking) {
      setBlinking(false);
      setMarkMode("emoji");
      return;
    }

    setMarkMode((mode) => (mode === "dots" ? "emoji" : "dots"));
  }

  const showEmoji = blinking ? blinkOn : markMode === "emoji";

  const colorOf = useMemo(
    () => new Map(activities.map((activity) => [activity.id, activity.color])),
    [activities],
  );
  const emojiOf = useMemo(
    () => new Map(activities.map((activity) => [activity.id, activity.emoji])),
    [activities],
  );

  const slots = useMemo(
    () => [...activities].sort((a, b) => a.position - b.position),
    [activities],
  );
  // Larghezza disponibile per la fascia dei segni: le emoji si adattano allo spazio reale.
  const [listWidth, setListWidth] = useState(0);
  useEffect(() => {
    const node = listRef.current;
    if (!node) return;
    const update = () => setListWidth(node.clientWidth);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const dotSize = useMemo(() => {
    const count = Math.max(slots.length, 1);
    const byCount = slots.length > 10 ? 14 : slots.length > 7 ? 16 : 18;
    if (listWidth === 0) return byCount;
    // 56 data + 56 batteria + 24 emoji umore + gap ≈ 150px riservati.
    const available = Math.max(listWidth - 150, 40);
    return Math.max(10, Math.min(byCount, Math.floor(available / count) - 2));
  }, [slots.length, listWidth]);

  // Giorni completi: si generano anche quelli mancanti tra oggi e il più vecchio registrato.
  const days = useMemo(() => {
    const byDay = new Map(history.map((entry) => [entry.day, entry]));
    const oldest = history.reduce<string | null>(
      (min, entry) => (min === null || entry.day < min ? entry.day : min),
      null,
    );
    const rows: typeof history = [];
    const cursor = new Date(`${today}T00:00:00`);
    const limit = new Date(`${oldest ?? today}T00:00:00`);
    while (cursor >= limit) {
      const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}-${String(
        cursor.getDate(),
      ).padStart(2, "0")}`;
      rows.push(byDay.get(key) ?? { day: key, activityIds: [], moodLevels: [], hasData: false });
      cursor.setDate(cursor.getDate() - 1);
    }
    // Eventuali giorni futuri già registrati restano in cima.
    const extra = history.filter((entry) => entry.day > today).sort((a, b) => (a.day < b.day ? 1 : -1));
    return [...extra, ...rows];
  }, [history, today]);

  const visibleDays = useMemo(
    () => (hideEmpty ? days.filter((entry) => entry.hasData || entry.day === today) : days),
    [days, hideEmpty, today],
  );

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    function onScroll() {
      const rows = listRef.current?.querySelectorAll<HTMLElement>("[data-year]");
      if (!rows) return;
      const years = new Set<number>();
      for (const row of rows) {
        const rect = row.getBoundingClientRect();
        if (rect.bottom > 0 && rect.top < window.innerHeight - 70) {
          years.add(Number(row.dataset["year"]));
        }
      }
      if (years.size === 0) return;
      const sorted = [...years].sort((a, b) => a - b);
      setVisibleYear(
        sorted.length > 1 ? `${sorted[0]}/${sorted[sorted.length - 1]}` : String(sorted[0]),
      );
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, [days]);

  const iconClass = "rounded-full p-2 text-muted-foreground hover:text-foreground md:p-3";

  return (
    <main className="mx-auto w-full max-w-xl px-4 md:max-w-4xl md:px-6 pb-16 pt-5">
      <header className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-1">
            <h1 className="text-2xl font-semibold tracking-tight md:text-4xl">Calendario</h1>
            <button
              type="button"
              aria-label="Cambia visualizzazione dei segni"
              aria-pressed={showEmoji}
              onPointerDown={startPress}
              onPointerUp={endPress}
              onPointerLeave={() => window.clearTimeout(longPress.current)}
              onContextMenu={(event) => event.preventDefault()}
              className={`rounded-full p-1.5 transition-colors md:p-2 ${
                blinking || showEmoji ? "text-foreground" : "text-muted-foreground"
              }`}
            >
              {showEmoji ? (
                <Star className="h-5 w-5 md:h-6 md:w-6" />
              ) : (
                <Circle className="h-5 w-5 fill-current md:h-6 md:w-6" />
              )}
            </button>
            <button
              type="button"
              aria-label={hideEmpty ? "Mostra i giorni vuoti" : "Nascondi i giorni vuoti"}
              aria-pressed={hideEmpty}
              onClick={() => setHideEmpty((value) => !value)}
              className={`rounded-full p-1.5 transition-colors md:p-2 ${
                hideEmpty ? "text-foreground" : "text-muted-foreground"
              }`}
            >
              {hideEmpty ? (
                <EyeOff className="h-5 w-5 md:h-6 md:w-6" />
              ) : (
                <Eye className="h-5 w-5 md:h-6 md:w-6" />
              )}
            </button>
          </div>
          <p className="pt-0.5 text-xs uppercase tracking-wide text-muted-foreground">
            {visibleYear}
          </p>
        </div>
        <nav className="flex items-center gap-1 pt-1">
          <NavAction target={{ view: "grafici" }} label="Grafici" className={iconClass}>
            <BarChart3 className="h-5 w-5 md:h-7 md:w-7" />
          </NavAction>
          <NavAction target={{ view: "oggi" }} label="Torna alla home" className={iconClass}>
            <X className="h-5 w-5 md:h-7 md:w-7" />
          </NavAction>
          <button
            type="button"
            aria-label="Impostazioni"
            onClick={() => setSettingsOpen(true)}
            className={iconClass}
          >
            <Settings className="h-5 w-5 md:h-7 md:w-7" />
          </button>
        </nav>
      </header>

      <ul ref={listRef} className="space-y-2 pt-4">
        {visibleDays.map((entry) => {
          const average = moodAverage(entry.moodLevels);
          const isToday = entry.day === today;
          const parts = formatCalendarDateParts(entry.day);
          const doneIds = new Set(entry.activityIds);
          const rowClass = `flex items-center gap-2 overflow-hidden rounded-xl border bg-card px-3 py-2 transition-colors hover:border-primary ${
            isToday ? "border-primary" : "border-border"
          }`;
          const body = (
            <>
              <span
                className={`w-14 shrink-0 text-[11px] leading-tight ${
                  isToday ? "font-semibold italic text-foreground" : "italic text-muted-foreground"
                }`}
              >
                <span className="block">{parts.top}</span>
                <span className="block">{parts.bottom}</span>
              </span>
              <span
                className="grid min-w-0 flex-1 items-center overflow-hidden"
                style={{
                  gridTemplateColumns: `repeat(${Math.max(slots.length, 1)}, max-content)`,
                  justifyContent: "space-between",
                }}
              >
                {slots.map((activity) => (
                  <span key={activity.id} className="flex min-w-0 items-center justify-center">
                    {showEmoji ? (
                      <span
                        className="leading-none"
                        style={{
                          fontSize: dotSize + 2,
                          opacity: doneIds.has(activity.id) ? 1 : 0,
                        }}
                      >
                        {emojiOf.get(activity.id) ?? "⭐"}
                      </span>
                    ) : (
                      <span
                        className="rounded-full"
                        style={{
                          width: dotSize,
                          height: dotSize,
                          backgroundColor: doneIds.has(activity.id)
                            ? (colorOf.get(activity.id) ?? "#ffffff")
                            : "transparent",
                        }}
                      />
                    )}
                  </span>
                ))}
              </span>
              <span className="w-14 shrink-0">
                <MoodBattery level={average} size="sm" fillMode="mono" />
              </span>
              <span className="w-6 shrink-0 text-center text-lg leading-none">
                {average ? moodEmoji(average) : "·"}
              </span>
            </>
          );

          return (
            <li key={entry.day} data-year={yearOf(entry.day)}>
              {readOnly ? (
                <NavAction
                  target={{ view: "giorno", day: entry.day }}
                  label={entry.day}
                  className={`${rowClass} w-full text-left`}
                >
                  {body}
                </NavAction>
              ) : (
                <Link to="/giorno/$day" params={{ day: entry.day }} className={rowClass}>
                  {body}
                </Link>
              )}
            </li>
          );
        })}
      </ul>

      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} readOnly={readOnly} />
    </main>
  );
}
