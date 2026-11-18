import { shiftDate } from "@/db/reports/live";
import type { FinancialPeriod } from "@/db/reports/reports";
import { THAI_MONTHS } from "@/utils/thai-date";

export const VIEWS = ["day", "month", "year"] as const;
export type View = (typeof VIEWS)[number];

export const VIEW_LABEL: Record<View, string> = { day: "รายวัน", month: "รายเดือน", year: "รายปี" };

/** Key of a period as it appears in the URL (`?period=`): 2026-11-16 · 2026-11 · 2026. */
export function periodKey(p: FinancialPeriod): string {
  return p.kind === "day" ? p.date : p.kind === "month" ? p.month : String(p.year);
}

const DAYS_LISTED = 15;

export const isView = (v: unknown): v is View => (VIEWS as readonly unknown[]).includes(v);

const isDate = (v: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
const isMonth = (v: string): boolean => /^\d{4}-(0[1-9]|1[0-2])$/.test(v);

/**
 * The periods to pick from in one view, newest first, for the real `today` and the day of the first payment (`first`):
 * today and the 14 days before it (none before the first payment); every month and every year from today back to the
 * first payment. Today is always there, even with no data.
 */
export function periodsOf(view: View, today: string, first: string): readonly FinancialPeriod[] {
  if (view === "day") {
    const days: FinancialPeriod[] = [];
    for (let i = 0; i < DAYS_LISTED; i += 1) {
      const date = shiftDate(today, -i);
      if (i > 0 && date < first) break;
      days.push({ kind: "day", date });
    }
    return days;
  }
  if (view === "month") {
    const months: FinancialPeriod[] = [];
    let [y, m] = today.slice(0, 7).split("-").map(Number);
    while (`${y}-${pad(m)}` >= first.slice(0, 7) || months.length === 0) {
      months.push({ kind: "month", month: `${y}-${pad(m)}` });
      if (m === 1) [y, m] = [y - 1, 12];
      else m -= 1;
    }
    return months;
  }
  const years: FinancialPeriod[] = [];
  for (let y = Number(today.slice(0, 4)); y >= Number(first.slice(0, 4)) || years.length === 0; y -= 1) years.push({ kind: "year", year: y });
  return years;
}

/** The key as a value of this view (a day key also names its month and its year), or null when it is not one. */
function normalizeKey(view: View, key: string): string | null {
  if (view === "day") return isDate(key) ? key : null;
  if (view === "month") return isMonth(key) ? key : isDate(key) ? key.slice(0, 7) : null;
  return /^\d{4}$/.test(key) ? key : isDate(key) || isMonth(key.slice(0, 7)) ? key.slice(0, 4) : null;
}

/**
 * The period to show for a view and a URL key: the period of the key when it lies between the first payment and today
 * (an older day than the 15 listed still opens), otherwise the newest one (today, this month, this year).
 */
export function resolvePeriod(view: View, key: string | undefined, today: string, first: string): FinancialPeriod {
  const newest = periodsOf(view, today, first)[0];
  const k = key === undefined ? null : normalizeKey(view, key);
  if (k === null) return newest;
  const length = view === "day" ? 10 : view === "month" ? 7 : 4;
  if (k < first.slice(0, length) || k > today.slice(0, length)) return newest;
  return view === "day" ? { kind: "day", date: k } : view === "month" ? { kind: "month", month: k } : { kind: "year", year: Number(k) };
}

export function parseView(v: string | undefined): View {
  return isView(v) ? v : "day";
}

const pad = (n: number) => String(n).padStart(2, "0");

export { THAI_MONTHS };

/** Axis / tooltip label of one chart slice: 16:00 · 7 · ต.ค. */
export function sliceLabel(view: View, x: number): string {
  if (view === "day") return `${pad(x)}:00`;
  if (view === "month") return String(x);
  return THAI_MONTHS[x - 1] ?? String(x);
}

export const CHART_TITLE: Record<View, string> = {
  day: "รายรับรายชั่วโมง",
  month: "รายรับรายวัน",
  year: "รายรับรายเดือน",
};

/** A day that is not over yet (the chart stops before hour 24). Other views: none. */
export function untilLabel(view: View, period: FinancialPeriod, points: readonly { x: number }[]): string | null {
  if (view !== "day" || period.kind !== "day" || points.length === 0 || points.length >= 24) return null;
  const [, month, day] = period.date.split("-").map(Number);
  return `ถึง ${day} ${THAI_MONTHS[month - 1]} ${pad(points[points.length - 1].x + 1)}:00`;
}
