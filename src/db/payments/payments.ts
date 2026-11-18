/**
 * รูปแบบและกติกาอ่านข้อมูลรายการชำระ
 * payments.json เป็น seed สำหรับรายงาน; รายการใหม่และการชำระจำลองอยู่ใน payments-store.ts
 * โมดูลนี้ตรวจ schema, สร้างเลขอ้างอิง และคำนวณสถานะจ่ายของ session
 */
import { BANKS } from "@/db/banks/banks";
import { getSessions } from "@/db/sessions/sessions";
import type { Session } from "@/db/sessions/sessions";
import data from "./payments.json";
import { SEED_SHIFT_DAYS, shiftPayments } from "@/db/clock/seed-shift";

// รูปแบบรายการชำระทั้ง seed และ mock ที่สร้างระหว่างใช้งาน
export type Payment = {
  /** หมายเลขอ้างอิงธุรกรรม เช่น PAY-20261115-0001 */
  ref: string;
  /** ID ของ session จาก seed รถหรือ session ที่เกิดระหว่างใช้งาน */
  sessionId: string;
  /** ยอดเงินบาทของธุรกรรมนี้ */
  amount: number;
  /** ช่องทางจำลองที่ผู้ใช้เลือกในหน้า Checkout */
  method: "qr" | "bank";
  /** ID ธนาคารจาก banks.json เมื่อจ่ายแบบ bank; วิธี QR ต้องเป็น null */
  bank: string | null;
  /** เวลาจ่ายรูปแบบ YYYY-MM-DD HH:MM ตามเวลา local */
  paidAt: string;
};

// สร้างเลขอ้างอิงใหม่ตามวัน โดยคงหมายเลขเดิมและจองลำดับให้รายการ legacy
export function nextPaymentReference(
  paidAt: Date,
  payments: readonly Pick<Payment, "ref" | "paidAt">[],
): string {
  // ปฏิเสธ Date ที่ parse ไม่สำเร็จก่อนนำวันไปทำ prefix
  if (!Number.isFinite(paidAt.getTime())) {
    throw new Error("Cannot create a payment reference for an invalid date");
  }

  // ใช้วันที่ local ของเวลาจ่ายในรูป YYYYMMDD เพื่อแยกชุดเลขรายวัน
  const date = [
    paidAt.getFullYear(),
    String(paidAt.getMonth() + 1).padStart(2, "0"),
    String(paidAt.getDate()).padStart(2, "0"),
  ].join("");
  // reference ใหม่ของวันนี้ทุกค่าจะเริ่มด้วย prefix เดียวกัน
  const prefix = `PAY-${date}-`;
  // เก็บลำดับเลขที่ถูกใช้อยู่แล้ว เพื่อป้องกันเลขซ้ำในวันเดียวกัน
  const usedSequences = new Set<number>();
  // จำนวน reference รุ่นเก่าที่ไม่มีลำดับมาตรฐาน แต่ต้องจองเลขให้หนึ่งช่องต่อรายการ
  let legacyCount = 0;
  // ตรวจเฉพาะ payment ของวันเดียวกัน; รายการวันอื่นไม่กระทบ sequence ของวันนี้
  payments.forEach((payment) => {
    if (payment.paidAt.slice(0, 10).replaceAll("-", "") !== date) return;
    // รูปแบบใหม่มีเลขท้าย 4 หลัก ส่วน reference เก่าจะถูกจัดเป็น legacy
    const match = /^PAY-\d{8}-(\d{4})$/.exec(payment.ref);
    const sequence = Number(match?.[1]);
    if (
      !match ||
      !payment.ref.startsWith(prefix) ||
      sequence === 0 ||
      usedSequences.has(sequence)
    ) {
      legacyCount += 1;
      return;
    }
    // จอง sequence ที่ถูกต้อง เพื่อให้ reference ถัดไปข้ามเลขนี้
    usedSequences.add(sequence);
  });

  // รายการ legacy ต้องใช้ sequence ที่ยังว่าง เพื่อไม่ให้ชนกับ reference มาตรฐาน
  for (let index = 0; index < legacyCount; index += 1) {
    let sequence = 1;
    while (usedSequences.has(sequence)) sequence += 1;
    if (sequence > 9999) {
      throw new Error(`Payment reference limit reached for ${date}`);
    }
    usedSequences.add(sequence);
  }
  // หา sequence สูงสุดที่ถูกจอง แล้วสร้างเลขใหม่ต่อจากค่านั้น
  let highestSequence = 0;
  usedSequences.forEach((value) => {
    highestSequence = Math.max(highestSequence, value);
  });
  const sequence = highestSequence + 1;

  // จำกัด reference ไว้ 4 หลักตามรูปแบบที่ใช้แสดงในระบบ
  if (sequence > 9999) {
    throw new Error(`Payment reference limit reached for ${date}`);
  }
  return `${prefix}${String(sequence).padStart(4, "0")}`;
}

// Guard พื้นฐานสำหรับค่าที่อ่านจาก JSON หรือ localStorage ซึ่งยังเชื่อถือชนิดไม่ได้
const rec = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const isText = (v: unknown): v is string => typeof v === "string" && v !== "";
const isTime = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(v);

