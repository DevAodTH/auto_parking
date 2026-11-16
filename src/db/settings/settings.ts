import { useSyncExternalStore } from "react";

import data from "./settings.json";
import { createStore } from "../store";
import { getSlotCapacities, setSlotCapacities, useSlotCapacities } from "@/db/slot-capacities/slot-capacities-store";
import { getSlotCapacitySeed, isSlotCapacities as isCountMap, type SlotCapacities } from "@/db/slot-capacities/slot-capacities";

/** Shared branch and parking-charge settings. */
export type Settings = {
  branchName: string; // ชื่อสาขาที่แสดงใน Sidebar, หน้าเข้าสู่ระบบ และหน้าที่เกี่ยวข้อง
  branchLogo: string | null; // โลโก้รูปแบบ data URL; null หมายถึงใช้ไอคอนสำรอง
  /** Fallback baht per started hour. Greater than 0, at most 2 decimals. */
  pricePerHour: number; // ราคาตั้งต้นเมื่ออาคารไม่มีราคาเฉพาะ
  /** Optional per-parking-lot-type hourly rates; missing entries use pricePerHour. */
  pricePerHourByParkingLotType: Readonly<Record<string, number>>; // ราคาแยกตาม ID อาคาร
  /** Total parking spaces configured for each slot type. */
  totalSlotsByType: Readonly<Record<string, number>>; // API เดิม; ข้อมูลจริงอยู่ใน store slot-capacities
  /** Initial hours free per parking session. Zero preserves the existing rate behavior. */
  freeParkingHours: number; // จำนวนชั่วโมงแรกที่ไม่คิดค่าจอด
  /** Minutes a car may take to leave after paying. */
  exitGraceMinutes: number; // เวลาที่อนุญาตให้ออกจากที่จอดหลังจ่าย
  /** Charge again, from the last payment, when a car leaves after the grace period. */
  recalcOvertime: boolean; // เปิด/ปิดการคิดค่าจอดใหม่เมื่อออกเกินเวลา
};

// รูปแบบที่อ่านจาก seed หรือ store; ฟิลด์ใหม่เป็น optional เพื่อรองรับข้อมูลเดิม
type StoredSettings = {
  branchName: string; // ต้องมีชื่อสาขาเสมอ
  branchLogo?: string | null; // ข้อมูลรุ่นเก่าอาจไม่มีฟิลด์โลโก้
  pricePerHour: number; // ราคาตั้งต้นเป็นฟิลด์จำเป็น
  pricePerHourByParkingLotType?: Readonly<Record<string, number>>; // บางรุ่นยังไม่มีราคาแยกอาคาร
  totalSlotsByType?: Readonly<Record<string, number>>; // บางรุ่นยังไม่มีจำนวนช่องที่ตั้งไว้
  freeParkingHours?: number; // ใช้ค่า 0 หากข้อมูลรุ่นเก่าไม่มีชั่วโมงฟรี
  exitGraceMinutes: number; // เวลาผ่อนผันต้องกำหนดไว้ในข้อมูล
  recalcOvertime: boolean; // สวิตช์คิดค่าจอดใหม่ต้องเป็น true/false
};

// ตรวจว่าตัวเลขมีทศนิยมไม่เกิน 2 ตำแหน่ง โดยเผื่อความคลาดเคลื่อนของ floating point
const hasTwoDecimalsAtMost = (n: number) => Math.abs(Math.round(n * 100) - n * 100) < 1e-9;

// ราคาเป็น number ที่ finite, มากกว่า 0 และไม่เกินสองตำแหน่งทศนิยม
const isHourlyRate = (value: unknown): value is number =>
  // ปฏิเสธ string, null และค่าชนิดอื่นก่อนตรวจทางคณิตศาสตร์
  typeof value === "number" &&
  // ปฏิเสธ NaN และ Infinity
  Number.isFinite(value) &&
  // อัตราค่าจอดต้องเป็นค่าบวก
  value > 0 &&
  // จำกัดจำนวนทศนิยมให้เหมือนเงื่อนไขในฟอร์ม Settings
  hasTwoDecimalsAtMost(value);

