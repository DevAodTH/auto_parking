import data from "./parking-lot-types.json";

export type ParkingLotType = {
  id: string;
  name: string;
};

const isText = (value: unknown): value is string =>
  typeof value === "string" && value.trim() !== "";

function isParkingLotType(value: unknown): value is ParkingLotType {
  if (typeof value !== "object" || value === null) return false;
  const type = value as Record<string, unknown>;
  return isText(type.id) && isText(type.name) && type.name === type.name.trim();
}

export function isParkingLotTypeList(
  value: unknown,
): value is readonly ParkingLotType[] {
  return (
    Array.isArray(value) &&
    value.every(isParkingLotType) &&
    new Set(value.map((type) => type.id)).size === value.length &&
    new Set(value.map((type) => type.name.toLocaleLowerCase())).size === value.length
  );
}

export function loadParkingLotTypes(input: unknown): readonly ParkingLotType[] {
  if (!isParkingLotTypeList(input)) {
    throw new Error("parking-lot-types.json is invalid");
  }
  return Object.freeze(input.map((type) => Object.freeze({ ...type })));
}

export const PARKING_LOT_TYPES = loadParkingLotTypes(data);

/** Server-safe seed read. Client components should use useParkingLotTypes(). */
export function getParkingLotTypes(): readonly ParkingLotType[] {
  return PARKING_LOT_TYPES;
}
