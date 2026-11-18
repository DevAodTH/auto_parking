import { EntryScreenShell } from "./entry-screen-shell";

/**
 * ตัวอย่างสถานะทางเข้าเพิ่มเติมสำหรับ EntryPreviewView
 * รับเวลาแสดงผลจาก preview และใช้ EntryScreenShell ร่วมกับ state อ่านป้าย/ที่จอดเต็ม
 * ไม่มีการอ่านกล้อง คำนวณค่าจอด หรือเขียนข้อมูล
 * ข้อความและข้อมูลทะเบียน/QR เป็น mock ประกอบ Figma 18.1 และ 18.4 เท่านั้น
 */
export function EntryReadingView({ now }: { now: Date }) {
  return (
    <EntryScreenShell now={now} status="reading">
      <section className="flex min-h-44 items-center gap-5 rounded-2xl border border-line bg-surface p-5 xl:p-6">
          <div className="grid size-28 shrink-0 place-items-center rounded-xl border border-line-strong bg-page text-primary sm:size-32">
            <i className="bi bi-upc-scan text-kiosk-lg leading-none" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="text-h3 font-bold text-fg">กำลังอ่านป้ายทะเบียน...</h2>
            <p className="mt-2 text-body text-fg-2">กรุณาหยุดรถนิ่ง ๆ สักครู่</p>
          </div>
      </section>
      <section className="min-h-36 rounded-2xl border border-line bg-surface p-5 xl:p-6">
          <p className="text-control text-fg-3">สถานะการอ่านทะเบียน</p>
          <p className="mt-2 text-h3 font-semibold text-warning">กำลังประมวลผลภาพ</p>
      </section>
    </EntryScreenShell>
  );
}

export function EntryFullView({ now }: { now: Date }) {
  return (
    <EntryScreenShell now={now} status="full">
      <section className="flex min-h-44 items-center gap-5 rounded-2xl border border-danger bg-danger-soft p-5 xl:p-6">
        <i className="bi bi-exclamation-circle-fill text-kpi shrink-0 leading-none text-danger" aria-hidden="true" />
        <div className="min-w-0">
          <h2 className="text-h3 font-bold text-danger">ขออภัย ที่จอดเต็มแล้ว</h2>
          <p className="mt-2 text-body text-fg-2">
            ไม่สามารถเปิดไม้กั้นได้ กรุณารอรถออกจากช่องทางเข้า
          </p>
        </div>
      </section>
      <section className="min-h-36 rounded-2xl border border-line bg-surface p-5 xl:p-6">
        <p className="text-control text-fg-3">สถานะพื้นที่จอด</p>
        <p className="mt-2 text-h3 font-semibold text-danger">ไม่มีช่องว่างที่จอดได้</p>
        <p className="mt-2 text-body text-fg-2">ระบบจะเปิดไม้กั้นเมื่อมีช่องว่าง</p>
      </section>
    </EntryScreenShell>
  );
}
