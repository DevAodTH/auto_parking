"use client";
/**
 * ตัวควบคุมขั้นตอน Customer Checkout
 * รับ session และสถานะจาก PaySessionCheckoutView/URL, อ่าน Settings และ Payments store,
 * แล้วส่งข้อมูลกับ callback ไปยัง views ของรายละเอียด วิธีชำระ QR ธนาคาร และผลสำเร็จ
 * หน้าจออ้างอิง Figma 17.3 และ 17.5–17.13; การชำระเป็น mock เท่านั้น
 * ค่าธรรมเนียมใช้ Settings store, ธนาคารใช้ banks.json, การบันทึกธุรกรรมใช้ payments-store
 */
import "bootstrap-icons/font/bootstrap-icons.css";

import { useRef } from "react";
import { useRouter } from "next/navigation";
import { siteConfig } from "@/config/site";
import { getBanks } from "@/db/banks/banks";
import { openBankApp } from "@/db/payments/payments";
import { useParkingLayout } from "@/db/floors/parking-layout-store";
import { recordMockPayment, usePayments } from "@/db/payments/payments-store";
import { rateForSession } from "@/db/settings/session-rate";
import { calculateParkingCharge, useSettings } from "@/db/settings/settings";
import type { Session } from "@/db/sessions/sessions";
import {
  formatMoney,
  PayPaymentStepper,
  useCurrentDateTime,
} from "@/components/functions";
import { PaidDetailView, FreeParkingView } from "./detail/pay-detail-status-views";
import { PaySessionDetailView } from "./detail/pay-session-detail-view";
import { PayBankWaitView } from "./payment/pay-bank-wait-view";
import { PayMethodView, type PaymentMethod } from "./payment/pay-method-view";
import { PayQrView } from "./payment/pay-qr-view";
import { PaymentSuccessView } from "./payment/pay-success-view";
import {
  formatDuration,
  formatPaidAtQuery,
  formatPaymentDate,
  getExitDeadline,
  getOvertimeCharge,
  getParkingTime,
  parsePaidAt,
  shouldShowExitReminder,
} from "./pay-checkout-utils";
type CheckoutStep =
  | "detail"
  | "method"
  | "qr"
  | "bank-wait"
  | "success";

// สถานะ mock ที่อยู่ใน query string; URL จึงสามารถคืนหน้าผลลัพธ์หลัง refresh ได้
type PaymentState = "pending" | "success" | "failed" | "expired" | "paid";

