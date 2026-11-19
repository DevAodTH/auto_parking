"use client";

/**
 * Actions ของ Demo ที่สร้าง session รถเข้า คำนวณยอด mock จ่าย QR และบันทึกเวลาออก
 * อ่านค่าล่าสุดจาก Settings/Session/Payment stores ก่อนทำรายการ เพื่อรองรับการเปลี่ยน
 * ข้อมูลจากแท็บอื่น; การบันทึกจริงมอบให้ createSession/updateSession/recordMockPayment
 * ซึ่ง persist ผ่าน domain stores ใน localStorage ตามกติกากลาง ไม่แตะ storage ในไฟล์นี้
 * Demo นี้เป็นข้อมูลจำลอง ไม่เรียกกล้อง ไม้กั้น หรือ payment gateway จริง
 */
import { THAI_PROVINCES } from "@/components/functions";
import type { Building } from "@/db/floors/floors";
import { pickDemoParkingSlot } from "@/db/floors/demo-parking-store";
import { getLatestParkingLayout } from "@/db/floors/parking-layout-store";
import { slotTypePreference } from "@/db/floors/demo-slot-match";
import type { Payment } from "@/db/payments/payments";
import { getFreshStoredPayments, recordMockPayment } from "@/db/payments/payments-store";
import { GATES, VEHICLE_TYPES, type Session, type VehicleType } from "@/db/sessions/session-schema";
import { settingsForSession } from "@/db/settings/session-rate";
import { amountDueAtExit, getStoredSettings, type Settings } from "@/db/settings/settings";
import { formatPlate } from "@/utils/plate";
import {
  createSession,
  getFreshStoredSessions,
  updateSession,
} from "@/db/sessions/sessions-store";

const pad = (value: number) => String(value).padStart(2, "0");

/** ใช้ local getters: toISOString() จะเลื่อนเวลาของ datetime-local เป็น UTC */
/** The field of a Kiosk Demo form that an error is about, so the form can mark it and move focus there. */
export type DemoField = "plate" | "province" | "vehicleType" | "building" | "entryTime" | "exitSession" | "exitTime";

/** An error with a message for the user and the field to point at. */
export class DemoFormError extends Error {
  constructor(
    message: string,
    readonly field: DemoField,
  ) {
    super(message);
    this.name = "DemoFormError";
  }
}

