/**
 * Route /kiosk/entry สำหรับตัวอย่าง state ทางเข้าใน Figma 18.x
 * ส่งเวลาตั้งต้นจาก server ไปให้ client preview; หน้านี้เป็น mock แสดงผล ไม่สร้าง session
 */
import { Suspense } from "react";
import { io } from "next/cache";

import { EntryPreviewView } from "../_components/entry/entry-preview-view";

export default function Page() {
  return (
    <Suspense fallback={<div className="min-h-full flex-1 bg-page" />}>
      <KioskPageContent />
    </Suspense>
  );
}

async function KioskPageContent() {
  // ทำให้ route อ่านเวลาต่อ request แทนการค้างค่าระหว่าง build/prerender
  await io();

  // เวลา ISO เป็น initial snapshot ก่อน browser เริ่มอัปเดตนาฬิกาทุกวินาที
  return <EntryPreviewView initialTime={new Date().toISOString()} />;
}
