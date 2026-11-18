"use client";

/**
 * ที่เก็บรายการชำระของ Customer/Kiosk ใน browser
 * เริ่มจาก payments.json ผ่าน createStore; recordMockPayment บันทึกธุรกรรม,
 * ปรับยอด session และส่งรายการ Audit ผ่านโมดูลกลางที่ import ด้านล่าง
 *
 * รายการ runtime อยู่ใน key autoparking:v1:payments; localStorage ถูกอ่าน/เขียนเฉพาะ
 * createStore() ใน src/db/store.ts และข้อมูลที่ parse แล้วต้องผ่าน isPaymentList()
 * หาก storage เขียนไม่ได้ createStore ยังเก็บค่าใน memory ของแท็บปัจจุบัน แต่ไม่ใช่
 * การบันทึกถาวรข้าม refresh; Customer/Kiosk ใช้ usePayments() เพื่อรับการอัปเดต
 */

import { useEffect, useSyncExternalStore } from "react";

import { audit } from "@/db/audit/audit";
import { createStore } from "@/db/store";
import {
  getFreshStoredSessions,
  getStoredSessions,
  updateSession,
} from "@/db/sessions/sessions-store";
import {
  getPayments,
  isPaymentList,
  nextPaymentReference,
  type Payment,
} from "./payments";

// ตรวจ seed ครั้งเดียวตอนโหลด module; store ใช้ชุดนี้เมื่อยังไม่มีข้อมูล runtime
const SEED = getPayments();
// Store เป็นเจ้าของรายการชำระที่เกิดระหว่าง demo และ sync ผ่าน localStorage กลาง
const store = createStore<readonly Payment[]>({
  domain: "payments",
  seed: SEED,
  // รวม session runtime ด้วย เพราะ payment ใหม่อาจชี้ไปยัง session ที่เพิ่งสร้าง
  validate: (value): value is readonly Payment[] =>
    isPaymentList(value, getStoredSessions()),
});

// ปรับ reference legacy หรือ reference ซ้ำให้เป็นเลขมาตรฐานแบบไม่ชนกันรายวัน
function migratePaymentReferences(payments: readonly Payment[]): readonly Payment[] {
  // จัดกลุ่มรายการตามวันที่ เพื่อให้แต่ละวันมีชุด sequence แยกกัน
  const byDate = new Map<string, { payment: Payment; index: number }[]>();
  payments.forEach((payment, index) => {
    // index จำตำแหน่งเดิมไว้ใช้คืน reference ให้ payment หลังจัดกลุ่ม
    const date = payment.paidAt.slice(0, 10).replaceAll("-", "");
    const rows = byDate.get(date) ?? [];
    rows.push({ payment, index });
    byDate.set(date, rows);
  });

  // จับคู่ตำแหน่งใน array กับ reference ที่คงไว้หรือสร้างใหม่
  const references = new Map<number, string>();
  byDate.forEach((rows, date) => {
    // เก็บ sequence ที่ถูกต้องและยังไม่ซ้ำ เพื่อกันการจัดซ้ำเลขให้ legacy rows
    const usedSequences = new Set<number>();
    // legacyRows รวมรูปแบบเก่า, วันที่ไม่ตรง prefix และ sequence ซ้ำ/ไม่ถูกต้อง
    const legacyRows = rows.filter((row) => {
      const match = /^PAY-(\d{8})-(\d{4})$/.exec(row.payment.ref);
      if (!match || match[1] !== date || Number(match[2]) === 0) return true;
      const sequence = Number(match[2]);
      if (usedSequences.has(sequence)) return true;
      usedSequences.add(sequence);
      references.set(row.index, row.payment.ref);
      return false;
    });

    // เรียงรายการ legacy ให้ผล migration คงที่ แม้มีการ refresh หลายครั้ง
    legacyRows
      .sort(
        (a, b) =>
          a.payment.paidAt.localeCompare(b.payment.paidAt) ||
          a.payment.sessionId.localeCompare(b.payment.sessionId) ||
          a.index - b.index,
      )
      .forEach((row) => {
        // ใช้เลขว่างตัวแรกเพื่อไม่ชนกับเลขของรายการมาตรฐานที่เก็บไว้
        let sequence = 1;
        while (usedSequences.has(sequence)) sequence += 1;
        if (sequence > 9999) {
          throw new Error(`Payment reference limit reached for ${date}`);
        }
        usedSequences.add(sequence);
        references.set(row.index, `PAY-${date}-${String(sequence).padStart(4, "0")}`);
      });
  });

  // ถ้าไม่มี reference เปลี่ยน ให้คืน array เดิมเพื่อไม่เขียน store ซ้ำ
  if (payments.every((payment, index) => payment.ref === references.get(index))) {
    return payments;
  }
  // สร้างรายการใหม่เฉพาะเมื่อ migration มีการเปลี่ยน reference จริง
  return payments.map((payment, index) => {
    const ref = references.get(index);
    if (!ref) throw new Error("Could not migrate a payment reference");
    return { ...payment, ref };
  });
}

// อ่านรายการชำระและแจ้ง React เมื่อ store เปลี่ยน; migrate reference หลัง client mount
export function usePayments(): readonly Payment[] {
  // useSyncExternalStore รองรับทั้ง snapshot สำหรับ browser และ server render
  const payments = useSyncExternalStore(
    store.subscribe,
    store.get,
    store.getServerSnapshot,
  );
  // Migration เขียนหลัง mount เท่านั้น เพื่อไม่อ่านหรือเปลี่ยน browser storage ระหว่าง render
  useEffect(() => {
    const migrated = migratePaymentReferences(payments);
    if (migrated !== payments) store.set(migrated);
  }, [payments]);
  return payments;
}