export function localDateTimeInput(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function sessionTimeFromInput(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(value);
  // Round-trip ตรวจวันไม่มีจริง เช่น 30 ก.พ. รวมถึงเวลา local ที่ไม่มีจริง
  if (!Number.isFinite(date.getTime()) || localDateTimeInput(date) !== value) return null;
  return value.replace("T", " ");
}

type SaveResult = { session: Session };

/** เวลาของ session ("YYYY-MM-DD HH:mm" หรือค่า datetime-local) เป็น Date เวลา local */
function toDate(value: string): Date {
  return new Date(`${value.slice(0, 10)}T${value.slice(11, 16)}:00`);
}

export function saveDemoEntry(input: {
  plate: string;
  province: string;
  vehicleType: VehicleType;
  /** The building to park in; the first building when left out. */
  buildingId?: string;
  entryTime: string;
}): SaveResult {
  const plate = formatPlate(input.plate);
  if (!plate) throw new DemoFormError("กรุณากรอกทะเบียนรถ", "plate");
  if (!THAI_PROVINCES.includes(input.province)) throw new DemoFormError("กรุณาเลือกจังหวัดจากรายการ", "province");
  if (!VEHICLE_TYPES.includes(input.vehicleType)) throw new DemoFormError("กรุณาเลือกประเภทรถ", "vehicleType");
  const buildings = getLatestParkingLayout();
  const buildingId = input.buildingId ?? buildings[0]?.id;
  if (buildingId === undefined || !buildings.some((building) => building.id === buildingId)) throw new DemoFormError("กรุณาเลือกอาคารจากรายการ", "building");
  const entryAt = sessionTimeFromInput(input.entryTime);
  if (!entryAt) throw new DemoFormError("กรุณาระบุเวลาเข้าให้ถูกต้อง", "entryTime");

  // Refresh cache ก่อน createSession; store ตรวจ schema/timeline กับทั้ง runtime และ Customer seed
  getFreshStoredSessions();
  const spot = pickDemoParkingSlot(slotTypePreference(input.vehicleType), buildingId);
  let session: Session;
  try {
    session = createSession({
      plate,
      province: input.province,
      entryAt,
      vehicleType: input.vehicleType,
      floor: spot.floorId,
      slot: spot.slotId,
      demoParking: spot,
      exitAt: null,
      entryGate: GATES[0],
      exitGate: null,
      entryImage: null,
      fee: null,
    });
  } catch (error) {
    if (error instanceof Error && error.message !== "Cannot create an invalid parking session") throw error;
    throw new DemoFormError("บันทึกไม่สำเร็จ: ทะเบียนและจังหวัดนี้มีรอบจอดทับซ้อนกัน กรุณาตรวจสอบเวลาเข้าและรอบจอดเดิม", "plate");
  }
  return { session };
}

function openSession(sessionId: string): Session {
  // ใช้ข้อมูลสดแทน session จาก render เพื่อกันบันทึกซ้ำหลังอีกแท็บเพิ่งบันทึกออก
  const current = getFreshStoredSessions().find((session) => session.id === sessionId);
  if (!current) throw new DemoFormError("ไม่พบรายการรถ กรุณาเลือกรถอีกครั้ง", "exitSession");
  if (current.exitAt !== null) throw new DemoFormError("รถคันนี้ออกจากลานจอดแล้ว กรุณาเลือกรถอีกครั้ง", "exitSession");
  return current;
}

/** ยอดที่ต้องจ่ายถ้ารถคันนี้ออกเวลา exitStamp ("YYYY-MM-DD HH:mm") จากรายการชำระและ Settings ที่ให้มา (ใช้ทั้งตอน render และตอนบันทึก) */
export function amountDueFor(
  session: Session,
  payments: readonly Pick<Payment, "sessionId" | "paidAt">[],
  settings: Settings,
  exitStamp: string,
  buildings: readonly Building[],
): number {
  const paidTimes = payments.filter((payment) => payment.sessionId === session.id).map((payment) => payment.paidAt).sort();
  const last = paidTimes[paidTimes.length - 1];
  return amountDueAtExit({ entryAt: session.entryAt, exitAt: toDate(exitStamp), lastPaidAt: last ? toDate(last) : null, settings: settingsForSession(settings, session, buildings) });
}

/** ยอดที่ต้องจ่ายถ้ารถออกเวลานี้ นับรายการชำระล่าสุดจาก storage (รวมที่จ่ายจาก /pay ในอีกแท็บ) */
export function demoAmountDue(sessionId: string, exitTime: string): number {
  const current = openSession(sessionId);
  const exitStamp = sessionTimeFromInput(exitTime);
  if (!exitStamp) throw new DemoFormError("กรุณาระบุเวลาออกให้ถูกต้อง", "exitTime");
  return amountDueFor(current, getFreshStoredPayments(), getStoredSettings(), exitStamp, getLatestParkingLayout());
}

/** ชำระจำลอง (QR) เต็มยอดที่ค้าง ณ เวลาออกที่เลือก ไม่ลง Audit Logs */
export function payDemoExit(sessionId: string, exitTime: string): Payment {
  const due = demoAmountDue(sessionId, exitTime);
  if (due <= 0) throw new Error("ไม่มียอดค้างชำระ");
  return recordMockPayment({
    sessionId,
    amount: due,
    method: "qr",
    paidAt: toDate(sessionTimeFromInput(exitTime)!),
    source: "kiosk",
    audit: false,
  });
}

export function saveDemoExit(sessionId: string, exitTime: string): SaveResult {
  const current = openSession(sessionId);
  const exitAt = sessionTimeFromInput(exitTime);
  if (!exitAt) throw new DemoFormError("กรุณาระบุเวลาออกให้ถูกต้อง", "exitTime");
  if (exitAt < current.entryAt) throw new DemoFormError("เวลาออกต้องไม่ก่อนเวลาเข้า", "exitTime");
  const due = demoAmountDue(sessionId, exitTime);
  if (due > 0) throw new Error(`ยังไม่ชำระค่าจอด ${due} บาท กรุณาชำระก่อนบันทึกเวลาออก`);

  let session: Session;
  try {
    session = updateSession(current.id, { exitAt, exitGate: GATES[0] });
  } catch (error) {
    if (error instanceof Error && error.message !== "Cannot save an invalid parking session") throw error;
    throw new Error("บันทึกเวลาออกไม่สำเร็จ กรุณาตรวจสอบรอบจอดและลองอีกครั้ง");
  }
  return { session };
}
