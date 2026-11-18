import type { Payment } from "@/db/payments/payments";
import { shiftDate } from "@/db/reports/live";
import { ACTIVITY_VEHICLE_TYPES, type ActivityVehicleType } from "@/db/reports/reports";
import type { Session } from "@/db/sessions/session-schema";
import { THAI_MONTHS } from "@/utils/thai-date";

import { TYPE_ID, TYPE_META } from "../../activity-log/_components/activity-stats";

// Everything the Dashboard numbers need, computed from the sessions and the payments (seed and live alike), so the
// page always agrees with the tables of the other pages. A "window" is a range of days, up to a time for today.

export type DashboardRangeId = "today" | "yesterday" | "7d" | "30d";
export type RangeKey = DashboardRangeId | "custom";

export type Delta = { pct?: number; text: string };
export type Kpi = { value: number; comparison: Delta };

export type RangeData = {
  kpis: { revenue: Kpi; entries: Kpi; avgStayMin: Kpi };
  /** Entries and exits per hour (one day) or per day; the dashed line is the entries of the period before. */
  inOut: {
    title: string;
    subtitle: string;
    unit: "hour" | "day";
    /** One label per point of the x axis (the compare line is as long as the axis; entries and exits may stop early). */
    labels: string[];
    entries: number[];
    exits: number[];
    compare: { label: string; values: number[] };
  };
};

const NO_PREVIOUS = "ไม่มีข้อมูลช่วงก่อนหน้า";
const pad = (n: number) => String(n).padStart(2, "0");
const day = (stamp: string) => stamp.slice(0, 10);
const hour = (stamp: string) => Number(stamp.slice(11, 13));
const minutesOf = (stamp: string) => Date.parse(`${day(stamp)}T${stamp.slice(11, 16)}:00Z`) / 60_000;
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
const listDays = (from: string, to: string) => Array.from({ length: daysBetween(from, to) }, (_, i) => shiftDate(from, i));

/** Days of a range and, for today, the time it is up to. */
type Window = { from: string; to: string; end?: string };
const within = (w: Window, stamp: string) => stamp >= `${w.from} 00:00` && stamp <= (w.end ?? `${w.to} 23:59`);

const shortDay = (date: string) => `${Number(date.slice(8))} ${THAI_MONTHS[Number(date.slice(5, 7)) - 1]}`;
const fullDay = (date: string) => `${shortDay(date)} ${date.slice(0, 4)}`;

/** "12 – 18 พ.ย. 2026" · "20 ต.ค. – 18 พ.ย. 2026" · "30 ธ.ค. 2025 – 2 ม.ค. 2026" */
function rangeText(from: string, to: string): string {
  if (from.slice(0, 4) !== to.slice(0, 4)) return `${fullDay(from)} – ${fullDay(to)}`;
  if (from.slice(0, 7) === to.slice(0, 7)) return `${Number(from.slice(8))} – ${fullDay(to)}`;
  return `${shortDay(from)} – ${fullDay(to)}`;
}

function compare(current: number, previous: number, label: string): Delta {
  if (previous === 0) return { text: NO_PREVIOUS };
  const pct = Math.round(((current - previous) / previous) * 1000) / 10;
  return { pct, text: `${pct > 0 ? "+" : ""}${pct.toFixed(1)}% เทียบ${label}` };
}

const entriesIn = (sessions: readonly Session[], w: Window) => sessions.filter((s) => within(w, s.entryAt)).length;
const revenueIn = (payments: readonly Payment[], w: Window) => payments.filter((p) => within(w, p.paidAt)).reduce((sum, p) => sum + p.amount, 0);
/** Average parked minutes of the cars that left inside the window (0 when none left). */
function stayIn(sessions: readonly Session[], w: Window): number {
  const left = sessions.filter((s) => s.exitAt !== null && within(w, s.exitAt));
  if (left.length === 0) return 0;
  return Math.round(left.reduce((sum, s) => sum + Math.max(0, minutesOf(s.exitAt as string) - minutesOf(s.entryAt)), 0) / left.length);
}

function perHour(sessions: readonly Session[], date: string, of: "entryAt" | "exitAt", upTo: number): number[] {
  const out = Array.from({ length: upTo + 1 }, () => 0);
  for (const s of sessions) {
    const stamp = s[of];
    if (stamp !== null && day(stamp) === date && hour(stamp) <= upTo) out[hour(stamp)] += 1;
  }
  return out;
}

