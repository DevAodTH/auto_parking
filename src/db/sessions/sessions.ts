/**
 * API อ่าน session seed สำหรับหน้า Admin และจุดตรวจ schema ฝั่ง server
 * ข้อมูลเริ่มจาก sessions.json (รวมรถ Customer 22 คัน) โดยเลื่อนวันตามนาฬิกาเครื่อง (seed-shift.ts); หน้าใช้งานอ่านผ่าน useSessions()
 * การสร้างหรือแก้ session ที่เกิดระหว่างใช้งานต้องผ่าน sessions-store.ts
 */
import data from "./sessions.json";
import { SEED_SHIFT_DAYS, shiftSessions } from "@/db/clock/seed-shift";
import { loadSessions } from "./session-schema";
import type { Session } from "./session-schema";

export {
  GATES,
  isSessionList,
  loadSessions,
  VEHICLE_TYPES,
} from "./session-schema";
export type { Gate, Session, VehicleType } from "./session-schema";

const SESSIONS: readonly Session[] = loadSessions(shiftSessions(data as readonly Session[], SEED_SHIFT_DAYS));

/** คืน seed รถหลักแบบ immutable; ไม่รวมรายการที่เกิดใน browser store */
export function getSessions(): readonly Session[] {
  return SESSIONS;
}

/** session ที่ exitAt เป็น null คือรถที่ยังจอดอยู่ ตามสถานะรถที่ระบบรองรับ */
export function isParked(session: Session): boolean {
  return session.exitAt === null;
}
