/**
 * ฟอร์มทางออกที่ใช้เฉพาะ mode=operate; รับรายการรถ/ยอด/สถานะจาก KioskGateView
 * อินพุตและการ submit ส่งค่ากลับ parent; ไฟล์นี้ไม่เรียก DB เพื่อให้ parent คุม validation/persist
 * QR ที่แสดงเป็นลายจำลองจาก session ID ไม่ใช่ PromptPay QR ที่ใช้จ่ายเงินจริงได้
 */
import type { FormEventHandler } from "react";

import { Button } from "@/components/tailgrids/core/button";
import { Input } from "@/components/tailgrids/core/input";
import type { Session } from "@/db/sessions/sessions";
import { EntryScreenShell } from "../entry/entry-screen-shell";
import { KioskBackLink } from "../kiosk-screen-shell";

function QrPattern({ reference }: { reference: string }) {
  // size เป็นจำนวน cell ของภาพจำลอง; seed จาก reference ทำให้ลายคงที่ต่อ session
  const size = 29;
  const seed = Array.from(reference).reduce(
    (total, character) => total + character.charCodeAt(0),
    0,
  );
  // cells เก็บพิกัด cell สีเข้มที่ SVG จะวาดเป็นรูป QR mock
  const cells: [number, number][] = [];
  const isFinderCell = (x: number, y: number, left: number, top: number) => {
    // dx/dy เป็นพิกัดเทียบกับมุม finder pattern; รูปสามตำแหน่งคงที่เหมือน QR
    const dx = x - left;
    const dy = y - top;
    return (
      dx >= 0 &&
      dx < 7 &&
      dy >= 0 &&
      dy < 7 &&
      (dx === 0 || dx === 6 || dy === 0 || dy === 6 ||
        (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4))
    );
  };

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const reserved =
        (x < 8 && y < 8) ||
        (x >= size - 8 && y < 8) ||
        (x < 8 && y >= size - 8);
      const finder =
        isFinderCell(x, y, 0, 0) ||
        isFinderCell(x, y, size - 7, 0) ||
        isFinderCell(x, y, 0, size - 7);
      if (finder || (!reserved && (x * 17 + y * 31 + seed * 7 + x * y * 3) % 11 < 5)) {
        cells.push([x, y]);
      }
    }
  }

  return (
    <svg
      role="img"
      aria-label="QR PromptPay จำลอง ไม่สามารถใช้ชำระเงินจริง"
      viewBox={`0 0 ${size} ${size}`}
      className="aspect-square w-full text-fg"
    >
      <rect width={size} height={size} className="fill-surface" />
      {cells.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="currentColor" />
      ))}
    </svg>
  );
}

export function ExitEditView({
  now,
  status,
  parkedSessions,
  selectedSession,
  onSessionChange,
  entryTime,
  onEntryTimeChange,
  exitTime,
  onExitTimeChange,
  paymentMessage,
  needsPayment,
  amount,
  error,
  isSaving,
  onSubmit,
}: {
  now: Date;
  status: "waiting" | "detected" | "unpaid" | "paid";
  parkedSessions: readonly Session[];
  selectedSession: Session | null;
  onSessionChange: (id: string) => void;
  entryTime: string;
  onEntryTimeChange: (value: string) => void;
  exitTime: string;
  onExitTimeChange: (value: string) => void;
  paymentMessage: string;
  needsPayment: boolean;
  amount: string;
  error: string;
  isSaving: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
}) {
  return (
    <EntryScreenShell
      now={now}
      mode="exit"
      status={status}
      plate={selectedSession?.plate}
    >
      <form
        onSubmit={onSubmit}
        className="flex min-w-0 flex-col gap-4 rounded-xl border border-line bg-surface p-5 sm:p-6"
      >
        <div>
          <h2 className="text-title font-bold text-fg">ตรวจสอบข้อมูลรถออก</h2>
          <p className="mt-1 text-body text-fg-2">
            เลือกรถที่ยังจอดอยู่ แล้วตรวจสอบเวลาเข้าและเวลาออก
          </p>
        </div>

        <label className="flex flex-col gap-1.5 text-body font-medium text-fg">
          ทะเบียนรถ
          <select
            value={selectedSession?.id ?? ""}
            onChange={(event) => onSessionChange(event.target.value)}
            className="h-10 w-full rounded-md border border-line bg-surface px-3 text-control text-fg focus:border-focus focus:outline-none focus:ring-1 focus:ring-focus"
            required
          >
            {parkedSessions.length === 0 ? (
              <option value="">ไม่มีรถที่ยังจอดอยู่</option>
            ) : (
              parkedSessions.map((session) => (
                <option key={session.id} value={session.id}>
                  {session.plate} · {session.province}
                </option>
              ))
            )}
          </select>
        </label>

        {selectedSession && (
          <>
            <p className="text-body text-fg-2">
              จังหวัด: <span className="font-semibold text-fg">{selectedSession.province}</span>
            </p>
            <label className="flex flex-col gap-1.5 text-body font-medium text-fg">
              เวลาเข้า
              <Input
                type="datetime-local"
                value={entryTime}
                onChange={(event) => onEntryTimeChange(event.target.value)}
                required
              />
            </label>
            <label className="flex flex-col gap-1.5 text-body font-medium text-fg">
              เวลาออก
              <Input
                type="datetime-local"
                value={exitTime}
                onChange={(event) => onExitTimeChange(event.target.value)}
                required
              />
            </label>
            <div className="rounded-lg border border-line bg-subtle p-4">
              <p className="text-body font-semibold text-fg">{paymentMessage}</p>
              {needsPayment && (
                <div className="mt-3 flex flex-col items-center gap-2 rounded-lg bg-surface p-3">
                  <div className="w-40 rounded-lg border border-line p-2">
                    <QrPattern reference={selectedSession.id} />
                  </div>
                  <p className="text-h2 font-bold tabular-nums text-fg">฿{amount}</p>
                  <p className="text-caption text-fg-3">QR จำลองสำหรับชำระเงิน</p>
                </div>
              )}
            </div>
          </>
        )}

        {parkedSessions.length === 0 && (
          <p className="text-body text-fg-2">ไม่มีรถที่ยังจอดอยู่ให้บันทึกเวลาออก</p>
        )}
        {error && <p role="alert" className="text-body text-danger">{error}</p>}

        <div className="mt-2 flex items-center justify-between gap-3">
          <KioskBackLink href="/kiosk/exit?mode=operate" />
          <Button
            type="submit"
            disabled={isSaving || !selectedSession}
          >
            <i className="bi bi-clock text-control leading-none" aria-hidden="true" />
            {isSaving ? "กำลังบันทึก..." : needsPayment ? "ชำระเสร็จสิ้น" : "บันทึกเวลาออก"}
          </Button>
        </div>
      </form>
    </EntryScreenShell>
  );
}
