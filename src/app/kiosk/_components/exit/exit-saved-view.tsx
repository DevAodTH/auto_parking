import { KioskScreenShell, KioskSuccessPanel } from "../kiosk-screen-shell";

export function ExitSavedView({
  now,
  wasPaid,
  onReset,
}: {
  now: Date;
  wasPaid: boolean;
  onReset: () => void;
}) {
  return (
    <KioskScreenShell mode="exit" step="saved" now={now}>
      <KioskSuccessPanel
        title={wasPaid ? "ชำระเรียบร้อยแล้ว" : "บันทึกเวลาออกเรียบร้อยแล้ว"}
        description="ขอบคุณที่ใช้บริการ"
        href="/kiosk/exit"
        onClick={onReset}
      />
    </KioskScreenShell>
  );
}
