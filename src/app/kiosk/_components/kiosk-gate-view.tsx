"use client";

/**
 * Flow Kiosk ทางออกสำหรับ mode=operate ตาม Figma 16.1–16.4
 * อ่าน parked sessions, payments และ Settings จาก browser stores; saveExit บันทึก payment/session/Audit
 * stores ใช้ key autoparking:v1:sessions, autoparking:v1:payments,
 * autoparking:v1:settings และ autoparking:v1:audit; component เรียก API ของแต่ละโดเมน
 * ไม่อ่าน/เขียน localStorage เอง และการแก้เวลาในฟอร์มยังเป็น draft จนกดบันทึก
 * initialTime/initialStep มาจาก route server; step ใน URL คืนสถานะ waiting/edit/saved หลัง refresh
 * การอ่านป้าย, QR และการชำระเป็น mock ไม่สั่งกล้องหรือไม้กั้นจริง
 */
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { audit } from "@/db/audit/audit";
import { useParkingLayout } from "@/db/floors/parking-layout-store";
import { useSessions } from "@/db/sessions/sessions-store";
import { settingsForSession } from "@/db/settings/session-rate";
import {
  getSessionPaymentStatus,
  type Payment,
} from "@/db/payments/payments";
import { recordMockPayment, usePayments } from "@/db/payments/payments-store";
import {
  calculateParkingCharge,
  useSettings,
  type Settings,
} from "@/db/settings/settings";
import { GATES, type Session } from "@/db/sessions/sessions";
import {
  updateSession,
} from "@/db/sessions/sessions-store";

import { ExitEditView } from "./exit/exit-edit-view";
import { ExitSavedView } from "./exit/exit-saved-view";
import { ExitWaitingView } from "./exit/exit-waiting-view";
import type { KioskStep } from "./kiosk-screen-shell";
import { normalizePlate } from "@/utils/plate";

// จำกัด step จาก query ให้ตรงกับหน้าที่ KioskGateView แสดงได้
function getStep(value: string): KioskStep {
  if (value === "edit" || value === "saved") return value;
  return "waiting";
}

// เติมศูนย์ให้ส่วนวันที่และเวลาใน string ที่เก็บลง session store
function pad(value: number): string {
  return String(value).padStart(2, "0");
}

