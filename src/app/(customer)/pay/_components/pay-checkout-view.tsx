"use client";

import { useRef } from "react";
import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { siteConfig } from "@/config/site";
import { getBanks } from "@/db/banks/banks";
import { openBankApp } from "@/db/payments/payments";
import { recordMockPayment, usePayments } from "@/db/payments/payments-store";
import {
  calculateParkingCharge,
  getPricePerHourForSlotType,
  useSettings,
} from "@/db/settings/settings";
import { slotOf, type Building } from "@/db/floors/floors";
import { useParkingLayout } from "@/db/floors/parking-layout-store";
import type { Session } from "@/db/sessions/sessions";
import {
  formatMoney,
  PayPaymentStepper,
  useCurrentDateTime,
} from "@/components/functions";
import { THAI_MONTHS } from "@/utils/thai-date";
import { PaidDetailView, FreeParkingView } from "./detail/pay-detail-status-views";
import { PaySessionDetailView } from "./detail/pay-session-detail-view";
import { PayBankWaitView } from "./payment/pay-bank-wait-view";
import { PayMethodView, type PaymentMethod } from "./payment/pay-method-view";
import { PayQrView } from "./payment/pay-qr-view";
import {
  PaymentSuccessView,
} from "./payment/pay-success-view";

type CheckoutStep =
  | "detail"
  | "method"
  | "qr"
  | "bank-wait"
  | "success";
type PaymentState = "pending" | "success" | "failed" | "expired" | "paid";

type CheckoutProps = {
  session: Session;
  step: string;
  method: string;
  bank: string;
  state: string;
  reference: string;
  paidAt: string;
};

// แปลงเวลาเข้ารูปแบบที่แสดงในรายละเอียด โดยใช้ชื่อเดือนย่อจาก utility กลาง
function formatDateTime(value: string): string {
  const date = Number(value.slice(8, 10));
  const month = Number(value.slice(5, 7)) - 1;
  const year = value.slice(0, 4);
  return `${date} ${THAI_MONTHS[month]} ${year} · ${value.slice(11, 16)}`;
}

// คำนวณเวลาจอดจากเวลาเข้าใน Session, เวลาปัจจุบันจาก hook และชั่วโมงฟรีจาก Settings
function getParkingTime(
  session: Session,
  freeParkingHours: number,
  currentTime: Date | null,
) {
  const [year, month, day] = session.entryAt.slice(0, 10).split("-").map(Number);
  const [hour, minute] = session.entryAt.slice(11, 16).split(":").map(Number);
  const enteredAt = new Date(year, month - 1, day, hour, minute);
  const now = currentTime ?? enteredAt;
  const durationMinutes = Math.max(
    0,
    Math.floor((now.getTime() - enteredAt.getTime()) / 60_000),
  );
  const billedHours = calculateParkingCharge(
    durationMinutes,
    1,
    freeParkingHours,
  ).billedHours;
  return {
    now,
    enteredAt,
    nowLabel: `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`,
    durationMinutes,
    billedHours,
    dateLabel: formatDateTime(session.entryAt),
  };
}

// หาอัตราค่าจอดตามประเภทช่องของรถ; ถ้าไม่มีชั้นหรือช่องจะใช้ค่าตั้งต้น
function getSessionSlotTypeId(
  session: Session,
  buildings: readonly Building[],
): string | null {
  if (!session.floor || !session.slot) return null;
  return slotOf(buildings, session.floor, session.slot)?.type ?? null;
}

