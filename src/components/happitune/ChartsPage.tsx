import { useMemo, useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  formatCalendarDateWithYear,
  formatLongDate,
  formatShortDate,
  formatYearRange,
  moodAverage,
  moodColor,
  moodEmoji,
  scaleColor,
  todayKey,
} from "@/lib/happitune/mood";
import { allDataQuery, type Activity } from "@/lib/happitune/data";
import { buildDayIndex, getRangeData, getYearData, type Row } from "@/lib/happitune/charts";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Switch } from "@/components/ui/switch";


export function ChartsPage() {
  const { data: allData } = useSuspenseQuery(allDataQuery());
  const [mode, setMode] = useState<"week" | "month" | "year">("week");
  const [weekOffset, setWeekOffset] = useState(0);
  const [monthOffset, setMonthOffset] = useState(0);
  const [yearOffset, setYearOffset] = useState(0);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [showMood, setShowMood] = useState(true);

  const activities = useMemo(
    () => [...allData.activities].sort((a, b) => a.position - b.position),
    [allData.activities],
  );

  // Indici per giorno costruiti una sola volta: evita di riscansionare tutto lo storico
  // a ogni cambio di periodo o filtro della legenda.
  const index = useMemo(() => {
    return buildDayIndex(allData.dayActivities, allData.moodEntries);
  }, [allData.dayActivities, allData.moodEntries]);

  const today = todayKey();
  const visibleCount = useMemo(
    () => activities.filter((a) => !hidden.has(a.id)).length,
    [activities, hidden],
  );
  const visible = useMemo(() => {
    if (mode === "week") {
      const start = new Date();
      start.setDate(start.getDate() - 6 + weekOffset * 7);
      return getRangeData(start, 7, activities, index, hidden);
    }
    if (mode === "month") {
      const start = new Date();
      start.setDate(start.getDate() - 29 + monthOffset * 30);
      return getRangeData(start, 30, activities, index, hidden);
    }
    return getYearData(yearOffset, activities, index, hidden);
  }, [mode, weekOffset, monthOffset, yearOffset, activities, index, hidden]);

  const toggleActivity = (id: string) => {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allVisible = hidden.size === 0 && showMood;
  const toggleAll = (next: boolean) => {
    setHidden(next ? new Set() : new Set(activities.map((a) => a.id)));
    setShowMood(next);
  };

  function shiftPeriod(delta: number) {
    if (mode === "week") setWeekOffset((o) => o + delta);
    else if (mode === "month") setMonthOffset((o) => o + delta);
    else setYearOffset((o) => o + delta);
  }

  const donePercent = visible.totalSlots > 0 ? (visible.doneCount / visible.totalSlots) * 100 : 0;
  const topMax = Math.max(1, visibleCount);
  const moodOnly = showMood && visibleCount === 0;
  const sharedMood = showMood && !moodOnly;
  const activityTicks =
    mode === "year" || topMax > 10 ? undefined : Array.from({ length: topMax + 1 }, (_, i) => i);
  const leftTicks = moodOnly
    ? [0, 25, 50, 75, 100]
    : sharedMood && activityTicks
      ? [-topMax, -topMax / 2, ...activityTicks]
      : activityTicks;
  const counts = visible.rows.map((r) => r.count ?? 0);
  const minCount = counts.length ? Math.min(...counts) : 0;
  const maxCount = counts.length ? Math.max(...counts) : 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex rounded-lg border border-border p-1">
          <button
            type="button"
            onClick={() => setMode("week")}
            className={`rounded-md px-3 py-1 text-sm md:px-5 md:py-2 md:text-lg ${
              mode === "week" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
            }`}
          >
            Settimana
          </button>
          <button
            type="button"
            onClick={() => setMode("month")}
            className={`rounded-md px-3 py-1 text-sm md:px-5 md:py-2 md:text-lg ${
              mode === "month" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
            }`}
          >
            Mese
          </button>
          <button
            type="button"
            onClick={() => setMode("year")}
            className={`rounded-md px-3 py-1 text-sm md:px-5 md:py-2 md:text-lg ${
              mode === "year" ? "bg-primary text-primary-foreground" : "text-muted-foreground"
            }`}
          >
            Anno
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => shiftPeriod(-1)}
            className="rounded-full p-1 text-muted-foreground hover:text-foreground"
          >
            <ChevronLeft className="h-5 w-5 md:h-7 md:w-7" />
          </button>
          <span className="min-w-[5.5rem] text-center text-sm font-medium md:text-lg">
            {mode === "week" ? visible.label : visible.label}
          </span>
          <button
            type="button"
            onClick={() => shiftPeriod(1)}
            className="rounded-full p-1 text-muted-foreground hover:text-foreground"
          >
            <ChevronRight className="h-5 w-5 md:h-7 md:w-7" />
          </button>
        </div>
      </div>

      <div className="h-72 rounded-xl border border-border bg-card p-3 sm:h-80">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={visible.rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="var(--color-border)" vertical={false} strokeDasharray="3 3" />
            <XAxis
              dataKey="label"
              tick={{ fill: "var(--color-muted-foreground)", fontSize: mode === "week" ? 12 : 9 }}
              axisLine={{ stroke: "var(--color-border)" }}
              tickLine={false}
              interval={mode === "month" ? 2 : mode === "year" ? 5 : 0}
              minTickGap={4}
            />

            <XAxis xAxisId="mood" dataKey="label" hide />
            {/* Un solo asse a sinistra: interi per le attività sopra lo zero, percentuali
                dell'umore sotto lo zero (o 0–100% quando l'umore è da solo). */}
            <YAxis
              yAxisId="left"
              tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={40}
              allowDecimals={mode === "year"}
              domain={moodOnly ? [0, 100] : [sharedMood ? -topMax : 0, topMax]}
              {...(leftTicks ? { ticks: leftTicks } : {})}
              tickFormatter={(value: number) =>
                moodOnly
                  ? `${value}%`
                  : value < 0
                    ? `${Math.round((Math.abs(value) / topMax) * 100)}%`
                    : `${value}`
              }
            />
            {mode === "year" ? (
              <Tooltip content={<YearTooltip visibleCount={visibleCount} />} />
            ) : (
              <Tooltip content={<WeekTooltip activities={activities} hidden={hidden} />} />
            )}
            {mode !== "year"
              ? activities
                  .filter((a) => !hidden.has(a.id))
                  .map((activity) => (
                    <Bar
                      key={activity.id}
                      dataKey={activity.id}
                      name={activity.name}
                      stackId="activities"
                      yAxisId="left"
                      fill={activity.color}
                      radius={[0, 0, 0, 0]}
                      maxBarSize={mode === "month" ? 12 : 40}
                    />
                  ))
              : [
                  <Bar
                    key="biweekly"
                    dataKey="count"
                    name="Attività (media giornaliera)"
                    yAxisId="left"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={20}
                  >
                    {counts.map((c, i) => (
                      <Cell key={i} fill={activityGradient(c, minCount, maxCount)} />
                    ))}
                  </Bar>,
                ]}
            {showMood ? (
              <Bar
                dataKey={(row: Row) =>
                  row.mood === null ? null : moodOnly ? row.mood : (-row.mood / 100) * topMax
                }
                name="Umore"
                yAxisId="left"
                xAxisId="mood"
                isAnimationActive={false}
                radius={moodOnly ? [4, 4, 0, 0] : [0, 0, 4, 4]}
                maxBarSize={mode === "year" ? 20 : mode === "month" ? 12 : 40}
              >
                {visible.rows.map((row, i) => (
                  <Cell key={i} fill={row.mood !== null ? moodColor(row.mood) : "transparent"} />
                ))}
              </Bar>
            ) : null}
            <ReferenceLine y={0} yAxisId="left" stroke="#ffffff" strokeWidth={2} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3 py-2 text-sm md:px-5 md:py-3 md:text-base">
        <div className="min-w-0">
          <p className="text-foreground">
            Attività svolte {visible.doneCount}/{visible.totalSlots}{" "}
            <span style={{ color: scaleColor(donePercent / 100) }}>{Math.round(donePercent)}%</span>
          </p>
          <p className="text-foreground">
            Umore medio{" "}
            {mode === "week" ? "della settimana" : mode === "month" ? "del mese" : "dell'anno"}:{" "}
            {visible.moodAvg !== null ? (
              <span style={{ color: moodColor(visible.moodAvg) }}>
                {visible.moodAvg}% {moodEmoji(visible.moodAvg)}
              </span>
            ) : (
              "—"
            )}
          </p>
        </div>
        <label className="flex shrink-0 items-center gap-2 text-muted-foreground">
          <span>Mostra tutto</span>
          <Switch checked={allVisible} onCheckedChange={toggleAll} />
        </label>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setShowMood((v) => !v)}
          className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors md:px-4 md:py-2 md:text-base ${
            showMood ? "border-border text-foreground" : "border-border text-muted-foreground opacity-50"
          }`}
        >
          <span className="h-2.5 w-2.5 rounded-full bg-foreground" />
          <span>Umore</span>
        </button>
        {activities.map((activity) => (
          <button
            key={activity.id}
            type="button"
            onClick={() => toggleActivity(activity.id)}
            className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors md:px-4 md:py-2 md:text-base ${
              hidden.has(activity.id)
                ? "border-border text-muted-foreground opacity-50"
                : "border-border text-foreground"
            }`}
          >
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: activity.color }} />
            <span>{activity.name}</span>
          </button>
        ))}
        {activities.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nessuna attività da visualizzare.</p>
        ) : null}
      </div>
    </div>
  );
}

