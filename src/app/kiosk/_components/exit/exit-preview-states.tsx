/**
 * ภาพตัวอย่างสถานะทางออกตาม Figma 16.x สำหรับ ExitPreviewView เท่านั้น
 * เวลา, ทะเบียน, ช่อง, ยอด และผลชำระในไฟล์เป็น mock คงที่/คำนวณจาก preview clock
 * ไม่อ่าน DB; flow ที่แก้และบันทึกจริงอยู่ใน KioskGateView + ExitEditView
 */
import Image from "next/image";

import { cn } from "@/utils/cn";

import { EntryScreenShell } from "../entry/entry-screen-shell";
import { useKioskCompactViewport } from "../use-kiosk-compact-viewport";

function formatClock(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

function formatThaiDate(date: Date): string {
  const months = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

function SessionDetails({ now, compact }: { now: Date; compact: boolean }) {
  // เวลาจอด 1 ชม. 58 น. เป็นตัวอย่าง Figma; enteredAt จึงถอยจากเวลาจำลอง 118 นาที
  const enteredAt = new Date(now.getTime() - 118 * 60_000);
  return (
    <div className={cn("grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4", compact && "gap-y-2 pt-3")}>
      <div>
        <p className="text-control text-fg-3">เวลาเข้า</p>
        <p className="mt-1 text-title font-semibold tabular-nums text-fg">{formatThaiDate(enteredAt)} · {formatClock(enteredAt)}</p>
      </div>
      <div>
        <p className="text-control text-fg-3">เวลาออก</p>
        <p className="mt-1 text-title font-semibold tabular-nums text-fg">{formatThaiDate(now)} · {formatClock(now)}</p>
      </div>
      <div className={cn("col-span-2 flex items-center justify-between rounded-lg bg-subtle px-4 py-3", compact && "py-2")}>
        <span className="inline-flex items-center gap-2 text-control text-fg-2">
          <i className="bi bi-upc-scan text-body leading-none" aria-hidden="true" />
          เวลาจอดทั้งหมด
        </span>
        <span className="text-title font-semibold tabular-nums text-fg">1 ชม. 58 น.</span>
      </div>
    </div>
  );
}

function VehicleCard({ now, compact }: { now: Date; compact: boolean }) {
  return (
    <section className={cn("flex min-h-0 flex-col gap-4 rounded-2xl border border-line bg-surface p-5 xl:p-6", compact && "gap-2 p-3 xl:p-3")}>
      <div>
        <p className="text-control text-fg-3">ทะเบียนรถ</p>
        <div className="mt-3 flex flex-wrap items-center gap-5">
          <div className={cn("grid min-h-28 min-w-56 flex-1 place-items-center rounded-xl border-4 border-fg px-4 py-2 text-center", compact && "min-h-24")}>
            <div>
              <p className="text-kiosk-lg font-bold tabular-nums text-fg">ผบ 9370</p>
              <p className="mt-1 text-title text-fg-2">กรุงเทพมหานคร</p>
            </div>
          </div>
          <div>
            <p className="inline-flex items-center gap-2 text-title text-fg"><span className="size-3 rounded bg-type-general" />Sedan</p>
            <p className="mt-2 text-body text-fg-2">จอดที่ช่อง B-07</p>
          </div>
        </div>
      </div>
      <SessionDetails now={now} compact={compact} />
    </section>
  );
}

function WaitingView({ now }: { now: Date }) {
  return (
    <EntryScreenShell now={now} mode="exit" status="waiting">
      <section className="flex min-h-56 items-center gap-5 rounded-2xl border border-line bg-surface p-5 xl:p-6">
        <div className="grid aspect-video w-2/5 shrink-0 place-items-center rounded-xl border-2 border-dashed border-line-strong bg-page text-fg-3">
          <i className="bi bi-upc-scan text-h2 leading-none" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h2 className="text-h3 font-bold text-fg">รอรถเข้าจุดอ่านป้าย</h2>
          <p className="mt-2 text-body text-fg-2">กรุณาหยุดรถที่เส้นหยุด ระบบจะอ่านป้ายและแสดงค่าจอดอัตโนมัติ</p>
        </div>
      </section>
      <section className="flex min-h-36 items-center gap-5 rounded-2xl border border-line bg-surface p-5 xl:p-6">
        <i className="bi bi-car-front text-kiosk-lg shrink-0 leading-none text-fg-3" aria-hidden="true" />
        <div>
          <h2 className="text-h3 font-semibold text-fg-2">ค่าจอดจะแสดงเมื่ออ่านป้ายทะเบียนสำเร็จ</h2>
          <p className="mt-2 text-body text-fg-3">ชำระผ่าน QR PromptPay ได้ที่หน้าจอนี้ หรือชำระล่วงหน้าทางเว็บ</p>
        </div>
      </section>
    </EntryScreenShell>
  );
}

function ReadingView({ now }: { now: Date }) {
  return (
    <EntryScreenShell now={now} mode="exit" status="reading">
      <section className="flex min-h-56 items-center gap-5 rounded-2xl border border-line bg-surface p-5 xl:p-6">
        <div className="grid aspect-video w-2/5 shrink-0 place-items-center rounded-xl border border-line-strong bg-page text-primary">
          <span className="size-10 animate-spin rounded-full border-4 border-line border-t-primary" />
        </div>
        <div>
          <h2 className="text-h3 font-bold text-fg">กำลังอ่านป้ายทะเบียน...</h2>
          <p className="mt-2 text-body text-fg-2">กรุณาหยุดนิ่ง ๆ สักครู่</p>
        </div>
      </section>
      <section className="flex min-h-36 items-center gap-5 rounded-2xl border border-line bg-surface p-5 xl:p-6">
        <span className="size-10 animate-spin rounded-full border-4 border-line border-t-fg-3" />
        <div>
          <h2 className="text-h3 font-semibold text-fg-2">กำลังคำนวณค่าจอด...</h2>
          <p className="mt-2 text-body text-fg-3">ระบบกำลังตรวจสอบเวลาเข้าและประวัติการชำระ</p>
        </div>
      </section>
    </EntryScreenShell>
  );
}

function UnpaidView({ now }: { now: Date }) {
  // ปรับ spacing ตาม viewport แบบ compact; ตัวเลข ฿40 เป็น mock frame ไม่ใช่การคำนวณ DB
  const compact = useKioskCompactViewport();

  return (
    <EntryScreenShell now={now} mode="exit" status="unpaid">
      <VehicleCard now={now} compact={compact} />
      <section className={cn("flex min-h-80 flex-col justify-between gap-4 rounded-2xl border border-line bg-surface p-5 xl:p-6", compact && "min-h-0 gap-2 p-3 xl:p-3")}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="text-title text-fg-2">ค่าจอดที่ต้องชำระ</p>
            <p className="mt-1 text-kpi font-bold tabular-nums text-primary">฿40</p>
            <p className="mt-2 text-control text-fg-3">20 บาท/ชม. · คิด 2 ชม. (ปัดเศษขึ้นเป็นชั่วโมง)</p>
          </div>
          <div className={cn("w-36 shrink-0 self-center rounded-xl border border-line bg-surface p-2 sm:self-start xl:w-44", compact && "w-32 xl:w-32")}>
            <div className="rounded-md bg-primary px-2 py-1.5 text-center text-caption font-semibold text-on-primary">THAI QR PAYMENT · PromptPay</div>
            <Image src="/assets/qr_code.svg" alt="QR PromptPay จำลอง" width={176} height={176} className="mt-2 w-full" />
            <p className="mt-1 text-center text-caption font-semibold text-fg">autoparking.co/pay</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 text-control">
          <span className="inline-flex items-center gap-2 text-success"><i className="bi bi-check-circle-fill text-body leading-none" aria-hidden="true" />หลังชำระออกจากพื้นที่ได้ภายใน 15 นาที</span>
          <span className="text-fg-3">สแกนจ่ายด้วยแอปธนาคารใดก็ได้</span>
        </div>
      </section>
    </EntryScreenShell>
  );
}

function PaymentSuccessView({ now, alreadyPaid = false }: { now: Date; alreadyPaid?: boolean }) {
  // compact เป็น layout hint; validUntil/paidAt ใช้ประกอบข้อความตัวอย่างหลังจ่าย
  const compact = useKioskCompactViewport();
  const validUntil = new Date(now.getTime() + 15 * 60_000);
  const paidAt = new Date(now.getTime() - 6 * 60_000);
  return (
    <EntryScreenShell now={now} mode="exit" status={alreadyPaid ? "already-paid" : "paid"}>
      <VehicleCard now={now} compact={compact} />
      <section className={cn("flex min-h-72 items-center gap-6 rounded-2xl border border-success bg-success-soft p-6 xl:p-8", compact && "min-h-0 gap-4 p-4 xl:p-4")}>
        <i className="bi bi-check-circle-fill text-kpi shrink-0 leading-none text-success" aria-hidden="true" />
        <div>
          <h2 className="text-kiosk-lg font-bold text-success">{alreadyPaid ? "ไม่มียอดค้างชำระ" : "ชำระเงินสำเร็จ ฿40"}</h2>
          <p className="mt-3 text-title font-semibold text-fg">
            {alreadyPaid ? `ชำระ ฿40 ทางเว็บแล้วเมื่อ ${formatClock(paidAt)} · ไม้กั้นกำลังเปิด` : "ไม้กั้นกำลังเปิด ขอบคุณที่ใช้บริการ"}
          </p>
          <p className="mt-2 text-body text-fg-2">ออกจากพื้นที่ได้ภายใน 15 นาที (ถึง {formatClock(validUntil)})</p>
        </div>
      </section>
    </EntryScreenShell>
  );
}

export const ExitPreviewStates = {
  // API ที่ ExitPreviewView ใช้เลือกหน้า; object นี้เป็น mapping ของ mock component เท่านั้น
  Waiting: WaitingView,
  Reading: ReadingView,
  Unpaid: UnpaidView,
  PaymentSuccess: PaymentSuccessView,
};