function perDay(sessions: readonly Session[], days: readonly string[], of: "entryAt" | "exitAt"): number[] {
  const index = new Map(days.map((d, i) => [d, i]));
  const out = days.map(() => 0);
  for (const s of sessions) {
    const stamp = s[of];
    const i = stamp === null ? undefined : index.get(day(stamp));
    if (i !== undefined) out[i] += 1;
  }
  return out;
}

/**
 * The KPIs and the in/out chart of a Dashboard range for the demo clock `now` ("YYYY-MM-DD HH:mm"):
 * today (until now), yesterday, the last 7 or 30 days, or a range of your own. Each is compared with the period
 * before it: yesterday until the same time, the day before, or the same number of days before.
 */
export function buildRange(
  key: RangeKey,
  custom: { from: string; to: string } | null,
  sessions: readonly Session[],
  payments: readonly Payment[],
  now: string,
): RangeData {
  const today = day(now);
  const yesterday = shiftDate(today, -1);
  let from = today;
  let to = today;
  if (key === "yesterday") [from, to] = [yesterday, yesterday];
  else if (key === "7d") from = shiftDate(today, -6);
  else if (key === "30d") from = shiftDate(today, -29);
  else if (key === "custom" && custom) [from, to] = [custom.from, custom.to];
  const length = daysBetween(from, to);
  const prevFrom = shiftDate(from, -length);
  const prevTo = shiftDate(from, -1);

  const isToday = key === "today";
  const current: Window = { from, to, end: isToday ? now : undefined };
  // Today is compared with yesterday until the same time of day; the stay with the whole of yesterday.
  const previous: Window = { from: prevFrom, to: prevTo, end: isToday ? `${prevTo} ${now.slice(11, 16)}` : undefined };
  const previousWhole: Window = { from: prevFrom, to: prevTo };
  const label = key === "today" ? "เวลาเดียวกันเมื่อวาน" : key === "yesterday" ? "วันก่อนหน้า" : key === "custom" ? "ช่วงก่อนหน้า" : ` ${length} วันก่อนหน้า`; // a number is set off by a space: "เทียบ 7 วันก่อนหน้า"
  const stayLabel = key === "today" ? "เมื่อวาน" : label;

  const stay = stayIn(sessions, current);
  const kpis: RangeData["kpis"] = {
    revenue: { value: revenueIn(payments, current), comparison: compare(revenueIn(payments, current), revenueIn(payments, previous), label) },
    entries: { value: entriesIn(sessions, current), comparison: compare(entriesIn(sessions, current), entriesIn(sessions, previous), label) },
    avgStayMin: { value: stay, comparison: compare(stay, stayIn(sessions, previousWhole), stayLabel) },
  };

  if (length === 1) {
    const upTo = isToday ? hour(now) : 23;
    const compareLabel = isToday ? "เข้า (เมื่อวาน)" : `เข้า (${shortDay(prevFrom)})`;
    return {
      kpis,
      inOut: {
        title: key === "today" ? "รถเข้า–ออกวันนี้" : key === "yesterday" ? "รถเข้า–ออกเมื่อวาน" : "รถเข้า–ออก",
        subtitle: isToday ? `จำนวนคันต่อชั่วโมง · ถึง ${pad(upTo)}:00` : `จำนวนคันต่อชั่วโมง · ${fullDay(from)} ทั้งวัน`,
        unit: "hour",
        labels: Array.from({ length: 24 }, (_, h) => `${pad(h)}:00`),
        entries: perHour(sessions, from, "entryAt", upTo),
        exits: perHour(sessions, from, "exitAt", upTo),
        compare: { label: compareLabel, values: perHour(sessions, prevFrom, "entryAt", 23) },
      },
    };
  }

  const days = listDays(from, to);
  return {
    kpis,
    inOut: {
      title: key === "7d" ? "รถเข้า–ออก 7 วันล่าสุด" : key === "30d" ? "รถเข้า–ออก 30 วันล่าสุด" : "รถเข้า–ออก",
      subtitle: `จำนวนคันต่อวัน · ${rangeText(from, to)}`,
      unit: "day",
      labels: days.map(shortDay),
      entries: perDay(sessions, days, "entryAt"),
      exits: perDay(sessions, days, "exitAt"),
      compare: { label: `เข้า (${key === "custom" ? "ช่วงก่อนหน้า" : `${length} วันก่อนหน้า`})`, values: perDay(sessions, listDays(prevFrom, prevTo), "entryAt") },
    },
  };
}

