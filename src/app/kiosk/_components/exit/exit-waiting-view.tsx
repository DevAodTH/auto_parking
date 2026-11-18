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
