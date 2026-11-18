import type { Building, Floor, Slot } from "@/db/floors/floors";

export const HEAT_MAP_PERIODS = ["7d", "30d", "90d"] as const;
export type HeatMapPeriod = (typeof HEAT_MAP_PERIODS)[number];

/** `rate` is the percent of the hours of the period a slot was used, to one decimal. */
export type HeatSlot = { count: number; hours: number; rate: number };
type Range = { min: number; max: number };

/** The "selected slot" card: the numbers of one slot and the visits that started in each hour 00–23. */
export type HeatPanel = {
  count: number;
  hours: number;
  ratePct: number;
  /** Average stay per visit in minutes over the cars that left; null when none has left. */
  avgStayMin: number | null;
  startHours: readonly number[];
};

/** The heat data of one floor and one period: a value for every slot of the floor. */
export type HeatMapData = {
  header: string;
  total: number;
  /** The range of each metric over the slots of the floor; it sets the colours. */
  legend: { count: Range; hours: Range; rate: Range };
  slots: Readonly<Record<string, HeatSlot>>;
  panels: Readonly<Record<string, HeatPanel>>;
};

export type HeatMetric = "count" | "hours" | "rate";
export type HeatQuery = {
  /** Default "count". */
  metric?: HeatMetric;
  /** Slot-type id from slot-types.json (the type filter), e.g. "ev". */
  type?: string;
};
export type RankedSlot = { id: string; type: string; value: number };

/** Everything the page keeps in the URL (`?building=&floor=&period=&metric=&type=&slot=`). */
export type HeatState = {
  buildingId: string;
  floorName: string;
  period: HeatMapPeriod;
  metric: HeatMetric;
  /** A slot-type id, or null for "ทุกประเภทช่อง". */
  type: string | null;
  /** The slot opened in the detail card, or null for the default one. */
  slot: string | null;
};

export const PERIOD_OPTIONS: readonly { value: HeatMapPeriod; label: string; days: number }[] = [
  { value: "7d", label: "7 วัน", days: 7 },
  { value: "30d", label: "30 วัน", days: 30 },
  { value: "90d", label: "90 วัน", days: 90 },
];

export const METRIC_OPTIONS: readonly { value: HeatMetric; label: string }[] = [
  { value: "count", label: "จำนวนครั้ง" },
  { value: "hours", label: "ชั่วโมงจอดรวม" },
  { value: "rate", label: "อัตราการใช้" },
];

export const ALL_TYPES = "all";

type RawParams = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export function buildingOf(buildings: readonly Building[], id: string | undefined): Building {
  return buildings.find((b) => b.id === id) ?? buildings[0];
}

export function floorOf(building: Building, name: string | undefined): Floor {
  const sorted = [...building.floors].sort((a, b) => a.order - b.order);
  return sorted.find((f) => f.name === name) ?? sorted.find((f) => f.name === "B1") ?? sorted[0];
}

/** Turns raw search params into a valid state: anything unknown falls back to the default. */
export function parseHeatQuery(params: RawParams, buildings: readonly Building[]): HeatState {
  const building = buildingOf(buildings, first(params.building));
  const floor = floorOf(building, first(params.floor));
  const period = HEAT_MAP_PERIODS.find((p) => p === first(params.period)) ?? "30d";
  const metric = METRIC_OPTIONS.find((m) => m.value === first(params.metric))?.value ?? "count";
  const type = floor.slots.some((s) => s.type === first(params.type)) ? (first(params.type) ?? null) : null;
  const slot = floor.slots.some((s) => s.id === first(params.slot)) ? (first(params.slot) ?? null) : null;
  return { buildingId: building.id, floorName: floor.name, period, metric, type, slot };
}

/** The type filter in effect: null when the layout no longer has a slot of that type on the shown floor. */
export function effectiveType(type: string | null, onFloor: Record<string, number>): string | null {
  return type !== null && onFloor[type] ? type : null;
}

/** The slot opened in the detail card when none is chosen: the most used one of the floor, the first one when none was used. */
export function defaultSlotId(floor: Floor, data: HeatMapData): string | null {
  let best: { id: string; count: number } | null = null;
  for (const slot of floor.slots) {
    const count = data.slots[slot.id]?.count ?? 0;
    if (best === null || count > best.count) best = { id: slot.id, count };
  }
  return best?.id ?? null;
}

/** Heat level 1–6: the legend range cut into six equal steps. */
export function heatLevel(value: number, range: { min: number; max: number }): number {
  if (range.max <= range.min) return 1;
  const step = Math.floor(((value - range.min) / (range.max - range.min)) * 6) + 1;
  return Math.min(6, Math.max(1, step));
}