/** "รายรับ 14 วันล่าสุด": the money per day (by the time of payment) for the `days` days that end on `end`, oldest first. */
export function revenueByDay(payments: readonly Payment[], end: string, days: number): { date: string; revenue: number }[] {
  const dates = Array.from({ length: days }, (_, i) => shiftDate(end, i - days + 1));
  const byDay = new Map(dates.map((d) => [d, 0]));
  for (const p of payments) {
    const d = day(p.paidAt);
    if (byDay.has(d)) byDay.set(d, (byDay.get(d) ?? 0) + p.amount);
  }
  return dates.map((date) => ({ date, revenue: byDay.get(date) ?? 0 }));
}

type ByType = Record<ActivityVehicleType, number>;
const zeros = (): ByType => Object.fromEntries(ACTIVITY_VEHICLE_TYPES.map((id) => [id, 0])) as ByType;

export type CompareRow = { id: ActivityVehicleType; label: string; entries: number; sharePct: number; stay: number; revenue: number; perVehicle: number };
export type CompareDay = { date: string; entries: ByType; stay: ByType; revenue: ByType };

/**
 * The vehicle-type comparison for any range of days: per type, the cars that entered in the range (a car with no type
 * is left out), their share, the average stay of those that left, the money paid for them (by the day of payment) and
 * the money per car; and the same three numbers for every day, for the chart.
 */
export function compareData(
  sessions: readonly Session[],
  payments: readonly Payment[],
  from: string,
  to: string,
): { types: CompareRow[]; days: CompareDay[] } {
  const w: Window = { from, to };
  const typed = sessions.filter((s) => s.vehicleType !== null && within(w, s.entryAt));
  const typeOf = new Map(sessions.map((s) => [s.id, s.vehicleType === null ? null : TYPE_ID[s.vehicleType]]));
  const dates = listDays(from, to);
  const days: CompareDay[] = dates.map((date) => ({ date, entries: zeros(), stay: zeros(), revenue: zeros() }));
  const dayAt = new Map(days.map((d) => [d.date, d]));

  const entries = zeros();
  const revenue = zeros();
  const stays: Record<ActivityVehicleType, number[]> = { sedan: [], suv: [], pickup: [], hatchback: [], van: [], ev: [] };
  const dayStays = new Map<string, number[]>();
  for (const s of typed) {
    const id = TYPE_ID[s.vehicleType as keyof typeof TYPE_ID];
    entries[id] += 1;
    const d = dayAt.get(day(s.entryAt));
    if (d) d.entries[id] += 1;
    if (s.exitAt !== null) {
      const minutes = Math.max(0, minutesOf(s.exitAt) - minutesOf(s.entryAt));
      stays[id].push(minutes);
      const key = `${day(s.entryAt)}|${id}`;
      dayStays.set(key, [...(dayStays.get(key) ?? []), minutes]);
    }
  }
  for (const p of payments) {
    const id = typeOf.get(p.sessionId);
    if (!id || !within(w, p.paidAt)) continue;
    revenue[id] += p.amount;
    const d = dayAt.get(day(p.paidAt));
    if (d) d.revenue[id] += p.amount;
  }
  const mean = (xs: readonly number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);
  for (const [key, list] of dayStays) {
    const [date, id] = key.split("|");
    const d = dayAt.get(date);
    if (d) d.stay[id as ActivityVehicleType] = mean(list);
  }

  const total = ACTIVITY_VEHICLE_TYPES.reduce((sum, id) => sum + entries[id], 0);
  return {
    types: ACTIVITY_VEHICLE_TYPES.map((id) => ({
      id,
      label: TYPE_META[id].label,
      entries: entries[id],
      sharePct: total === 0 ? 0 : Math.round((entries[id] / total) * 1000) / 10,
      stay: mean(stays[id]),
      revenue: revenue[id],
      perVehicle: entries[id] ? Math.round(revenue[id] / entries[id]) : 0,
    })),
    days,
  };
}
