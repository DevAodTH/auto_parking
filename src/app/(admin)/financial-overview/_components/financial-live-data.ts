import type { Building } from "@/db/floors/floors";
import { slotOf } from "@/db/floors/floors";
import type { Payment } from "@/db/payments/payments";
import {
  FINANCIAL_SLOT_TYPES,
  type FinancialData,
  type FinancialDelta,
  type FinancialDurationId,
  type FinancialPeriod,
} from "@/db/reports/reports";
import type { Session } from "@/db/sessions/session-schema";
import { THAI_MONTHS } from "@/utils/thai-date";
import { sliceLabel, type View } from "./period";

// Everything the Financial Overview page shows is computed here from the payments and the sessions, so it is
// always the same as the rows of the payments table.

const WEEKDAYS = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."] as const;
const NO_PREVIOUS = "ไม่มีข้อมูลช่วงก่อนหน้า";

const DURATIONS: readonly { id: FinancialDurationId; label: string; maxMinutes: number }[] = [
  { id: "le1h", label: "ไม่เกิน 1 ชม.", maxMinutes: 60 },
  { id: "1to3h", label: "1–3 ชม.", maxMinutes: 180 },
  { id: "3to6h", label: "3–6 ชม.", maxMinutes: 360 },
  { id: "gt6h", label: "มากกว่า 6 ชม.", maxMinutes: Infinity },
];

function matchesPeriod(payment: Payment, period: FinancialPeriod): boolean {
  if (period.kind === "day") return payment.paidAt.startsWith(period.date);
  if (period.kind === "month") return payment.paidAt.startsWith(period.month);
  return payment.paidAt.startsWith(String(period.year));
}

function sliceFor(payment: Payment, view: View): number {
  const date = payment.paidAt;
  if (view === "day") return Number(date.slice(11, 13));
  if (view === "month") return Number(date.slice(8, 10));
  return Number(date.slice(5, 7));
}

