import Image from "next/image";
import { CheckCircle2 } from "lucide-react";

import { KioskScreenShell } from "../kiosk-screen-shell";

function formatClock(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export function EntryDetectedView({ now }: { now: Date }) {
  return (
    <KioskScreenShell
      mode="entry"
      step="edit"
      now={now}
      plate="ผบ 9371"
    >
      <div className="flex flex-col gap-4">
        <section className="rounded-xl border border-success bg-success-soft p-5">
          <div className="flex items-center gap-3">
            <CheckCircle2 size={28} className="shrink-0 text-success" aria-hidden />
            <div>
              <h2 className="text-title font-bold text-fg">อ่านทะเบียนสำเร็จ</h2>
              <p className="mt-1 text-body text-fg-2">ไม้กั้นกำลังเปิด</p>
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
              <p className="mt-2 text-title font-semibold text-fg">กรุงเทพมหานคร</p>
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

        <section className="flex items-center gap-5 rounded-xl border border-line bg-surface p-5">
          <Image
            src="/assets/qr_code.svg"
            alt="QR Code จำลอง"
            width={112}
            height={112}
            className="size-28 shrink-0"
          />
          <div>
            <h2 className="text-title font-bold text-fg">สแกน QR Code เพื่อชำระค่าจอด</h2>
            <p className="mt-2 text-body text-fg-2">
              หรือชำระผ่านเว็บไซต์
            </p>
            <p className="mt-1 text-control font-semibold text-primary">
              autoparking.co/pay
            </p>
          </div>
        </section>

      </div>
    </KioskScreenShell>
  );
}
