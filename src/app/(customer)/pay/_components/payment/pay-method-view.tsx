"use client";

/**
 * Customer frames 17.9–17.10: เลือก QR PromptPay หรือ Mobile Banking mock
 * Payment method IDs ใช้ค่าจาก URL/Payment.method; ตัวเลือกธนาคารมาจาก banks.json
 * การนำทางและ handoff อยู่ใน PayCheckoutView เพื่อให้ URL เป็นแหล่งสถานะของ flow
 */
import "bootstrap/dist/css/bootstrap-grid.min.css";

import Image from "next/image";
import { Button } from "@/components/tailgrids/core/button";
import { formatMoney } from "@/components/functions";
import { type Bank } from "@/db/banks/banks";
import type { Session } from "@/db/sessions/sessions";
import { cn } from "@/utils/cn";

// ไฟล์โลโก้ใน public/banks จับคู่กับรหัสธนาคารจาก banks.json
const BANK_LOGOS: Record<string, string> = {
  KBANK: "/banks/Kplus-logo.png",
  SCB: "/banks/SCB-logo.png",
  BBL: "/banks/bbl.webp",
  KTB: "/banks/Krung_Thai_Bank_logo.svg",
  BAY: "/banks/Krungsri.webp",
  TTB: "/banks/ttb-logo.webp",
};

// วิธีจ่ายที่ให้เลือก; id ถูกเก็บใน query ของหน้า checkout
const PAYMENT_METHODS = [
  {
    id: "qr",
    title: "QR PromptPay",
    description: "สแกนด้วยแอปธนาคารใดก็ได้ หรือบันทึกรูปไปสแกนจากอัลบั้ม",
    iconClass: "bi-qr-code",
  },
  {
    id: "bank",
    title: "Mobile Banking",
    description: "เปิดแอปธนาคารบนมือถือเครื่องนี้ แล้วกดยืนยัน ไม่ต้องสแกน",
    iconClass: "bi-phone",
  },
] as const;

// วิธีที่ checkout เก็บใน query และบันทึกลง Payment.method
export type PaymentMethod = "qr" | "bank";