// บันทึกผลการชำระจำลองจาก Customer หรือ Kiosk แล้วอัปเดต session และ Audit
/** อ่านรายการชำระล่าสุดจาก storage ใช้ใน event handler ที่ต้องเห็นรายการจากอีกแท็บทันที */
export function getFreshStoredPayments(): readonly Payment[] {
  return store.getFresh();
}

export function recordMockPayment(input: {
  sessionId: string; // ID รถที่ payment ต้องผูกอยู่ด้วย
  amount: number; // ยอดธุรกรรมที่จะบันทึกและบวกเข้า fee ของ session
  method?: "qr" | "bank"; // ช่องทาง; ไม่ระบุจะใช้ QR
  bank?: string | null; // ID ธนาคารเมื่อ method เป็น bank
  reference?: string; // reference ที่ flow มีอยู่แล้ว; ไม่ระบุจะสร้างใหม่
  paidAt?: Date; // เวลาธุรกรรม; ใช้เวลาปัจจุบันเมื่อไม่ส่งมา
  source?: "customer" | "kiosk"; // ใช้ระบุ actor/page/device ใน Audit Log
  audit?: boolean; // false = ไม่ลง Audit Log (Kiosk Demo) ค่าเริ่มต้นลง Audit
}): Payment {
  // ถ้า caller ไม่ระบุช่องทางให้ใช้ QR; bank ID ใช้เฉพาะ method=bank
  const method = input.method ?? "qr";
  const bank = method === "bank" ? input.bank ?? null : null;
  // ใช้เวลาที่ caller ส่งมาเพื่อทดสอบ/ทำรายการย้อนหลังได้ มิฉะนั้นใช้เวลาปัจจุบัน
  const paidAt = input.paidAt ?? new Date();
  // รับ reference จาก flow เดิมได้ หรือสร้างเลขใหม่จากรายการใน store
  // อ่านรายการล่าสุดจาก storage ก่อน (อีกแท็บอาจเพิ่งบันทึก) เพื่อไม่ซ้ำเลขอ้างอิงและไม่ทับรายการของแท็บอื่น
  const stored = store.getFresh();
  const ref = input.reference ?? nextPaymentReference(paidAt, stored);
  // การเรียกซ้ำด้วย reference เดิมต้อง idempotent เพื่อกันบันทึกธุรกรรมซ้ำ
  const existing = stored.find((payment) => payment.ref === ref);
  if (existing) return existing;

  // ตรวจว่ารถพร้อมอยู่ใน runtime session ก่อนอัปเดตยอดสะสม
  const session = getFreshStoredSessions().find((item) => item.id === input.sessionId);
  if (!session) throw new Error(`Parking session ${input.sessionId} does not exist`);
  // เก็บเวลาจ่ายเป็น local string ตาม schema ที่ใช้ใน JSON และ store
  const payment: Payment = Object.freeze({
    ref,
    sessionId: input.sessionId,
    amount: input.amount,
    method,
    bank,
    paidAt: `${paidAt.getFullYear()}-${String(paidAt.getMonth() + 1).padStart(2, "0")}-${String(paidAt.getDate()).padStart(2, "0")} ${String(paidAt.getHours()).padStart(2, "0")}:${String(paidAt.getMinutes()).padStart(2, "0")}`,
  });
  // วางธุรกรรมล่าสุดไว้ต้นรายการเพื่อให้หน้าที่อ่านข้อมูลแสดงรายการใหม่ก่อน
  const next = [payment, ...store.getFresh()];
  // ตรวจก่อนแตะ session: รายการ seed ของ Customer อ้าง session ใน customer seed ซึ่งไม่อยู่ใน store sessions
  // จึงต้องใช้ชุด session เดียวกับตัวตรวจของ store (customer seed + runtime) ไม่เช่นนั้นจ่ายเงินไม่ได้เลย
  if (!isPaymentList(next, getStoredSessions())) {
    throw new Error("Cannot save an invalid payment");
  }
  // fee บน session เป็นยอดชำระสะสม; เพิ่มเมื่อรายการผ่านการตรวจแล้วเท่านั้น
  updateSession(input.sessionId, { fee: (session.fee ?? 0) + input.amount });
  // เขียนผ่าน store กลางเพื่อให้บันทึกและแจ้ง subscriber ตามรูปแบบเดียวกัน
  store.set(next);
  // แยกผู้กระทำ/หน้า/อุปกรณ์ใน Audit ตามจุดที่เริ่มการชำระ
  const fromKiosk = input.source === "kiosk";
  if (input.audit !== false) audit({
    ip: "127.0.0.1",
    actor: fromKiosk ? "ระบบ" : "ลูกค้า",
    role: null,
    action: "สร้าง",
    page: fromKiosk ? "Kiosk ทางออก" : "Customer Web",
    detail: `ชำระค่าจอด ${payment.amount} บาท`,
    target: input.sessionId,
    device: fromKiosk ? "CAM-EXIT-01" : "Customer Web",
    result: "สำเร็จ",
    title: "ชำระค่าจอด",
    extras: [{ label: "ช่องทาง", value: method === "qr" ? "QR PromptPay" : "Mobile Banking" }],
  });
  return payment;
}
