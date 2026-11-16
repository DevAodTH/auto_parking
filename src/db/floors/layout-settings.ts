import { getFloors, type Building } from "./floors";
import type { SlotType } from "@/db/slot-types/slot-types";
import type { ParkingLotType } from "@/db/parking-lot-types/parking-lot-types";
import { positionOnFloor } from "./layout-geometry";
import { removeLegacyRoads } from "./layout-migrations";

export const MAX_SLOT_ID_LENGTH = 12;
// Existing floor IDs predate the lot-type settings. Keep their IDs (sessions refer to them).
const LEGACY_LOTS: Readonly<Record<string, string>> = { "lot-a": "bld-a", "lot-b": "bld-b" };

/** Resolve by stable ID, including layouts created before buildings were Settings records. */
export function parkingLotForBuilding(building: Building, lots: readonly ParkingLotType[]): ParkingLotType | undefined {
  return building.parkingLotTypeId
    ? lots.find((lot) => lot.id === building.parkingLotTypeId)
    : lots.find((lot) => lot.id === building.id || LEGACY_LOTS[lot.id] === building.id);
}

export function slotTypesForBuilding(building: Building, types: readonly SlotType[], lots: readonly ParkingLotType[]): readonly SlotType[] {
  const lot = parkingLotForBuilding(building, lots);
  if (!lot) return [];
  // Match Settings: old types without an owner belong to the first building only.
  return types.filter((type) => (type.parkingLotTypeId ?? lots[0]?.id) === lot.id);
}

/** Keep legacy deleted-type references readable, but reject known types owned by another building. */
export function slotTypeBuildingViolation(buildings: readonly Building[], types: readonly SlotType[], lots: readonly ParkingLotType[]): { building: string; type: string } | null {
  const known = new Map(types.map((type) => [type.id, type]));
  for (const building of buildings) {
    const allowed = new Set(slotTypesForBuilding(building, types, lots).map((type) => type.id));
    for (const floor of building.floors) for (const slot of floor.slots) {
      const type = known.get(slot.type);
      if (type && !allowed.has(type.id)) return { building: building.name, type: type.name };
    }
  }
  return null;
}

export const SLOT_TYPE_BUILDING_ERROR = "ประเภทช่องจอดนี้ไม่ได้กำหนดไว้สำหรับอาคารนี้ กรุณาเลือกประเภทช่องจอดของอาคารนี้";
const seedTotals: Record<string, number> = {};
getFloors().forEach((building) => building.floors.forEach((floor) => floor.slots.forEach((slot) => { seedTotals[slot.type] = (seedTotals[slot.type] ?? 0) + 1; })));
const DEFAULT_TOTALS = Object.freeze(seedTotals);

/** A configured total is a per-building cap, across all floors. Missing totals use the original seed. */
export function slotCapacity(totals: Readonly<Record<string, number>>, type: string): number {
  return totals[type] ?? DEFAULT_TOTALS[type] ?? 0;
}

export function projectLayout(source: readonly Building[], types: readonly SlotType[], lots: readonly ParkingLotType[]): readonly Building[] {
  // Also sanitise an open editor's old undo snapshots after a hot reload or tab update.
  source = removeLegacyRoads(source) as readonly Building[];
  const byType = new Map(types.map((type) => [type.id, type]));
  const output = source.map((building) => {
    const lot = parkingLotForBuilding(building, lots);
    const floors = building.floors.map((floor) => {
      let changed = false;
      const slots = floor.slots.map((slot) => {
        const type = byType.get(slot.type);
        if (!type || (slot.width === type.width && slot.length === type.length)) return slot;
        const point = positionOnFloor(floor, { ...slot, width: type.width, length: type.length }, slot.x, slot.y, false);
        if (!point) return slot; // Settings rejects new sizes that cannot fit; retain legacy data safely.
        changed = true;
        return { ...slot, ...point, width: type.width, length: type.length };
      });
      return changed ? { ...floor, slots } : floor;
    });
    return (lot && (building.name !== lot.name || building.parkingLotTypeId !== lot.id)) || floors.some((floor, index) => floor !== building.floors[index])
      ? { ...building, ...(lot ? { name: lot.name, parkingLotTypeId: lot.id } : {}), floors } : building;
  });
  for (const lot of lots) {
    if (output.some((building) => building.parkingLotTypeId === lot.id || building.id === lot.id || building.id === LEGACY_LOTS[lot.id])) continue;
    output.push({ id: lot.id, parkingLotTypeId: lot.id, name: lot.name, floors: [{ id: `${lot.id}-1f`, name: "1F", order: 1, width: 48, length: 32, slots: [], objects: [] }] });
  }
  return output.length === source.length && output.every((building, index) => building === source[index]) ? source : output;
}

export type CapacityViolation = { building: string; type: string; limit: number; used: number; requested: number };
export function capacityViolation(before: readonly Building[], after: readonly Building[], totals: Readonly<Record<string, number>>, restoredDefaults: readonly Building[] = []): CapacityViolation | null {
  const counts = (building: Building | undefined) => {
    const result: Record<string, number> = {};
    building?.floors.forEach((floor) => floor.slots.forEach((slot) => { result[slot.type] = (result[slot.type] ?? 0) + 1; }));
    return result;
  };
  for (const building of after) {
    const previous = counts(before.find((item) => item.id === building.id));
    const defaults = counts(restoredDefaults.find((item) => item.id === building.id));
    const next = counts(building);
    for (const [type, requested] of Object.entries(next)) {
      // A confirmed Restore may reinstate seed counts; further growth still obeys Settings.
      const used = Math.max(previous[type] ?? 0, defaults[type] ?? 0);
      const limit = slotCapacity(totals, type);
      // Existing over-capacity layouts remain editable/deletable; never allow the excess to grow.
      if (requested > limit && requested > used) return { building: building.name, type, limit, used, requested };
    }
  }
  return null;
}
