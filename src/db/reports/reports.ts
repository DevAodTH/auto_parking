import { getFloors, type Slot } from "@/db/floors/floors";
import activityData from "./activity.json";
import heatMapData from "./heat-map.json";

// Pre-aggregated numbers for the report pages, exactly as Figma shows them.
// One JSON file = one page = one types/validator/loader block below.

const rec = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === "string" && v !== "";
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0;
const isInt = (v: unknown): v is number => isNum(v) && Number.isInteger(v);
const sameKeys = (obj: Record<string, unknown>, keys: readonly string[]) =>
  Object.keys(obj).length === keys.length && keys.every((k) => k in obj);

function deepFreeze<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

/** Validates a seed and returns a deep-frozen copy. Throws naming the file when it is invalid. */
function load<T>(file: string, input: unknown, isValid: (v: unknown) => v is T): T {
  if (!isValid(input)) throw new Error(`${file} is invalid`);
  return deepFreeze(structuredClone(input));
}

// ---------------------------------------------------------------------------
// Heat map (Figma 15 – 15.8): floor B1, one entry per period Figma has a frame for.
// ---------------------------------------------------------------------------

export const HEAT_MAP_PERIODS = ["7d", "30d", "90d"] as const;
export type HeatMapPeriod = (typeof HEAT_MAP_PERIODS)[number];

/** `rate` is a whole percent; `rateExact` keeps the one-decimal value for display. */
export type HeatSlot = { count: number; hours?: number; rate?: number };
type Range = { min: number; max: number };

/** The "selected slot" card as Figma shows it; the start-hour bars are read from the node names (exact). */
export type HeatPanel = {
  count: number;
  hours: number;
  ratePct: number;
  /** Average stay per visit in minutes, as printed on the card. */
  avgStayMin: number;
  /** Visits that started in each hour 00–23. */
  startHours: readonly number[];
};

export type HeatMapData = {
  header: string;
  total: number;
  legend: { count: Range; hours?: Range; rate?: Range };
  slots: Readonly<Record<string, HeatSlot>>;
  /** One-decimal rates used for hover, panel, lists, and heat-map color levels. */
  rateExact?: Readonly<Record<string, number>>;
  panels: Readonly<Record<string, HeatPanel>>;
};

type HeatMapFile = { periods: Readonly<Record<HeatMapPeriod, HeatMapData>> };

const isRange = (v: unknown): v is Range => rec(v) && isNum(v.min) && isNum(v.max);

function slotIdsOfB1(): string[] {
  const b1 = getFloors()[0]?.floors.find((f) => f.id === "b1");
  return b1 ? b1.slots.map((s) => s.id) : [];
}

function isPanel(v: unknown): v is HeatPanel {
  return (
    rec(v) &&
    isInt(v.count) &&
    isInt(v.hours) &&
    isNum(v.ratePct) &&
    isInt(v.avgStayMin) &&
    Array.isArray(v.startHours) &&
    v.startHours.length === 24 &&
    v.startHours.every(isInt)
  );
}

function isHeatMapData(v: unknown, period: HeatMapPeriod, slotIds: readonly string[]): v is HeatMapData {
  if (!rec(v) || !isText(v.header) || !isInt(v.total)) return false;
  if (!rec(v.legend) || !isRange(v.legend.count)) return false;
  const full = period === "30d"; // the seed has full per-slot metrics for 30 days; other ranges are derived below
  if (full ? !isRange(v.legend.hours) || !isRange(v.legend.rate) : "hours" in v.legend || "rate" in v.legend) return false;
  if (!rec(v.slots) || !sameKeys(v.slots, slotIds)) return false;
  const slotOk = (s: unknown) =>
    rec(s) &&
    isInt(s.count) &&
    (full
      ? isInt(s.hours) && isNum(s.rate) && Object.keys(s).length === 3
      : Object.keys(s).length === 1);
  if (!Object.values(v.slots).every(slotOk)) return false;
  if (full) {
    if (!rec(v.rateExact) || !Object.entries(v.rateExact).every(([id, r]) => slotIds.includes(id) && isNum(r))) return false;
  } else if ("rateExact" in v) return false;
  return rec(v.panels) && Object.entries(v.panels).every(([id, p]) => slotIds.includes(id) && isPanel(p));
}

