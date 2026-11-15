import data from "./parking-lot-types.json";

// อาคารหนึ่งรายการมีเพียง ID สำหรับอ้างอิง และชื่อที่แสดงใน Settings
export type ParkingLotType = {
  id: string;
  name: string;
};

export const PARKING_LOT_TYPES: readonly ParkingLotType[] = data;

// ตรวจชื่อและ ID ก่อนนำข้อมูลจาก store มาใช้
function isParkingLotType(value: unknown): value is ParkingLotType {
  if (typeof value !== "object" || value === null) return false;
  const type = value as Record<string, unknown>;
  return (
    typeof type.id === "string" &&
    type.id !== "" &&
    typeof type.name === "string" &&
    type.name !== "" &&
    type.name === type.name.trim()
  );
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
