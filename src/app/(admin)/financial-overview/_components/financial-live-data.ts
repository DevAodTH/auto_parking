import type { Building } from "@/db/floors/floors";
import { slotOf } from "@/db/floors/floors";
import type { Payment } from "@/db/payments/payments";
import type { LiveDelta } from "@/db/reports/live";
import {
  FINANCIAL_PERIODS,
  FINANCIAL_SLOT_TYPES,
  getFinancial,
  type FinancialData,
  type FinancialDelta,
  type FinancialPeriod,
} from "@/db/reports/reports";
import type { Session } from "@/db/sessions/session-schema";
import { THAI_MONTHS } from "@/utils/thai-date";
import { sliceLabel, type View } from "./period";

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

function minutesBetween(start: string, end: string): number {
  return Math.max(
    0,
    Math.round(
      (Date.parse(end.replace(" ", "T") + "Z") -
        Date.parse(start.replace(" ", "T") + "Z")) /
        60_000,
    ),
  );
}

const WEEKDAYS = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."] as const;

/**
 * The seed of a day Figma has no frame for (today, once the real day is past the seed days): the newest seed day
 * with every number at zero, so buildFinancialData fills it from the payments.
 */
export function emptyDayFinancial(period: Extract<FinancialPeriod, { kind: "day" }>): FinancialData {
  const newest = FINANCIAL_PERIODS.find((p) => p.kind === "day");
  const base = newest && getFinancial(newest);
  if (!base) throw new Error("financial.json has no day period to build from");
  const [year, month, day] = period.date.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(`${period.date}T00:00:00Z`).getUTCDay()];
  return {
    ...base,
    period,
    label: `${weekday} ${day} ${THAI_MONTHS[month - 1]} ${year}`,
    kpis: {
      revenue: 0,
      payments: 0,
      avgFee: 0,
      peak: { label: sliceLabel("day", 0), revenue: 0, sharePct: 0 },
      comparison: {
        revenue: { text: "ไม่มีข้อมูลช่วงก่อนหน้า" },
        payments: { text: "ไม่มีข้อมูลช่วงก่อนหน้า" },
        avgFee: { text: "ไม่มีข้อมูลช่วงก่อนหน้า" },
      },
    },
    series: { ...base.series, points: base.series.points.map((point) => ({ x: point.x, revenue: 0 })) },
    bySlotType: { car: 0, ev: 0, accessible: 0, vip: 0 },
    byDuration: base.byDuration.map((duration) => ({ ...duration, revenue: 0, count: 0 })),
  };
}

type Base = { revenue: number | null; payments: number | null };

export type FinancialInputs = {
  /** The Figma numbers of the period, or an empty day when Figma has no frame for it. */
  seed: FinancialData;
  period: FinancialPeriod;
  /** True when `seed` is a stored frame: the payments that are already in it must not be added again. */
  stored: boolean;
  /** The payments to add on top of `seed`: the live ones for a stored frame, every payment for an empty day. */
  added: readonly Payment[];
  previous: {
    period: FinancialPeriod;
    /** What the period before had (null = unknown, so the stored comparison stays). */
    base: Base;
    added: readonly Payment[];
  };
};

/** The value a stored percentage was measured against: value ÷ (1 + pct); null when it cannot be recovered. */
function baseOf(value: number, delta: FinancialDelta): number | null {
  if (delta.pct === undefined) return null;
  const factor = 1 + delta.pct / 100;
  return factor > 0 ? value / factor : null;
}

/**
 * What to add to a period, and to the one before it (for the percentages). Null when Figma has no frame for the
 * period and it is not a day (a month or a year always has one).
 */
export function financialInputs(period: FinancialPeriod, allPayments: readonly Payment[], live: LiveDelta): FinancialInputs | null {
  const stored = getFinancial(period);
  if (!stored && period.kind !== "day") return null;
  const seed = stored ?? emptyDayFinancial(period as Extract<FinancialPeriod, { kind: "day" }>);
  const previousPeriod_ = previousPeriod(period);
  const previousStored = getFinancial(previousPeriod_);
  const inPeriod = (payments: readonly Payment[], of: FinancialPeriod) => payments.filter((payment) => matchesPeriod(payment, of));

  let base: Base;
  if (stored) {
    const { revenue, payments } = stored.kpis.comparison;
    base = { revenue: baseOf(stored.kpis.revenue, revenue), payments: baseOf(stored.kpis.payments, payments) };
  } else if (previousStored) base = { revenue: previousStored.kpis.revenue, payments: previousStored.kpis.payments };
  else base = { revenue: 0, payments: 0 };

  return {
    seed,
    period,
    stored: stored !== null,
    added: inPeriod(stored ? live.payments : allPayments, period),
    previous: { period: previousPeriod_, base, added: inPeriod(previousStored ? live.payments : allPayments, previousPeriod_) },
  };
}

