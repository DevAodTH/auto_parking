/**
 * ฟังก์ชันคำนวณและจัดรูปแบบเวลาของ Customer Checkout
 * รับ Session, Settings และเวลาจาก PayCheckoutView แล้วคืนข้อมูลที่ใช้แสดงรายละเอียด/ยอดชำระ
 * กติกาตรงกับ System Settings: ชั่วโมงฟรีนับจากเวลาเข้าเดิม และ overtime เริ่มจากเวลาจ่ายล่าสุด
 * ไฟล์นี้ไม่มี side effect หรือการเขียน DB; ผลลัพธ์ถูกส่งให้ PayCheckoutView และ child views
 */
import { calculateParkingCharge } from "@/db/settings/settings";
import type { Session } from "@/db/sessions/sessions";
import { THAI_MONTHS } from "@/utils/thai-date";

// แปลงเวลารูปแบบของ session (YYYY-MM-DD HH:MM) เป็นข้อความที่อ่านในหน้า Customer
export function formatDateTime(value: string): string {
  const date = Number(value.slice(8, 10));
  const month = Number(value.slice(5, 7)) - 1;
  const year = value.slice(0, 4);
  return `${date} ${THAI_MONTHS[month]} ${year} · ${value.slice(11, 16)}`;
}

// คำนวณระยะเวลาจอดและชั่วโมงคิดเงินจาก session, Settings และเวลาปัจจุบัน
export function getParkingTime(
  session: Session,
  freeParkingHours: number,
  currentTime: Date | null,
) {
  // entryAt เก็บเป็นเวลา local; แยกวันและเวลาแล้วสร้าง Date ใน timezone ของ browser
  const [year, month, day] = session.entryAt.slice(0, 10).split("-").map(Number);
  const [hour, minute] = session.entryAt.slice(11, 16).split(":").map(Number);
  const enteredAt = new Date(year, month - 1, day, hour, minute);
  // ระหว่างรอเวลา client พร้อม ใช้เวลาเข้าเป็นฐานเพื่อไม่ให้ server render ต่างกัน
  const now = currentTime ?? enteredAt;
  // ป้องกันระยะเวลาติดลบ แล้วปัดส่วนวินาทีทิ้งให้เป็นนาทีเต็ม
  const durationMinutes = Math.max(
    0,
    Math.floor((now.getTime() - enteredAt.getTime()) / 60_000),
  );
  // ใช้กฎราคาเดียวกับ Settings: หักชั่วโมงฟรีและปัดชั่วโมงที่เกินขึ้น
  const billedHours = calculateParkingCharge(
    durationMinutes,
    1,
    freeParkingHours,
  ).billedHours;
  // คืนทั้งค่าตัวเลขสำหรับคำนวณและข้อความสำหรับแสดงในรายละเอียด
  return {
    now,
    enteredAt,
    nowLabel: `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`,
    durationMinutes,
    billedHours,
    dateLabel: formatDateTime(session.entryAt),
  };
}

// ตรวจและแปลง query paidAt ซึ่งใช้เวลา local โดยไม่มี timezone suffix
export function parsePaidAt(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const [, yearText, monthText, dayText, hourText, minuteText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  // ตรวจส่วนประกอบหลังสร้าง Date เพราะ JS จะ normalize วันที่/ชั่วโมงที่อยู่นอกช่วงให้เอง
  const date = new Date(year, month - 1, day, hour, minute);
  return date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day &&
    date.getHours() === hour &&
    date.getMinutes() === minute
    ? date
    : null;
}

// แปลง Date เป็นรูปแบบ local ที่เก็บใน URL เพื่อคืนสถานะ checkout หลัง refresh
export function formatPaidAtQuery(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hour = String(date.getHours()).padStart(2, "0");
  const minute = String(date.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day}T${hour}:${minute}`;
}

// คิดยอดรอบถัดไปจากเวลาจ่ายล่าสุด เมื่อเปิดสวิตช์ recalcOvertime ใน Settings
export function getOvertimeCharge(
  paidAt: Date | null,
  now: Date,
  graceMinutes: number,
  pricePerHour: number,
  recalcOvertime: boolean,
) {
  // ยังไม่เคยจ่าย หรือปิดการคิดใหม่: ไม่มีค่าจอดส่วนเกินให้เรียกเก็บ
  if (!paidAt || !recalcOvertime) {
    return { billableHours: 0, amount: 0 };
  }
  // นับจากเวลาจ่ายครั้งล่าสุด; เมื่อพ้น grace period ให้ปัดเวลาทั้งช่วงขึ้นเป็นชั่วโมง
  const elapsedMinutes = Math.max(
    0,
    Math.floor((now.getTime() - paidAt.getTime()) / 60_000),
  );
  const billableHours =
    elapsedMinutes > graceMinutes ? Math.ceil(elapsedMinutes / 60) : 0;
  // คืนยอดและชั่วโมงเพื่อให้หน้ารายละเอียดแสดงสูตรคิดราคาได้
  return {
    billableHours,
    amount: billableHours * pricePerHour,
  };
}

// จัดระยะเวลาจอดเป็นข้อความที่ใช้ในรายละเอียดรถและหน้าสรุป
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return hours > 0 ? `${hours} ชม. ${remainder} น.` : `${remainder} น.`;
}

// หาเวลาสุดท้ายที่ออกได้โดยไม่คิดเพิ่ม จากเวลาจ่ายล่าสุดบวกช่วงผ่อนผันใน Settings
export function getExitDeadline(paidAt: Date, graceMinutes: number): string {
  return formatClock(new Date(paidAt.getTime() + graceMinutes * 60_000));
}

// เตือนให้ออกเฉพาะเมื่อการจ่ายเสร็จแล้วและ session ยังไม่มีเวลาออก
export function shouldShowExitReminder(session: Session, paymentCompleted: boolean) {
  return paymentCompleted && session.exitAt === null;
}

// รูปแบบเวลา 24 ชั่วโมงที่ใช้ร่วมกันทั้ง deadline และเวลาจ่าย
export function formatClock(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

// จัดรูปแบบเวลาจ่ายล่าสุดด้วยชื่อเดือนภาษาไทยจาก utility กลาง
export function formatPaymentDate(date: Date): string {
  return `${date.getDate()} ${THAI_MONTHS[date.getMonth()]} ${date.getFullYear()} · ${formatClock(date)}`;
}
