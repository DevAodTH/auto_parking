import data from "./customer-sessions.json";
import { loadSessions, type Session } from "@/db/sessions/session-schema";

// Customer Pay มี seed แยกจาก session ฝั่ง Admin เพื่อใช้จำลองข้อมูลรถที่ลูกค้าค้นหา
// loadSessions ตรวจรูปแบบและความถูกต้องของข้อมูลก่อนเปิดให้ route หรือ payment ใช้งาน
const CUSTOMER_SESSIONS: readonly Session[] = loadSessions(
  data,
  "customer-sessions.json",
);

// คืน seed แบบอ่านอย่างเดียว; session ที่เกิดระหว่างใช้งานถูกรวมเพิ่มใน customer-store
export function getCustomerSessions(): readonly Session[] {
  return CUSTOMER_SESSIONS;
}
