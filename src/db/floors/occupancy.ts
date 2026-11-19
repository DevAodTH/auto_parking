/**
 * Occupancy of the parking layout comes from the cars, not from the stored layout: a slot that is
 * "free" in the layout shows as "occupied" while a car that has not left is parked in it. The layout
 * keeps only what the admin sets (free / disabled / unknown, or occupied by hand to simulate a sensor),
 * so the result of `applyOccupancy` is for display and must never be saved back.
 */
import type { Session } from "@/db/sessions/session-schema";
import type { Building } from "./floors";

const keyOf = (buildingId: string, floorId: string, slotId: string) => `${buildingId}/${floorId}/${slotId}`;

/** The id of the building a car is in: the one a Demo car recorded, else the first building with its floor. */
export function buildingIdOfSession(layout: readonly Building[], session: Session): string | undefined {
  if (session.demoParking) return session.demoParking.buildingId;
  return layout.find((building) => building.floors.some((floor) => floor.id === session.floor))?.id;
}

/** "building/floor/slot" of every parked car whose slot exists in `layout`. */
export function parkedSlotKeys(layout: readonly Building[], sessions: readonly Session[]): ReadonlySet<string> {
  const existing = new Set<string>();
  for (const building of layout) for (const floor of building.floors) for (const slot of floor.slots) {
    existing.add(keyOf(building.id, floor.id, slot.id));
  }
  const keys = new Set<string>();
  for (const session of sessions) {
    if (session.exitAt !== null || session.floor === null || session.slot === null) continue;
    const building = buildingIdOfSession(layout, session);
    if (building === undefined) continue;
    const key = keyOf(building, session.floor, session.slot);
    if (existing.has(key)) keys.add(key);
  }
  return keys;
}

/** Shows parked cars as occupied slots. Returns `layout` itself when no free slot changes. */
export function applyOccupancy(layout: readonly Building[], sessions: readonly Session[]): readonly Building[] {
  const parked = parkedSlotKeys(layout, sessions);
  if (parked.size === 0) return layout;
  let changed = false;
  const next = layout.map((building) => ({
    ...building,
    floors: building.floors.map((floor) => ({
      ...floor,
      slots: floor.slots.map((slot) => {
        if (slot.status !== "free" || !parked.has(keyOf(building.id, floor.id, slot.id))) return slot;
        changed = true;
        return { ...slot, status: "occupied" as const };
      }),
    })),
  }));
  return changed ? next : layout;
}
