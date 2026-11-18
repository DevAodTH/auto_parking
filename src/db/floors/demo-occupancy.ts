/**
 * Migration for layouts saved by the old Demo, which marked the slot of a parked car `occupied` and tagged
 * it with `demoClaimId`. Now the cars decide occupancy, so those tags and the statuses they made go away;
 * a slot the admin set occupied by hand has no tag and stays. Returns `value` itself when nothing is tagged.
 */
export function clearDemoOccupancy(value: unknown): unknown {
  if (!Array.isArray(value)) return value;
  const tagged = value.some((building) => Array.isArray(building?.floors) && building.floors.some((floor: { slots?: unknown[] }) =>
    Array.isArray(floor?.slots) && floor.slots.some((slot) => !!slot && typeof slot === "object" && "demoClaimId" in slot)));
  if (!tagged) return value;
  return value.map((building) => ({ ...building, floors: Array.isArray(building?.floors) ? building.floors.map((floor: { slots?: unknown[] }) => ({
    ...floor,
    slots: Array.isArray(floor.slots) ? floor.slots.map((slot) => {
      if (!slot || typeof slot !== "object" || !("demoClaimId" in slot)) return slot;
      const { demoClaimId: _claim, ...rest } = slot as { demoClaimId: string; status: string };
      void _claim;
      return { ...rest, status: rest.status === "occupied" ? "free" : rest.status };
    }) : floor.slots,
  })) : building.floors }));
}
