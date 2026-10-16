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
    const doneByDay = new Map<string, string[]>();
    for (const row of allData.dayActivities) {
      if (!row.done) continue;
      const list = doneByDay.get(row.day);
      if (list) list.push(row.activity_id);
      else doneByDay.set(row.day, [row.activity_id]);
    }
    const moodsByDay = new Map<string, number[]>();
    for (const row of allData.moodEntries) {
      const list = moodsByDay.get(row.day);
      if (list) list.push(row.level);
      else moodsByDay.set(row.day, [row.level]);
    }
    return { doneByDay, moodsByDay };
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
          <BarChart data={visible.rows} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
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
            <YAxis
              yAxisId="left"
              tick={{ fill: "var(--color-muted-foreground)", fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              allowDecimals={mode === "year"}
              domain={[showMood ? -7 : 0, topMax]}
              tickFormatter={(value: number) => `${Math.abs(value)}`}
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
                    fill="#8e1a5e"
                    yAxisId="left"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={20}
                  />,
                ]}
            {showMood ? (
              <Bar
                dataKey="moodBar"
                name="Umore"
                yAxisId="left"
                xAxisId="mood"
                isAnimationActive={false}
                radius={[0, 0, 4, 4]}
                maxBarSize={mode === "year" ? 20 : mode === "month" ? 12 : 40}
              >
                {visible.rows.map((row, i) => (
                  <Cell key={i} fill={row.mood ? moodColor(row.mood) : "transparent"} />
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
            {visible.moodAvg ? (
              <span style={{ color: scaleColor((visible.moodAvg - 1) / 6) }}>
                {visible.moodAvg}/7 {moodEmoji(visible.moodAvg)}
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

type Row = {
  label: string;
  day?: string;
  mood: number | null;
  moodBar: number | null;
  count?: number;
  rangeStart?: string;
  rangeEnd?: string;
  [key: string]: number | string | null | undefined;
};

type View = {
  label: string;
  rows: Row[];
  doneCount: number;
  totalSlots: number;
  moodAvg: number | null;
};

type DayIndex = {
  doneByDay: Map<string, string[]>;
  moodsByDay: Map<string, number[]>;
};

function getRangeData(
  start: Date,
  length: number,
  activities: Activity[],
  index: DayIndex,
  hidden: Set<string>,
): View {
  const days: Row[] = [];
  const { doneByDay, moodsByDay } = index;
  const visibleActivities = activities.filter((a) => !hidden.has(a.id));
  let doneCount = 0;
  const allMoods: number[] = [];

  for (let i = 0; i < length; i++) {
    const date = new Date(start);
    date.setDate(date.getDate() + i);
    const key = dayKey(date);
    const doneIds = new Set(doneByDay.get(key) ?? []);
    allMoods.push(...(moodsByDay.get(key) ?? []));
    const row: Row = {
      label: formatShortDate(key),
      day: key,
      mood: moodAverage(moodsByDay.get(key) ?? []),
      moodBar: null,
    };
    row.moodBar = row.mood === null ? null : -row.mood;
    for (const activity of activities) {
      const done = doneIds.has(activity.id);
      if (done && !hidden.has(activity.id)) doneCount++;
      row[activity.id] = hidden.has(activity.id) ? null : done ? 1 : 0;
    }
    days.push(row);
  }

  const end = new Date(start);
  end.setDate(end.getDate() + length - 1);
  return {
    label: `${formatShortDate(dayKey(start))} – ${formatShortDate(dayKey(end))}`,
    rows: days,
    doneCount,
    totalSlots: visibleActivities.length * length,
    moodAvg: moodAverage(allMoods),
  };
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
        {row.mood ? (
          <span style={{ color: scaleColor((row.mood - 1) / 6) }}>
            {row.mood}/7 {moodEmoji(row.mood)}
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
        {row.mood ? (
          <span style={{ color: scaleColor((row.mood - 1) / 6) }}>
            {row.mood}/7 {moodEmoji(row.mood)}
          </span>
        ) : (
          "—"
        )}
      </p>
      <p className="pt-1 text-muted-foreground">Medie settimanali (7 giorni)</p>
    </div>
  );
}

/** 52 periodi da 7 giorni: l'ultimo termina ieri ed è fissato a destra. */
function getYearData(
  offset: number,
  activities: Activity[],
  index: DayIndex,
  hidden: Set<string>,
): View {
  const visibleActivityIds = new Set(activities.filter((a) => !hidden.has(a.id)).map((a) => a.id));
  const { doneByDay, moodsByDay } = index;

  // Fine dell'ultimo periodo: il giorno precedente a quello corrente (spostato dagli offset).
  const lastEnd = new Date();
  lastEnd.setDate(lastEnd.getDate() - 1 + offset * 52 * 7);

  const buckets: Row[] = [];
  let totalDone = 0;
  const allMoods: number[] = [];
  for (let index = 51; index >= 0; index--) {
    const bucketEnd = new Date(lastEnd);
    bucketEnd.setDate(bucketEnd.getDate() - index * 7);
    const bucketStart = new Date(bucketEnd);
    bucketStart.setDate(bucketStart.getDate() - 6);

    let doneCount = 0;
    const moodLevels: number[] = [];
    const cursor = new Date(bucketStart);
    while (cursor <= bucketEnd) {
      const key = dayKey(cursor);
      for (const id of doneByDay.get(key) ?? []) {
        if (visibleActivityIds.has(id)) doneCount++;
      }
      const moods = moodsByDay.get(key);
      if (moods) moodLevels.push(...moods);
      cursor.setDate(cursor.getDate() + 1);
    }

    const bucketMood = moodAverage(moodLevels);
    buckets.push({
      label: formatShortDate(dayKey(bucketStart)),
      mood: bucketMood,
      moodBar: bucketMood === null ? null : -bucketMood,
      count: doneCount / 7,
      rangeStart: dayKey(bucketStart),
      rangeEnd: dayKey(bucketEnd),
    });
    totalDone += doneCount;
    allMoods.push(...moodLevels);
  }

  const first = buckets[0]!;
  const last = buckets[buckets.length - 1]!;
  return {
    label: formatYearRange(first.rangeStart!, last.rangeEnd!),
    rows: buckets,
    doneCount: totalDone,
    totalSlots: visibleActivityIds.size * 52 * 7,
    moodAvg: moodAverage(allMoods),
  };
}

function dayKey(date: Date): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}
