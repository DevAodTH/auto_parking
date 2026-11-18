"use client";

import { THAI_PROVINCES } from "@/components/functions";
import { claimDemoParkingSlot, releaseDemoParkingSlot } from "@/db/floors/demo-parking-store";
import { GATES, type Session } from "@/db/sessions/session-schema";
import {
  createSession,
  getFreshStoredSessions,
  updateSession,
} from "@/db/sessions/sessions-store";

const pad = (value: number) => String(value).padStart(2, "0");

/** ใช้ local getters: toISOString() จะเลื่อนเวลาของ datetime-local เป็น UTC */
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

export function saveDemoEntry(input: {
  plate: string;
  province: string;
  entryTime: string;
}): SaveResult {
  const plate = input.plate.trim();
  if (!plate) throw new Error("กรุณากรอกทะเบียนรถ");
  if (!THAI_PROVINCES.includes(input.province)) throw new Error("กรุณาเลือกจังหวัดจากรายการ");
  const entryAt = sessionTimeFromInput(input.entryTime);
  if (!entryAt) throw new Error("กรุณาระบุเวลาเข้าให้ถูกต้อง");

  // Refresh cache ก่อน createSession; store ตรวจ schema/timeline กับทั้ง runtime และ Customer seed
  getFreshStoredSessions();
  const claim = claimDemoParkingSlot();
  let session: Session;
  try {
    session = createSession({
      plate,
      province: input.province,
      entryAt,
      vehicleType: null,
      floor: claim.floorId,
      slot: claim.slotId,
      demoParking: claim,
      exitAt: null,
      entryGate: GATES[0],
      exitGate: null,
      entryImage: null,
      fee: null,
    });
  } catch (error) {
    releaseDemoParkingSlot(claim);
    if (error instanceof Error && error.message !== "Cannot create an invalid parking session") throw error;
    throw new Error("บันทึกไม่สำเร็จ: ทะเบียนและจังหวัดนี้มีรอบจอดทับซ้อนกัน กรุณาตรวจสอบเวลาเข้าและรอบจอดเดิม");
  }
  return { session };
}

export function saveDemoExit(sessionId: string, exitTime: string): SaveResult {
  // ใช้ข้อมูลสดแทน session จาก render เพื่อกันบันทึกซ้ำหลังอีกแท็บเพิ่งบันทึกออก
  const current = getFreshStoredSessions().find((session) => session.id === sessionId);
  if (!current) throw new Error("ไม่พบรายการรถ กรุณาเลือกรถอีกครั้ง");
  if (current.exitAt !== null) throw new Error("รถคันนี้ออกจากลานจอดแล้ว กรุณาเลือกรถอีกครั้ง");
  const exitAt = sessionTimeFromInput(exitTime);
  if (!exitAt) throw new Error("กรุณาระบุเวลาออกให้ถูกต้อง");
  if (exitAt < current.entryAt) throw new Error("เวลาออกต้องไม่ก่อนเวลาเข้า");

  let session: Session;
  try {
    session = updateSession(current.id, { exitAt, exitGate: GATES[0] });
  } catch (error) {
    if (error instanceof Error && error.message !== "Cannot save an invalid parking session") throw error;
    throw new Error("บันทึกเวลาออกไม่สำเร็จ กรุณาตรวจสอบรอบจอดและลองอีกครั้ง");
  }
  return { session };
}
