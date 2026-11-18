import data from "./slot-capacities.json";

export type SlotCapacities = Readonly<Record<string, number>>;
export const SLOT_CAPACITIES_DOMAIN = "slot-capacities";
export const LEGACY_SLOT_CAPACITIES = { domain: "settings", field: "totalSlotsByType" } as const;

export function isSlotCapacities(value: unknown): value is SlotCapacities {
  return typeof value === "object" && value !== null && !Array.isArray(value) &&
    Object.entries(value).every(([id, count]) => id !== "" && typeof count === "number" && Number.isSafeInteger(count) && count >= 0);
}

if (!isSlotCapacities(data)) throw new Error("slot-capacities.json is invalid");
const SEED: SlotCapacities = Object.freeze({ ...data });
export function getSlotCapacitySeed(): SlotCapacities { return SEED; }
