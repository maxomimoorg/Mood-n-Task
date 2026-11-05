import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { buildCalendarDays, yearLabel } from "@/lib/happitune/calendar";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { BarChart3, Circle, Eye, EyeOff, Settings, Star, X } from "lucide-react";
import { activitiesQuery, historyQuery } from "@/lib/happitune/data";
import {
  formatCalendarDateParts,
  moodAverage,
  todayKey,
  yearOf,
} from "@/lib/happitune/mood";
import { MoodBadge, MoodBattery } from "./MoodBattery";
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
    return byCount;
  }, [slots.length]);
  // Larghezza di una colonna della griglia: 48 data + 32 margini + 48 batteria + 28 emoji + gap + padding ≈ 190px.
  const cellWidth = listWidth === 0 ? Infinity : Math.max(listWidth - 190, 40) / Math.max(slots.length, 1);

  // Giorni completi: si generano anche quelli mancanti tra oggi e il più vecchio registrato.
  const days = useMemo(() => buildCalendarDays(history, today), [history, today]);

  const visibleDays = useMemo(
    () => (hideEmpty ? days.filter((entry) => entry.hasData || entry.day === today) : days),
    [days, hideEmpty, today],
  );

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  // Lista virtualizzata: nel DOM restano solo le righe visibili (più un margine).
  const [listOffset, setListOffset] = useState(0);
  useLayoutEffect(() => {
    setListOffset(listRef.current?.offsetTop ?? 0);
  }, []);
  const virtualizer = useWindowVirtualizer({
    count: visibleDays.length,
    estimateSize: () => 56,
    overscan: 8,
    scrollMargin: listOffset,
    getItemKey: (index) => visibleDays[index]!.day,
  });
  const virtualItems = virtualizer.getVirtualItems();

  // Anno visibile calcolato dalle posizioni note al virtualizzatore: nessuna misura del DOM.
  const scrollTop = virtualizer.scrollOffset ?? 0;
  const viewportHeight = typeof window === "undefined" ? 0 : window.innerHeight - 70;
  const visibleYear =
    yearLabel(
      virtualItems
        .filter((item) => item.end > scrollTop && item.start < scrollTop + viewportHeight)
        .map((item) => yearOf(visibleDays[item.index]!.day)),
    ) ?? String(yearOf(today));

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

      <ul
        ref={listRef}
        className="relative mt-4"
        style={{ height: virtualizer.getTotalSize() }}
      >
        {virtualItems.map((item) => {
          const entry = visibleDays[item.index]!;
          const average = moodAverage(entry.moodLevels);
          const isToday = entry.day === today;
          const parts = formatCalendarDateParts(entry.day);
          const doneIds = new Set(entry.activityIds);
          // Riduzione di un punto solo se le attività svolte oggi rischiano di sbordare.
          const crowded = doneIds.size > 1 && (dotSize + 2) * 1.3 > cellWidth;
          const rowSize = crowded ? dotSize - 1 : dotSize;
          const rowClass = `flex items-center gap-2 rounded-xl border bg-card px-3 py-2 transition-colors hover:border-primary ${
            isToday ? "border-primary" : "border-border"
          }`;
          const body = (
            <>
              <span
                className={`w-12 shrink-0 text-[11px] leading-tight ${
                  isToday ? "font-semibold italic text-foreground" : "italic text-muted-foreground"
                }`}
              >
                <span className="block">{parts.top}</span>
                <span className="block">{parts.bottom.slice(0, 3)}</span>
              </span>
              <span
                className="grid min-w-0 flex-1 items-center mx-1 sm:mx-1.5"
                style={{
                  gridTemplateColumns: `repeat(${Math.max(slots.length, 1)}, minmax(0, 1fr))`,
                }}
              >
                {slots.map((activity) => (
                  <span key={activity.id} className="flex min-w-0 items-center justify-center">
                    {showEmoji ? (
                      <span
                        style={{
                          fontSize: rowSize + 2,
                          lineHeight: 1.3,
                          opacity: doneIds.has(activity.id) ? 1 : 0,
                        }}
                      >
                        {emojiOf.get(activity.id) ?? "⭐"}
                      </span>
                    ) : (
                      <span
                        className="rounded-full"
                        style={{
                          width: rowSize,
                          height: rowSize,
                          backgroundColor: doneIds.has(activity.id)
                            ? (colorOf.get(activity.id) ?? "#ffffff")
                            : "transparent",
                        }}
                      />
                    )}
                  </span>
                ))}
              </span>
              <span className="w-12 shrink-0">
                <MoodBattery level={average} size="sm" />
              </span>
              <MoodBadge level={average} size="sm" />
            </>
          );

          return (
            <li
              key={item.key}
              data-index={item.index}
              ref={virtualizer.measureElement}
              className="absolute left-0 top-0 w-full pb-2"
              style={{ transform: `translateY(${item.start - virtualizer.options.scrollMargin}px)` }}
            >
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
