/**
 * Entry state "อ่านทะเบียนสำเร็จ" ตาม Figma 18.1
 * ทะเบียน/จังหวัด/ความมั่นใจ/QR เป็นข้อมูลตัวอย่างคงที่; now มาจาก preview clock
 * ไม่มี DB write และ QR เป็นภาพ mock ที่ลูกค้าใช้ทดสอบ flow เท่านั้น
 */
import Image from "next/image";

import { EntryScreenShell } from "./entry-screen-shell";

function formatClock(date: Date): string {
  // แสดงชั่วโมงและนาทีเป็นเวลา 24 ชั่วโมงจาก preview clock
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export function EntryDetectedView({ now }: { now: Date }) {
  return (
    <EntryScreenShell now={now} status="detected">
      <section className="rounded-2xl border border-success bg-success-soft p-5 xl:p-6">
          <div className="flex items-center gap-3">
            <i className="bi bi-check-circle-fill shrink-0 text-h3 leading-none text-success" aria-hidden="true" />
            <div>
              <h2 className="text-h3 font-bold text-fg">อ่านทะเบียนสำเร็จ</h2>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-4 border-t border-success pt-4">
            <div className="col-span-2">
              <p className="text-control text-fg-3">ทะเบียนรถ</p>
              <p className="mt-1 text-kiosk-lg font-bold tabular-nums text-fg">
                ผบ 9371
              </p>
            </div>
            <div>
              <p className="text-control text-fg-3">จังหวัด</p>
              <p className="mt-1 text-title font-semibold text-fg">กรุงเทพมหานคร</p>
            </div>
            <div>
              <p className="text-control text-fg-3">ความมั่นใจในการอ่าน</p>
              <p className="mt-1 text-title font-semibold tabular-nums text-success">
                98%
              </p>
            </div>
            <div>
              <p className="text-control text-fg-3">เวลาเข้า</p>
              <p className="mt-1 text-title font-semibold tabular-nums text-fg">
                {formatClock(now)}
              </p>
            </div>
          </div>
      </section>

      <section className="flex min-h-44 items-center gap-5 rounded-2xl border border-line bg-surface p-5 xl:p-6">
          <Image
            src="/assets/qr_code.svg"
            alt="QR Code จำลอง"
            width={112}
            height={112}
            className="size-28 shrink-0"
          />
          <div className="min-w-0">
            <h2 className="text-h3 font-bold text-fg">สแกน QR Code เพื่อชำระค่าจอด</h2>
            <p className="mt-2 text-body text-fg-2">หรือชำระผ่านเว็บไซต์</p>
            <p className="mt-1 text-control font-semibold text-primary">autoparking.co/pay</p>
          </div>
      </section>
    </EntryScreenShell>
  );
}
