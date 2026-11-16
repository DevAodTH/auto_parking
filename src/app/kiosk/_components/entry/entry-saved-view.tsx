import { KioskScreenShell, KioskSuccessPanel } from "../kiosk-screen-shell";

export function EntrySavedView({
  now,
  onReset,
}: {
  now: Date;
  onReset: () => void;
}) {
  return (
    <KioskScreenShell mode="entry" step="saved" now={now}>
      <KioskSuccessPanel
        title="บันทึกข้อมูลเรียบร้อยแล้ว"
        description="บันทึกข้อมูลรถเข้าแล้ว สามารถค้นหาทะเบียนนี้ได้ที่หน้าลูกค้า"
        href="/kiosk/entry"
        onClick={onReset}
      />
    </KioskScreenShell>
  );
}
