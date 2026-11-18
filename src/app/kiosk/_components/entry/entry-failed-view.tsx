import { TriangleAlert } from "lucide-react";

import { KioskScreenShell } from "../kiosk-screen-shell";

export function EntryFailedView({ now }: { now: Date }) {
  return (
    <KioskScreenShell mode="entry" step="saved" now={now}>
      <div className="flex flex-col gap-4">
        <section className="rounded-xl border border-danger bg-danger-soft p-6">
          <div className="flex items-center gap-3">
            <TriangleAlert size={32} className="shrink-0 text-danger" aria-hidden />
            <div>
              <h2 className="text-title font-bold text-fg">อ่านทะเบียนไม่สำเร็จ</h2>
              <p className="mt-1 text-body text-fg-2">
                กรุณาหยุดรถให้ตรงกับกล้องและป้ายทะเบียน
              </p>
            </div>
          </div>
        </section>
        <section className="rounded-xl border border-line bg-surface p-5">
          <p className="text-control text-fg-3">สถานะการอ่านทะเบียน</p>
          <p className="mt-2 text-title font-semibold text-fg">
            ไม่พบข้อมูลทะเบียนรถ
          </p>
          <p className="mt-2 text-body text-fg-2">
            ระบบจะลองอ่านทะเบียนอีกครั้งโดยอัตโนมัติ
          </p>
        </section>
      </div>
    </KioskScreenShell>
  );
}