function isHeatMapFile(v: unknown): v is HeatMapFile {
  if (!rec(v) || !rec(v.periods) || !sameKeys(v.periods, HEAT_MAP_PERIODS)) return false;
  const periods = v.periods;
  const slotIds = slotIdsOfB1();
  return HEAT_MAP_PERIODS.every((p) => isHeatMapData(periods[p], p, slotIds));
}

export function loadHeatMap(input: unknown): HeatMapFile {
  const source = load("heat-map.json", input, isHeatMapFile);
  const periods = { ...source.periods };
  const baseline = source.periods["30d"];

  for (const [period, days] of [["7d", 7], ["90d", 90]] as const) {
    const data = source.periods[period];
    const slots: Record<string, HeatSlot> = {};
    const rateExact: Record<string, number> = {};

    for (const [id, slot] of Object.entries(data.slots)) {
      const base = baseline.slots[id];
      const hours =
        base?.hours !== undefined && base.count > 0
          ? Math.round((slot.count * base.hours) / base.count)
          : 0;
      const exactRate = Math.round((hours / (days * 24)) * 1000) / 10;
      slots[id] = { ...slot, hours, rate: Math.round(exactRate) };
      rateExact[id] = exactRate;
    }

    const values = Object.values(slots);
    const rangeOf = (metric: "hours" | "rate"): Range => {
      const numbers = values.map((slot) => slot[metric] ?? 0);
      return { min: Math.min(...numbers), max: Math.max(...numbers) };
    };
    periods[period] = {
      ...data,
      legend: { ...data.legend, hours: rangeOf("hours"), rate: rangeOf("rate") },
      slots,
      rateExact,
    };
  }

  return deepFreeze({ periods });
}

const HEAT_MAP = loadHeatMap(heatMapData);

/** `null` for any period Figma has no frame for. */
export function getHeatMap(period: string): HeatMapData | null {
  return (HEAT_MAP_PERIODS as readonly string[]).includes(period) ? HEAT_MAP.periods[period as HeatMapPeriod] : null;
}

export type HeatMetric = "count" | "hours" | "rate";
export type HeatQuery = {
  /** Default "count". */
  metric?: HeatMetric;
  /** Slot-type id from slot-types.json (the type filter of 15.7), e.g. "ev". */
  type?: string;
};
export type RankedSlot = { id: string; type: string; value: number };

const SLOT_ROWS = ["A", "B", "C", "D"] as const;

/**
 * The given slots that match the query, most used first. Ties keep slot-id order (as Figma lists them).
 * A slot with no heat data for the period (for example one added in the layout editor) counts as 0.
 */
function ranked(period: string, slots: readonly Slot[], { metric = "count", type }: HeatQuery = {}, merged?: HeatMapData | null): RankedSlot[] {
  const data = merged ?? getHeatMap(period);
  if (!data) return [];
  const out: RankedSlot[] = [];
  for (const s of slots) {
    if (type !== undefined && s.type !== type) continue;
    out.push({ id: s.id, type: s.type, value: data.slots[s.id]?.[metric] ?? 0 });
  }
  return out.sort((a, b) => b.value - a.value || (a.id < b.id ? -1 : 1));
}

/**
 * The "ใช้บ่อยที่สุด" list (default 6). The functions below take the data of the page as an optional last argument
 * (the stored data plus the live cars); without it they read the stored data of the period.
 */
export function mostUsedSlots(period: string, slots: readonly Slot[], query: HeatQuery & { limit?: number } = {}, data?: HeatMapData | null): RankedSlot[] {
  return ranked(period, slots, query, data).slice(0, query.limit ?? 6);
}

/** The "ใช้น้อยที่สุด" list (default 5): the tail of the ranking, least used first. */
export function leastUsedSlots(period: string, slots: readonly Slot[], query: HeatQuery & { limit?: number } = {}, data?: HeatMapData | null): RankedSlot[] {
  return ranked(period, slots, query, data)
    .slice(-(query.limit ?? 5))
    .reverse();
}

export type RowAverage = { row: string; slots: number; mean: number; average: number };

/** "ค่าเฉลี่ยตามแถว": slot count, exact mean and the mean rounded half up, as printed. */
export function getRowAverages(period: string, slots: readonly Slot[], query: HeatQuery = {}, data?: HeatMapData | null): RowAverage[] {
  const list = ranked(period, slots, query, data);
  return SLOT_ROWS.map((row) => {
    const values = list.filter((s) => s.id.startsWith(`${row}-`)).map((s) => s.value);
    const mean = values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
    return { row, slots: values.length, mean, average: Math.round(mean) };
  });
}

