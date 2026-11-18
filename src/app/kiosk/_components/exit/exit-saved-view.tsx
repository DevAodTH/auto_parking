/**
 * หน้ายืนยันหลัง KioskGateView บันทึกเวลาออกแล้ว
 * now/wasPaid/plate เป็น snapshot ที่ parent ส่งมา; onReset ล้างเฉพาะฟอร์มก่อนเริ่มรายการใหม่
 */
import { EntryScreenShell } from "../entry/entry-screen-shell";
import { KioskSuccessPanel } from "../kiosk-screen-shell";

export function ExitSavedView({
  now,
  wasPaid,
  plate,
  onReset,
}: {
  now: Date;
  wasPaid: boolean;
  plate?: string;
  onReset: () => void;
}) {
  return (
    <EntryScreenShell now={now} mode="exit" status="saved" plate={plate}>
      <KioskSuccessPanel
        title={wasPaid ? "ชำระเรียบร้อยแล้ว" : "บันทึกเวลาออกเรียบร้อยแล้ว"}
        description="ขอบคุณที่ใช้บริการ"
        href="/kiosk/exit?mode=operate"
        onClick={onReset}
      />
    </EntryScreenShell>
  );
}
