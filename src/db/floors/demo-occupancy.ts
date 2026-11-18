/** คืนเฉพาะช่องที่ Demo ครอบครอง เมื่อ sessions ถูก reset แต่ผังถูกเก็บต่อ */
export function clearDemoOccupancy(value: unknown): unknown {
  if (!Array.isArray(value)) return value;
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