type CheckoutProps = {
  session: Session; // รถที่ PaySessionCheckoutView ค้นพบจาก seed หรือ runtime store
  step: string; // ขั้นตอนจาก query string ใช้คืนหน้าปัจจุบันหลัง refresh
  method: string; // วิธีชำระจาก URL; component จะ normalize เป็น qr หรือ bank
  bank: string; // ID ธนาคารจาก banks.json ที่เลือกไว้ใน query string
  state: string; // สถานะ mock payment เช่น pending, failed, expired หรือ paid
  reference: string; // หมายเลขอ้างอิงของธุรกรรมที่บันทึกแล้ว
  paidAt: string; // เวลา local ISO ที่ใช้คำนวณยอดหลังจ่ายและเวลาหมดเขตออก
};
export function PayCheckoutView({
  session,
  step: rawStep,
  method: rawMethod,
  bank: rawBank,
  state: rawState,
  reference,
  paidAt: rawPaidAt,
}: CheckoutProps) {
  // router ใช้เขียน step/method/state กลับ URL เพื่อคง flow เมื่อ refresh หรือกดย้อนกลับ
  const router = useRouter();

  // Settings เป็นแหล่งอัตราค่าจอด/ชั่วโมงฟรี/เวลาผ่อนผันที่ใช้คำนวณยอดด้านล่าง
  const settings = useSettings();
  // ราคาต่อชั่วโมงของอาคารที่รถจอด (Settings → ค่าจอด); อาคารที่ไม่มีราคาเฉพาะใช้ราคาตั้งต้น
  const buildings = useParkingLayout();
  // เวลาจาก hook เป็น null ระหว่างรอ client พร้อม เพื่อเลี่ยงผลคำนวณคนละเวลาระหว่าง server/client
  const { now: currentTime } = useCurrentDateTime();
  // รายการธนาคารเป็น seed คงที่; ตัวเลือกที่แสดงและ mock handoff อ้าง ID จากชุดนี้
  const banks = getBanks();
  // payment store ใช้หา reference เพื่อยืนยันยอดและเวลาจริงของธุรกรรมที่บันทึกแล้ว
  const payments = usePayments();

  // ตรวจ query ก่อนนำไปเลือก view; ค่าไม่รู้จักกลับไปหน้ารายละเอียด/สถานะ pending
  const step = (
    ["detail", "method", "qr", "bank-wait", "success"].includes(rawStep)
      ? rawStep
      : "detail"
  ) as CheckoutStep;

  // วิธีชำระจาก URL ถูกจำกัดไว้สองค่า เพื่อไม่ให้ query ที่แก้เองเลือก state อื่นได้
  const method: PaymentMethod = rawMethod === "bank" ? "bank" : "qr";
  // ถ้า bank ID ใน URL ไม่มีใน banks.json ให้เลือกธนาคารแรกเป็น fallback สำหรับ UI
  const bank = banks.find((item) => item.id === rawBank) ?? banks[0];
  // ทำให้ค่า state ที่อ่านจาก URL เข้ากับชุดสถานะที่ UI รองรับ
  const state: PaymentState = (
    ["pending", "success", "failed", "expired", "paid"].includes(rawState)
      ? rawState
      : "pending"
  ) as PaymentState;
  // reference เชื่อม URL กลับไปยังธุรกรรมใน payment store หากรายการถูกบันทึกแล้ว
  const currentPayment = payments.find((payment) => payment.ref === reference);
  // รวมเวลาเข้า ระยะเวลาจอด และชั่วโมงคิดเงินตาม Settings
  const parking = getParkingTime(session, settings.freeParkingHours, currentTime);
  const pricePerHour = rateForSession(session, settings, buildings);
  // ยอดก่อนจ่าย = ชั่วโมงที่คิดเงิน × ราคาต่อชั่วโมง
  const amount = parking.billedHours * pricePerHour;
  // paidAt คือเวลาชำระรอบก่อนจาก URL; ใช้คิดยอดรอบใหม่หลังออกเกินเวลา
  const paidAt = parsePaidAt(rawPaidAt);
  // ค่าจอดส่วนเกินคำนวณจากเวลาที่จ่ายล่าสุดตามการตั้งค่า recalcOvertime
  const overtime = getOvertimeCharge(
    paidAt,
    parking.now,
    settings.exitGraceMinutes,
    pricePerHour,
    settings.recalcOvertime,
  );
  // ถ้ามีเวลาจ่ายเดิมให้จ่ายเฉพาะยอดส่วนเกิน มิฉะนั้นใช้ยอดจอดรอบแรก
  const checkoutAmount = paidAt ? overtime.amount : amount;
  const lastPaidAt = paidAt ?? parking.now;
  // ใช้ยอด payment/store เดิมคำนวณใหม่เพื่อแสดงรายละเอียดครั้งที่จ่ายล่าสุด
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
  // stepper มีขั้นค้นหาก่อนเข้า component นี้ จึงเริ่มนับที่ขั้นรายละเอียด/ชำระ
  const activeStep: 1 | 2 | 3 = step === "detail" ? 2 : 3;

  // เก็บสถานะ checkout ลง URL แทน component state เพื่อให้ refresh แล้วเปิดขั้นเดิมได้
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
    // vehicle เป็น session ID ไม่ใช่ทะเบียน; step และค่าที่เหลือระบุหน้ากับธุรกรรม
    const params = new URLSearchParams({
      vehicle: session.id,
      step: nextStep,
    });
    // เก็บ reference ไว้เพื่อเชื่อมผลสำเร็จกับ record ใน payment store
    const nextReference = options.reference ?? reference;
    if (nextReference) params.set("ref", nextReference);
    if (nextStep !== "detail") {
      params.set("method", options.method ?? method);
      params.set("bank", options.bank ?? bank.id);
    }
    if (options.state) params.set("state", options.state);

    // เวลา local นี้เป็นจุดเริ่มคิด grace period; ส่งต่อเมื่อมีการจ่ายแล้ว
    const nextPaidAt = options.paidAt ?? rawPaidAt;
    if (nextPaidAt) params.set("paidAt", nextPaidAt);
    router.push(`/pay/checkout?${params.toString()}`);
  }

  // เมื่อ countdown หมด ให้กลับไปเลือกวิธีใหม่ โดยยังไม่บันทึก payment
  function expirePayment() {
    navigate("method", { method, bank: bank.id });
  }

  const paid = state === "success" || step === "success";

  // ฟรีเฉพาะก่อนมี payment; ถ้าจ่ายแล้วต้องแสดงสถานะหลังจ่ายแทน
  const freeParking = amount === 0 && !paidAt;
  // ป้องกัน callback สำเร็จถูกเรียกซ้ำก่อน React render รอบถัดไป
  const paymentCompleted = useRef(false);

  // สถานะ paid มาจากการค้นหาธุรกรรมก่อนหน้า; ใช้หน้า detail เพื่อคิดยอดรอบถัดไป
  const paidDetail = state === "paid" && step === "detail";
  const showExitReminder = shouldShowExitReminder(
    session,
    paid || paidDetail,
  );
  const qrFailed = method === "qr" && (state === "failed" || state === "expired");
  const bankFailed = method === "bank" && state === "failed";
  const bankExpired = method === "bank" && state === "expired";

  // ปุ่มย้อนกลับทำงานตามขั้น: ออกจาก flow, กลับรายละเอียด หรือกลับเลือกวิธี
  function back() {
    if (step === "detail") {
      router.push("/pay");
    } else if (step === "method") {
      navigate("detail", paidAt ? { state: "paid" } : {});
    } else {
      navigate("method", { method, bank: bank.id });
    }
  }

  // Mobile Banking เป็น mock เท่านั้น: รับผลจาก openBankApp แล้วเก็บสถานะใน URL
  async function startBankPayment() {
    const result = await openBankApp();
    navigate("bank-wait", {
      method: "bank",
      bank: bank.id,
      state: result,
    });
  }

  // บันทึกธุรกรรม mock ผ่าน store กลาง ซึ่งอัปเดต session และ Audit Log ด้วย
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
    // ส่งข้อมูลอ้างอิงและเวลาจ่ายไปใน URL เพื่อแสดงหน้าสำเร็จจาก record ที่เพิ่งสร้าง
    navigate("success", {
      method,
      bank: bank.id,
      state: "success",
      reference: payment.ref,
      paidAt: formatPaidAtQuery(parking.now),
    });
  }

  // เริ่มขั้นเลือกวิธีจากรายละเอียดรถ โดยตั้ง QR เป็นตัวเลือกเริ่มต้น
  function continueToPaymentMethods() {
    navigate("method", { method: "qr" });
  }

  // กลับไปหน้าค้นหาโดยไม่เปลี่ยนข้อมูล session/payment
  function goToPaySearch() {
    router.push("/pay");
  }

  // ค่าจอดเพิ่มรับผ่าน QR; paidAt คงเวลาจ่ายเดิมไว้เป็นฐานคำนวณรอบนี้
  function payOvertime() {
    navigate("qr", {
      method: "qr",
      state: "pending",
      paidAt: rawPaidAt,
    });
  }

  // ถ้ามี record จริง ให้ยึดเวลาจ่ายจาก store; fallback เป็น URL/เวลาปัจจุบัน
  const confirmedPaidAt = currentPayment
    ? parsePaidAt(currentPayment.paidAt.replace(" ", "T")) ?? parking.now
    : paidAt ?? parking.now;

  if (!currentTime) {
    // รอเวลาฝั่ง browser พร้อมก่อนแสดงยอดที่ขึ้นกับเวลาปัจจุบัน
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
            <i className="bi bi-arrow-left text-h2 leading-none" aria-hidden="true" />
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

      {/* แต่ละ branch เลือก view ตามผลคำนวณและสถานะใน URL; views ย่อยรับข้อมูลกับ callback */}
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
