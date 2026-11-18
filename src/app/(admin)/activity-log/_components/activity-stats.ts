import {
  ACTIVITY_DAYS,
  ACTIVITY_VEHICLE_TYPES,
  getActivity,
  type ActivityData,
  type ActivityVehicleType,
} from "@/db/reports/reports";
import { SEED_NOW } from "@/db/clock/demo-clock";
import { shiftDate, type LiveDelta } from "@/db/reports/live";
import type { Payment } from "@/db/payments/payments";
import type { Session, VehicleType } from "@/db/sessions/sessions";

// Everything the Activity Log page shows is derived here, so the view only draws.
// The default criteria (the 7 days that end today; the Figma 14 frame is the same 7 days ending 16 Nov) read the
// pre-aggregated seed in reports/activity.json plus the live cars (applyActivityDelta);
// any other criteria are computed from the sessions (the seed and the live ones).

export const PAGE_SIZE = 10;

export type TypeFilter = ActivityVehicleType | "all";

export type Criteria = {
  /** "YYYY-MM-DD", inclusive */
  from: string;
  to: string;
  /** "HH:MM", matched against the entry time */
  fromTime: string;
  toTime: string;
  type: TypeFilter;
  /** Plate search, spaces ignored */
  q: string;
};

const SEED = getActivity();
if (!SEED) throw new Error("activity.json has no default period");
const SEED_DATA: ActivityData = SEED;

/** The day the stored activity data ends; the page moves the stored data forward so this day is the real today. */
const SEED_END = SEED_DATA.period.to;
const DAY_COUNT = 7;

/** The default filter: the last 7 days, ending today. On the stored day it is the stored 10–16 Nov range. */
export const defaultCriteria = (today: string): Criteria => ({
  from: shiftDate(today, 1 - DAY_COUNT),
  to: today,
  fromTime: "00:00",
  toTime: "23:59",
  type: "all",
  q: "",
});

/** One day: the demo's real "today" (cars made at /kiosk/demo are dated now, not on the seed day). */
export const todayCriteria = (today: string): Criteria => ({ ...defaultCriteria(today), from: today, to: today });

export const isDefaultCriteria = (c: Criteria, today: string) => {
  const d = defaultCriteria(today);
  return c.from === d.from && c.to === d.to && c.fromTime === d.fromTime && c.toTime === d.toTime && c.type === "all" && c.q === "";
};

// ---------------------------------------------------------------------------
// URL <-> criteria (filters and page live in the URL: ?from=&to=&fromTime=&toTime=&type=&q=&page=)
// ---------------------------------------------------------------------------

type Params = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

const dayMs = 86_400_000;
const isDate = (v: string | undefined): v is string =>
  v !== undefined && /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
const isTime = (v: string | undefined): v is string => v !== undefined && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

export function parseCriteria(params: Params, today: string): Criteria {
  const fallback = defaultCriteria(today);
  const from = first(params.from);
  const to = first(params.to);
  const fromTime = first(params.fromTime);
  const toTime = first(params.toTime);
  const type = first(params.type);
  let c: Criteria = {
    from: isDate(from) ? from : fallback.from,
    to: isDate(to) ? to : fallback.to,
    fromTime: isTime(fromTime) ? fromTime : fallback.fromTime,
    toTime: isTime(toTime) ? toTime : fallback.toTime,
    type: ACTIVITY_VEHICLE_TYPES.includes(type as ActivityVehicleType) ? (type as ActivityVehicleType) : "all",
    q: (first(params.q) ?? "").trim().slice(0, 20),
  };
  if (c.from > c.to) c = { ...c, from: c.to, to: c.from };
  if (c.fromTime > c.toTime) c = { ...c, fromTime: c.toTime, toTime: c.fromTime };
  return c;
}

export function parsePage(params: Params): number {
  const n = Number(first(params.page));
  return Number.isInteger(n) && n >= 1 && n <= 9999 ? n : 1;
}

/** "" for the defaults, otherwise "?from=…" with only the values that differ. */
export function toQuery(c: Criteria, page: number, today: string): string {
  const p = new URLSearchParams();
  const fallback = defaultCriteria(today);
  (["from", "to", "fromTime", "toTime"] as const).forEach((k) => {
    if (c[k] !== fallback[k]) p.set(k, c[k]);
  });
  if (c.type !== "all") p.set("type", c.type);
  if (c.q) p.set("q", c.q);
  if (page > 1) p.set("page", String(page));
  const s = p.toString();
  return s ? `?${s}` : "";
}

// ---------------------------------------------------------------------------
// Vehicle types
// ---------------------------------------------------------------------------

