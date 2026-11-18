"use client";

/**
 * รวมข้อมูลตั้งต้นจาก customer-sessions.json (ผ่าน customer.ts) กับ session ที่เกิดระหว่างใช้งานใน browser
 * PaySearchView ใช้ผลรวมนี้ค้นด้วยทะเบียน/จังหวัด และ PaySessionCheckoutView ใช้ session ID เปิด checkout
 * session ใน seed กับ runtime อาจมี ID ต่างกัน จึงเทียบด้วยข้อมูลการเข้าจอด แล้วให้ runtime ที่ใหม่กว่าทับ seed
 * ตัว seed เป็นข้อมูลอ่านอย่างเดียว; writes ทำผ่าน sessions-store/payments-store และ createStore
 */

import { useMemo } from "react";

import { getCustomerSessions } from "./customer";
import { useRuntimeSessions } from "@/db/sessions/sessions-store";
import type { Session } from "@/db/sessions/session-schema";

// สร้าง key ที่แทน "การเข้าจอดหนึ่งครั้ง" ไม่ใช่ตัวรถถาวร:
// seed และ runtime อาจสร้าง ID คนละค่า แต่ทะเบียน จังหวัด เวลาเข้า และประตูเข้าตรงกัน
// ใช้ NUL คั่น field เพื่อไม่ให้ค่าต่อกันแบบกำกวม (เช่น "AB"+"C" กับ "A"+"BC")
function getVisitKey(session: Session) {
  return `${session.plate}\0${session.province}\0${session.entryAt}\0${session.entryGate}`;
}

// Hook กลางที่หน้า Customer ใช้แทนการอ่าน seed และ runtime แยกกันเอง
export function useCustomerSessions() {
  // subscribe กับ session store; เมื่อมีการสร้าง/แก้ session หรือ sync ข้ามแท็บ React จะ render ใหม่
  const sessions = useRuntimeSessions();
  return useMemo(() => {
    // customer seed เป็นรายการเริ่มต้นที่คงที่; map ทำให้หา/แทน session ของการเข้าจอดเดียวกันได้
    const byId = new Map(
      getCustomerSessions().map((session) => [getVisitKey(session), session]),
    );
    // ใส่ runtime ทีหลัง: ถ้าเป็น visit เดียวกับ seed จะใช้สถานะ/ข้อมูลล่าสุดจาก store
    sessions.forEach((session) => byId.set(getVisitKey(session), session));
    // คืน array สำหรับค้นจากหน้าจอ; seed ที่ไม่มีคู่ runtime ยังคงอยู่ ส่วน runtime ใหม่จะถูกเพิ่มต่อท้าย
    return [...byId.values()];
    // seed ไม่เปลี่ยนระหว่าง session นี้ จึงคำนวณผลรวมใหม่เมื่อ runtime sessions เปลี่ยนเท่านั้น
  }, [sessions]);
}
