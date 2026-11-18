"use client";

/**
 * Customer frame 17.5: QR PromptPay จำลอง, countdown และผลสำเร็จ/หมดเวลา
 * ภาพ QR อ่านจาก public/assets/qr_code.svg ไม่ได้สร้างธุรกรรมเอง; callbacks แจ้ง PayCheckoutView
 * มีเพียง parent เรียก payments-store เพื่อ persist ผลชำระ mock
 */
import Image from "next/image";
import { Button } from "@/components/tailgrids/core/button";
import { formatMoney, PayCountdown } from "@/components/functions";
import type { Session } from "@/db/sessions/sessions";

// ดาวน์โหลด QR mock ที่เก็บไว้ใน public/assets โดยไม่สร้าง QR ใหม่
function downloadQrAsset() {
  // สร้างลิงก์ชั่วคราวเพื่อให้ browser ดาวน์โหลดไฟล์ QR mock จาก public
  const link = document.createElement("a");
  link.href = "/assets/qr_code.svg";
  link.download = "qr_code.svg";
  document.body.append(link);
  link.click();
  link.remove();
}

// แสดง QR และสถานะหมดเวลา; การยืนยัน/กลับไปเลือกวิธีส่งเป็น callback จาก checkout
export function PayQrView({
  session,
  amount,
  failed,
  onExpire,
  onComplete,
  onChangeMethod,
  onCancel,
}: {
  session: Session; // รถที่กำลังชำระ ใช้แสดงทะเบียนประกอบยอด
  amount: number; // ยอดที่ checkout คำนวณ; แสดงสองตำแหน่งทศนิยมบน QR
  failed: boolean; // true เมื่อหมดเวลาหรือ payment QR ไม่สำเร็จ
  onExpire: () => void; // แจ้ง parent ให้กลับไปเลือกวิธีชำระเมื่อหมดเวลา
  onComplete: () => void; // แจ้ง parent บันทึกผล mock ว่าชำระเสร็จแล้ว
  onChangeMethod: () => void; // กลับไปเลือกวิธีใหม่เมื่อ QR ไม่สำเร็จ
  onCancel: () => void; // ยกเลิกการชำระและกลับไปหน้ารายละเอียด
}) {
  return (
    <main className="flex flex-1 flex-col gap-4 px-5 pb-6 pt-5">
      <section className="flex flex-col gap-2">
        <h2 className="text-h2 font-bold text-fg">
          {failed ? "ชำระเงินไม่สำเร็จ" : "สแกนเพื่อชำระ"}
        </h2>
        <p className="text-lead text-fg-2">
          PromptPay QR ผูกกับบัญชีของโครงการ
          ตรวจยอดก่อนยืนยันในแอปธนาคาร
        </p>
      </section>
      <section className="flex flex-col items-center gap-3 rounded-2xl border border-line bg-surface p-4.5">
        <div className="w-full max-w-60 rounded-xl border border-line p-3">
          <div className="mb-2 rounded-md bg-primary px-2 py-1.5 text-center text-title font-semibold text-on-primary">
            THAI QR PAYMENT · PromptPay
          </div>
          <Image
            src="/assets/qr_code.svg"
            alt="QR PromptPay จำลอง ไม่สามารถใช้ชำระเงินจริง"
            width={296}
            height={296}
            unoptimized
            loading="eager"
            className="aspect-square w-full object-contain"
          />
        </div>
        <p className="text-h2 font-bold text-fg tabular-nums">
          ยอดชำระ ฿{formatMoney(amount, 2)}
        </p>
        <p className="text-lead text-fg-3">ทะเบียน {session.plate}</p>
        <p className="text-label text-warning">
          QR จำลองสำหรับทดสอบ ไม่สามารถใช้ชำระเงินจริง
        </p>
      </section>
      {failed ? (
        <section className="flex flex-col gap-2 rounded-2xl border border-danger bg-danger-soft p-4.5">
          <div className="flex items-center gap-2.5 text-h3 font-bold text-danger">
            <i className="bi bi-exclamation-triangle-fill text-h2 leading-none" aria-hidden="true" />
            ชำระเงินไม่สำเร็จ
          </div>
          <p className="text-lead text-fg-2">
            QR หมดอายุหรือยังไม่ได้รับการยืนยันจากธนาคาร
            ยังไม่มีการตัดเงิน กรุณาเลือกวิธีชำระใหม่
          </p>
        </section>
      ) : (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-warning-soft p-3 text-lead font-medium text-warning">
          <span className="flex items-center gap-2">
            <i className="bi bi-clock text-h3 leading-none" aria-hidden="true" />
            รอการชำระเงิน · ระบบตรวจสอบอัตโนมัติ
          </span>
          <PayCountdown onExpire={onExpire} />
        </div>
      )}
      {!failed && (
        <Button
          size="lg"
          variant="secondary"
          className="w-full"
          onClick={downloadQrAsset}
        >
          <i className="bi bi-download text-h3 leading-none" aria-hidden="true" />
          บันทึกรูป QR
        </Button>
      )}
      <p className="text-control text-fg-3">
        จ่ายจากมือถือเครื่องนี้: บันทึกรูป QR แล้วเปิดแอปธนาคาร
        เพื่อเลือกสแกนรูปจากอัลบั้ม
      </p>
      <Button
        size="lg"
        className="w-full"
        onClick={failed ? onChangeMethod : onComplete}
      >
        {failed ? "กลับไปเลือกวิธีชำระ" : "ชำระเสร็จสิ้น"}
      </Button>
      <Button
        size="lg"
        variant="ghost"
        className="mt-auto w-full text-fg-2"
        onClick={onCancel}
      >
        ยกเลิก
      </Button>
    </main>
  );
}
