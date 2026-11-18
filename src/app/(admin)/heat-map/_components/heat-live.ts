import type { Building, Floor } from "@/db/floors/floors";
import { shiftDate } from "@/db/reports/live";
import { getAverageStayMinutes, type HeatMapData, type HeatMapPeriod, type HeatPanel, type HeatSlot } from "@/db/reports/reports";
import type { Session } from "@/db/sessions/session-schema";

/** One live stay of a car in a slot: the unit the heat map counts. */
export type Visit = { slotId: string; entryAt: string; exitAt: string | null };

const DAYS: Record<HeatMapPeriod, number> = { "7d": 7, "30d": 30, "90d": 90 };

const minutesOf = (stamp: string) => Date.parse(`${stamp.slice(0, 10)}T${stamp.slice(11, 16)}:00Z`) / 60_000;
const minutesBetween = (from: string, to: string) => Math.max(0, minutesOf(to) - minutesOf(from));

/**
 * The live cars (not in a seed) that started a stay in a slot of this floor during the period. A car of the demo
 * names its building; a car without one belongs to the first building (the seed layout).
 */
export function liveVisits(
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
 * The stored heat data of a floor and period plus the live visits: counts, hours (rounded per slot), rates, the
 * legend ranges (which set the colours), the detail-card panels and the header. With no visits it is the stored data;
 * with no stored data (a floor Figma has no frame for) it is built from the visits alone. A car still parked counts
 * its hours up to `now`; the average stay is weighted by the stored visit count and counts only cars that left.
 */
export function applyHeatDelta(
  base: HeatMapData | null,
  period: HeatMapPeriod,
  floor: Floor,
  visits: readonly Visit[],
  now: string,
): HeatMapData | null {
  if (visits.length === 0) return base;
  const days = DAYS[period];
  const slots: Record<string, HeatSlot> = { ...base?.slots };
  const rateExact: Record<string, number> = { ...base?.rateExact };
  const panels: Record<string, HeatPanel> = { ...base?.panels };

  const bySlot = new Map<string, Visit[]>();
  visits.forEach((visit) => bySlot.set(visit.slotId, [...(bySlot.get(visit.slotId) ?? []), visit]));

  bySlot.forEach((list, id) => {
    const was = slots[id] ?? { count: 0 };
    const count = was.count + list.length;
    const hours = Math.round((was.hours ?? 0) + list.reduce((sum, v) => sum + minutesBetween(v.entryAt, v.exitAt ?? now), 0) / 60);
    const exact = Math.round((hours / (days * 24)) * 1000) / 10;
    slots[id] = { ...was, count, hours, rate: Math.round(exact) };
    rateExact[id] = exact;

    const panel = panels[id];
    const left = list.filter((v) => v.exitAt !== null);
    const leftMinutes = left.reduce((sum, v) => sum + minutesBetween(v.entryAt, v.exitAt as string), 0);
    const storedAvg = panel?.avgStayMin ?? (base ? getAverageStayMinutes(period, id, base) : null);
    const storedCount = panel?.count ?? was.count;
    const total = (storedAvg === null ? 0 : storedCount) + left.length;
    const avgStayMin = total === 0 ? 0 : Math.round(((storedAvg ?? 0) * (storedAvg === null ? 0 : storedCount) + leftMinutes) / total);
    const startHours = [...(panel?.startHours ?? Array.from({ length: 24 }, () => 0))];
    list.forEach((v) => (startHours[Number(v.entryAt.slice(11, 13))] += 1));
    panels[id] = { count, hours, ratePct: exact, avgStayMin, startHours };
  });

  // The colours follow the legend, so it is measured again over the slots that carry data (every slot of a floor with none).
  const ids = base ? Object.keys(slots) : floor.slots.map((slot) => slot.id);
  const of = (read: (id: string) => number) => range(ids.map(read));
  const total = (base?.total ?? 0) + visits.length;
  return {
    header: `ชั้น ${floor.name} · ${days} วันล่าสุด · ${total.toLocaleString("en-US")} ครั้งที่จอด`,
    total,
    legend: {
      count: of((id) => slots[id]?.count ?? 0),
      hours: of((id) => slots[id]?.hours ?? 0),
      // 30 days keeps one-decimal rates (Figma); 7 and 90 days keep whole percents.
      rate: of((id) => (period === "30d" ? (rateExact[id] ?? 0) : (slots[id]?.rate ?? 0))),
    },
    slots,
    rateExact,
    panels,
  };
}
