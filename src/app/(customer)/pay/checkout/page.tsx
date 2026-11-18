/**
 * Route สำหรับ checkout ที่เก็บ session ID และขั้นตอนใน query string
 * Server ตรวจว่ามี session seed ที่ยังจอดหรือเป็น ID runtime ที่ระบบสร้างได้
 * จากนั้นส่ง query ที่ serialize แล้วให้ Client Component อ่าน runtime store และแสดงหน้า
 */
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PaySessionCheckoutView } from "../_components/pay-session-checkout-view";
import { getCustomerSessions } from "@/db/customer/customer";
import { isParked } from "@/db/sessions/sessions";

// รถที่เกิดระหว่างใช้งานได้ ID UUID; seed จาก customer-sessions ใช้ ID แบบ sess_customer_...
const RUNTIME_SESSION_ID_PATTERN =
  /^sess_[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Route checkout แบบคงที่; query มี ID รถและ state ของหน้าจอ ไม่ใช้ ID สุ่มใน path
export default function CheckoutPage(props: PageProps<"/pay/checkout">) {
  return (
    <Suspense fallback={<div className="min-h-full flex-1 bg-page" />}>
      <CheckoutPageContent searchParams={props.searchParams} />
    </Suspense>
  );
}

async function CheckoutPageContent({
  searchParams,
}: Pick<PageProps<"/pay/checkout">, "searchParams">) {
  // อ่าน ID รถและ state ที่ PayCheckoutView ใช้คืนหน้าปัจจุบันหลัง refresh
  const query = await searchParams;
  const vehicleId = Array.isArray(query.vehicle)
    ? query.vehicle[0]
    : query.vehicle;
  const seededSession = getCustomerSessions().find(
    (session) => session.id === vehicleId,
  );

  // อนุญาตเฉพาะรถ seed ที่ยังจอด หรือ ID รูปแบบของ session ที่สร้างระหว่างใช้งาน
  if (!vehicleId) notFound();
  if (seededSession && !isParked(seededSession)) notFound();
  if (!seededSession && !RUNTIME_SESSION_ID_PATTERN.test(vehicleId)) notFound();

  // query ซ้ำได้หลายค่า; ใช้ค่าแรกให้แต่ละ state เป็น string เดียว
  const first = (value: string | string[] | undefined) =>
    Array.isArray(value) ? value[0] ?? "" : value ?? "";

  return (
    <PaySessionCheckoutView
      key={`${vehicleId}:${first(query.step)}:${first(query.method)}:${first(query.state)}:${first(query.ref)}:${first(query.paidAt)}`}
      vehicleId={vehicleId}
      step={first(query.step)}
      method={first(query.method)}
      bank={first(query.bank)}
      state={first(query.state)}
      reference={first(query.ref)}
      paidAt={first(query.paidAt)}
    />
  );
}
