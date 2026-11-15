"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { THAI_PROVINCES } from "@/components/functions";
import { audit } from "@/db/audit/audit";
import { getCustomerSessions } from "@/db/customer/customer";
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
  createSession,
  updateSession,
  useSessions,
} from "@/db/sessions/sessions-store";

import { EntryEditView } from "./entry/entry-edit-view";
import { EntrySavedView } from "./entry/entry-saved-view";
import { EntryWaitingView } from "./entry/entry-waiting-view";
import { ExitEditView } from "./exit/exit-edit-view";
import { ExitSavedView } from "./exit/exit-saved-view";
import { ExitWaitingView } from "./exit/exit-waiting-view";
import type { KioskMode, KioskStep } from "./kiosk-screen-shell";

function getStep(value: string): KioskStep {
  if (value === "edit" || value === "saved") return value;
  return "waiting";
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function stamp(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function dateTimeInput(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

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

function sessionDateTime(value: string): Date | null {
  return parseDateTimeInput(value.replace(" ", "T"));
}

function formatMoney(value: number): string {
  return new Intl.NumberFormat("th-TH", {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function latestPayment(
  sessionId: string,
  payments: readonly Payment[],
): Payment | undefined {
  return payments
    .filter((payment) => payment.sessionId === sessionId)
    .sort((a, b) => b.paidAt.localeCompare(a.paidAt))[0];
}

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
  mode,
  initialTime,
  initialStep,
}: {
  mode: KioskMode;
  initialTime: string;
  initialStep: string;
}) {
  const router = useRouter();
  const settings = useSettings();
  const sessions = useSessions();
  const payments = usePayments();
  const [selectedSessionId, setSelectedSessionId] = useState("");
  const [clock, setClock] = useState(() => new Date(initialTime));
  const [plate, setPlate] = useState("ผบ 9371");
  const [province, setProvince] = useState(THAI_PROVINCES[0]);
  const [entryTime, setEntryTime] = useState(() =>
    dateTimeInput(new Date(initialTime)),
  );
  const [entryTimeSessionId, setEntryTimeSessionId] = useState("");
  const [exitTime, setExitTime] = useState(() => dateTimeInput(new Date(initialTime)));
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [exitWasPaid, setExitWasPaid] = useState(false);
  const isEntry = mode === "entry";
  const step = getStep(initialStep);
  const route = `/kiosk/${mode}`;

  const parkedSessions = useMemo(
    () =>
      sessions
        .filter((session) => session.exitAt === null)
        .sort((a, b) => b.entryAt.localeCompare(a.entryAt)),
    [sessions],
  );
  const selectedSession =
    parkedSessions.find((session) => session.id === selectedSessionId) ??
    parkedSessions[0] ??
    null;
  const shownEntryTime =
    !isEntry && selectedSession && entryTimeSessionId !== selectedSession.id
      ? selectedSession.entryAt.replace(" ", "T")
      : entryTime;

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 1_000);
    return () => window.clearInterval(timer);
  }, []);

  const parsedEntryTime = parseDateTimeInput(shownEntryTime);
  const parsedExitTime = parseDateTimeInput(exitTime);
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
  const exitAmount =
    selectedSession && parsedEntryTime && parsedExitTime
      ? calculateExitAmount(
          selectedSession,
          payments,
          settings,
          parsedEntryTime,
          parsedExitTime,
        )
      : 0;
  const needsPayment = paymentStatus === "unpaid" && exitAmount > 0;
  const paymentMessage = needsPayment
    ? "ยังไม่ได้ชำระ หรือเกินเวลาออกที่กำหนด"
    : paymentStatus === "paid"
      ? "ชำระแล้ว สามารถบันทึกเวลาออกได้"
      : "ไม่มียอดค้างชำระ";

  function showError(message: string) {
    setError(message);
    setIsSaving(false);
  }

  function goToSaved() {
    router.push(`${route}?step=saved`);
  }

  function saveEntry() {
    const cleanPlate = plate.trim();
    const entryStamp = parsedEntryTime ? stamp(parsedEntryTime) : "";

    if (!cleanPlate) {
      showError("กรุณากรอกทะเบียนรถ");
      return;
    }
    if (!THAI_PROVINCES.includes(province)) {
      showError("กรุณาเลือกจังหวัดจากรายการ");
      return;
    }
    if (!parsedEntryTime) {
      showError("กรุณาเลือกเวลาเข้า");
      return;
    }

    const normalizePlate = (value: string) =>
      value.replace(/\s+/g, "").toLocaleUpperCase("th-TH");
    const sameVehicle = [...sessions, ...getCustomerSessions()].filter(
      (session) =>
        normalizePlate(session.plate) === normalizePlate(cleanPlate) &&
        session.province === province,
    );

    if (sameVehicle.some((session) => session.exitAt === null)) {
      showError("รถทะเบียนและจังหวัดนี้ยังไม่ออกจากลานจอด");
      return;
    }
    if (
      sameVehicle.some(
        (session) => session.exitAt !== null && session.exitAt > entryStamp,
      )
    ) {
      showError("เวลาเข้าต้องอยู่หลังเวลาออกของรอบก่อน");
      return;
    }

    try {
      setIsSaving(true);
      const session = createSession({
        plate: cleanPlate,
        province,
        vehicleType: null,
        floor: null,
        slot: null,
        entryAt: entryStamp,
        exitAt: null,
        entryGate: GATES[0],
        exitGate: null,
        entryImage: null,
        fee: null,
      });
      audit({
        ip: "127.0.0.1",
        actor: "ระบบ",
        role: null,
        action: "สร้าง",
        page: "Kiosk ทางเข้า",
        detail: `บันทึกเวลาเข้ารถทะเบียน ${session.plate}`,
        target: session.id,
        device: "CAM-ENTRY-01",
        result: "สำเร็จ",
        title: "บันทึกเวลาเข้า",
      });
      goToSaved();
    } catch (saveError) {
      showError(saveError instanceof Error ? saveError.message : "บันทึกข้อมูลไม่สำเร็จ");
    } finally {
      setIsSaving(false);
    }
  }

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

    const entryStamp = stamp(parsedEntryTime);
    const exitStamp = stamp(parsedExitTime);
    const normalizePlate = (value: string) =>
      value.replace(/\s+/g, "").toLocaleUpperCase("th-TH");
    const overlapsAnotherVisit = [...sessions, ...getCustomerSessions()].some(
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

    const currentSession = sessions.find(
      (session) => session.id === selectedSession.id,
    );
    if (!currentSession || currentSession.exitAt !== null) {
      showError("รถคันนี้ออกจากลานจอดแล้ว");
      return;
    }

    try {
      setIsSaving(true);
      setExitWasPaid(needsPayment || paymentStatus === "paid");
      if (needsPayment) {
        recordMockPayment({
          sessionId: selectedSession.id,
          amount: exitAmount,
          method: "qr",
          paidAt: parsedExitTime,
          source: "kiosk",
        });
      }
      const exited = updateSession(selectedSession.id, {
        entryAt: entryStamp,
        exitAt: exitStamp,
        exitGate: GATES[0],
      });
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
      showError(saveError instanceof Error ? saveError.message : "บันทึกข้อมูลไม่สำเร็จ");
    } finally {
      setIsSaving(false);
    }
  }

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSaving(true);
    if (isEntry) {
      saveEntry();
    } else {
      saveExit();
    }
  }

  function resetForm() {
    const now = new Date();
    setSelectedSessionId("");
    setPlate("");
    setProvince(THAI_PROVINCES[0]);
    setEntryTime(dateTimeInput(now));
    setEntryTimeSessionId("");
    setExitTime(dateTimeInput(now));
    setError("");
    setExitWasPaid(false);
  }

  if (step === "waiting") {
    return isEntry
      ? <EntryWaitingView now={clock} />
      : <ExitWaitingView now={clock} />;
  }

  if (step === "edit") {
    return isEntry ? (
      <EntryEditView
        now={clock}
        plate={plate}
        onPlateChange={setPlate}
        province={province}
        onProvinceChange={setProvince}
        entryTime={shownEntryTime}
        onEntryTimeChange={setEntryTime}
        error={error}
        isSaving={isSaving}
        onSubmit={handleSave}
      />
    ) : (
      <ExitEditView
        now={clock}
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

  return isEntry ? (
    <EntrySavedView now={clock} onReset={resetForm} />
  ) : (
    <ExitSavedView now={clock} wasPaid={exitWasPaid} onReset={resetForm} />
  );
}