// แสดงธนาคารจาก banks.json และส่งรหัสที่เลือกกลับไปให้หน้าหลัก
function BankOptions({
  banks,
  selectedBank,
  onSelect,
}: {
  banks: readonly Bank[]; // รายชื่อธนาคารจาก banks.json
  selectedBank: string; // ID ที่เลือกอยู่จาก state ของ checkout
  onSelect: (id: string) => void; // ส่ง ID ที่ผู้ใช้เลือกกลับให้ parent
}) {
  return (
    <fieldset className="flex flex-col gap-2.5">
      <legend className="mb-1 text-lead font-medium text-fg-2">
        เลือกแอปธนาคาร
      </legend>
      <div className="row g-2">
        {banks.map((bank) => {
          // ใช้ ID จาก banks.json เทียบธนาคารที่ query string ระบุ
          const selected = bank.id === selectedBank;
          return (
            <label
              key={bank.id}
              className={cn(
                "col-4 flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border px-2 py-3",
                selected
                  ? "border-2 border-primary bg-primary-soft"
                  : "border-line bg-surface",
              )}
            >
              <input
                type="radio"
                name="bank"
                value={bank.id}
                checked={selected}
                onChange={() => onSelect(bank.id)}
                className="sr-only"
              />
              <span
                aria-hidden
                className="relative grid size-9 place-items-center overflow-hidden rounded-full bg-surface text-caption font-bold"
              >
                <Image
                  src={BANK_LOGOS[bank.id]}
                  alt=""
                  width={44}
                  height={44}
                  unoptimized
                  className="absolute left-1/2 top-1/2 size-11 max-w-none -translate-x-1/2 -translate-y-1/2 object-cover"
                />
              </span>
              <span className="text-label font-medium text-fg">{bank.name}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

// หน้าสำหรับเลือกวิธีจ่าย; รับข้อมูลรถ/ยอดจากหน้าหลัก และเรียก callback เมื่อกด
// ไม่เปลี่ยน URL เอง เพราะการนำทางกับ state อยู่ใน PayCheckoutView
export function PayMethodView({
  session,
  amount,
  method,
  bank,
  banks,
  onMethodChange,
  onBankSelect,
  onContinue,
  onCancel,
}: {
  session: Session; // รถที่ checkout กำลังแสดงและจะผูกกับธุรกรรม
  amount: number; // จำนวนเงินที่ checkout คำนวณจาก Settings และเวลาจอด
  method: PaymentMethod; // วิธีที่เลือกอยู่; parent เก็บไว้ใน URL
  bank: Bank; // ธนาคารที่เลือก ใช้แสดงชื่อและยอดบนปุ่มดำเนินการ
  banks: readonly Bank[]; // รายการจาก banks.json สำหรับตัวเลือก Mobile Banking
  onMethodChange: (method: PaymentMethod) => void; // แจ้ง parent ให้เปลี่ยน method ใน URL
  onBankSelect: (bankId: string) => void; // แจ้ง parent ให้เปลี่ยน bank ID ใน URL
  onContinue: () => void; // ให้ parent ไปขั้น QR หรือเริ่ม mock bank flow
  onCancel: () => void; // ให้ parent กลับไปหน้ารายละเอียดรถ
}) {
  return (
    <main className="flex flex-1 flex-col gap-4 px-5 pb-6 pt-5">
      <h2 className="text-h2 font-bold text-fg">เลือกวิธีชำระเงิน</h2>
      <p className="text-lead text-fg-2">
        ยอดชำระ ฿{formatMoney(amount, 2)} · ทะเบียน {session.plate}{" "}
        {session.province}
      </p>
      <fieldset className="flex flex-col gap-2.5">
        <legend className="mb-1 text-lead font-medium text-fg-2">
          วิธีชำระเงิน
        </legend>
        {/* วนรายการคงที่เพื่อแสดงชื่อ คำแนะนำ และไอคอนของแต่ละวิธีชำระ */}
        {PAYMENT_METHODS.map(({ id, title, description, iconClass }) => (
          <label
            key={id}
            className={cn(
              "flex cursor-pointer items-center gap-3 rounded-2xl border p-4",
              method === id
                ? "border-2 border-primary bg-primary-soft"
                : "border-line bg-surface",
            )}
          >
            <input
              type="radio"
              name="method"
              value={id}
              checked={method === id}
              onChange={() => onMethodChange(id)}
              className="sr-only"
            />
            <span
              className={cn(
                "grid size-11 shrink-0 place-items-center rounded-xl",
                method === id
                  ? "bg-surface text-primary"
                  : "bg-subtle text-fg-2",
              )}
            >
              <i className={cn("bi text-h2 leading-none", iconClass)} aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-title font-semibold text-fg">
                {title}
              </span>
              <span className="block text-lead text-fg-2">{description}</span>
            </span>
            <span
              aria-hidden
              className={cn(
                "grid size-6 shrink-0 place-items-center rounded-full border-2",
                method === id
                  ? "border-primary bg-primary text-on-primary"
                  : "border-line-strong",
              )}
            >
              {method === id && (
                <span className="size-2.5 rounded-full bg-on-primary" />
              )}
            </span>
          </label>
        ))}
      </fieldset>
      {method === "bank" && (
        <BankOptions
          banks={banks}
          selectedBank={bank.id}
          onSelect={onBankSelect}
        />
      )}
      <p className="text-label text-fg-3">
        ทั้งสองวิธีเป็นระบบจำลอง ไม่ตัดเงินจริง
      </p>
      <div className="mt-auto flex flex-col gap-2">
        <Button size="lg" className="w-full" onClick={onContinue}>
          {method === "qr"
            ? "ถัดไป · แสดง QR PromptPay"
            : `เปิดแอป${bank.name} · ชำระ ฿${formatMoney(amount)}`}
        </Button>
        <Button
          size="lg"
          variant="ghost"
          className="w-full text-fg-2"
          onClick={onCancel}
        >
          ยกเลิก
        </Button>
      </div>
    </main>
  );
}
