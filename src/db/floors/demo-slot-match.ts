import type { VehicleType } from "@/db/sessions/session-schema";

/**
 * Slot types (by id) a car of this type may be put in by the Kiosk Demo, best first.
 * Accessible, VIP and motorcycle slots are never used. An empty or exhausted list means "full".
 */
export function slotTypePreference(vehicleType: VehicleType): readonly string[] {
  if (vehicleType === "รถไฟฟ้า") return ["ev", "car"];
  if (vehicleType === "Van / MPV") return ["van", "car"];
  return ["car"];
}