// ตรวจ payment หนึ่งรายการ รวมถึง session และธนาคารที่ ID อ้างถึง
function isPayment(v: unknown, sessions: readonly Session[]): v is Payment {
  // ตรวจ object, reference, session ID และรูปแบบเวลา ก่อนอ่านค่าฟิลด์อื่น
  if (!rec(v) || !isText(v.ref) || !isText(v.sessionId) || !isTime(v.paidAt)) return false;
  // ยอดต้องเป็น number finite, มากกว่าศูนย์ และมีทศนิยมไม่เกินสองตำแหน่ง
  if (
    typeof v.amount !== "number" ||
    !Number.isFinite(v.amount) ||
    v.amount <= 0 ||
    Math.abs(Math.round(v.amount * 100) - v.amount * 100) >= 1e-9
  ) return false;
  // ป้องกัน payment ที่ชี้ไปยัง session ซึ่งไม่มีอยู่ใน seed/runtime ที่ผู้เรียกให้มา
  const session = sessions.find((s) => s.id === v.sessionId);
  if (!session) return false;
  // QR ไม่ผูกธนาคาร; Mobile Banking ต้องอ้าง ID ที่อยู่ใน banks.json
  if (v.method === "qr") return v.bank === null;
  return v.method === "bank" && BANKS.some((b) => b.id === v.bank);
}

// ตรวจทั้ง array รวม reference ที่ไม่ซ้ำ; โดยปกติรวม session จาก seed ทั้งสองฝั่ง
export function isPaymentList(
  value: unknown,
  sessions: readonly Session[] = getSessions(),
): value is readonly Payment[] {
  return (
    // ทุกแถวต้องผ่าน schema และอ้างถึง session ที่มีอยู่
    Array.isArray(value) &&
    value.every((payment) => isPayment(payment, sessions)) &&
    // reference ใช้เป็นตัวระบุรายการชำระ จึงต้องไม่ซ้ำกัน
    new Set(value.map((p: Payment) => p.ref)).size === value.length
  );
}

// freeze object และค่าลูกแบบ recursive เพื่อไม่ให้ผู้เรียกแก้ seed ที่แชร์ร่วมกัน
function deepFreeze<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

/** ตรวจข้อมูล seed และคืนสำเนาที่ freeze แล้ว; ถ้ารายการผิด schema จะแจ้ง error ทันที */
export function loadPayments(input: unknown): readonly Payment[] {
  // หยุดตอนโหลด seed หากมีรายการผิดรูปแบบ แทนการใช้ข้อมูลบางส่วน
  if (!isPaymentList(input)) throw new Error("payments.json is invalid");
  // clone ป้องกัน freeze object ที่อาจเป็นต้นทางร่วม แล้วส่งกลับเป็น immutable data
  return deepFreeze(structuredClone(input));
}

// Seed ที่ตรวจแล้ว; ใช้สำหรับข้อมูลเริ่มต้นที่อ่านได้อย่างเดียว
const PAYMENTS: readonly Payment[] = loadPayments(shiftPayments(data as readonly Payment[], SEED_SHIFT_DAYS));

// คืน seed เท่านั้น; รายการที่เพิ่มระหว่างใช้งานให้อ่านผ่าน usePayments()
export function getPayments(): readonly Payment[] {
  return PAYMENTS;
}

// ค้น payment ใน seed ตาม session; runtime payments จะอยู่ใน store แยก
export function paymentForSession(sessionId: string): Payment | undefined {
  return PAYMENTS.find((p) => p.sessionId === sessionId);
}

// สถานะที่หน้า Reports/Kiosk ใช้แสดงว่ามียอดค้างชำระหรือไม่
export type PaymentStatus = "paid" | "unpaid";

// แปลงเวลารูปแบบ YYYY-MM-DD HH:MM ซึ่ง store ใช้ เป็น Date ตาม timezone local ของ browser
function parsePaymentTime(value: string): Date {
  const [date, time] = value.split(" ");
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  return new Date(year, month - 1, day, hour, minute);
}

// ตรวจ payment ล่าสุดของ session เทียบเวลาหมดเขตออกและการตั้งค่าคิดเงินใหม่
export function getSessionPaymentStatus(
  session: Pick<Session, "id" | "exitAt">,
  payments: readonly Payment[],
  exitGraceMinutes: number,
  recalcOvertime: boolean,
  now = new Date(),
): PaymentStatus {
  // เรียงเวลาจ่ายจากใหม่ไปเก่าแล้วเลือกธุรกรรมล่าสุดของรถคันนี้
  const lastPayment = payments
    .filter((payment) => payment.sessionId === session.id)
    .sort((a, b) => b.paidAt.localeCompare(a.paidAt))[0];
  if (!lastPayment) return "unpaid";
  // รถออกแล้วหรือปิดการคิดเงินใหม่ ถือว่าการจ่ายล่าสุดครอบคลุมยอดแล้ว
  if (session.exitAt !== null || !recalcOvertime) return "paid";

  // ถ้าเวลาปัจจุบันผ่าน grace period หลังจ่าย ให้แสดงว่ายังมีส่วนเกินค้างอยู่
  const deadline =
    parsePaymentTime(lastPayment.paidAt).getTime() + exitGraceMinutes * 60_000;
  return now.getTime() <= deadline ? "paid" : "unpaid";
}

/** คืนผล handoff จำลองเท่านั้น; ไม่เปิดแอปจริง ไม่ใช้ deep link และไม่เรียก payment gateway */
export async function openBankApp(): Promise<"pending"> {
  // จำลองการส่งต่อไป Mobile Banking; ไม่เปิดแอปจริงและไม่เรียก payment gateway
  return "pending";
}
