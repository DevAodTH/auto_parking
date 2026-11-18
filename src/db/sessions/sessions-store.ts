"use client";

/**
 * Runtime store ของ session ที่เกิด/แก้ระหว่าง demo ใน Customer และ Kiosk ทางออก
 * ค่าเริ่มต้นมาจาก seed ใน sessions.ts (sessions.json ที่เลื่อนวันแล้ว); Customer seed ถูกรวมไว้ตรวจความถูกต้อง แต่ไม่ได้เขียนทับ seed
 * key autoparking:v1:sessions เก็บรายการใช้งานใน browser; ถ้ายังไม่มี key จะเริ่มจาก seed
 * createStore() จัดการ localStorage, validation, memory fallback และการ sync ข้ามแท็บ
 * getters/hooks ในไฟล์นี้เป็นทางเข้าของหน้าต่าง ๆ; ห้าม component อ่าน localStorage เอง
 */
import { useMemo, useSyncExternalStore } from "react";

import { createStore } from "@/db/store";
import { newSessionId } from "@/utils/id";
import { getFloors, hasSlot } from "@/db/floors/floors";
import { getParkingLayout } from "@/db/floors/parking-layout-store";
import { parkedSlotKeys } from "@/db/floors/occupancy";
import { createSessionListValidator } from "./session-schema";
import { getSessions } from "./sessions";
import type { Session } from "./session-schema";

// A stored session may point at a slot that was later deleted from the edited layout, or at one
// that only the edited layout has. Accept both, so editing the layout never resets the sessions.
const validateStoredSessions = createSessionListValidator(
  // รับช่องที่มีทั้งใน seed และผังล่าสุด เพื่อไม่ reset session เมื่อผู้ดูแลแก้ผัง
  (floor, slot) =>
    hasSlot(getFloors(), floor, slot) || hasSlot(getParkingLayout(), floor, slot),
);

function isStoredSessionList(value: unknown): value is readonly Session[] {
  return validateStoredSessions(value);
}

const SEED = getSessions();
// ใช้แยก seed ออกจาก runtime ใน useRuntimeSessions() โดยไม่แก้ seed ที่เก็บใน store
const SEED_SESSION_IDS = new Set(SEED.map((session) => session.id));
/** Cars saved while "รถไฟฟ้า" was still a vehicle type load as Sedan; otherwise the whole saved list would be refused. */
function migrateRemovedVehicleType(value: unknown): unknown {
  if (!Array.isArray(value) || !value.some((item) => item?.vehicleType === "รถไฟฟ้า")) return value;
  return value.map((item) => (item?.vehicleType === "รถไฟฟ้า" ? { ...item, vehicleType: "Sedan" } : item));
}

const store = createStore<readonly Session[]>({
  domain: "sessions",
  seed: SEED,
  validate: isStoredSessionList,
  migrate: migrateRemovedVehicleType,
});

export function getStoredSessions(): readonly Session[] {
  return store.get();
}

/** อ่าน storage ล่าสุดก่อนคำสั่ง Demo เผื่อ event จากอีกแท็บยังมาไม่ถึง */
export function getFreshStoredSessions(): readonly Session[] {
  return store.getFresh();
}

export const subscribeSessions = store.subscribe;

export function useSessions(): readonly Session[] {
  return useSyncExternalStore(store.subscribe, store.get, store.getServerSnapshot);
}

export function useRuntimeSessions(): readonly Session[] {
  // Customer seed มี API ของตัวเอง; hook นี้คืนเฉพาะรายการที่สร้างใหม่ระหว่าง demo
  const sessions = useSessions();
  return useMemo(
    () => sessions.filter((session) => !SEED_SESSION_IDS.has(session.id)),
    [sessions],
  );
}

export function createSession(input: Omit<Session, "id">): Session {
  // ID สุ่มถูกสร้างใน store action (ไม่ใช่ระหว่าง React render)
  const session: Session = Object.freeze({ ...input, id: newSessionId() });
  // อ่านจาก storage ล่าสุดก่อนเขียน เพื่อไม่ทับรถที่อีกแท็บเพิ่งบันทึก
  const current = store.getFresh();
  // อีกแท็บอาจเพิ่งให้รถคันอื่นจอดช่องเดียวกัน: ช่องหนึ่งมีรถจอดได้คันเดียว
  const spot = session.demoParking;
  if (spot && parkedSlotKeys(getParkingLayout(), current).has(`${spot.buildingId}/${spot.floorId}/${spot.slotId}`)) {
    throw new Error(`ช่อง ${spot.slotId} มีรถจอดอยู่แล้ว กรุณาลองใหม่`);
  }
  const next = [...current, session];
  if (!isStoredSessionList(next)) throw new Error("Cannot create an invalid parking session");
  if (session.demoParking) {
    if (!store.setPersisted(next)) throw new Error("บันทึก Session ลง Browser Storage ไม่สำเร็จ");
  } else store.set(next);
  return session;
}

export function updateSession(
  sessionId: string,
  changes: Partial<Omit<Session, "id">>,
): Session {
  const sessions = store.getFresh(); // ล่าสุดจาก storage: ไม่ทับสิ่งที่อีกแท็บเพิ่งบันทึก
  const index = sessions.findIndex((session) => session.id === sessionId);
  if (index < 0) throw new Error(`Parking session ${sessionId} does not exist`);

  const updated = Object.freeze({ ...sessions[index], ...changes });
  const next = sessions.map((session, currentIndex) =>
    currentIndex === index ? updated : session,
  );
  if (!isStoredSessionList(next)) throw new Error("Cannot save an invalid parking session");
  const closesDemo = sessions[index].exitAt === null && updated.exitAt !== null && updated.demoParking;
  // รถ Demo ที่ออกต้องบันทึกลง storage ได้จริง เพราะช่องในผังว่างตาม session นี้
  if (closesDemo) {
    if (!store.setPersisted(next)) throw new Error("บันทึก Session ลง Browser Storage ไม่สำเร็จ");
  } else store.set(next);
  return updated;
}