function previousPeriod(period: FinancialPeriod): FinancialPeriod {
  if (period.kind === "day") {
    const date = new Date(`${period.date}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() - 1);
    return { kind: "day", date: date.toISOString().slice(0, 10) };
  }
  if (period.kind === "month") {
    const date = new Date(`${period.month}-01T00:00:00Z`);
    date.setUTCMonth(date.getUTCMonth() - 1);
    return { kind: "month", month: date.toISOString().slice(0, 7) };
  }
  return { kind: "year", year: period.year - 1 };
}

/** "อ. 17 พ.ย. 2026" · "พ.ย. 2026" · "ปี 2026" */
function labelOf(period: FinancialPeriod): string {
  if (period.kind === "year") return `ปี ${period.year}`;
  if (period.kind === "month") return `${THAI_MONTHS[Number(period.month.slice(5)) - 1]} ${period.month.slice(0, 4)}`;
  const [year, month, day] = period.date.split("-").map(Number);
  return `${WEEKDAYS[new Date(`${period.date}T00:00:00Z`).getUTCDay()]} ${day} ${THAI_MONTHS[month - 1]} ${year}`;
}

/**
 * The slices of the chart: the hours of a day (a day that is not over stops at the hour it is now), the days of a month
 * and the months of a year. A month starts on the first day with data and a year on the first month with data.
 * `now` is "YYYY-MM-DD HH:mm" (the demo clock), `first` the day of the first payment.
 */
function sliceRange(period: FinancialPeriod, now: string, first: string): [number, number] {
  const today = now.slice(0, 10);
  if (period.kind === "day") return [0, period.date === today ? Number(now.slice(11, 13)) : 23];
  if (period.kind === "month") {
    const start = first.slice(0, 7) === period.month ? Number(first.slice(8)) : 1;
    const [year, month] = period.month.split("-").map(Number);
    const end = period.month === today.slice(0, 7) ? Number(today.slice(8)) : new Date(Date.UTC(year, month, 0)).getUTCDate();
    return [start, end];
  }
  const start = first.slice(0, 4) === String(period.year) ? Number(first.slice(5, 7)) : 1;
  return [start, String(period.year) === today.slice(0, 4) ? Number(today.slice(5, 7)) : 12];
}

function minutesBetween(start: string, end: string): number {
  return Math.max(0, Math.round((Date.parse(end.replace(" ", "T") + "Z") - Date.parse(start.replace(" ", "T") + "Z")) / 60_000));
}

/** The percentage of `current` against `previous`, or "no previous data" when the period before had none. */
function compare(current: number, previous: number, label: string): FinancialDelta {
  if (previous === 0) return { text: NO_PREVIOUS };
  const pct = Math.round(((current - previous) / previous) * 1000) / 10;
  return { pct, text: `${pct > 0 ? "+" : ""}${pct.toFixed(1)}% เทียบ${label}` };
}

const sum = (payments: readonly Payment[]) => payments.reduce((total, payment) => total + payment.amount, 0);
const average = (revenue: number, count: number) => (count ? Math.round(revenue / count) : 0);

export function buildFinancialData(
  period: FinancialPeriod,
  view: View,
  payments: readonly Payment[],
  sessions: readonly Session[],
  buildings: readonly Building[],
  now: string,
  first: string,
): FinancialData {
  const current = payments.filter((payment) => matchesPeriod(payment, period));
  const previous = payments.filter((payment) => matchesPeriod(payment, previousPeriod(period)));
  const revenue = sum(current);
  const previousRevenue = sum(previous);
  const avgFee = average(revenue, current.length);
  const label = period.kind === "day" ? "วันก่อนหน้า" : period.kind === "month" ? "เดือนก่อนหน้า" : "ปีก่อนหน้า";

  const sessionById = new Map(sessions.map((session) => [session.id, session]));
  const revenueBySlice = new Map<number, number>();
  const bySlotType: Record<(typeof FINANCIAL_SLOT_TYPES)[number], number> = { car: 0, ev: 0, accessible: 0, vip: 0 };
  const durations = DURATIONS.map(() => ({ revenue: 0, count: 0 }));

  current.forEach((payment) => {
    const slice = sliceFor(payment, view);
    revenueBySlice.set(slice, (revenueBySlice.get(slice) ?? 0) + payment.amount);

    const session = sessionById.get(payment.sessionId);
    if (!session) return;

    if (session.floor && session.slot) {
      const slot = slotOf(buildings, session.floor, session.slot);
      if (slot && FINANCIAL_SLOT_TYPES.includes(slot.type as (typeof FINANCIAL_SLOT_TYPES)[number])) {
        bySlotType[slot.type as (typeof FINANCIAL_SLOT_TYPES)[number]] += payment.amount;
      }
    }

    const minutes = minutesBetween(session.entryAt, session.exitAt ?? payment.paidAt);
    const index = DURATIONS.findIndex((duration) => minutes <= duration.maxMinutes);
    durations[index].revenue += payment.amount;
    durations[index].count += 1;
  });

  // A payment dated after "now" (a demo exit set to a later time) still belongs to its slice, so the chart adds up.
  const [from, to] = sliceRange(period, now, first);
  const xs = new Set([...Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i), ...revenueBySlice.keys()]);
  const points = [...xs].sort((a, b) => a - b).map((x) => ({ x, revenue: revenueBySlice.get(x) ?? 0 }));

  const peak = points.reduce((best, point) => (point.revenue > best.revenue ? point : best), { x: points[0]?.x ?? 0, revenue: 0 });
  const peakLabel = view === "month" && period.kind === "month" ? `${peak.x} ${THAI_MONTHS[Number(period.month.slice(5)) - 1]}` : sliceLabel(view, peak.x);

  return {
    period,
    label: labelOf(period),
    kpis: {
      revenue,
      payments: current.length,
      avgFee,
      peak: { label: peakLabel, revenue: peak.revenue, sharePct: revenue ? Math.round((peak.revenue / revenue) * 1000) / 10 : 0 },
      comparison: {
        revenue: compare(revenue, previousRevenue, label),
        payments: compare(current.length, previous.length, label),
        avgFee: compare(avgFee, average(previousRevenue, previous.length), label),
      },
    },
    series: { unit: view === "day" ? "hour" : view === "month" ? "day" : "month", points },
    bySlotType,
    byDuration: DURATIONS.map((duration, index) => ({ id: duration.id, label: duration.label, ...durations[index] })),
  };
}