function WeekTooltip({
  active,
  payload,
  activities,
  hidden,
}: {
  active?: boolean;
  payload?: { payload: Row }[];
  activities: Activity[];
  hidden: Set<string>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]!.payload;
  return (
    <div className="rounded-xl border border-border bg-card p-3 text-xs">
      <p className="font-medium text-foreground">{row.day ? formatLongDate(row.day) : ""}</p>
      <ul className="pt-1">
        {activities
          .filter((a) => !hidden.has(a.id))
          .map((activity) => (
            <li key={activity.id} className="flex items-center gap-2 text-foreground">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: activity.color }} />
              <span>{activity.name}</span>
              <span>{row[activity.id] === 1 ? "✓" : "✕"}</span>
            </li>
          ))}
      </ul>
      <p className="pt-1 text-foreground">
        Umore medio:{" "}
        {row.mood !== null ? (
          <span style={{ color: moodColor(row.mood) }}>
            {row.mood}% {moodEmoji(row.mood)}
          </span>
        ) : (
          "—"
        )}
      </p>
    </div>
  );
}

function YearTooltip({
  active,
  payload,
  visibleCount,
}: {
  active?: boolean;
  payload?: { payload: Row }[];
  visibleCount?: number;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]!.payload;
  const max = Math.max(1, visibleCount ?? 1);
  return (
    <div className="rounded-xl border border-border bg-card p-3 text-xs">
      <p className="font-medium text-foreground">
        {row.rangeStart ? formatCalendarDateWithYear(row.rangeStart) : ""} –{" "}
        {row.rangeEnd ? formatCalendarDateWithYear(row.rangeEnd) : ""}
      </p>
      <p className="pt-1 text-foreground">
        Attività:{" "}
        {typeof row.count === "number" ? (
          <span style={{ color: scaleColor(row.count / max) }}>{row.count.toFixed(1)}</span>
        ) : (
          "—"
        )}{" "}
        al giorno
      </p>
      <p className="text-foreground">
        Umore medio:{" "}
        {row.mood !== null ? (
          <span style={{ color: moodColor(row.mood) }}>
            {row.mood}% {moodEmoji(row.mood)}
          </span>
        ) : (
          "—"
        )}
      </p>
      <p className="pt-1 text-muted-foreground">Medie settimanali (7 giorni)</p>
    </div>
  );
}


/** Sfumatura delle barre annuali: azzurro (minimo) → blu → viola → rosa (massimo). */
const ACTIVITY_STOPS = ["#38bdf8", "#2563eb", "#a855f7", "#ec4899"];
function activityGradient(value: number, min: number, max: number): string {
  const t = max > min ? (value - min) / (max - min) : 0;
  const pos = t * (ACTIVITY_STOPS.length - 1);
  const i = Math.min(ACTIVITY_STOPS.length - 2, Math.floor(pos));
  const f = pos - i;
  const a = parseInt((ACTIVITY_STOPS[i] ?? "#000000").slice(1), 16);
  const b = parseInt((ACTIVITY_STOPS[i + 1] ?? "#000000").slice(1), 16);
  const mix = (sh: number) => Math.round(((a >> sh) & 255) * (1 - f) + ((b >> sh) & 255) * f);
  return `rgb(${mix(16)}, ${mix(8)}, ${mix(0)})`;
}
