/**
 * Route /kiosk/exit มีทั้ง preview แบบไม่แตะข้อมูล และ flow operate ที่บันทึก session/payment
 * query mode=operate เปิด KioskGateView; ค่าอื่นเปิด ExitPreviewView สำหรับทบทวน state Figma 16.x
 * step ใช้คืนหน้ารอ/แก้ไข/บันทึกหลังนำทางหรือ refresh
 */
import { Suspense } from "react";
import { io } from "next/cache";

import { KioskGateView } from "../_components/kiosk-gate-view";
import { ExitPreviewView } from "../_components/exit/exit-preview-view";

export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ step?: string | string[]; mode?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-full flex-1 bg-page" />}>
      <KioskPageContent searchParams={searchParams} />
    </Suspense>
  );
}

async function KioskPageContent({
  searchParams,
}: {
  searchParams: Promise<{ step?: string | string[]; mode?: string | string[] }>;
}) {
  // ใช้เวลาต่อ request เพื่อไม่ฝังค่าเวลาเดิมในหน้า preview หรือ flow operate
  await io();
  // query เป็น Promise ตาม Next route props; ค่าซ้ำเป็น array จึง normalize ก่อนใช้
  const { step, mode } = await searchParams;
  const selectedMode = Array.isArray(mode) ? mode[0] : mode;

  if (selectedMode !== "operate") {
    return <ExitPreviewView initialTime={new Date().toISOString()} />;
  }

  return (
    <KioskGateView
      initialTime={new Date().toISOString()}
      initialStep={Array.isArray(step) ? step[0] ?? "" : step ?? ""}
    />
  );
}