/** "อันดับ n / N": the position in the ranked list (ties in slot-id order, as Figma). `null` when the slot is outside the query. */
export function getSlotRank(
  period: string,
  slotId: string,
  slots: readonly Slot[],
  query: HeatQuery = {},
  data?: HeatMapData | null,
): { rank: number; of: number } | null {
  const list = ranked(period, slots, query, data);
  const index = list.findIndex((s) => s.id === slotId);
  return index < 0 ? null : { rank: index + 1, of: list.length };
}

/**
 * Average stay per visit in minutes, based on the period's hours and visit count.
 */
export function getAverageStayMinutes(period: string, slotId: string, merged?: HeatMapData | null): number | null {
  const data = merged ?? getHeatMap(period);
  if (!data) return null;
  if (period !== "30d" && data.panels[slotId]) return data.panels[slotId].avgStayMin;
  const slot = data.slots[slotId];
  if (slot?.hours !== undefined && slot.count > 0) return Math.round((slot.hours * 60) / slot.count);
  return data.panels[slotId]?.avgStayMin ?? null;
}

/**
 * Usage rate in percent. `exact` is true when a one-decimal value is available.
 */
export function getSlotRate(slotId: string, period: HeatMapPeriod = "30d", merged?: HeatMapData | null): { pct: number; exact: boolean } | null {
  const data = merged ?? HEAT_MAP.periods[period];
  const exact = data.rateExact?.[slotId];
  if (exact !== undefined) return { pct: exact, exact: true };
  const rate = data.slots[slotId]?.rate;
  return rate === undefined ? null : { pct: rate, exact: false };
}

// ---------------------------------------------------------------------------
// Activity Log (Figma 14, 14.9): the default 7-day range only.
// ---------------------------------------------------------------------------

export const ACTIVITY_VEHICLE_TYPES = ["sedan", "suv", "pickup", "hatchback", "van", "ev"] as const;
export type ActivityVehicleType = (typeof ACTIVITY_VEHICLE_TYPES)[number];
export const ACTIVITY_DAYS = ["จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส.", "อา."] as const;

type TypeCounts = Readonly<Record<ActivityVehicleType, number>>;

export type ActivityData = {
  period: { from: string; to: string; label: string };
  kpis: {
    entries: number;
    entriesPerDay: number;
    exits: number;
    parkedNow: number;
    /** Minutes. */
    avgStayMin: number;
    /** "จาก 1,367 คันที่ออกแล้ว" */
    avgStayBasis: number;
    /** "1,395 รายการ" */
    rows: number;
  };
  /** The "สรุปตามประเภทรถ" table. Share is a percent; stay is in minutes. */
  types: readonly { id: ActivityVehicleType; label: string; vehicles: number; sharePct: number; avgStayMin: number }[];
  total: { vehicles: number; sharePct: number; avgStayMin: number };
  /** Average entries per hour: `values[day][hour]`, days จ.–อา., hours 00–23. */
  heatGrid: { days: readonly string[]; values: readonly (readonly number[])[] };
  /** Stacked bars "ตามชั่วโมง": values are the node names of the Figma bars (exact). */
  hourlyByType: readonly ({ hour: number } & TypeCounts)[];
  /** Stacked bars "ตามวัน" (14.9). */
  dailyByType: readonly ({ date: string } & TypeCounts)[];
};

const isTypeCounts = (v: Record<string, unknown>) => ACTIVITY_VEHICLE_TYPES.every((t) => isInt(v[t]));