// ตรวจรูปแบบ object ก่อนตรวจค่าภายใน map เพื่อให้ rate และจำนวนช่องใช้ guard เดียวกัน
function isObjectMap(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isRateMap(value: unknown): value is Readonly<Record<string, number>> {
  return (
    // ต้องเป็น object ที่ไม่ใช่ null หรือ array
    isObjectMap(value) &&
    // ทุก key ต้องเป็น ID และค่าของแต่ละ ID ต้องเป็นราคา valid
    Object.entries(value).every(([id, rate]) => id !== "" && isHourlyRate(rate))
  );
}

// ตรวจข้อมูลก่อนนำ seed หรือค่าจาก localStorage ไปใช้งาน
export function isSettings(value: unknown): value is StoredSettings {
  // ป้องกันการอ่าน primitive หรือ null ในฐานะ object ของ Settings
  if (typeof value !== "object" || value === null) return false;
  // แปลงเป็น record ของ unknown เพื่อเช็กแต่ละฟิลด์ก่อนยืนยันชนิด
  const settings = value as Record<string, unknown>;
  // แยกฟิลด์ที่อาจเป็น optional เพื่อให้อ่านเงื่อนไขตรวจสอบได้ง่าย
  const branchLogo = settings.branchLogo;
  const freeParkingHours = settings.freeParkingHours;
  const exitGraceMinutes = settings.exitGraceMinutes;

  // ชื่อสาขาต้องเป็นข้อความและห้ามเป็นค่าว่าง
  if (typeof settings.branchName !== "string" || settings.branchName === "") return false;
  // โลโก้ที่ระบุไว้ต้องเป็น null หรือ data URL ของ PNG/SVG
  if (
    branchLogo !== undefined &&
    branchLogo !== null &&
    (typeof branchLogo !== "string" ||
      !/^data:image\/(?:png|svg\+xml);base64,/.test(branchLogo))
  ) {
    return false;
  }
  // ราคาตั้งต้นเป็นค่าจำเป็นและต้องผ่านเงื่อนไขราคา
  if (!isHourlyRate(settings.pricePerHour)) return false;
  // ถ้ามีราคาแยกอาคาร ต้องตรวจรูปแบบ map และราคาของทุกรายการ
  if (
    settings.pricePerHourByParkingLotType !== undefined &&
    !isRateMap(settings.pricePerHourByParkingLotType)
  ) {
    return false;
  }
  // ถ้ามีจำนวนช่องแยกประเภท ต้องตรวจทุกค่าเป็นจำนวนเต็มไม่ติดลบ
  if (settings.totalSlotsByType !== undefined && !isCountMap(settings.totalSlotsByType)) {
    return false;
  }
  // ชั่วโมงฟรีเป็น optional แต่ถ้าระบุต้องเป็นจำนวนเต็มตั้งแต่ศูนย์
  if (
    freeParkingHours !== undefined &&
    (typeof freeParkingHours !== "number" ||
      !Number.isSafeInteger(freeParkingHours) ||
      freeParkingHours < 0)
  ) {
    return false;
  }
  // ตรวจสองฟิลด์สุดท้ายก่อนยืนยันว่าข้อมูลทั้ง object ใช้งานได้
  return (
    typeof exitGraceMinutes === "number" &&
    Number.isInteger(exitGraceMinutes) &&
    exitGraceMinutes > 0 &&
    typeof settings.recalcOvertime === "boolean"
  );
}

/** Checks the JSON seed and throws, naming the file, when it is invalid. */
export function loadSettings(input: unknown): Settings {
  if (!isSettings(input)) throw new Error("settings.json is invalid");
  return normalizeSettings(input);
}

function normalizeSettings(input: StoredSettings, totals: SlotCapacities = input.totalSlotsByType ?? {}): Settings {
  // สร้าง object ใหม่และ freeze เพื่อไม่ให้โค้ดผู้เรียกแก้ object ที่อ่านจาก store โดยตรง
  return Object.freeze({
    // คงค่าชื่อสาขาจากข้อมูลต้นทาง
    branchName: input.branchName,
    // ข้อมูลเก่าที่ไม่มีโลโก้ถูกแปลงเป็น null ให้รูปแบบ Settings คงที่
    branchLogo: input.branchLogo ?? null,
    // คงราคาตั้งต้นที่ผ่านการตรวจแล้ว
    pricePerHour: input.pricePerHour,
    // คัดลอก map เพื่อแยก object ที่ส่งกลับออกจาก object ภายใน store แล้ว freeze
    pricePerHourByParkingLotType: Object.freeze({
      ...input.pricePerHourByParkingLotType,
    }),
    // ทำแบบเดียวกันกับจำนวนช่อง; map ที่ไม่มีในข้อมูลเดิมกลายเป็น object ว่าง
    totalSlotsByType: Object.freeze({ ...totals }),
    // ใช้ 0 เมื่อข้อมูลรุ่นเก่าไม่มีชั่วโมงฟรี
    freeParkingHours: input.freeParkingHours ?? 0,
    // คงเวลาผ่อนผันหลังชำระ
    exitGraceMinutes: input.exitGraceMinutes,
    // คงค่าสวิตช์คิดค่าจอดใหม่
    recalcOvertime: input.recalcOvertime,
  });
}

// ตรวจ seed ตอน module โหลด เพื่อให้ข้อมูลตั้งต้นผิดรูปแบบแสดง error ทันที
const SEED: Settings = loadSettings(data);

// ค่าที่ผู้ดูแลแก้ไขเก็บใน store domain "settings"
const store = createStore<StoredSettings>({
  domain: "settings",
  seed: SEED,
  validate: isSettings,
});

// Server-safe seed read. Client components should call useSettings() instead.
export function getSettings(): Settings {
  // คืนสำเนาระดับบนของ seed; ใช้สำหรับอ่านฝั่ง server ไม่อ่าน browser storage
  return { ...SEED, totalSlotsByType: getSlotCapacitySeed() };
}
/** Event-handler read of current browser settings. */
export function getStoredSettings(): Settings { return normalizeSettings(store.getFresh(), getSlotCapacities()); }

/** Migrate the old implicit "total = current usage" once, so deleting slots never shrinks the limit. */
export function initializeSlotCapacities(usage: Readonly<Record<string, number>>): void {
  const totals = { ...getSlotCapacities() };
  let changed = false;
  for (const [type, count] of Object.entries(usage)) {
    if (totals[type] === undefined) { totals[type] = count; changed = true; }
  }
  if (changed) setSlotCapacities(totals);
}

// Subscribe กับ store เพื่อให้หน้า Settings และหน้าอื่นอัปเดตเมื่อค่าถูกเปลี่ยน
export function useSettings(): Settings {
  const stored = useSyncExternalStore(
    store.subscribe,
    store.get,
    store.getServerSnapshot,
  );
  const capacities = useSlotCapacities();
  return normalizeSettings(stored, capacities);
}

export function setSettings(next: Settings): void {
  // ตรวจอีกครั้งก่อนเขียน เพื่อไม่ให้ caller ส่งค่าที่ผิด schema เข้า store
  if (!isSettings(next)) throw new Error("Settings data is invalid");
  // createStore เป็นชั้นเดียวที่จัดการการบันทึกและ sync
  // Keep the public Settings API stable while persisting layout configuration separately.
  const { totalSlotsByType, ...settings } = next;
  const capacitiesPersisted = setSlotCapacities(totalSlotsByType);
  // A failed extraction must not erase the only saved capacity copy in the legacy Settings key.
  store.set(capacitiesPersisted ? settings : { ...settings, totalSlotsByType });
}

// ล้างค่าที่ผูกกับอาคารหรือประเภทที่ถูกลบ ป้องกันข้อมูลกำพร้าใน Settings
export function deleteParkingLotTypeRate(id: string): void {
  // อ่านและเติมค่า default ให้ได้ Settings รูปแบบมาตรฐานก่อนแก้ไข
  const settings = getStoredSettings();
  // ไม่มีราคาเฉพาะของ ID นี้ จึงไม่ต้องเขียนข้อมูลเดิมกลับลง store
  if (settings.pricePerHourByParkingLotType[id] === undefined) return;

  // คัดลอก map ก่อนลบ เพื่อรักษาหลัก immutable state
  const rates = { ...settings.pricePerHourByParkingLotType };
  // เอาราคาเฉพาะของอาคารที่ถูกลบออก
  delete rates[id];
  // บันทึก Settings ชุดใหม่พร้อม map ที่ไม่มี ID เก่า
  setSettings({ ...settings, pricePerHourByParkingLotType: rates });
}

export function deleteSlotTypeCapacity(id: string): void {
  // อ่าน Settings ปัจจุบันและทำให้ optional field มีค่าเริ่มต้น
  const capacities = getSlotCapacities();
  // ถ้าไม่มีจำนวนที่ตั้งไว้ ก็ไม่ต้องเขียนข้อมูลซ้ำ
  if (capacities[id] === undefined) return;

  // คัดลอก map จำนวนช่องก่อนลบ entry ที่ไม่ต้องใช้
  const totals = { ...capacities };
  // ล้างจำนวนทั้งหมดที่ผูกกับประเภทช่องนี้
  delete totals[id];
  // บันทึก Settings ใหม่โดยคงฟิลด์อื่นไว้
  setSlotCapacities(totals);
}

export function getPricePerHourForParkingLotType(
  settings: Settings,
  parkingLotTypeId: string | null,
): number {
  return (
    // ถ้ามี ID อาคารและมีราคาเฉพาะ ให้ใช้ราคานั้นก่อน
    (parkingLotTypeId
      ? settings.pricePerHourByParkingLotType[parkingLotTypeId]
      : undefined) ??
    // ถ้าไม่มี ID หรือไม่มีราคาแยก ให้ใช้ราคาตั้งต้น
    settings.pricePerHour
  );
}

/** @deprecated Use getPricePerHourForParkingLotType with a parking-lot type ID. */
export function getPricePerHourForSlotType(
  settings: Settings,
  slotTypeId: string | null,
): number {
  // รับ parameter ไว้เพื่อรองรับ call site เก่า แต่ราคาไม่ผูกกับประเภทช่องแล้ว
  void slotTypeId;
  // ใช้ราคาเริ่มต้นตามพฤติกรรม compatibility เดิม
  return settings.pricePerHour;
}

// คิดค่าจอดเป็นรายชั่วโมง โดยหักชั่วโมงฟรีและปัดเศษเวลาที่คิดเงินขึ้นเป็นชั่วโมง
export function calculateParkingCharge(
  durationMinutes: number,
  pricePerHour: number,
  freeParkingHours: number,
): { billableMinutes: number; billedHours: number; amount: number } {
  // ปัด duration ลงเป็นนาทีเต็ม; ค่าติดลบ/ไม่ finite จะถูกถือเป็นศูนย์
  const safeDuration = Number.isFinite(durationMinutes)
    ? Math.max(0, Math.floor(durationMinutes))
    : 0;
  // หักชั่วโมงฟรีออกจากเวลาจอด แต่ไม่ให้เวลาที่คิดเงินติดลบ
  const billableMinutes = Math.max(0, safeDuration - freeParkingHours * 60);
  // เศษชั่วโมงคิดเป็นหนึ่งชั่วโมงเต็มตามกติกาค่าจอด
  const billedHours = Math.ceil(billableMinutes / 60);
  return {
    // คืนเวลาที่นำไปคิดเงินจริง
    billableMinutes,
    // คืนจำนวนชั่วโมงที่เรียกเก็บหลังปัดขึ้น
    billedHours,
    // คูณชั่วโมงที่เรียกเก็บกับราคาต่อชั่วโมง
    amount: billedHours * pricePerHour,
  };
}
