import {
  dailyCounts,
  dailyRevenue,
  entriesBetween,
  hourlyCounts,
  mergeAverage,
  revenueBetween,
  shiftDate,
  stayBetween,
  type LiveDelta,
} from "@/db/reports/live";
import { getDailyRevenue, type DashboardRange, type DashboardRangeId, type FinancialDelta } from "@/db/reports/reports";

/** The day the Dashboard fixtures are drawn for; the page moves them forward so this day is the real "today". */
export const FIXTURE_TODAY = "2026-11-16";

const LENGTH: Record<DashboardRangeId, number> = { today: 1, yesterday: 1, "7d": 7, "30d": 30 };

/** The days a range covers, oldest first, for the real `today`. */
function daysOf(id: DashboardRangeId, today: string): string[] {
  const last = id === "yesterday" ? shiftDate(today, -1) : today;
  return Array.from({ length: LENGTH[id] }, (_, i) => shiftDate(last, i - (LENGTH[id] - 1)));
}

/** The same number of days straight before the range (what "เทียบ…" compares with). */
const previousDays = (days: readonly string[]) => days.map((day) => shiftDate(day, -days.length));

type Kpi = { value: number; comparison: Required<FinancialDelta> };

const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** The value the stored percentage was measured against (value ÷ (1 + pct)); null when it cannot be recovered. */
function previousBase(kpi: Kpi): number | null {
  const factor = 1 + kpi.comparison.pct / 100;
  return factor > 0 ? kpi.value / factor : null;
}

function withComparison(kpi: Kpi, value: number, previous: number | null): Kpi {
  const { pct, text } = kpi.comparison;
  if (previous === null || previous <= 0) return { value, comparison: { pct, text } };
  const next = Math.round(((value - previous) / previous) * 1000) / 10;
  const suffix = text.replace(/^[+-]?\d+(\.\d+)?%\s*/, "");
  return { value, comparison: { pct: next, text: `${next > 0 ? "+" : ""}${next.toFixed(1)}% ${suffix}`.trim() } };
}

/** The base KPI with `live` added; the comparison is recomputed only when something live touches this range or the one before it. */
function addToKpi(kpi: Kpi, live: number, livePrevious: number): Kpi {
  if (live === 0 && livePrevious === 0) return kpi;
  const previous = previousBase(kpi);
  return withComparison(kpi, kpi.value + live, previous === null ? null : previous + livePrevious);
}

const pad = (values: readonly number[], length: number) => [...values, ...Array.from({ length: Math.max(0, length - values.length) }, () => 0)];
const addTo = (values: readonly number[], extra: readonly number[]) => pad(values, extra.length).map((v, i) => v + (extra[i] ?? 0));
const lastNonZero = (values: readonly number[]) => values.reduce((last, v, i) => (v !== 0 ? i : last), -1);

/**
 * The Dashboard range the fixture shows, plus what the live cars and payments add on the real `today`:
 * KPIs, the weighted average stay, the percentage against the compared period, and the in/out chart.
 * With nothing live the result is the fixture itself.
 */
export function applyRangeDelta(base: DashboardRange, id: DashboardRangeId, live: LiveDelta, today: string): DashboardRange {
  const days = daysOf(id, today);
  const before = previousDays(days);
  const [from, to] = [days[0], days.at(-1)!];
  const [prevFrom, prevTo] = [before[0], before.at(-1)!];

  const kpis = base.kpis;
  const entries = addToKpi(kpis.entries, entriesBetween(live, from, to), entriesBetween(live, prevFrom, prevTo));
  const revenue = addToKpi(kpis.revenue, revenueBetween(live, from, to), revenueBetween(live, prevFrom, prevTo));

  const stay = stayBetween(live, from, to);
  const stayBefore = stayBetween(live, prevFrom, prevTo);
  let avgStayMin = kpis.avgStayMin;
  if (stay.count > 0 || stayBefore.count > 0) {
    const previous = previousBase(kpis.avgStayMin);
    const previousCount = previousBase(kpis.entries) ?? 0;
    const value = mergeAverage(kpis.avgStayMin.value, kpis.entries.value, stay);
    avgStayMin = withComparison(kpis.avgStayMin, value, previous === null ? null : mergeAverage(previous, previousCount, stayBefore));
  }

  const { inOut } = base;
  let chart = inOut;
  if (inOut.unit === "hour") {
    const now = hourlyCounts(live, days[0]);
    const compareDay = hourlyCounts(live, before[0]);
    const length = Math.max(inOut.entries.length, lastNonZero(now.entries) + 1, lastNonZero(now.exits) + 1, lastNonZero(compareDay.entries) + 1);
    chart = {
      ...inOut,
      entries: addTo(pad(inOut.entries, length), now.entries.slice(0, length)),
      exits: addTo(pad(inOut.exits, length), now.exits.slice(0, length)),
      compare: { ...inOut.compare, values: addTo(pad(inOut.compare.values, length), compareDay.entries.slice(0, length)) },
    };
  } else {
    const now = dailyCounts(live, days);
    chart = {
      ...inOut,
      entries: addTo(inOut.entries, now.entries),
      exits: addTo(inOut.exits, now.exits),
      compare: { ...inOut.compare, values: addTo(inOut.compare.values, dailyCounts(live, before).entries) },
    };
  }

  return { kpis: { revenue, entries, avgStayMin }, inOut: chart };
}

/** "รายรับ 14 วันล่าสุด": the stored daily revenue moved forward so its last day is the real `today`, plus live payments. */
export function revenueLast14(today: string, live: LiveDelta): { date: string; revenue: number }[] | null {
  const stored = getDailyRevenue(FIXTURE_TODAY, 14);
  if (!stored) return null;
  const shift = daysBetween(FIXTURE_TODAY, today);
  const dates = stored.map((day) => shiftDate(day.date, shift));
  const extra = dailyRevenue(live, dates);
  return stored.map((day, i) => ({ date: dates[i], revenue: day.revenue + extra[i] }));
}
