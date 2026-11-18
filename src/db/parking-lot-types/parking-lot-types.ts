/**
 * Schema และ seed ของประเภทลานจอด (เช่น อาคาร)
 * Settings UI แก้ผ่าน parking-lot-types-store.ts; ID ใช้ผูกค่าจอดและประเภทช่องจอด
 */
import data from "./parking-lot-types.json";

// อาคารหนึ่งรายการมีเพียง ID สำหรับอ้างอิง และชื่อที่แสดงใน Settings
export type ParkingLotType = {
  id: string; // รหัสคงที่หรือ UUID ใช้เชื่อมกับราคาและประเภทช่องจอด
  name: string; // ชื่ออาคารที่ผู้ดูแลเห็นใน dropdown และฟอร์ม
};

// ข้อมูลตั้งต้นจาก JSON; store จะใช้รายการนี้ตอนยังไม่มีข้อมูลที่ผู้ดูแลบันทึก
export const PARKING_LOT_TYPES: readonly ParkingLotType[] = data;

// ตรวจชื่อและ ID ก่อนนำข้อมูลจาก store มาใช้
function isParkingLotType(value: unknown): value is ParkingLotType {
  // ปฏิเสธ null และค่าที่ไม่ใช่ object ก่อนอ่าน property
  if (typeof value !== "object" || value === null) return false;
  // มอง field เป็น unknown จนกว่าจะตรวจชนิดของแต่ละค่าเสร็จ
  const type = value as Record<string, unknown>;
  return (
    // ID ต้องเป็นข้อความที่ไม่ว่าง
    typeof type.id === "string" &&
    type.id !== "" &&
    // ชื่อต้องเป็นข้อความ ไม่ว่าง และไม่มีช่องว่างหัวท้าย
    typeof type.name === "string" &&
    type.name !== "" &&
    type.name === type.name.trim()
  );
}

export function isParkingLotTypeList(
  value: unknown,
): value is readonly ParkingLotType[] {
  return (
    // ค่าใน store ต้องเป็น array และทุกแถวต้องผ่านการตรวจรายตัว
    Array.isArray(value) &&
    value.every(isParkingLotType) &&
    // ID ต้องไม่ซ้ำ เพราะใช้เป็น key อ้างอิงใน Settings และค่าจอด
    new Set(value.map((type) => type.id)).size === value.length &&
    // ชื่อต้องไม่ซ้ำโดยไม่แยกตัวพิมพ์ เพื่อไม่ให้มีอาคารชื่อเดียวกันต่าง case
    new Set(value.map((type) => type.name.toLocaleLowerCase())).size === value.length
  );
}
