import type { Building, SlotStatus } from "@/db/floors/floors";
import { getVehicleComparison, type ActivityVehicleType } from "@/db/reports/reports";
import { getSessions } from "@/db/sessions/sessions";
import type { SlotType } from "@/db/slot-types/slot-types";

export type SlotCounts = Record<SlotStatus, number> & { total: number };

/** Slot counts over every floor (Dashboard "ช่องว่างตอนนี้" / "ช่องจอดตอนนี้"). */
export function slotCounts(buildings: readonly Building[]): SlotCounts {
  const out: SlotCounts = { free: 0, occupied: 0, disabled: 0, unknown: 0, total: 0 };
  for (const b of buildings)
    for (const f of b.floors)
      for (const s of f.slots) {
        out[s.status] += 1;
        out.total += 1;
      }
  return out;
}

export type FreeByTypeRow = { id: string; label: string; free: number; total: number };

/** "ว่างแยกตามประเภท": one row per slot type that has slots, in slot-type order; unknown types are skipped. */
export function freeByType(buildings: readonly Building[], slotTypes: readonly SlotType[]): FreeByTypeRow[] {
  const slots = buildings.flatMap((b) => b.floors.flatMap((f) => f.slots));
  return slotTypes.flatMap((t) => {
    const mine = slots.filter((s) => s.type === t.id);
    if (mine.length === 0) return [];
    return [{ id: t.id, label: t.name, free: mine.filter((s) => s.status === "free").length, total: mine.length }];
  });
}

export type SlotAlert = { status: "unknown" | "disabled"; ids: string[]; reasons: string[] };

/** "แจ้งเตือน": the slots that are unknown or disabled, with the note each carries. */
export function slotAlerts(buildings: readonly Building[]): SlotAlert[] {
  const slots = buildings.flatMap((b) => b.floors.flatMap((f) => f.slots));
  return (["unknown", "disabled"] as const).flatMap((status) => {
    const hit = slots.filter((s) => s.status === status);
    if (hit.length === 0) return [];
    return [
      {
        status,
        ids: hit.map((s) => s.id).sort(),
        reasons: [...new Set(hit.map((s) => s.note).filter((n): n is string => !!n))],
      },
    ];
  });
}

export type ActivityRow = {
  id: string;
  event: "entry" | "exit";
  entryTime: string;
  /** null = still parked. */
  exitTime: string | null;
  plate: string;
  province: string;
  vehicleType: string | null;
  /** null = not paid yet. */
  fee: number | null;
};

/** One row per movement; exited sessions have both an entry and an exit event. */
export function recentActivity(): ActivityRow[] {
  const rows: ActivityRow[] = [];

  for (const session of getSessions()) {
    const entryTime = session.entryAt.slice(11, 16);
    const exitTime = session.exitAt ? session.exitAt.slice(11, 16) : null;

    rows.push({
      id: `${session.id}:entry`,
      event: "entry",
      entryTime,
      exitTime,
      plate: session.plate,
      province: session.province,
      vehicleType: session.vehicleType,
      fee: session.fee,
    });

    if (exitTime) {
      rows.push({
        id: `${session.id}:exit`,
        event: "exit",
        entryTime,
        exitTime,
        plate: session.plate,
        province: session.province,
        vehicleType: session.vehicleType,
        fee: session.fee,
      });
    }
  }

  return rows.sort((a, b) => {
    const timeA = a.event === "entry" ? a.entryTime : a.exitTime ?? "";
    const timeB = b.event === "entry" ? b.entryTime : b.exitTime ?? "";
    return timeB.localeCompare(timeA);
  });
}

/** Revenue per type exists for Sedan and SUV only (the Figma comparison card). */
export function typeRevenue(): Partial<Record<ActivityVehicleType, { revenue: number; perVehicle: number }>> {
  const out: Partial<Record<ActivityVehicleType, { revenue: number; perVehicle: number }>> = {};
  for (const t of getVehicleComparison().types) out[t.id] = { revenue: t.revenue, perVehicle: t.perVehicle };
  return out;
}

/** Chart colour of a vehicle type; the colour follows the type, not its rank (DESIGN-STYLE 11). */
export const TYPE_COLOR: Record<ActivityVehicleType, { stroke: string; fill: string }> = {
  sedan: { stroke: "var(--pp-chart-1)", fill: "bg-chart-1" },
  suv: { stroke: "var(--pp-chart-2)", fill: "bg-chart-2" },
  pickup: { stroke: "var(--pp-chart-3)", fill: "bg-chart-3" },
  hatchback: { stroke: "var(--pp-chart-4)", fill: "bg-chart-4" },
  van: { stroke: "var(--pp-chart-5)", fill: "bg-chart-5" },
  ev: { stroke: "var(--pp-chart-6)", fill: "bg-chart-6" },
};