// serialize Date เป็นรูปแบบ session schema "YYYY-MM-DD HH:MM" ตามเวลา local
function stamp(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// serialize Date เป็นรูปแบบที่ input type=datetime-local ต้องการ
function dateTimeInput(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// parse และตรวจ query/input datetime-local; คืน null หากวันหรือเวลานอกช่วงจริง
function parseDateTimeInput(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;

  const [, yearText, monthText, dayText, hourText, minuteText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const date = new Date(year, month - 1, day, hour, minute);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day ||
    date.getHours() !== hour ||
    date.getMinutes() !== minute
  ) {
    return null;
  }
  return date;
}

// session/payment store ใช้ช่องว่างคั่นวันและเวลา; แปลงกลับเป็น input format ก่อน parse
function sessionDateTime(value: string): Date | null {
  return parseDateTimeInput(value.replace(" ", "T"));
}

// แสดงยอดเงินบาทในหน้าจอ Kiosk; ค่าที่เก็บใน store ยังคงเป็น number
function formatMoney(value: number): string {
  return new Intl.NumberFormat("th-TH", {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
}

// หา payment ล่าสุดของ session; ใช้เวลาเป็นหลักเพื่อหากำหนดออกหลังชำระ
function latestPayment(
  sessionId: string,
  payments: readonly Payment[],
): Payment | undefined {
  return payments
    .filter((payment) => payment.sessionId === sessionId)
    .sort((a, b) => b.paidAt.localeCompare(a.paidAt))[0];
}

// คิดยอดก่อนออก: ถ้ามี payment ใช้เวลาหลังจ่ายล่าสุด, ถ้ายังไม่จ่ายคิดจาก entryAt
function calculateExitAmount(
  session: Session,
  payments: readonly Payment[],
  settings: Settings,
  entryAt: Date,
  exitAt: Date,
): number {
  const previousPayment = latestPayment(session.id, payments);
  if (previousPayment) {
    const paidAt = sessionDateTime(previousPayment.paidAt);
    if (!paidAt || !settings.recalcOvertime) return 0;

    const minutesAfterPayment = Math.max(
      0,
      Math.floor((exitAt.getTime() - paidAt.getTime()) / 60_000),
    );
    if (minutesAfterPayment <= settings.exitGraceMinutes) return 0;
    return Math.ceil(minutesAfterPayment / 60) * settings.pricePerHour;
  }

  const durationMinutes = Math.max(
    0,
    Math.floor((exitAt.getTime() - entryAt.getTime()) / 60_000),
  );
  return calculateParkingCharge(
    durationMinutes,
    settings.pricePerHour,
    settings.freeParkingHours,
  ).amount;
}

export function KioskGateView({
  initialTime,
  initialStep,
}: {
  initialTime: string;
  initialStep: string;
}) {
  // router เปลี่ยน step ใน query; route คง mode=operate ไว้ระหว่างการทำรายการ
  const router = useRouter();
  // settings เป็นกติกาค่าจอด; sessions รวม customer seed กับ runtime store; payments รวม seed/runtime
  const settings = useSettings();
  const sessions = useSessions();
  const buildings = useParkingLayout();
  const payments = usePayments();
  // ID ที่เลือกใน select; ว่างหมายถึงให้ใช้ parked session ตัวแรกเป็นค่าเริ่มต้น
  const [selectedSessionId, setSelectedSessionId] = useState("");
  // clock ใช้แสดงเวลาสดใน shell และคำนวณเวลาออกรถ
  const [clock, setClock] = useState(() => new Date(initialTime));
  // เวลาเข้า/ออกเป็น draft ของ input; ยังไม่เปลี่ยน session จนกดบันทึก
  const [entryTime, setEntryTime] = useState(() =>
    dateTimeInput(new Date(initialTime)),
  );
  // เก็บ ID รถที่ผู้ใช้แก้เวลาเข้าเอง เพื่อแยก draft จากเวลาเข้าเดิมของรถที่เลือก
  const [entryTimeSessionId, setEntryTimeSessionId] = useState("");
  const [exitTime, setExitTime] = useState(() => dateTimeInput(new Date(initialTime)));
  // error และ isSaving ใช้ feedback ของฟอร์ม; ไม่ใช่สถานะใน DB
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  // ค่าชั่วคราวสำหรับหน้า success หลัง save; plate ไม่ต้องอ่านจาก session หลัง navigate
  const [exitWasPaid, setExitWasPaid] = useState(false);
  const [exitedPlate, setExitedPlate] = useState<string>();
  // step มาจาก query; route เป็นฐาน URL สำหรับกลับไปหน้า edit/saved
  const step = getStep(initialStep);
  const route = "/kiosk/exit?mode=operate";

  // เฉพาะ session ที่ยังไม่มี exitAt เป็นตัวเลือกได้; เรียงเวลาล่าสุดไว้ก่อน
  const parkedSessions = useMemo(
    () =>
      sessions
        .filter((session) => session.exitAt === null)
        .sort((a, b) => b.entryAt.localeCompare(a.entryAt)),
    [sessions],
  );
  // ใช้ ID ที่เลือกถ้ายังอยู่ในรายการ มิฉะนั้น fallback รถคันแรกหรือ null
  const selectedSession =
    parkedSessions.find((session) => session.id === selectedSessionId) ??
    parkedSessions[0] ??
    null;
  const shownEntryTime =
    selectedSession && entryTimeSessionId !== selectedSession.id
      ? selectedSession.entryAt.replace(" ", "T")
      : entryTime;

  useEffect(() => {
    // อัปเดต clock ทุกวินาที; timer ถูกเคลียร์เมื่อออกจากหน้า
    const timer = window.setInterval(() => setClock(new Date()), 1_000);
    return () => window.clearInterval(timer);
  }, []);

  // parsed times เป็น null จนกว่าค่าฟอร์มจะ parse ถูกต้อง; helper ด้านล่างใช้ค่านี้แทน raw string
  const parsedEntryTime = parseDateTimeInput(shownEntryTime);
  const parsedExitTime = parseDateTimeInput(exitTime);
  // paymentStatus เปรียบเทียบ payment ล่าสุดกับเวลาที่กำลังจะออกและ grace period ใน Settings
  const paymentStatus =
    selectedSession && parsedExitTime
      ? getSessionPaymentStatus(
          selectedSession,
          payments,
          settings.exitGraceMinutes,
          settings.recalcOvertime,
          parsedExitTime,
        )
      : "unpaid";
  // คำนวณยอดจากเวลาที่แก้ในฟอร์ม; ถ้าข้อมูลเวลาไม่ครบให้ยังไม่แสดงยอด
  const exitAmount =
    selectedSession && parsedEntryTime && parsedExitTime
      ? calculateExitAmount(
          selectedSession,
          payments,
          settingsForSession(settings, selectedSession, buildings),
          parsedEntryTime,
          parsedExitTime,
        )
      : 0;
  // ต้องรับชำระเฉพาะเมื่อสถานะไม่ paid และยอดที่คำนวณได้มากกว่าศูนย์
  const needsPayment = paymentStatus === "unpaid" && exitAmount > 0;
  // status เป็น input ให้ shared shell เลือกข้อความ/สีในกล้องและ recognition summary
  const exitScreenStatus = !selectedSession
    ? "waiting"
    : needsPayment
      ? "unpaid"
      : paymentStatus === "paid"
        ? "paid"
        : "detected";
  // ข้อความประกอบสถานะ payment ในฟอร์ม; ไม่ใช้แทน paymentStatus สำหรับ logic
  const paymentMessage = needsPayment
    ? "ยังไม่ได้ชำระ หรือเกินเวลาออกที่กำหนด"
    : paymentStatus === "paid"
      ? "ชำระแล้ว สามารถบันทึกเวลาออกได้"
      : "ไม่มียอดค้างชำระ";

  // แสดง validation/storage error และคืนปุ่มจาก saving state ให้ผู้ใช้ลองใหม่ได้
  function showError(message: string) {
    setError(message);
    setIsSaving(false);
  }

  // เปลี่ยน URL ไปหน้าสรุปหลัง session/payment ถูกบันทึกแล้ว
  function goToSaved() {
    router.push(`${route}&step=saved`);
  }

  // ตรวจ session/เวลา/ช่วงซ้ำ แล้ว persist payment (ถ้าจำเป็น), session และ Audit
  function saveExit() {
    if (!selectedSession) {
      showError("ไม่พบรถที่ยังจอดอยู่");
      return;
    }
    if (!parsedEntryTime || !parsedExitTime) {
      showError("กรุณาเลือกเวลาเข้าและเวลาออก");
      return;
    }
    if (parsedExitTime < parsedEntryTime) {
      showError("เวลาออกต้องอยู่หลังเวลาเข้า");
      return;
    }

    // รูปแบบเวลาที่จะเขียนลง session store หลัง validation ผ่าน
    const entryStamp = stamp(parsedEntryTime);
    const exitStamp = stamp(parsedExitTime);
    // normalize ใช้ตรวจว่าทะเบียนเดียวกันในจังหวัดเดียวกันมี visit ทับช่วงนี้หรือไม่
    // กันข้อมูล session ผิด timeline เมื่อแก้เวลาเข้า/ออกย้อนหลังในฟอร์มจำลอง
    const overlapsAnotherVisit = sessions.some(
      (session) =>
        session.id !== selectedSession.id &&
        normalizePlate(session.plate) === normalizePlate(selectedSession.plate) &&
        session.province === selectedSession.province &&
        session.entryAt < exitStamp &&
        (session.exitAt === null || session.exitAt > entryStamp),
    );
    if (overlapsAnotherVisit) {
      showError("เวลาเข้าและเวลาออกทับซ้อนกับรอบจอดอื่น");
      return;
    }

    // อ่านสถานะล่าสุดก่อน write เพื่อป้องกันบันทึกซ้ำหากรถออกไปแล้วในอีกแท็บ
    const currentSession = sessions.find(
      (session) => session.id === selectedSession.id,
    );
    if (!currentSession || currentSession.exitAt !== null) {
      showError("รถคันนี้ออกจากลานจอดแล้ว");
      return;
    }

    try {
      setIsSaving(true);
      // จำว่ามีการชำระ/ยืนยันยอดแล้วหรือไม่เพื่อเลือกข้อความหน้า ExitSavedView
      setExitWasPaid(needsPayment || paymentStatus === "paid");
      if (needsPayment) {
        // Kiosk ทางออกใช้ QR mock เท่านั้น; recordMockPayment อัปเดต payments, session fee และ audit
        recordMockPayment({
          sessionId: selectedSession.id,
          amount: exitAmount,
          method: "qr",
          paidAt: parsedExitTime,
          source: "kiosk",
        });
      }
      // ปิด session และบันทึก gate ทางออกหลัง payment (ถ้าต้องชำระ) สำเร็จ
      const exited = updateSession(selectedSession.id, {
        entryAt: entryStamp,
        exitAt: exitStamp,
        exitGate: GATES[0],
      });
      // เก็บทะเบียนสำหรับหน้าสรุปหลัง component navigates
      setExitedPlate(exited.plate);
      // Audit นี้บันทึกเหตุการณ์ออกจากลาน; payment audit เกิดแยกใน recordMockPayment
      audit({
        ip: "127.0.0.1",
        actor: "ระบบ",
        role: null,
        action: "แก้ไข",
        page: "Kiosk ทางออก",
        detail: `บันทึกเวลาออกรถทะเบียน ${exited.plate}`,
        target: exited.id,
        device: "CAM-EXIT-01",
        result: "สำเร็จ",
        title: "บันทึกเวลาออก",
      });
      goToSaved();
    } catch (saveError) {
      // โชว์ error จาก store โดยตรง ไม่แสดง success หาก persist ล้มเหลว
      showError(saveError instanceof Error ? saveError.message : "บันทึกข้อมูลไม่สำเร็จ");
    } finally {
      setIsSaving(false);
    }
  }

  // submit handler ป้องกัน browser reload และเริ่มขั้นตอนตรวจ/บันทึก
  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSaving(true);
    saveExit();
  }

  // เริ่มรายการใหม่หลังหน้า success โดยไม่ลบข้อมูล session ที่บันทึกไปแล้ว
  function resetForm() {
    const now = new Date();
    setSelectedSessionId("");
    setEntryTime(dateTimeInput(now));
    setEntryTimeSessionId("");
    setExitTime(dateTimeInput(now));
    setError("");
    setExitWasPaid(false);
    setExitedPlate(undefined);
  }

  if (step === "waiting") {
    return <ExitWaitingView now={clock} />;
  }

  if (step === "edit") {
    return (
      <ExitEditView
        now={clock}
        status={exitScreenStatus}
        parkedSessions={parkedSessions}
        selectedSession={selectedSession}
        onSessionChange={(id) => {
          setSelectedSessionId(id);
          setEntryTimeSessionId("");
        }}
        entryTime={shownEntryTime}
        onEntryTimeChange={(value) => {
          if (selectedSession) setEntryTimeSessionId(selectedSession.id);
          setEntryTime(value);
        }}
        exitTime={exitTime}
        onExitTimeChange={setExitTime}
        paymentMessage={paymentMessage}
        needsPayment={needsPayment}
        amount={formatMoney(exitAmount)}
        error={error}
        isSaving={isSaving}
        onSubmit={handleSave}
      />
    );
  }

  return (
    <ExitSavedView
      now={clock}
      wasPaid={exitWasPaid}
      plate={exitedPlate}
      onReset={resetForm}
    />
  );
}
