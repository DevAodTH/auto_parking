/**
 * หน้าเริ่มต้นทางออกก่อนเลือก operate flow ตาม Figma 16
 * ไม่มีรายการรถหรือการอ่าน DB; ปุ่มใน KioskWaitingPanel นำไปหน้าเลือก session ที่ยังจอด
 */
import { EntryScreenShell } from "../entry/entry-screen-shell";
import { KioskWaitingPanel } from "../kiosk-screen-shell";

export function ExitWaitingView({ now }: { now: Date }) {
  return (
    <EntryScreenShell now={now} mode="exit" status="waiting">
      <KioskWaitingPanel
        title="ยังไม่มีรถที่ทางออก"
        description="กดลูกศรเพื่อเลือกรถที่ยังจอดอยู่"
        nextHref="/kiosk/exit?mode=operate&step=edit"
      />
    </EntryScreenShell>
  );
}