function isActivityData(v: unknown): v is ActivityData {
  if (!rec(v)) return false;
  const { period, kpis, types, total, heatGrid, hourlyByType, dailyByType } = v;
  return (
    rec(period) &&
    isText(period.from) &&
    isText(period.to) &&
    isText(period.label) &&
    rec(kpis) &&
    ["entries", "entriesPerDay", "exits", "parkedNow", "avgStayMin", "avgStayBasis", "rows"].every((k) => isInt(kpis[k])) &&
    Array.isArray(types) &&
    types.length === ACTIVITY_VEHICLE_TYPES.length &&
    types.every(
      (t, i) =>
        rec(t) &&
        t.id === ACTIVITY_VEHICLE_TYPES[i] &&
        isText(t.label) &&
        isInt(t.vehicles) &&
        isNum(t.sharePct) &&
        isInt(t.avgStayMin),
    ) &&
    rec(total) &&
    isInt(total.vehicles) &&
    isNum(total.sharePct) &&
    isInt(total.avgStayMin) &&
    rec(heatGrid) &&
    Array.isArray(heatGrid.days) &&
    heatGrid.days.length === ACTIVITY_DAYS.length &&
    heatGrid.days.every((d, i) => d === ACTIVITY_DAYS[i]) &&
    Array.isArray(heatGrid.values) &&
    heatGrid.values.length === ACTIVITY_DAYS.length &&
    heatGrid.values.every((row) => Array.isArray(row) && row.length === 24 && row.every(isInt)) &&
    Array.isArray(hourlyByType) &&
    hourlyByType.length === 24 &&
    hourlyByType.every((h, i) => rec(h) && h.hour === i && isTypeCounts(h)) &&
    Array.isArray(dailyByType) &&
    dailyByType.length === 7 &&
    dailyByType.every((d) => rec(d) && isText(d.date) && isTypeCounts(d))
  );
}

export function loadActivity(input: unknown): ActivityData {
  return load("activity.json", input, isActivityData);
}

const ACTIVITY = loadActivity(activityData);

/** Defaults to the stored 10–16 Nov range; any other range returns `null`. */
export function getActivity(from: string = ACTIVITY.period.from, to: string = ACTIVITY.period.to): ActivityData | null {
  return from === ACTIVITY.period.from && to === ACTIVITY.period.to ? ACTIVITY : null;
}

/** The busiest cell of the heat grid ("หนาแน่นที่สุด พ. 08:00–08:59 เฉลี่ย 31.0 คัน/ชม."). First one wins a tie. */
export function getActivityPeak(): { day: string; hour: number; value: number } {
  let best = { day: ACTIVITY.heatGrid.days[0], hour: 0, value: -1 };
  ACTIVITY.heatGrid.values.forEach((row, d) =>
    row.forEach((value, hour) => {
      if (value > best.value) best = { day: ACTIVITY.heatGrid.days[d], hour, value };
    }),
  );
  return best;
}

// ---------------------------------------------------------------------------
// Financial Overview: the types of its numbers. They are computed from the payments (financial-live-data.ts).
// ---------------------------------------------------------------------------

export type FinancialPeriod =
  | { kind: "day"; date: string }
  | { kind: "month"; month: string }
  | { kind: "year"; year: number };

/** `text` is the wording; `pct` is absent when there is no previous period to compare with. */
export type FinancialDelta = { pct?: number; text: string };

export const FINANCIAL_SERIES_UNITS = ["hour", "day", "month"] as const;
export type FinancialSeriesUnit = (typeof FINANCIAL_SERIES_UNITS)[number];

/** Keys are slot-type ids from slot-types.json. Values are baht. */
export const FINANCIAL_SLOT_TYPES = ["car", "ev", "accessible", "vip"] as const;
export type FinancialSlotType = (typeof FINANCIAL_SLOT_TYPES)[number];

export const FINANCIAL_DURATIONS = ["le1h", "1to3h", "3to6h", "gt6h"] as const;
export type FinancialDurationId = (typeof FINANCIAL_DURATIONS)[number];

export type FinancialData = {
  period: FinancialPeriod;
  /** The period label printed in the header, e.g. "จ. 16 พ.ย. 2026". */
  label: string;
  kpis: {
    /** Baht. */
    revenue: number;
    payments: number;
    /** Baht per payment. */
    avgFee: number;
    /** The "ช่วงรายรับสูงสุด" card: the slice label as printed, its baht and its share of revenue in percent. */
    peak: { label: string; revenue: number; sharePct: number };
    comparison: { revenue: FinancialDelta; payments: FinancialDelta; avgFee: FinancialDelta };
  };
  /**
   * The revenue chart: hours 0–23 for a day (up to the last full hour), days 1–31 for a month,
   * months 1–12 for a year. Only the slices Figma shows are stored (2025 has Oct–Dec only).
   */
  series: { unit: FinancialSeriesUnit; points: readonly { x: number; revenue: number }[] };
  bySlotType: Readonly<Record<FinancialSlotType, number>>;
  byDuration: readonly { id: FinancialDurationId; label: string; revenue: number; count: number }[];
};