const sum = (payments: readonly Payment[]) => payments.reduce((total, payment) => total + payment.amount, 0);

/** The percentage of `current` against `previous`, worded like the stored one (or "เทียบ…" when there is none). */
function compare(current: number, previous: number | null, stored: FinancialDelta, label: string): FinancialDelta {
  if (previous === null) return stored;
  if (previous === 0) return { text: "ไม่มีข้อมูลช่วงก่อนหน้า" };
  const pct = Math.round(((current - previous) / previous) * 1000) / 10;
  const suffix = stored.pct === undefined ? `เทียบ${label}` : stored.text.replace(/^[+-]?\d+(\.\d+)?%\s*/, "");
  return { pct, text: `${pct > 0 ? "+" : ""}${pct.toFixed(1)}% ${suffix}` };
}

export function buildFinancialData(
  inputs: FinancialInputs,
  view: View,
  sessions: readonly Session[],
  buildings: readonly Building[],
): FinancialData {
  const { seed, period, added, previous } = inputs;
  if (inputs.stored && added.length === 0 && previous.added.length === 0) return seed;

  const base = { revenue: seed.kpis.revenue, payments: seed.kpis.payments };
  const revenue = base.revenue + sum(added);
  const count = base.payments + added.length;
  const avgFee = added.length === 0 ? seed.kpis.avgFee : count ? Math.round(revenue / count) : 0;

  const previousRevenue = previous.base.revenue === null ? null : previous.base.revenue + sum(previous.added);
  const previousCount = previous.base.payments === null ? null : previous.base.payments + previous.added.length;
  const previousAvg = previousRevenue === null || previousCount === null ? null : previousCount ? Math.round(previousRevenue / previousCount) : 0;
  const label = period.kind === "day" ? "วันก่อนหน้า" : period.kind === "month" ? "เดือนก่อนหน้า" : "ปีก่อนหน้า";

  const sessionById = new Map(sessions.map((session) => [session.id, session]));
  const revenueBySlice = new Map(seed.series.points.map((point) => [point.x, point.revenue]));
  const bySlotType = { ...seed.bySlotType };
  const durationRevenue = seed.byDuration.map((duration) => duration.revenue);
  const durationCounts = seed.byDuration.map((duration) => duration.count);

  added.forEach((payment) => {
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
    const durationIndex = minutes <= 60 ? 0 : minutes <= 180 ? 1 : minutes <= 360 ? 2 : 3;
    durationRevenue[durationIndex] += payment.amount;
    durationCounts[durationIndex] += 1;
  });

  // An empty day (today) only draws up to the last hour that has money; a stored frame keeps its own slices.
  const lastPaid = Math.max(-1, ...added.map((payment) => sliceFor(payment, view)));
  const seriesPoints = [...revenueBySlice]
    .map(([x, value]) => ({ x, revenue: value }))
    .filter((point) => inputs.stored || view !== "day" || point.x <= lastPaid)
    .sort((a, b) => a.x - b.x);

  const peak = seriesPoints.reduce((best, point) => (point.revenue > best.revenue ? point : best), {
    x: seriesPoints[0]?.x ?? 0,
    revenue: 0,
  });

  return {
    ...seed,
    kpis: {
      ...seed.kpis,
      revenue,
      payments: count,
      avgFee,
      peak: {
        // A month names its day with the month ("7 พ.ย."); the chart axis keeps the bare day.
        label: period.kind === "month" ? `${peak.x} ${THAI_MONTHS[Number(period.month.slice(5, 7)) - 1]}` : sliceLabel(view, peak.x),
        revenue: peak.revenue,
        sharePct: revenue ? Math.round((peak.revenue / revenue) * 1000) / 10 : 0,
      },
      comparison: {
        revenue: compare(revenue, previousRevenue, seed.kpis.comparison.revenue, label),
        payments: compare(count, previousCount, seed.kpis.comparison.payments, label),
        avgFee: compare(avgFee, previousAvg, seed.kpis.comparison.avgFee, label),
      },
    },
    series: { ...seed.series, points: seriesPoints },
    bySlotType,
    byDuration: seed.byDuration.map((duration, index) => ({ ...duration, revenue: durationRevenue[index], count: durationCounts[index] })),
  };
}
