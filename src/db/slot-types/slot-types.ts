/**
 * Schema และ seed ของประเภทช่องจอด
 * Settings UI ใช้รายการนี้เป็นค่าเริ่มต้น ส่วนการแก้ไขระหว่างใช้งานผ่าน slot-types-store.ts
 */
import data from "./slot-types.json";

export type SlotType = {
  id: string; // รหัสอ้างอิงที่ผังและ Settings ใช้ผูกกับประเภทนี้
  name: string; // ชื่อประเภทที่ผู้ดูแลกำหนดและผู้ใช้เห็น
  parkingLotTypeId?: string; // ID อาคารที่ประเภทนี้สังกัด; ไม่มีได้กับข้อมูลรุ่นเก่า
  /** ชื่อไอคอน lucide ที่ใช้แสดงประเภทในผังและหน้าตั้งค่า */
  icon: string;
  /** ชื่อ color token จาก DESIGN-STYLE.md ห้ามเก็บค่าสี hex */
  color: string;
  /** ความกว้างตั้งต้นของช่องประเภทนี้ หน่วยเป็นเมตร */
  width: number;
  /** ความยาวตั้งต้นของช่องประเภทนี้ หน่วยเป็นเมตร */
  length: number;
};

// Guard ย่อยสำหรับข้อความที่ต้องไม่ว่าง และขนาดที่ต้องเป็นเลข finite มากกว่าศูนย์
const isText = (v: unknown): v is string => typeof v === "string" && v !== "";
const isSize = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;

// ตรวจ object ทีละฟิลด์ก่อนยอมรับเป็น SlotType จาก seed หรือ store
function isSlotType(value: unknown): value is SlotType {
  if (typeof value !== "object" || value === null) return false;
  const t = value as Record<string, unknown>;
  return (
    isText(t.id) &&
    isText(t.name) &&
    (t.parkingLotTypeId === undefined || isText(t.parkingLotTypeId)) &&
    isText(t.icon) &&
    isText(t.color) &&
    isSize(t.width) &&
    isSize(t.length)
  );
}

// ตรวจรายการทั้งชุดและบังคับให้ ID ไม่ซ้ำ เพื่อใช้เป็น key อ้างอิงในผัง
export function isSlotTypeList(value: unknown): value is readonly SlotType[] {
  return (
    Array.isArray(value) &&
    value.every(isSlotType) &&
    new Set(value.map((t) => t.id)).size === value.length
  );
}

/** ตรวจข้อมูล seed และคืนสำเนาที่ freeze แล้ว; ถ้ารูปแบบผิดจะ throw ตั้งแต่โหลดโมดูล */
export function loadSlotTypes(input: unknown): readonly SlotType[] {
  // ถ้า seed ผิด schema ให้แจ้ง error ตอนโหลด ไม่ส่งข้อมูลที่ใช้ไม่ได้ต่อไป
  if (!isSlotTypeList(input)) throw new Error("slot-types.json is invalid");
  // clone และ freeze แต่ละรายการ เพื่อไม่ให้ consumer เปลี่ยนค่า seed โดยตรง
  return Object.freeze(input.map((t) => Object.freeze({ ...t })));
}

// รายการ seed ที่ผ่าน validation ใช้เป็นข้อมูลเริ่มต้นของ store
export const SLOT_TYPES: readonly SlotType[] = loadSlotTypes(data);

// อ่าน seed อย่างเดียว; รายการที่ผู้ใช้เพิ่มหรือแก้ให้ใช้ useSlotTypes()
export function getSlotTypes(): readonly SlotType[] {
  return SLOT_TYPES;
}
