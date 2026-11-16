/**
 * ฟังก์ชันคำนวณและจัดรูปแบบเวลาของ Customer Checkout
 * รับ Session, Settings และเวลาจาก PayCheckoutView แล้วคืนข้อมูลที่ใช้แสดงรายละเอียด/ยอดชำระ
 */
import { calculateParkingCharge } from "@/db/settings/settings";
import type { Session } from "@/db/sessions/sessions";
import { THAI_MONTHS } from "@/utils/thai-date";

// แปลงเวลาเข้ารูปแบบที่แสดงในรายละเอียด โดยใช้ชื่อเดือนย่อจาก utility กลาง
export function formatDateTime(value: string): string {
  // แยกวัน เดือน และปีจาก Session.entryAt ซึ่งเก็บเป็น YYYY-MM-DD HH:MM
  const date = Number(value.slice(8, 10));
  const month = Number(value.slice(5, 7)) - 1;
  const year = value.slice(0, 4);
  // ต่อเวลา HH:MM จากท้าย string โดยไม่แปลง timezone ของข้อมูล seed
  return `${date} ${THAI_MONTHS[month]} ${year} · ${value.slice(11, 16)}`;
}

// คำนวณเวลาจอดจากเวลาเข้าใน Session, เวลาปัจจุบันจาก hook และชั่วโมงฟรีจาก Settings
export function getParkingTime(
  session: Session,
  freeParkingHours: number,
  currentTime: Date | null,
) {
  // แยกวันที่และเวลาเข้าจอด เพื่อสร้าง Date ตามเวลาท้องถิ่นของ browser
  const [year, month, day] = session.entryAt.slice(0, 10).split("-").map(Number);
  const [hour, minute] = session.entryAt.slice(11, 16).split(":").map(Number);
  // enteredAt เป็นจุดเริ่มนับระยะเวลาจอดและชั่วโมงที่เรียกเก็บ
  const enteredAt = new Date(year, month - 1, day, hour, minute);
  // ใช้เวลาปัจจุบันจาก hook; ก่อน hook พร้อมให้ใช้เวลาเข้าเป็น fallback
  const now = currentTime ?? enteredAt;
  // จำนวนเวลาจอดเต็มนาที ไม่ให้เวลาอนาคตกลายเป็นค่าติดลบ
  const durationMinutes = Math.max(
    0,
    Math.floor((now.getTime() - enteredAt.getTime()) / 60_000),
  );
  // ใช้กติกากลางหักชั่วโมงฟรีและปัดเศษเป็นชั่วโมงที่คิดเงิน
  const billedHours = calculateParkingCharge(
    durationMinutes,
    1,
    freeParkingHours,
  ).billedHours;
  return {
    now,
    enteredAt,
    nowLabel: `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`,
    durationMinutes,
    billedHours,
    dateLabel: formatDateTime(session.entryAt),
  };
}

// อ่านเวลา local ISO จาก URL แล้วปฏิเสธวันที่ที่รูปแบบถูกแต่ไม่มีจริง
export function parsePaidAt(value: string): Date | null {
  // รับเฉพาะ YYYY-MM-DDTHH:MM ซึ่งเป็นรูปแบบที่ checkout เขียนลง query string
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;

  // แยกแต่ละส่วนเป็นตัวเลขสำหรับสร้าง Date แบบ local
  const [, yearText, monthText, dayText, hourText, minuteText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const date = new Date(year, month - 1, day, hour, minute);
  // Date อาจ normalize วันที่ที่ไม่มีจริง เช่น 31 ก.พ.; เทียบกลับเพื่อปฏิเสธค่าเหล่านั้น
  return date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day &&
    date.getHours() === hour &&
    date.getMinutes() === minute
    ? date
    : null;
}

// แปลงเวลาจ่ายเป็นข้อความ local ISO เพื่อเก็บใน URL ของขั้นต่อไป
export function formatPaidAtQuery(date: Date): string {
  // ดึงวัน/เวลาใน timezone local ให้ตรงกับรูปแบบที่ parsePaidAt รับ
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hour = String(date.getHours()).padStart(2, "0");
  const minute = String(date.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day}T${hour}:${minute}`;
}

// คิดค่าจอดส่วนเกินหลังเวลาจ่ายครั้งล่าสุด เฉพาะเมื่อเปิดตั้งค่าคิดค่าจอดใหม่
export function getOvertimeCharge(
  paidAt: Date | null,
  now: Date,
  graceMinutes: number,
  pricePerHour: number,
  recalcOvertime: boolean,
) {
  if (!paidAt || !recalcOvertime) {
    return { billableHours: 0, amount: 0 };
  }

  // เวลาที่ผ่านไปนับจาก payment ล่าสุด; เวลาติดลบถือเป็นศูนย์
  const elapsedMinutes = Math.max(
    0,
    Math.floor((now.getTime() - paidAt.getTime()) / 60_000),
  );
  // คิดเพิ่มเฉพาะหลัง grace period และปัดเศษเวลาส่วนเกินขึ้นเป็นชั่วโมง
  const billableHours =
    elapsedMinutes > graceMinutes ? Math.ceil(elapsedMinutes / 60) : 0;
  return {
    billableHours,
    amount: billableHours * pricePerHour,
  };
}

// แสดงระยะเวลาจอดเป็นข้อความภาษาไทยสำหรับรายละเอียดรถ
export function formatDuration(minutes: number): string {
  // แยกจำนวนนาทีเป็นชั่วโมงเต็มและนาทีที่เหลือเพื่อแสดงภาษาไทย
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return hours > 0 ? `${hours} ชม. ${remainder} น.` : `${remainder} น.`;
}

// คำนวณเวลาหมดเขตออกจากลานจอด โดยบวก grace period จากเวลาจ่าย
export function getExitDeadline(paidAt: Date, graceMinutes: number): string {
  return formatClock(new Date(paidAt.getTime() + graceMinutes * 60_000));
}

// เตือนให้ออกรถเมื่อชำระแล้วและ Session ยังไม่มีเวลาที่ออกจริง
export function shouldShowExitReminder(session: Session, paymentCompleted: boolean) {
  return paymentCompleted && session.exitAt === null;
}

// จัดรูปแบบเวลาเป็น 24 ชั่วโมง HH:MM
export function formatClock(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

// จัดรูปแบบวันและเวลาจ่ายที่แสดงในหน้าสำเร็จ
export function formatPaymentDate(date: Date): string {
  return `${date.getDate()} ${THAI_MONTHS[date.getMonth()]} ${date.getFullYear()} · ${formatClock(date)}`;
}
