/**
 * รายชื่อธนาคารที่อนุญาตใน Mobile Banking mock ตาม Customer frame 17.10
 * banks.json เก็บ ID และชื่อสำหรับเลือก/บันทึก payment; โลโก้ไฟล์อยู่ใน public/banks
 * PayMethodView ใช้ getBanks() เพื่อสร้างตัวเลือก และ payments schema ตรวจ bank ID จากรายการนี้
 * รายการธนาคารเป็น seed คงที่ ไม่มี store/localStorage สำหรับแก้รายการระหว่างใช้งาน
 */
import data from "./banks.json";

export type Bank = {
  /** รหัสคงที่ใน banks.json; ใช้เป็น key ของโลโก้, query bank และ Payment.bank */
  id: string;
  /** ชื่อไทยที่แสดงในตัวเลือกและปุ่มยืนยันของ Customer */
  name: string;
};

const isText = (v: unknown): v is string => typeof v === "string" && v !== "";

function isBank(value: unknown): value is Bank {
  if (typeof value !== "object" || value === null) return false;
  const b = value as Record<string, unknown>;
  return isText(b.id) && isText(b.name);
}

export function isBankList(value: unknown): value is readonly Bank[] {
  return (
    Array.isArray(value) &&
    value.every(isBank) &&
    new Set(value.map((b: Bank) => b.id)).size === value.length
  );
}

/** Validates the seed and returns it deep-frozen. Throws naming the file when it is invalid. */
export function loadBanks(input: unknown): readonly Bank[] {
  if (!isBankList(input)) throw new Error("banks.json is invalid");
  return Object.freeze(input.map((b) => Object.freeze({ ...b })));
}

export const BANKS: readonly Bank[] = loadBanks(data);

/** คืนรายการธนาคาร seed แบบ immutable; ไม่มีรายการธนาคาร runtime */
export function getBanks(): readonly Bank[] {
  return BANKS;
}
