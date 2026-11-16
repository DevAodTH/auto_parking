"use client";

/**
 * ตัวควบคุมขั้นตอน Customer Checkout
 * รับ session และสถานะจาก PaySessionCheckoutView/URL, อ่าน Settings และ Payments store,
 * แล้วส่งข้อมูลกับ callback ไปยัง detail, method, QR, bank-wait และ success views
 */

import { useRef } from "react";
import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { siteConfig } from "@/config/site";
import { getBanks } from "@/db/banks/banks";
import { openBankApp } from "@/db/payments/payments";
import { recordMockPayment, usePayments } from "@/db/payments/payments-store";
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

// ชื่อขั้นตอนที่ component แสดง; URL รับ string ทั่วไปก่อนตรวจให้เป็น union นี้
type CheckoutStep =
  | "detail"
  | "method"
  | "qr"
  | "bank-wait"
  | "success";
// สถานะที่ query string ใช้แทนผลของ mock payment และการจ่ายครั้งก่อน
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
  // อ่าน Settings และรายการชำระจาก store กลาง
  const settings = useSettings();
  const { now: currentTime } = useCurrentDateTime();
  const banks = getBanks();
  const payments = usePayments();
  // ค่าจาก URL ใช้คืนหน้าปัจจุบันเมื่อ refresh; ค่าที่ไม่รู้จักกลับไปหน้ารายละเอียด
  const step = (
    ["detail", "method", "qr", "bank-wait", "success"].includes(rawStep)
      ? rawStep
      : "detail"
  ) as CheckoutStep;
  // URL อาจมี method ผิดค่า; ใช้ QR เป็นค่าเริ่มต้นที่รองรับ
  const method: PaymentMethod = rawMethod === "bank" ? "bank" : "qr";
  // หาก ID ธนาคารใน URL ไม่มีแล้ว ให้เลือกธนาคารแรกใน seed แทน
  const bank = banks.find((item) => item.id === rawBank) ?? banks[0];
  // จำกัด state ให้เป็นสถานะที่ flow เข้าใจ; ค่าไม่รู้จักกลับเป็น pending
  const state: PaymentState = (
    ["pending", "success", "failed", "expired", "paid"].includes(rawState)
      ? rawState
      : "pending"
  ) as PaymentState;
  // ธุรกรรมที่ reference ตรงกันใช้เติมยอด/เวลา/เลขอ้างอิงในหน้าสำเร็จ
  const currentPayment = payments.find((payment) => payment.ref === reference);
  // คำนวณเวลาจอดและจำนวนชั่วโมงที่คิดเงิน
  const parking = getParkingTime(session, settings.freeParkingHours, currentTime);
  // ตอนนี้ Customer ใช้ราคาตั้งต้นที่กำหนดใน Settings
  const pricePerHour = settings.pricePerHour;
  // ยอดก่อนชำระคิดจากชั่วโมงที่เรียกเก็บคูณราคา
  const amount = parking.billedHours * pricePerHour;
  // แปลงเวลาจ่ายใน URL; null หมายถึงไม่มีเวลาจ่ายหรือรูปแบบไม่ถูกต้อง
  const paidAt = parsePaidAt(rawPaidAt);
  // คำนวณค่าจอดเพิ่มจากเวลาจ่ายล่าสุด เฉพาะเมื่อเปิด recalcOvertime
  const overtime = getOvertimeCharge(
    paidAt,
    parking.now,
    settings.exitGraceMinutes,
    pricePerHour,
    settings.recalcOvertime,
  );
  // ถ้ารถเคยจ่าย ให้ checkout ยอดส่วนเกิน มิฉะนั้นให้ checkout ยอดเต็ม
  const checkoutAmount = paidAt ? overtime.amount : amount;
  // ฐานเวลาแสดงผลคือเวลาจ่ายล่าสุด หรือเวลาปัจจุบันก่อนจ่าย
  const lastPaidAt = paidAt ?? parking.now;
  // ยอดที่ชำระครั้งล่าสุดคำนวณจากเวลาเข้า; ก่อนจ่ายใช้ยอดปัจจุบัน
  const paidAmount = paidAt
    ? calculateParkingCharge(
        (paidAt.getTime() - parking.enteredAt.getTime()) / 60_000,
        pricePerHour,
        settings.freeParkingHours,
      ).amount
    : amount;
  // เวลาสุดท้ายที่รถควรออก คำนวณจากเวลาจ่ายล่าสุดและ grace period
  const exitDeadline = getExitDeadline(
    lastPaidAt,
    settings.exitGraceMinutes,
  );
  // แสดง stepper ที่ 2 เฉพาะหน้ารายละเอียด; ขั้นชำระอื่นอยู่ลำดับที่ 3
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
    // query string เก็บเฉพาะข้อมูลจำเป็นสำหรับย้อนกลับมาหน้าเดิม
    const params = new URLSearchParams({
      vehicle: session.id,
      step: nextStep,
    });
    // ใช้ reference ใหม่จาก options หรือคง reference จาก URL เดิม
    const nextReference = options.reference ?? reference;
    if (nextReference) params.set("ref", nextReference);
    if (nextStep !== "detail") {
      params.set("method", options.method ?? method);
      params.set("bank", options.bank ?? bank.id);
    }
    if (options.state) params.set("state", options.state);
    // คงเวลาจ่ายเดิม เว้นแต่ caller ส่งค่าใหม่มาใน options
    const nextPaidAt = options.paidAt ?? rawPaidAt;
    if (nextPaidAt) params.set("paidAt", nextPaidAt);
    router.push(`/pay/checkout?${params.toString()}`);
  }

  // เมื่อ countdown หมดเวลา ให้กลับไปเลือกวิธีจ่ายโดยไม่สร้างรายการชำระ
  function expirePayment() {
    navigate("method", { method, bank: bank.id });
  }

  const paid = state === "success" || step === "success";
  // ยอดเป็นศูนย์แสดงหน้าไม่มียอดค้าง เฉพาะกรณีที่ยังไม่เคยจ่าย
  const freeParking = amount === 0 && !paidAt;
  // ป้องกัน callback จากปุ่ม/เวลา timeout บันทึก payment ซ้ำใน component instance เดียว
  const paymentCompleted = useRef(false);
  // ระบุว่ากลับมาเปิดรายละเอียดของรถที่ชำระแล้ว แทนรายละเอียดรอจ่าย
  const paidDetail = state === "paid" && step === "detail";
  // ซ่อนคำเตือนเมื่อ session มีเวลาออกจริง หรือยังไม่เคยชำระ
  const showExitReminder = shouldShowExitReminder(
    session,
    paid || paidDetail,
  );
  // สถานะผิดพลาด/หมดอายุของ QR ใช้เลือกหน้าล้มเหลวใน PayQrView
  const qrFailed = method === "qr" && (state === "failed" || state === "expired");
  // แยกสถานะ failure ของ Mobile Banking เพื่อใช้ต่อกับ UI ของ bank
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
    // openBankApp คืนสถานะ mock pending โดยไม่เปิดแอปธนาคารจริง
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
    // recordMockPayment บันทึก payment, ปรับ session และเขียน Audit Log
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
