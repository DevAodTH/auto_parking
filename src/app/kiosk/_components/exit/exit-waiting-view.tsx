import { KioskScreenShell, KioskWaitingPanel } from "../kiosk-screen-shell";

export function ExitWaitingView({ now }: { now: Date }) {
  return (
    <KioskScreenShell mode="exit" step="waiting" now={now}>
      <KioskWaitingPanel
        title="ยังไม่มีรถที่ทางออก"
        description="กดลูกศรเพื่อเลือกรถที่ยังจอดอยู่"
        nextHref="/kiosk/exit?step=edit"
      />
    </KioskScreenShell>
  );
}
