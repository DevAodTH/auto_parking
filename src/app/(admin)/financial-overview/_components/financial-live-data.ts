import type { Building } from "@/db/floors/floors";
import { slotOf } from "@/db/floors/floors";
import type { Payment } from "@/db/payments/payments";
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

function comparison(current: number, previous: number, label: string): FinancialDelta {
  if (previous === 0) return { text: "ไม่มีข้อมูลช่วงก่อนหน้า" };
  const pct = Math.round(((current - previous) / previous) * 1000) / 10;
  const sign = pct > 0 ? "+" : "";
  return { pct, text: `${sign}${pct.toFixed(1)}% เทียบ${label}` };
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
    series: { ...base.series, points: base.series.points.map((point) => ({ x: point.x, revenue: 0 })) },
    bySlotType: { car: 0, ev: 0, accessible: 0, vip: 0 },
    byDuration: base.byDuration.map((duration) => ({ ...duration, revenue: 0, count: 0 })),
  };
}

export function buildFinancialData(
  seed: FinancialData,
  period: FinancialPeriod,
  view: View,
  payments: readonly Payment[],
  sessions: readonly Session[],
  buildings: readonly Building[],
): FinancialData {
  const currentPayments = payments.filter((payment) => matchesPeriod(payment, period));
  const previous = previousPeriod(period);
  const previousPayments = payments.filter((payment) => matchesPeriod(payment, previous));
  const revenue = currentPayments.reduce((total, payment) => total + payment.amount, 0);
  const previousRevenue = previousPayments.reduce((total, payment) => total + payment.amount, 0);
  const avgFee = currentPayments.length ? Math.round(revenue / currentPayments.length) : 0;
  const previousAvgFee = previousPayments.length
    ? Math.round(previousRevenue / previousPayments.length)
    : 0;

  const sessionById = new Map(sessions.map((session) => [session.id, session]));
  const revenueBySlice = new Map<number, number>();
  const bySlotType: Record<(typeof FINANCIAL_SLOT_TYPES)[number], number> = {
    car: 0,
    ev: 0,
    accessible: 0,
    vip: 0,
  };
  const durationRevenue = [0, 0, 0, 0];
  const durationCounts = [0, 0, 0, 0];

  currentPayments.forEach((payment) => {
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

  const sliceNumbers = [...revenueBySlice.keys()];
  const lastSlice = view === "day" ? Math.max(...sliceNumbers, -1) : seed.series.points.at(-1)?.x ?? 0;
  const seriesPoints = seed.series.points
    .map((point) => ({ x: point.x, revenue: revenueBySlice.get(point.x) ?? 0 }))
    .filter((point) => point.x <= lastSlice);
  sliceNumbers.forEach((x) => {
    if (!seriesPoints.some((point) => point.x === x)) {
      seriesPoints.push({ x, revenue: revenueBySlice.get(x) ?? 0 });
    }
  });
  seriesPoints.sort((a, b) => a.x - b.x);

  const peak = seriesPoints.reduce(
    (best, point) => (point.revenue > best.revenue ? point : best),
    { x: seriesPoints[0]?.x ?? 0, revenue: 0 },
  );
  const peakLabel = sliceLabel(view, peak.x);

  const comparisonLabel = period.kind === "day" ? "วันก่อนหน้า" : period.kind === "month" ? "เดือนก่อนหน้า" : "ปีก่อนหน้า";
  return {
    ...seed,
    kpis: {
      ...seed.kpis,
      revenue,
      payments: currentPayments.length,
      avgFee,
      peak: {
        label: peakLabel,
        revenue: peak.revenue,
        sharePct: revenue ? Math.round((peak.revenue / revenue) * 1000) / 10 : 0,
      },
      comparison: {
        revenue: comparison(revenue, previousRevenue, comparisonLabel),
        payments: comparison(currentPayments.length, previousPayments.length, comparisonLabel),
        avgFee: comparison(avgFee, previousAvgFee, comparisonLabel),
      },
    },
    series: { ...seed.series, points: seriesPoints },
    bySlotType,
    byDuration: seed.byDuration.map((duration, index) => ({
      ...duration,
      revenue: durationRevenue[index],
      count: durationCounts[index],
    })),
  };
}
