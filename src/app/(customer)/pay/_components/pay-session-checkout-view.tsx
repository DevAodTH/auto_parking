"use client";

/**
 * Client boundary ระหว่าง query ที่ Server ตรวจแล้วกับ Customer session stores ใน browser
 * vehicleId เป็น session ID ไม่ใช่ทะเบียน; sessions มาจาก customer seed + runtime session store
 * เมื่อพบรถที่ยังจอดอยู่ จะส่งข้อมูลและ URL state ต่อให้ PayCheckoutView
 */
import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";

import { Button } from "@/components/tailgrids/core/button";
import { useCustomerSessions } from "@/db/customer/customer-store";
import { isParked } from "@/db/sessions/sessions";
import { PayCheckoutView } from "./pay-checkout-view";

// บอกว่า client hydrate แล้วโดยไม่อ่าน localStorage หรือ setState ใน effect
const subscribeToHydration = () => () => {};
const getClientHydration = () => true;
const getServerHydration = () => false;

type Props = {
  vehicleId: string; // ID รถใน query string; ไม่ใช่ทะเบียนรถ
  step: string; // ขั้นตอน checkout ที่ต้องเปิดหลัง refresh
  method: string; // วิธีจ่ายที่เลือกใน flow
  bank: string; // ID ธนาคารที่เลือกจาก banks.json
  state: string; // สถานะ mock payment ที่เก็บไว้ใน URL
  reference: string; // reference สำหรับค้นหารายการชำระที่บันทึกแล้ว
  paidAt: string; // เวลาจ่ายที่ใช้คำนวณกำหนดออก/ยอดส่วนเกิน
};

// Client boundary สำหรับหา session ใน customer seed หรือ localStorage ก่อนแสดง checkout
export function PaySessionCheckoutView(props: Props) {
  const router = useRouter();
  // แสดงหน้า "ไม่พบรถ" หลัง client พร้อมแล้ว ป้องกัน false negative จากข้อมูล runtime ใน browser
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    getClientHydration,
    getServerHydration,
  );
  // sessions รวม seed และข้อมูล runtime; ใช้ vehicleId หา session โดยไม่ค้นด้วยทะเบียน
  const sessions = useCustomerSessions();
  // จำกัด checkout ให้เปิดได้เฉพาะรถที่ยังจอดอยู่
  const session = sessions.find(
    (item) => item.id === props.vehicleId && isParked(item),
  );

  if (!session) {
    if (!hydrated) {
      return <div aria-busy="true" className="min-h-full flex-1 bg-page" />;
    }

    return (
      <main className="mx-auto flex min-h-full w-full max-w-[480px] flex-1 flex-col items-center justify-center gap-4 bg-page px-5 text-center">
        <h1 className="text-h2 font-bold text-fg">ไม่พบข้อมูลรถที่จอด</h1>
        <p className="text-lead text-fg-2">
          กรุณาค้นหาทะเบียนรถอีกครั้งจากเบราว์เซอร์ที่ใช้ทำรายการ
        </p>
        <Button size="lg" className="w-full" onClick={() => router.push("/pay")}>
          กลับไปค้นหาทะเบียน
        </Button>
      </main>
    );
  }

  // ส่งเฉพาะข้อมูลขั้นตอนชำระที่ checkout ใช้ ไม่ส่ง vehicleId ต่อไป
  return (
    <PayCheckoutView
      session={session}
      step={props.step}
      method={props.method}
      bank={props.bank}
      state={props.state}
      reference={props.reference}
      paidAt={props.paidAt}
    />
  );
}
