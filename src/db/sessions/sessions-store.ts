"use client";

/**
 * Runtime store ของ session ที่เกิด/แก้ระหว่าง demo ใน Customer และ Kiosk ทางออก
 * ค่าเริ่มต้นมาจาก sessions.json; Customer seed ถูกรวมไว้ตรวจความถูกต้อง แต่ไม่ได้เขียนทับ seed
 * createStore("sessions") จัดการ localStorage, validation และการ sync ข้ามแท็บ
 */
import { useMemo, useSyncExternalStore } from "react";

import { createStore } from "@/db/store";
import { newSessionId } from "@/utils/id";
import { getCustomerSessions } from "@/db/customer/customer";
import { getFloors, hasSlot } from "@/db/floors/floors";
import { getParkingLayout } from "@/db/floors/parking-layout-store";
import data from "./sessions.json";
import { createSessionListValidator, loadSessions } from "./session-schema";
import type { Session } from "./session-schema";
import { releaseDemoParkingSlot } from "@/db/floors/demo-parking-store";

// A stored session may point at a slot that was later deleted from the edited layout, or at one
// that only the edited layout has. Accept both, so editing the layout never resets the sessions.
const validateStoredSessions = createSessionListValidator(
  // รับช่องที่มีทั้งใน seed และผังล่าสุด เพื่อไม่ reset session เมื่อผู้ดูแลแก้ผัง
  (floor, slot) =>
    hasSlot(getFloors(), floor, slot) || hasSlot(getParkingLayout(), floor, slot),
);

function isStoredSessionList(value: unknown): value is readonly Session[] {
  if (!validateStoredSessions(value)) return false;
  // IDs ใน runtime ถูกนำออกก่อนรวม customer seed เพื่อไม่ปฏิเสธ seed ที่มี ID ซ้ำ
  const storedIds = new Set(value.map((session) => session.id));
  const customerSeed = getCustomerSessions().filter(
    (session) => !storedIds.has(session.id),
  );
  return validateStoredSessions([...customerSeed, ...value]);
}

const SEED = loadSessions(data);
// ใช้แยก seed ออกจาก runtime ใน useRuntimeSessions() โดยไม่แก้ seed ที่เก็บใน store
const SEED_SESSION_IDS = new Set(SEED.map((session) => session.id));
const store = createStore<readonly Session[]>({
  domain: "sessions",
  seed: SEED,
  validate: isStoredSessionList,
});

export function getStoredSessions(): readonly Session[] {
  return store.get();
}

/** อ่าน storage ล่าสุดก่อนคำสั่ง Demo เผื่อ event จากอีกแท็บยังมาไม่ถึง */
export function getFreshStoredSessions(): readonly Session[] {
  return store.getFresh();
}

export function ensureCustomerSession(sessionId: string): Session {
  // คืน runtime ที่มีอยู่ก่อน; ป้องกันเพิ่ม seed ซ้ำเมื่อหลาย flow อ้าง session เดียวกัน
  // อ่านจาก storage ล่าสุดก่อนเขียนทุกครั้ง เพื่อไม่ทับสิ่งที่อีกแท็บเพิ่งบันทึก (event ของอีกแท็บมาช้ากว่า)
  const stored = store.getFresh();
  const existing = stored.find((session) => session.id === sessionId);
  if (existing) return existing;

  const seededSession = getCustomerSessions().find(
    (session) => session.id === sessionId,
  );
  if (!seededSession) {
    throw new Error(`Parking session ${sessionId} does not exist`);
  }

  const next = [...stored, seededSession];
  if (!isStoredSessionList(next)) throw new Error("Cannot save an invalid parking session");
  store.set(next);
  return seededSession;
}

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
  const next = [...store.getFresh(), session];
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
  if (closesDemo) {
    if (!store.setPersisted(next)) throw new Error("บันทึก Session ลง Browser Storage ไม่สำเร็จ");
  } else store.set(next);
  if (closesDemo && updated.demoParking) {
    try { releaseDemoParkingSlot(updated.demoParking); }
    catch (error) { store.set(sessions); throw error; }
  }
  return updated;
}
