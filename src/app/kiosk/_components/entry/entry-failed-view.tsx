/**
 * Entry state "อ่านทะเบียนไม่สำเร็จ" ตาม Figma 18.3
 * รับ now สำหรับ shared camera/header; ไม่มีทะเบียนที่บันทึกหรือการเปลี่ยนแปลง DB
 */
import { EntryScreenShell } from "./entry-screen-shell";

export function EntryFailedView({ now }: { now: Date }) {
  return (
    <EntryScreenShell now={now} status="failed">
      <section className="flex min-h-44 items-center rounded-2xl border border-danger bg-danger-soft p-5 xl:p-6">
          <div className="flex items-center gap-3">
            <i className="bi bi-exclamation-triangle-fill size-8 shrink-0 text-h2 leading-none text-danger" aria-hidden="true" />
            <div>
              <h2 className="text-h3 font-bold text-fg">อ่านทะเบียนไม่สำเร็จ</h2>
              <p className="mt-2 text-body text-fg-2">
                กรุณาหยุดรถให้ตรงกับกล้องและป้ายทะเบียน
              </p>
            </div>
          </div>
      </section>
      <section className="min-h-36 rounded-2xl border border-line bg-surface p-5 xl:p-6">
          <p className="text-control text-fg-3">สถานะการอ่านทะเบียน</p>
          <p className="mt-2 text-h3 font-semibold text-fg">
            ไม่พบข้อมูลทะเบียนรถ
          </p>
          <p className="mt-2 text-body text-fg-2">
            ระบบจะลองอ่านทะเบียนอีกครั้งโดยอัตโนมัติ
          </p>
      </section>
    </EntryScreenShell>
  );
}
