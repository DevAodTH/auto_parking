import type { Building, Floor } from "@/db/floors/floors";
import type { Session } from "@/db/sessions/session-schema";
import { shiftDate } from "@/utils/thai-date";

import type { HeatMapData, HeatMapPeriod, HeatPanel, HeatSlot } from "./heat-map-model";

/** One stay of a car in a slot: the unit the heat map counts. */
export type Visit = { slotId: string; entryAt: string; exitAt: string | null };

const DAYS: Record<HeatMapPeriod, number> = { "7d": 7, "30d": 30, "90d": 90 };

const minutesOf = (stamp: string) => Date.parse(`${stamp.slice(0, 10)}T${stamp.slice(11, 16)}:00Z`) / 60_000;
const minutesBetween = (from: string, to: string) => Math.max(0, minutesOf(to) - minutesOf(from));

/**
 * The visits (seed and live cars alike) that started a stay in a slot of this floor during the period, which ends today.
 * A car of the demo names its building; a car without one belongs to the first building (the seed layout).
 */
export function heatVisits(
  sessions: readonly Session[],
  building: Building,
  floor: Floor,
  buildings: readonly Building[],
  period: HeatMapPeriod,
  today: string,
): Visit[] {
  const from = shiftDate(today, 1 - DAYS[period]);
  const slotIds = new Set(floor.slots.map((slot) => slot.id));
  return sessions.flatMap((session) => {
    const day = session.entryAt.slice(0, 10);
    const buildingId = session.demoParking?.buildingId ?? buildings[0]?.id;
    if (session.floor !== floor.id || buildingId !== building.id) return [];
    if (!session.slot || !slotIds.has(session.slot) || day < from || day > today) return [];
    return [{ slotId: session.slot, entryAt: session.entryAt, exitAt: session.exitAt }];
  });
}

const range = (values: readonly number[]) => ({ min: Math.min(...values), max: Math.max(...values) });

/**
 * The heat data of a floor for a period, from its visits alone: for every slot of the floor the visits, the hours (a car
 * still parked counts up to `now`; the total of a slot is rounded to whole hours), the rate (hours of the period used),
 * the start-hour chart and the mean stay of the cars that left; and the legend that sets the colours.
 */
export function buildHeatData(floor: Floor, period: HeatMapPeriod, visits: readonly Visit[], now: string): HeatMapData {
  const days = DAYS[period];
  const bySlot = new Map<string, Visit[]>();
  visits.forEach((visit) => bySlot.set(visit.slotId, [...(bySlot.get(visit.slotId) ?? []), visit]));

  const slots: Record<string, HeatSlot> = {};
  const panels: Record<string, HeatPanel> = {};
  for (const { id } of floor.slots) {
    const list = bySlot.get(id) ?? [];
    const hours = Math.round(list.reduce((sum, v) => sum + minutesBetween(v.entryAt, v.exitAt ?? now), 0) / 60);
    const rate = Math.round((hours / (days * 24)) * 1000) / 10;
    const left = list.filter((v) => v.exitAt !== null);
    const startHours = Array.from({ length: 24 }, () => 0);
    list.forEach((v) => (startHours[Number(v.entryAt.slice(11, 13))] += 1));
    slots[id] = { count: list.length, hours, rate };
    panels[id] = {
      count: list.length,
      hours,
      ratePct: rate,
      avgStayMin: left.length ? Math.round(left.reduce((sum, v) => sum + minutesBetween(v.entryAt, v.exitAt as string), 0) / left.length) : null,
      startHours,
    };
  }

  const ids = floor.slots.map((slot) => slot.id);
  const of = (read: (slot: HeatSlot) => number) => (ids.length ? range(ids.map((id) => read(slots[id]))) : { min: 0, max: 0 });
  return {
    header: `ชั้น ${floor.name} · ${days} วันล่าสุด · ${visits.length.toLocaleString("en-US")} ครั้งที่จอด`,
    total: visits.length,
    legend: { count: of((s) => s.count), hours: of((s) => s.hours), rate: of((s) => s.rate) },
    slots,
    panels,
  };
}
