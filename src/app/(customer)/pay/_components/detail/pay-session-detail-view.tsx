/**
 * Customer frame 17.3: รายละเอียด session และยอดก่อนเริ่มชำระ
 * ทุกค่าคำนวณ/จัดรูปแบบมาจาก PayCheckoutView; component นี้แสดงผลและเรียก onPay/onSearchAgain เท่านั้น
 * session shape มาจาก sessions/session-schema.ts, ราคาและชั่วโมงฟรีมาจาก settings store
 */
import { Button } from "@/components/tailgrids/core/button";
import type { Session } from "@/db/sessions/sessions";
import { ParkingDetails } from "@/components/functions";

type Props = {
  session: Session; // ข้อมูลรถที่ค้นเจอจาก seed หรือ runtime session
  entryTimeLabel: string; // เวลาเข้าที่ parent แปลงเป็นข้อความไทยแล้ว
  durationLabel: string; // ระยะเวลาจอดที่ parent คำนวณถึงเวลาปัจจุบัน
  freeParkingHours: number; // ชั่วโมงฟรีจาก Settings
  billedHours: number; // ชั่วโมงที่คิดเงินหลังหักชั่วโมงฟรีและปัดขึ้น
  amount: string; // ยอดรวมที่ parent format เป็นข้อความเงินบาท
  pricePerHour: string; // ราคาต่อชั่วโมงที่ parent เลือกจาก Settings
  calculatedAt: string; // เวลาที่ใช้คิดยอด เพื่อให้ผู้ใช้เห็นเวลาที่อ้างอิง
  onPay: () => void; // ให้ parent ไปเลือกวิธีชำระ
  onSearchAgain: () => void; // ให้ parent กลับไปค้นหารถใหม่
};

// แสดงข้อมูลรถและยอดก่อนจ่าย; ค่าที่คำนวณส่งมาจาก PayCheckoutView
export function PaySessionDetailView({
  session,
  entryTimeLabel,
  durationLabel,
  freeParkingHours,
  billedHours,
  amount,
  pricePerHour,
  calculatedAt,
  onPay,
  onSearchAgain,
}: Props) {
  return (
    <main className="flex flex-1 flex-col gap-4 px-5 pb-6 pt-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-h2 font-bold text-fg">รายละเอียดการจอด</h2>
        <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-warning-soft px-3 py-1.5 text-lead font-medium text-warning">
          <span className="size-2 rounded-full bg-warning" />
          รอชำระ
        </span>
      </div>

      <ParkingDetails
        session={session}
        entryTimeLabel={entryTimeLabel}
        durationLabel={durationLabel}
      />

      <section className="flex flex-col gap-3 rounded-2xl border border-primary bg-primary-soft p-4.5">
        <p className="text-lead text-fg-2">ยอดที่ต้องชำระ</p>
        <p className="text-kiosk-lg font-bold text-primary tabular-nums">
          ฿{amount}
        </p>
        <p className="text-lead text-fg-2">
          {freeParkingHours > 0
            ? `หักเวลาจอดฟรี ${freeParkingHours} ชม.แรก · `
            : ""}
          คิด {billedHours} ชม. × {pricePerHour} บาท · คำนวณ ณ เวลา{" "}
          {calculatedAt} · อัตราค่าจอดกำหนดโดยผู้ดูแลระบบ
        </p>
      </section>

      <div className="mt-auto flex flex-col gap-2">
        <Button
          size="lg"
          className="w-full shadow-primary"
          onClick={onPay}
        >
          ชำระเงิน ฿{amount}
        </Button>
        <Button
          size="lg"
          variant="ghost"
          className="w-full text-fg-2"
          onClick={onSearchAgain}
        >
          ไม่ใช่รถของฉัน · ค้นหาใหม่
        </Button>
      </div>
    </main>
  );
}
