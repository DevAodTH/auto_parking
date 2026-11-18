"use client";

/**
 * Customer frame 17.7: ผลชำระสำเร็จจาก Payment record ที่ PayCheckoutView อ่านจาก payments store
 * session/เลขอ้างอิง/ยอด/เวลา/กำหนดออกทั้งหมดส่งผ่าน props; component นี้ไม่เขียน DB เพิ่ม
 */
import { Button } from "@/components/tailgrids/core/button";
import { DetailRow, formatMoney } from "@/components/functions";
import type { Session } from "@/db/sessions/sessions";

// หน้ายืนยันการจ่าย; reference/time/ยอดมาจาก payment store และเวลาคำนวณใน checkout
export function PaymentSuccessView({
  session,
  amount,
  paymentTime,
  paymentReference,
  exitDeadline,
  graceMinutes,
  showExitReminder,
  onHome,
}: {
  session: Session; // รถที่ผูกกับ payment ที่เพิ่งบันทึก
  amount: number; // ยอดจากรายการ payment ปัจจุบันหรือ checkout
  paymentTime: string; // เวลาที่ checkout จัดรูปแบบจากเวลาจ่ายใน store
  paymentReference: string; // reference จาก payment store
  exitDeadline: string; // เวลาที่ต้องออกภายใน grace period
  graceMinutes: number; // ค่าผ่อนผันจาก Settings สำหรับข้อความเตือน
  showExitReminder: boolean; // true เมื่อรถยังอยู่ในลานและควรแสดงกำหนดเวลาออก
  onHome: () => void; // callback กลับไปหน้าเริ่มค้นหาทะเบียน
}) {
  return (
    <main className="flex flex-1 flex-col gap-5 px-5 pb-6 pt-8">
      <section className="flex flex-col items-center gap-3 text-center">
        <span className="grid size-22 place-items-center rounded-full bg-success-soft text-success">
          <i className="bi bi-check-circle-fill text-kpi leading-none" aria-hidden="true" />
        </span>
        <h2 className="text-h1 font-bold text-success">ชำระเงินเรียบร้อย</h2>
        {showExitReminder && (
          <p className="text-h3 font-semibold text-fg">
            กรุณาออกจากพื้นที่จอดภายใน {graceMinutes} นาทีหลังชำระ
          </p>
        )}
      </section>
      <dl className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4.5">
        <DetailRow label="ทะเบียน" value={session.plate} />
        <DetailRow label="ชำระแล้ว" value={`฿${formatMoney(amount)}`} tabular />
        <DetailRow label="เวลาชำระ" value={paymentTime} tabular />
        <DetailRow
          label="หมายเลขอ้างอิง"
          value={paymentReference}
          tabular
        />
        {showExitReminder && (
          <DetailRow label="หมดเวลาออก" value={exitDeadline} tabular />
        )}
      </dl>
      {showExitReminder && (
        <p className="text-center text-lead text-warning">
          หากเกิน {graceMinutes} นาที ต้องชำระค่าจอดเพิ่ม
          โดยคิดใหม่นับจากเวลาที่ชำระครั้งนี้
        </p>
      )}
      <Button
        size="lg"
        variant="secondary"
        className="mt-auto w-full"
        onClick={onHome}
      >
        กลับหน้าแรก
      </Button>
    </main>
  );
}
