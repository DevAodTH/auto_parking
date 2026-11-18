"use client";

/**
 * Customer frames 17.11–17.13: รอยืนยัน Mobile Banking mock, ไม่สำเร็จ หรือหมดเวลา
 * สถานะ/ธนาคาร/ยอดมาจาก PayCheckoutView และ URL; ไม่มี deep link หรือการเชื่อมธนาคารจริง
 * ปุ่ม retry/change/complete ส่ง callbacks กลับ parent ซึ่งเป็นเจ้าของ navigation และ payments store
 */
import { Button } from "@/components/tailgrids/core/button";
import { formatMoney, PayCountdown } from "@/components/functions";
import type { Bank } from "@/db/banks/banks";
import type { Session } from "@/db/sessions/sessions";
import { cn } from "@/utils/cn";

// สถานะจากผลจำลอง openBankApp และ countdown ในหน้าหลัก checkout
type BankPaymentStatus = "pending" | "failed" | "expired";

// แสดงผล Mobile Banking mock; ปุ่มทุกปุ่มส่งเหตุการณ์กลับไปให้ checkout จัดการ
export function PayBankWaitView({
  session,
  amount,
  bank,
  status,
  onExpire,
  onRetry,
  onChangeMethod,
  onComplete,
}: {
  session: Session; // รถของธุรกรรมจาก checkout
  amount: number; // ยอดที่ต้องยืนยัน ซึ่งอาจเป็นยอดค่าจอดส่วนเกิน
  bank: Bank; // ธนาคารที่เลือกจาก banks.json
  status: BankPaymentStatus; // ผล mock ที่มาจาก URL และ openBankApp
  onExpire: () => void; // แจ้ง parent เมื่อ countdown หมดเวลา
  onRetry: () => void; // เริ่ม mock เปิดแอปซ้ำโดยไม่สร้าง payment
  onChangeMethod: () => void; // กลับไปเลือก QR หรือธนาคาร
  onComplete: () => void; // แจ้ง parent บันทึก mock payment สำเร็จ
}) {
  // แยกสถานะเพื่อเลือกข้อความและปุ่มที่เกี่ยวข้องกับผลการชำระ
  const expired = status === "expired";
  const failed = status === "failed";
  // copy รวม title/description ตามสถานะ เพื่อลดเงื่อนไขซ้ำใน JSX
  const copy = {
    expired: {
      title: "หมดเวลารอยืนยัน",
      description:
        "ไม่ได้รับการยืนยันจากธนาคารภายในเวลาที่กำหนด ยังไม่มีการตัดเงิน กรุณาเลือกวิธีชำระใหม่",
    },
    failed: {
      title: "ชำระเงินไม่สำเร็จ",
      description:
        "ธนาคารแจ้งว่าการชำระถูกยกเลิกหรือไม่สำเร็จ ยังไม่มีการตัดเงิน กรุณาลองอีกครั้ง หรือเปลี่ยนวิธีชำระ",
    },
    pending: {
      title: "รอยืนยันในแอปธนาคาร",
      description: `เปิดแอป${bank.name}แล้ว ตรวจยอดและกดยืนยันในแอป จากนั้นกลับมาที่หน้านี้`,
    },
  }[status];
  // เลือกไอคอนและสี token ตามสถานะ โดยไม่ใช้สีเป็นสัญญาณเพียงอย่างเดียว
  const statusIconClass = {
    expired: "bi-clock",
    failed: "bi-exclamation-triangle-fill",
    pending: "bi-phone",
  }[status];
  const statusColor = {
    expired: "bg-warning-soft text-warning",
    failed: "bg-danger-soft text-danger",
    pending: "bg-primary-soft text-primary",
  }[status];

  return (
    <main className="flex flex-1 flex-col gap-4 px-5 pb-6 pt-5">
      <section className="flex flex-col gap-2">
        <h2 className="text-h2 font-bold text-fg">{copy.title}</h2>
        <p className="text-lead text-fg-2">{copy.description}</p>
      </section>
      <section className="flex flex-col items-center gap-3 rounded-2xl border border-line bg-surface p-6">
        <span className={cn("grid size-22 place-items-center rounded-full", statusColor)}>
          <i className={cn("bi leading-none text-kpi", statusIconClass)} aria-hidden="true" />
        </span>
        <p className="text-h2 font-bold text-fg tabular-nums">
          ยอดชำระ ฿{formatMoney(amount, 2)}
        </p>
        <p className="text-center text-lead text-fg-3">
          ทะเบียน {session.plate} · {bank.name}
        </p>
      </section>
      {expired ? (
        <>
          <div className="flex items-center justify-between rounded-xl bg-warning-soft p-3 text-lead font-semibold text-warning">
            <i className="bi bi-clock text-h3 leading-none" aria-hidden="true" />
            <span className="tabular-nums">00:00</span>
          </div>
          <Button
            size="lg"
            variant="secondary"
            className="w-full"
            onClick={onChangeMethod}
          >
            <i className="bi bi-arrow-left text-h3 leading-none" aria-hidden="true" />
            กลับไปเลือกวิธีชำระ
          </Button>
        </>
      ) : failed ? (
        <Button
          size="lg"
          variant="secondary"
          className="w-full"
          onClick={onRetry}
        >
          <i className="bi bi-phone text-h3 leading-none" aria-hidden="true" />
          เปิดแอป{bank.name}อีกครั้ง
        </Button>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2 rounded-xl bg-warning-soft p-3 text-lead font-medium text-warning">
            <span className="flex items-center gap-2">
              <i className="bi bi-clock text-h3 leading-none" aria-hidden="true" />
              รอยืนยันจากธนาคาร · ตรวจสอบอัตโนมัติ
            </span>
            <PayCountdown onExpire={onExpire} />
          </div>
          <Button
            size="lg"
            variant="secondary"
            className="w-full"
            onClick={onRetry}
          >
            <i className="bi bi-phone text-h3 leading-none" aria-hidden="true" />
            เปิดแอป{bank.name}อีกครั้ง
          </Button>
          <Button size="lg" className="w-full" onClick={onComplete}>
            ชำระเสร็จสิ้น
          </Button>
        </>
      )}
      <p className="text-control text-fg-3">
        ระบบจำลองไม่เปิดแอปธนาคารจริง และไม่มีการตัดเงินจริง
      </p>
      <div className="mt-auto">
        <Button
          size="lg"
          variant="ghost"
          className="w-full text-fg-2"
          onClick={onChangeMethod}
        >
          เปลี่ยนวิธีชำระ
        </Button>
      </div>
    </main>
  );
}
