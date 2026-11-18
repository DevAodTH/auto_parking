"use client";

/**
 * สถานะพิเศษของ Customer Checkout: ยอดเป็นศูนย์ (Figma 17.7) และ session ที่ชำระแล้ว/เกินเวลา
 * Parent PayCheckoutView ส่ง session, เวลา, ยอดและ callbacks ที่คำนวณจาก session/payment/settings stores
 * component เหล่านี้ไม่เขียนข้อมูล; การจ่ายยอดเพิ่มกลับไปที่ parent เพื่อใช้ QR mock เดิม
 */
import { Button } from "@/components/tailgrids/core/button";
import { DetailRow, formatMoney, ParkingDetails } from "@/components/functions";
import type { Session } from "@/db/sessions/sessions";

// หน้ารถที่ยอดเป็นศูนย์; ข้อมูลรถและชั่วโมงฟรีมาจาก PayCheckoutView
export function FreeParkingView({
  session,
  durationLabel,
  freeParkingHours,
  onHome,
}: {
  session: Session; // รถที่ค้นพบจาก seed/runtime session
  durationLabel: string; // เวลาจอดที่ PayCheckoutView คำนวณและจัดรูปแบบแล้ว
  freeParkingHours: number; // ชั่วโมงฟรีจาก Settings ที่ใช้ประกอบข้อความ
  onHome: () => void; // callback กลับหน้าเริ่มค้นหา
}) {
  return (
    <main className="flex flex-1 flex-col gap-5 px-5 pb-6 pt-8">
      <section className="flex flex-col items-center gap-3 text-center">
        <span className="grid size-22 place-items-center rounded-full bg-success-soft text-success">
          <i className="bi bi-check-circle-fill text-kpi leading-none" aria-hidden="true" />
        </span>
        <h2 className="text-h1 font-bold text-success">ไม่มียอดค้างชำระ</h2>
        <p className="text-h3 font-semibold text-fg">
          จอดฟรี {freeParkingHours} ชั่วโมงแรก
        </p>
      </section>
      <dl className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4.5">
        <DetailRow label="ทะเบียน" value={session.plate} />
        <DetailRow label="เวลาจอด" value={durationLabel} tabular />
        <DetailRow label="ยอดที่ต้องชำระ" value="฿0" tabular />
      </dl>
      <p className="text-center text-lead text-fg-2">
        ขับไปยังทางออกได้เลย ระบบจะเปิดไม้กั้นให้อัตโนมัติ
      </p>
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

// รายละเอียดหลังจ่ายแล้ว; แสดงยอดเพิ่มถ้าเลย grace period หรือให้กลับหน้าแรก
export function PaidDetailView({
  session,
  entryTimeLabel,
  durationLabel,
  overtime,
  graceMinutes,
  pricePerHour,
  paidAmount,
  lastPaidAtLabel,
  exitDeadline,
  showExitReminder,
  onPayOvertime,
  onHome,
}: {
  session: Session; // รถที่มี payment อยู่แล้ว
  entryTimeLabel: string; // เวลาเข้าที่ checkout จัดรูปแบบสำหรับ ParkingDetails
  durationLabel: string; // ระยะเวลาจอดรวมจนถึงเวลาปัจจุบัน
  overtime: { amount: number; billableHours: number }; // ยอด/ชั่วโมงเพิ่มหลังพ้นเวลาผ่อนผัน
  graceMinutes: number; // ระยะเวลาออกหลังจ่ายที่ตั้งใน Settings
  pricePerHour: number; // ราคาของอาคารที่ checkout เลือกให้รถคันนี้
  paidAmount: number; // ยอดชำระครั้งล่าสุด คำนวณจากเวลาจ่ายเดิม
  lastPaidAtLabel: string; // เวลาชำระล่าสุดในรูปแบบข้อความสำหรับหน้ารายละเอียด
  exitDeadline: string; // เวลาสุดท้ายที่ออกได้โดยไม่คิดเพิ่ม
  showExitReminder: boolean; // true เมื่อรถยังไม่ออกและยังอยู่ในช่วงเวลาหลังชำระ
  onPayOvertime: () => void; // ให้ parent เปิด QR เพื่อจ่ายยอดส่วนเกิน
  onHome: () => void; // callback กลับหน้าเริ่มค้นหา
}) {
  return (
    <main className="flex flex-1 flex-col gap-4 px-5 pb-6 pt-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-h2 font-bold text-fg">รายละเอียดการจอด</h2>
        <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-success-soft px-3 py-1.5 text-lead font-medium text-success">
          <span className="size-2 rounded-full bg-success" />
          ชำระแล้ว
        </span>
      </div>
      <ParkingDetails
        session={session}
        entryTimeLabel={entryTimeLabel}
        durationLabel={durationLabel}
      />
      {overtime.amount > 0 ? (
        <>
          <section className="flex flex-col gap-2 rounded-2xl border border-warning bg-warning-soft p-4.5">
            <div className="flex items-center gap-2.5 text-h3 font-bold text-warning">
              <i className="bi bi-clock text-h2 leading-none" aria-hidden="true" />
              ต้องชำระค่าจอดเพิ่ม
            </div>
            <p className="text-lead text-fg-2">
              พ้นกำหนดออกหลังชำระ {graceMinutes} นาที ·
              คิดใหม่จากเวลาชำระครั้งล่าสุด
            </p>
            <p className="text-h2 font-bold text-warning tabular-nums">
              ฿{formatMoney(overtime.amount)}
            </p>
            <p className="text-lead text-fg-2">
              คิด {overtime.billableHours} ชม. × {formatMoney(pricePerHour)} บาท
            </p>
          </section>
          <Button
            size="lg"
            className="mt-auto w-full"
            onClick={onPayOvertime}
          >
            ชำระค่าจอดเพิ่ม ฿{formatMoney(overtime.amount)}
          </Button>
        </>
      ) : (
        <>
          <section className="flex flex-col gap-2 rounded-2xl border border-success bg-success-soft p-4.5">
            <div className="flex items-center gap-2.5 text-h3 font-bold text-success">
              <i className="bi bi-check-circle-fill text-h2 leading-none" aria-hidden="true" />
              {showExitReminder ? "ชำระเงินเรียบร้อย" : "ไม่มียอดค้างชำระ"}
            </div>
            <p className="text-lead text-fg-2">
              {showExitReminder
                ? `กรุณาออกจากพื้นที่จอดภายใน ${graceMinutes} นาทีหลังชำระ`
                : `ชำระ ฿${formatMoney(paidAmount)} แล้วเมื่อ ${lastPaidAtLabel} · ออกจากพื้นที่ได้ถึง ${exitDeadline}`}
            </p>
          </section>
          <Button
            size="lg"
            variant="secondary"
            className="mt-auto w-full"
            onClick={onHome}
          >
            กลับหน้าแรก
          </Button>
        </>
      )}
    </main>
  );
}
