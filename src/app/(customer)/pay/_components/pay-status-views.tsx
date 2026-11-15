"use client";

import { CheckCircle2, Clock } from "lucide-react";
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
  session: Session;
  durationLabel: string;
  freeParkingHours: number;
  onHome: () => void;
}) {
  return (
    <main className="flex flex-1 flex-col gap-5 px-5 pb-6 pt-8">
      <section className="flex flex-col items-center gap-3 text-center">
        <span className="grid size-22 place-items-center rounded-full bg-success-soft text-success">
          <CheckCircle2 size={54} aria-hidden />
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
  session: Session;
  amount: number;
  paymentTime: string;
  paymentReference: string;
  exitDeadline: string;
  graceMinutes: number;
  showExitReminder: boolean;
  onHome: () => void;
}) {
  return (
    <main className="flex flex-1 flex-col gap-5 px-5 pb-6 pt-8">
      <section className="flex flex-col items-center gap-3 text-center">
        <span className="grid size-22 place-items-center rounded-full bg-success-soft text-success">
          <CheckCircle2 size={54} aria-hidden />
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
  session: Session;
  entryTimeLabel: string;
  durationLabel: string;
  overtime: { amount: number; billableHours: number };
  graceMinutes: number;
  pricePerHour: number;
  paidAmount: number;
  lastPaidAtLabel: string;
  exitDeadline: string;
  showExitReminder: boolean;
  onPayOvertime: () => void;
  onHome: () => void;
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
              <Clock size={24} aria-hidden />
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
              <CheckCircle2 size={24} aria-hidden />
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