/** A slot the heat data does not know (added in the layout editor) counts as 0. */
export function slotValue(data: HeatMapData, slotId: string, metric: HeatMetric): number {
  return data.slots[slotId]?.[metric] ?? 0;
}

const num = (n: number) => n.toLocaleString("th-TH");

/** "185 ครั้ง" · "465 ชม." · "64.5%" */
export function formatMetric(metric: HeatMetric, value: number): string {
  if (metric === "rate") return `${value}%`;
  return `${num(value)} ${metric === "count" ? "ครั้ง" : "ชม."}`;
}

/** "3 ชม. 05 น." · "59 นาที" */
export function formatStay(minutes: number): string {
  if (minutes < 60) return `${minutes} นาที`;
  return `${Math.floor(minutes / 60)} ชม. ${String(minutes % 60).padStart(2, "0")} น.`;
}

export type SlotStats = {
  count: number;
  hours: number;
  /** Percent, to one decimal. */
  rate: number;
  /** Minutes per visit over the cars that left; null when none has left. */
  avgStayMin: number | null;
};

/** The numbers of one slot for the card and the hover; a slot the data does not hold (added in the layout editor) is zero. */
export function getSlotStats(data: HeatMapData, slotId: string): SlotStats {
  const slot = data.slots[slotId];
  return {
    count: slot?.count ?? 0,
    hours: slot?.hours ?? 0,
    rate: slot?.rate ?? 0,
    avgStayMin: data.panels[slotId]?.avgStayMin ?? null,
  };
}

export const formatRate = (rate: number): string => `${rate.toFixed(1)}%`;

// ---------------------------------------------------------------------------
// Rankings of the slots of a floor by one metric
// ---------------------------------------------------------------------------

const SLOT_ROWS = ["A", "B", "C", "D"] as const;

/**
 * The given slots that match the query, most used first. Ties keep slot-id order. A slot with no data (for example one
 * added in the layout editor) counts as 0.
 */
function ranked(data: HeatMapData, slots: readonly Slot[], { metric = "count", type }: HeatQuery = {}): RankedSlot[] {
  const out: RankedSlot[] = [];
  for (const s of slots) {
    if (type !== undefined && s.type !== type) continue;
    out.push({ id: s.id, type: s.type, value: data.slots[s.id]?.[metric] ?? 0 });
  }
  return out.sort((a, b) => b.value - a.value || (a.id < b.id ? -1 : 1));
}

/** The "ใช้บ่อยที่สุด" list (default 6). */
export function mostUsedSlots(data: HeatMapData, slots: readonly Slot[], query: HeatQuery & { limit?: number } = {}): RankedSlot[] {
  return ranked(data, slots, query).slice(0, query.limit ?? 6);
}

/** The "ใช้น้อยที่สุด" list (default 5): the tail of the ranking, least used first. */
export function leastUsedSlots(data: HeatMapData, slots: readonly Slot[], query: HeatQuery & { limit?: number } = {}): RankedSlot[] {
  return ranked(data, slots, query).slice(-(query.limit ?? 5)).reverse();
}

export type RowAverage = { row: string; slots: number; mean: number; average: number };

/** "ค่าเฉลี่ยตามแถว": slot count, exact mean and the mean rounded half up. */
export function getRowAverages(data: HeatMapData, slots: readonly Slot[], query: HeatQuery = {}): RowAverage[] {
  const list = ranked(data, slots, query);
  return SLOT_ROWS.map((row) => {
    const values = list.filter((s) => s.id.startsWith(`${row}-`)).map((s) => s.value);
    const mean = values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
    return { row, slots: values.length, mean, average: Math.round(mean) };
  });
}

/** "อันดับ n / N": the position in the ranked list. `null` when the slot is outside the query. */
export function getSlotRank(
  data: HeatMapData,
  slotId: string,
  slots: readonly Slot[],
  query: HeatQuery = {},
): { rank: number; of: number } | null {
  const list = ranked(data, slots, query);
  const index = list.findIndex((s) => s.id === slotId);
  return index < 0 ? null : { rank: index + 1, of: list.length };
}

/** "ชั้น B1 · 30 วัน" scope text shared by the export toast, the audit entry and the sheet. */
export function scopeText(floorName: string, period: HeatMapPeriod): string {
  const days = PERIOD_OPTIONS.find((p) => p.value === period)?.days ?? 0;
  return `ชั้น ${floorName} · ${days} วัน`;
}