export const TYPE_ID: Record<VehicleType, ActivityVehicleType> = {
  Sedan: "sedan",
  SUV: "suv",
  Pickup: "pickup",
  Hatchback: "hatchback",
  "Van / MPV": "van",
  "รถไฟฟ้า": "ev",
};

/** Series order and colour are fixed per type (DESIGN-STYLE 11); `dot` is a Tailwind class, `fill` the same colour for Recharts. */
export const TYPE_META: Record<ActivityVehicleType, { label: string; dot: string; fill: string }> = {
  sedan: { label: "Sedan", dot: "bg-chart-1", fill: "var(--pp-chart-1)" },
  suv: { label: "SUV", dot: "bg-chart-2", fill: "var(--pp-chart-2)" },
  pickup: { label: "Pickup", dot: "bg-chart-3", fill: "var(--pp-chart-3)" },
  hatchback: { label: "Hatchback", dot: "bg-chart-4", fill: "var(--pp-chart-4)" },
  van: { label: "Van / MPV", dot: "bg-chart-5", fill: "var(--pp-chart-5)" },
  ev: { label: "รถไฟฟ้า", dot: "bg-chart-6", fill: "var(--pp-chart-6)" },
};

// ---------------------------------------------------------------------------
// Dates and formatting
// ---------------------------------------------------------------------------

const dayOf = (date: string) => Math.floor(Date.parse(`${date}T00:00:00Z`) / dayMs);
const dateOf = (day: number) => new Date(day * dayMs).toISOString().slice(0, 10);
/** Monday = 0 … Sunday = 6, the order of the heat grid rows. */
const weekdayIndex = (date: string) => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
const minutesOf = (t: string) => Date.parse(`${t.slice(0, 10)}T${t.slice(11, 16)}:00Z`) / 60_000;

const MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."] as const;
const dayMonth = (d: string) => `${Number(d.slice(8))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;

/** "10 พ.ย. – 16 พ.ย. 2026" (Figma 14 spells out both months); one day is "16 พ.ย. 2026". */
export function formatPeriod(from: string, to: string): string {
  if (from === to) return `${dayMonth(from)} ${from.slice(0, 4)}`;
  if (from.slice(0, 4) !== to.slice(0, 4)) return `${dayMonth(from)} ${from.slice(0, 4)} – ${dayMonth(to)} ${to.slice(0, 4)}`;
  return `${dayMonth(from)} – ${dayMonth(to)} ${to.slice(0, 4)}`;
}

export const formatPeriodWithTime = (c: Criteria) => `${formatPeriod(c.from, c.to)} · ${c.fromTime}–${c.toTime}`;

export const formatInt = (n: number) => n.toLocaleString("en-US");

/** `40 นาที` under an hour, otherwise `1 ชม. 06 น.`. */
export function formatStay(min: number): string {
  const m = Math.max(0, Math.round(min));
  return m < 60 ? `${m} นาที` : `${Math.floor(m / 60)} ชม. ${String(m % 60).padStart(2, "0")} น.`;
}

/** Minutes parked; a car still inside counts up to `now` (the demo clock). */
export const stayMinutes = (s: Session, now: string = SEED_NOW) => Math.max(0, minutesOf(s.exitAt ?? now) - minutesOf(s.entryAt));

// ---------------------------------------------------------------------------
// Filtering and sorting
// ---------------------------------------------------------------------------

export function filterSessions(all: readonly Session[], c: Criteria): Session[] {
  const q = c.q.replace(/\s+/g, "").toLowerCase();
  return all.filter((s) => {
    const date = s.entryAt.slice(0, 10);
    const time = s.entryAt.slice(11, 16);
    if (date < c.from || date > c.to) return false;
    if (time < c.fromTime || time > c.toTime) return false;
    if (c.type !== "all" && (s.vehicleType === null || TYPE_ID[s.vehicleType] !== c.type)) return false;
    return !q || s.plate.replace(/\s+/g, "").toLowerCase().includes(q);
  });
}

/** Newest entry first, or oldest first; the id breaks ties so the order is stable. */
export function sortSessions(rows: readonly Session[], order: "desc" | "asc"): Session[] {
  const sign = order === "desc" ? -1 : 1;
  return [...rows].sort((a, b) => sign * (a.entryAt.localeCompare(b.entryAt) || a.id.localeCompare(b.id)));
}

// ---------------------------------------------------------------------------
// Summary: KPIs, heat grid, charts and the per-type table
// ---------------------------------------------------------------------------

export type Summary = Pick<ActivityData, "kpis" | "types" | "total" | "heatGrid" | "hourlyByType" | "dailyByType">;

const average = (xs: readonly number[]) => (xs.length === 0 ? 0 : xs.reduce((a, b) => a + b, 0) / xs.length);

function computeSummary(rows: readonly Session[], c: Criteria): Summary {
  const days = Math.max(1, dayOf(c.to) - dayOf(c.from) + 1);
  const exited = rows.filter((s) => s.exitAt !== null);

  // Heat grid: entries per weekday and hour, divided by how many of that weekday the range holds.
  const weekdayCount = Array.from({ length: 7 }, () => 0);
  for (let d = dayOf(c.from); d <= dayOf(c.to); d++) weekdayCount[weekdayIndex(dateOf(d))] += 1;
  const grid = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0));
  rows.forEach((s) => (grid[weekdayIndex(s.entryAt.slice(0, 10))][Number(s.entryAt.slice(11, 13))] += 1));
  const values = grid.map((row, d) => row.map((n) => (weekdayCount[d] === 0 ? 0 : Math.round(n / weekdayCount[d]))));

  const zero = () => Object.fromEntries(ACTIVITY_VEHICLE_TYPES.map((t) => [t, 0])) as Record<ActivityVehicleType, number>;
  const hourly = Array.from({ length: 24 }, (_, hour) => ({ hour, ...zero() }));
  const daily = new Map<string, { date: string } & Record<ActivityVehicleType, number>>();
  for (let d = dayOf(c.from); d <= dayOf(c.to); d++) daily.set(dateOf(d), { date: dateOf(d), ...zero() });
  const perType = zero();
  const stays: Record<ActivityVehicleType, number[]> = { sedan: [], suv: [], pickup: [], hatchback: [], van: [], ev: [] };

  rows.forEach((s) => {
    if (s.vehicleType === null) return; // The camera did not classify it: counted in the KPIs, not in the type views.
    const id = TYPE_ID[s.vehicleType];
    hourly[Number(s.entryAt.slice(11, 13))][id] += 1;
    const day = daily.get(s.entryAt.slice(0, 10));
    if (day) day[id] += 1;
    perType[id] += 1;
    if (s.exitAt !== null) stays[id].push(stayMinutes(s));
  });
  const typed = ACTIVITY_VEHICLE_TYPES.reduce((sum, t) => sum + perType[t], 0);

  return {
    kpis: {
      entries: rows.length,
      entriesPerDay: Math.round(rows.length / days),
      exits: exited.length,
      parkedNow: rows.length - exited.length,
      avgStayMin: Math.round(average(exited.map((s) => stayMinutes(s)))),
      avgStayBasis: exited.length,
      rows: rows.length,
    },
    types: ACTIVITY_VEHICLE_TYPES.map((id) => ({
      id,
      label: TYPE_META[id].label,
      vehicles: perType[id],
      sharePct: typed === 0 ? 0 : Math.round((perType[id] / typed) * 1000) / 10,
      avgStayMin: Math.round(average(stays[id])),
    })),
    total: {
      vehicles: typed,
      sharePct: typed === 0 ? 0 : 100,
      avgStayMin: Math.round(average(ACTIVITY_VEHICLE_TYPES.flatMap((t) => stays[t]))),
    },
    heatGrid: { days: ACTIVITY_DAYS, values },
    hourlyByType: hourly,
    dailyByType: [...daily.values()],
  };
}

/** The stored data plus the live cars for the default criteria (so the page matches Figma at the start); computed from the sessions otherwise. */
export function getSummary(rows: readonly Session[], c: Criteria, live: LiveDelta, today: string): Summary {
  return isDefaultCriteria(c, today) ? applyActivityDelta(SEED_DATA, live, today) : computeSummary(rows, c);
}

/**
 * The stored 7-day data moved forward so its last day is `today`, plus the live cars that entered in those 7 days.
 * A live car is counted like a row of the table: by its entry day. The average stays are weighted by the stored
 * counts (the stored per-type count of exited cars is not known, so its vehicle count stands for it).
 * With no live car the result is the stored data (only the dates of the daily bars move).
 */
export function applyActivityDelta(base: ActivityData, live: LiveDelta, today: string): Summary {
  const shift = dayOf(today) - dayOf(SEED_END);
  const from = shiftDate(today, 1 - DAY_COUNT);
  const rows = live.sessions.filter((s) => s.entryAt.slice(0, 10) >= from && s.entryAt.slice(0, 10) <= today);
  const dailyByType = base.dailyByType.map((d) => ({ ...d, date: shiftDate(d.date, shift) }));
  const { kpis, types, total, heatGrid, hourlyByType } = base;
  if (rows.length === 0) return { kpis, types, total, heatGrid, hourlyByType, dailyByType };

  const exited = rows.filter((s) => s.exitAt !== null);
  const stayOf = (list: readonly Session[]) => list.reduce((sum, s) => sum + stayMinutes(s), 0);
  const weighted = (avg: number, count: number, extra: readonly Session[]) =>
    count + extra.length === 0 ? 0 : Math.round((avg * count + stayOf(extra)) / (count + extra.length));

  const typed = rows.filter((s) => s.vehicleType !== null);
  const perType = new Map(ACTIVITY_VEHICLE_TYPES.map((id) => [id, typed.filter((s) => TYPE_ID[s.vehicleType as VehicleType] === id)]));
  const totalVehicles = total.vehicles + typed.length;

  const values = heatGrid.values.map((row) => [...row]);
  rows.forEach((s) => (values[weekdayIndex(s.entryAt.slice(0, 10))][Number(s.entryAt.slice(11, 13))] += 1));
  const hourly = hourlyByType.map((h) => ({ ...h }));
  const daily = dailyByType.map((d) => ({ ...d }));
  typed.forEach((s) => {
    const id = TYPE_ID[s.vehicleType as VehicleType];
    hourly[Number(s.entryAt.slice(11, 13))][id] += 1;
    const day = daily.find((d) => d.date === s.entryAt.slice(0, 10));
    if (day) day[id] += 1;
  });

  const entries = kpis.entries + rows.length;
  return {
    kpis: {
      entries,
      entriesPerDay: Math.round(entries / DAY_COUNT),
      exits: kpis.exits + exited.length,
      parkedNow: kpis.parkedNow + rows.length - exited.length,
      avgStayMin: weighted(kpis.avgStayMin, kpis.avgStayBasis, exited),
      avgStayBasis: kpis.avgStayBasis + exited.length,
      rows: kpis.rows + rows.length,
    },
    types: types.map((t) => {
      const mine = perType.get(t.id) ?? [];
      const vehicles = t.vehicles + mine.length;
      return {
        ...t,
        vehicles,
        sharePct: totalVehicles === 0 ? 0 : Math.round((vehicles / totalVehicles) * 1000) / 10,
        avgStayMin: weighted(t.avgStayMin, t.vehicles, mine.filter((s) => s.exitAt !== null)),
      };
    }),
    total: {
      vehicles: totalVehicles,
      sharePct: totalVehicles === 0 ? 0 : 100,
      avgStayMin: weighted(total.avgStayMin, total.vehicles, typed.filter((s) => s.exitAt !== null)),
    },
    heatGrid: { ...heatGrid, values },
    hourlyByType: hourly,
    dailyByType: daily,
  };
}

/** Money of the live payments inside the 7 days that end today, by the type of the car that paid (the compare card's revenue). */
export function liveRevenueByType(live: LiveDelta, sessions: readonly Session[], today: string): Partial<Record<ActivityVehicleType, number>> {
  const from = shiftDate(today, 1 - DAY_COUNT);
  const byId = new Map(sessions.map((s) => [s.id, s]));
  const out: Partial<Record<ActivityVehicleType, number>> = {};
  live.payments.forEach((p: Payment) => {
    const day = p.paidAt.slice(0, 10);
    const type = byId.get(p.sessionId)?.vehicleType;
    if (day < from || day > today || !type) return;
    const id = TYPE_ID[type];
    out[id] = (out[id] ?? 0) + p.amount;
  });
  return out;
}

/** The busiest cell of the grid; the first one wins a tie. */
export function heatPeak(grid: Summary["heatGrid"]): { day: string; hour: number; value: number } {
  let best = { day: grid.days[0], hour: 0, value: 0 };
  grid.values.forEach((row, d) =>
    row.forEach((value, hour) => {
      if (value > best.value) best = { day: grid.days[d], hour, value };
    }),
  );
  return best;
}

/** Y axis of the stacked charts: four steps, 35 apart for busy charts like Figma 14 (0 – 140). */
export function axisTicks(max: number): number[] {
  const step = max > 28 ? 35 * Math.ceil(max / 140) : max > 8 ? 5 * Math.ceil(max / 20) : Math.max(1, Math.ceil(max / 4));
  return Array.from({ length: 5 }, (_, i) => i * step);
}

/** The "1,395 รายการ" of the result bar and table footer: the seed count for the default criteria, the real count otherwise. */
export const totalRows = (rows: readonly Session[], c: Criteria, summary: Summary, today: string) =>
  isDefaultCriteria(c, today) ? summary.kpis.rows : rows.length;
