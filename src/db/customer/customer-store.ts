"use client";

/**
 * รวมรถ seed จาก customer.ts กับ session ที่เกิดใน browser
 * PaySearchView และ PaySessionCheckoutView ใช้ hook นี้ค้นรถด้วย session ID;
 * runtime session ที่เป็นการเข้าจอดครั้งเดียวกับ seed จะใช้ข้อมูลล่าสุดแทน seed
 */

import { useMemo } from "react";

import { getCustomerSessions } from "./customer";
import { useRuntimeSessions } from "@/db/sessions/sessions-store";
import type { Session } from "@/db/sessions/session-schema";

// ใช้ข้อมูลการเข้าจอดเป็น key เพราะ seed กับ runtime อาจมี ID คนละชุด
// ตัวคั่น NUL ลดโอกาสที่ค่าหลายช่องจะต่อกันแล้วกลายเป็น key เดียวกัน
function getVisitKey(session: Session) {
  return `${session.plate}\0${session.province}\0${session.entryAt}\0${session.entryGate}`;
}

// รวมรถจาก seed Customer กับ session runtime ที่สร้างใน browser
export function useCustomerSessions() {
  // useRuntimeSessions subscribe กับ store ของ session ที่เกิดระหว่าง demo
  const sessions = useRuntimeSessions();
  return useMemo(() => {
    // เริ่มจาก seed โดย key ตาม visit ไม่ใช่ id เพื่อจับรายการเดียวกันข้ามชุดข้อมูล
    const byId = new Map(
      getCustomerSessions().map((session) => [getVisitKey(session), session]),
    );
    // runtime เขียนทีหลัง จึงแทน seed ได้ถ้าเป็นการเข้าจอดครั้งเดียวกัน
    sessions.forEach((session) => byId.set(getVisitKey(session), session));
    // คืน array ให้หน้าค้นหาและ checkout ใช้ค้นตามทะเบียนหรือ ID
    return [...byId.values()];
  }, [sessions]);
}