// อ่านเวลา local ISO จาก URL แล้วปฏิเสธวันที่ที่รูปแบบถูกแต่ไม่มีจริง
function parsePaidAt(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;

  const [, yearText, monthText, dayText, hourText, minuteText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const date = new Date(year, month - 1, day, hour, minute);
  return date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day &&
    date.getHours() === hour &&
    date.getMinutes() === minute
    ? date
    : null;
}

// แปลงเวลาจ่ายเป็นข้อความ local ISO เพื่อเก็บใน URL ของขั้นต่อไป
function formatPaidAtQuery(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hour = String(date.getHours()).padStart(2, "0");
  const minute = String(date.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day}T${hour}:${minute}`;
}

// คิดค่าจอดส่วนเกินหลังเวลาจ่ายครั้งล่าสุด เฉพาะเมื่อเปิดตั้งค่าคิดค่าจอดใหม่
function getOvertimeCharge(
  paidAt: Date | null,
  now: Date,
  graceMinutes: number,
  pricePerHour: number,
  recalcOvertime: boolean,
) {
  if (!paidAt || !recalcOvertime) {
    return { billableHours: 0, amount: 0 };
  }

  const elapsedMinutes = Math.max(
    0,
    Math.floor((now.getTime() - paidAt.getTime()) / 60_000),
  );
  const billableHours =
    elapsedMinutes > graceMinutes ? Math.ceil(elapsedMinutes / 60) : 0;
  return {
    billableHours,
    amount: billableHours * pricePerHour,
  };
}

// แสดงระยะเวลาจอดเป็นข้อความภาษาไทยสำหรับรายละเอียดรถ
function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return hours > 0 ? `${hours} ชม. ${remainder} น.` : `${remainder} น.`;
}

// คำนวณเวลาหมดเขตออกจากลานจอด โดยบวก grace period จากเวลาจ่าย
function getExitDeadline(paidAt: Date, graceMinutes: number): string {
  return formatClock(new Date(paidAt.getTime() + graceMinutes * 60_000));
}

// เตือนให้ออกรถเมื่อชำระแล้วและ Session ยังไม่มีเวลาที่ออกจริง
function shouldShowExitReminder(session: Session, paymentCompleted: boolean) {
  return paymentCompleted && session.exitAt === null;
}

// จัดรูปแบบเวลาเป็น 24 ชั่วโมง HH:MM
function formatClock(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

// จัดรูปแบบวันและเวลาจ่ายที่แสดงในหน้าสำเร็จ
function formatPaymentDate(date: Date): string {
  return `${date.getDate()} ${THAI_MONTHS[date.getMonth()]} ${date.getFullYear()} · ${formatClock(date)}`;
}

// หน้าหลักของ flow ชำระ: รับรถและสถานะจาก URL, คำนวณยอด แล้วเลือก view ตาม step
export function PayCheckoutView({
  session,
  step: rawStep,
  method: rawMethod,
  bank: rawBank,
  state: rawState,
  reference,
  paidAt: rawPaidAt,
}: CheckoutProps) {
  const router = useRouter();
  // Settings และผังมาจาก store; ใช้กำหนดอัตราค่าจอด ส่วน payments ใช้แสดงผลการจ่ายจริงใน mock
  const settings = useSettings();
  const buildings = useParkingLayout();
  const { now: currentTime } = useCurrentDateTime();
  const banks = getBanks();
  const payments = usePayments();
  // ค่าจาก URL ใช้คืนหน้าปัจจุบันเมื่อ refresh; ค่าที่ไม่รู้จักกลับไปหน้ารายละเอียด
  const step = (
    ["detail", "method", "qr", "bank-wait", "success"].includes(rawStep)
      ? rawStep
      : "detail"
  ) as CheckoutStep;
  const method: PaymentMethod = rawMethod === "bank" ? "bank" : "qr";
  const bank = banks.find((item) => item.id === rawBank) ?? banks[0];
  const state: PaymentState = (
    ["pending", "success", "failed", "expired", "paid"].includes(rawState)
      ? rawState
      : "pending"
  ) as PaymentState;
  const currentPayment = payments.find((payment) => payment.ref === reference);
  const parking = getParkingTime(session, settings.freeParkingHours, currentTime);
  const pricePerHour = getPricePerHourForSlotType(
    settings,
    getSessionSlotTypeId(session, buildings),
  );
  const amount = parking.billedHours * pricePerHour;
  const paidAt = parsePaidAt(rawPaidAt);
  const overtime = getOvertimeCharge(
    paidAt,
    parking.now,
    settings.exitGraceMinutes,
    pricePerHour,
    settings.recalcOvertime,
  );
  const checkoutAmount = paidAt ? overtime.amount : amount;
  const lastPaidAt = paidAt ?? parking.now;
  const paidAmount = paidAt
    ? calculateParkingCharge(
        (paidAt.getTime() - parking.enteredAt.getTime()) / 60_000,
        pricePerHour,
        settings.freeParkingHours,
      ).amount
    : amount;
  const exitDeadline = getExitDeadline(
    lastPaidAt,
    settings.exitGraceMinutes,
  );
  const activeStep: 1 | 2 | 3 = step === "detail" ? 2 : 3;

  // เปลี่ยน step บน route เดิม โดยเก็บรถและสถานะที่ต้องใช้ใน query ของ URL
  function navigate(
    nextStep: CheckoutStep,
    options: {
      method?: PaymentMethod;
      bank?: string;
      state?: PaymentState;
      reference?: string;
      paidAt?: string;
    } = {},
  ) {
    const params = new URLSearchParams({
      vehicle: session.id,
      step: nextStep,
    });
    const nextReference = options.reference ?? reference;
    if (nextReference) params.set("ref", nextReference);
    if (nextStep !== "detail") {
      params.set("method", options.method ?? method);
      params.set("bank", options.bank ?? bank.id);
    }
    if (options.state) params.set("state", options.state);
    const nextPaidAt = options.paidAt ?? rawPaidAt;
    if (nextPaidAt) params.set("paidAt", nextPaidAt);
    router.push(`/pay/checkout?${params.toString()}`);
  }

  // เมื่อ countdown หมดเวลา ให้กลับไปเลือกวิธีจ่ายโดยไม่สร้างรายการชำระ
  function expirePayment() {
    navigate("method", { method, bank: bank.id });
  }

  const paid = state === "success" || step === "success";
  const freeParking = amount === 0 && !paidAt;
  const paymentCompleted = useRef(false);
  const paidDetail = state === "paid" && step === "detail";
  const showExitReminder = shouldShowExitReminder(
    session,
    paid || paidDetail,
  );
  const qrFailed = method === "qr" && (state === "failed" || state === "expired");
  const bankFailed = method === "bank" && state === "failed";
  const bankExpired = method === "bank" && state === "expired";

  // ปุ่มย้อนกลับไป step ก่อนหน้า หรือกลับหน้าค้นหาจากรายละเอียด
  function back() {
    if (step === "detail") {
      router.push("/pay");
    } else if (step === "method") {
      navigate("detail", paidAt ? { state: "paid" } : {});
    } else {
      navigate("method", { method, bank: bank.id });
    }
  }

  // เปิดผลจำลอง Mobile Banking แล้วส่งผลไปแสดงในหน้ารอชำระ
  async function startBankPayment() {
    const result = await openBankApp();
    navigate("bank-wait", {
      method: "bank",
      bank: bank.id,
      state: result,
    });
  }

  // บันทึกผ่าน payments-store (รวมอัปเดต session/audit) ครั้งเดียว แล้วไปหน้าสำเร็จ
  function completePayment() {
    if (paymentCompleted.current) return;
    const payment = recordMockPayment({
      sessionId: session.id,
      amount: checkoutAmount,
      method,
      bank: method === "bank" ? bank.id : null,
      paidAt: parking.now,
    });
    paymentCompleted.current = true;
    navigate("success", {
      method,
      bank: bank.id,
      state: "success",
      reference: payment.ref,
      paidAt: formatPaidAtQuery(parking.now),
    });
  }

  // ปุ่มจากรายละเอียดเปิดหน้าวิธีชำระ โดยเริ่มเลือก QR ไว้ก่อน
  function continueToPaymentMethods() {
    navigate("method", { method: "qr" });
  }

  // กลับหน้าค้นหาโดยไม่พกทะเบียนไว้ใน URL
  function goToPaySearch() {
    router.push("/pay");
  }

  // เริ่มชำระส่วนเกินด้วย QR และคงเวลาจ่ายล่าสุดไว้ใช้คำนวณยอด
  function payOvertime() {
    navigate("qr", {
      method: "qr",
      state: "pending",
      paidAt: rawPaidAt,
    });
  }

  const confirmedPaidAt = currentPayment
    ? parsePaidAt(currentPayment.paidAt.replace(" ", "T")) ?? parking.now
    : paidAt ?? parking.now;

  if (!currentTime) {
    return (
      <div className="mx-auto flex min-h-full w-full max-w-[480px] flex-1 flex-col bg-page" />
    );
  }

  return (
    <div className="mx-auto flex min-h-full w-full max-w-[480px] flex-1 flex-col bg-page">
      <header className="flex h-24 shrink-0 items-center gap-3 border-b border-line bg-surface px-5">
        {step === "detail" || paid || freeParking ? (
          <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-on-primary">
            <span className="text-h3 font-bold">P</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={back}
            aria-label="ย้อนกลับ"
            className="grid size-11 shrink-0 place-items-center rounded-full bg-page text-fg"
          >
            <ArrowLeft size={22} aria-hidden />
          </button>
        )}
        <div className="min-w-0">
          <h1 className="text-h3 font-bold leading-tight text-fg">
            {siteConfig.brandName}
          </h1>
          <p className="text-control text-fg-3">
            {settings.branchName} · ชำระค่าจอดรถ
          </p>
        </div>
      </header>

      {freeParking ? (
        <FreeParkingView
          session={session}
          durationLabel={formatDuration(parking.durationMinutes)}
          freeParkingHours={settings.freeParkingHours}
          onHome={goToPaySearch}
        />
      ) : paid ? (
        <PaymentSuccessView
          session={session}
          amount={currentPayment?.amount ?? checkoutAmount}
          paymentTime={formatPaymentDate(confirmedPaidAt)}
          paymentReference={currentPayment?.ref ?? reference}
          exitDeadline={getExitDeadline(
            confirmedPaidAt,
            settings.exitGraceMinutes,
          )}
          graceMinutes={settings.exitGraceMinutes}
          showExitReminder={showExitReminder}
          onHome={goToPaySearch}
        />
      ) : (
        <>
          <PayPaymentStepper current={activeStep} />
          {step === "detail" && !paidDetail && (
            <PaySessionDetailView
              session={session}
              entryTimeLabel={parking.dateLabel}
              durationLabel={formatDuration(parking.durationMinutes)}
              freeParkingHours={settings.freeParkingHours}
              billedHours={parking.billedHours}
              amount={formatMoney(amount)}
              pricePerHour={formatMoney(pricePerHour)}
              calculatedAt={parking.nowLabel}
              onPay={continueToPaymentMethods}
              onSearchAgain={goToPaySearch}
            />
          )}

          {paidDetail && (
            <PaidDetailView
              session={session}
              entryTimeLabel={parking.dateLabel}
              durationLabel={formatDuration(parking.durationMinutes)}
              overtime={overtime}
              graceMinutes={settings.exitGraceMinutes}
              pricePerHour={pricePerHour}
              paidAmount={paidAmount}
              lastPaidAtLabel={formatPaymentDate(lastPaidAt)}
              exitDeadline={exitDeadline}
              showExitReminder={showExitReminder}
              onPayOvertime={payOvertime}
              onHome={goToPaySearch}
            />
          )}

          {step === "method" && (
            <PayMethodView
              session={session}
              amount={checkoutAmount}
              method={method}
              bank={bank}
              banks={banks}
              onMethodChange={(nextMethod) =>
                navigate("method", { method: nextMethod, bank: bank.id })
              }
              onBankSelect={(bankId) =>
                navigate("method", { method: "bank", bank: bankId })
              }
              onContinue={() =>
                method === "qr"
                  ? navigate("qr", {
                      method,
                      bank: bank.id,
                      state: "pending",
                    })
                  : startBankPayment()
              }
              onCancel={() => navigate("detail")}
            />
          )}

          {(step === "qr" || qrFailed) && (
            <PayQrView
              session={session}
              amount={checkoutAmount}
              failed={qrFailed}
              onExpire={expirePayment}
              onComplete={completePayment}
              onChangeMethod={() =>
                navigate("method", { method: "qr", bank: bank.id })
              }
              onCancel={() => navigate("method", { method: "qr" })}
            />
          )}

          {(step === "bank-wait" || bankFailed || bankExpired) && (
            <PayBankWaitView
              session={session}
              amount={checkoutAmount}
              bank={bank}
              status={bankExpired ? "expired" : bankFailed ? "failed" : "pending"}
              onExpire={expirePayment}
              onRetry={startBankPayment}
              onChangeMethod={() =>
                navigate("method", { method: "bank", bank: bank.id })
              }
              onComplete={completePayment}
            />
          )}
        </>
      )}
    </div>
  );
}
