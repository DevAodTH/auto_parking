import { Suspense } from "react";

import { requirePage } from "@/db/auth/auth";
import { SETTINGS_PAGES } from "@/db/user/access";
import { SettingsView } from "./_components/settings-view";
import { tabsFor } from "./_components/settings-tabs";

// ปิด instant rendering สำหรับหน้า Settings ตามรูปแบบที่ route นี้ใช้
export const instant = false;

// รายการแท็บที่ระบบรู้จัก; key ใช้เช็กสิทธิ์ ส่วน id ใช้กับ URL และ UI
const TABS = [
  { key: "settings.branch", id: "branch", label: "ข้อมูลสาขา" },
  { key: "settings.slot-types", id: "slot-types", label: "ประเภทช่องจอด" },
  { key: "settings.fees", id: "fees", label: "ค่าจอดและการชำระเงิน" },
] as const;
// ดึงชนิดของรายการหนึ่งแถวจาก TABS เพื่อให้ allowedTabs ใช้ ID/label ที่ถูกต้อง
type SettingsTabAccess = (typeof TABS)[number];

// อ่านแท็บจาก URL และใช้แท็บแรกที่ผู้ใช้ได้รับสิทธิ์เมื่อค่าไม่ถูกต้องหรือไม่มีสิทธิ์
async function SettingsPageContent({
  searchParams,
  allowedTabs,
  actor,
  actorRole,
}: {
  searchParams: PageProps<"/settings">["searchParams"]; // query string ของ URL เช่น ?tab=fees
  allowedTabs: readonly SettingsTabAccess[]; // แท็บที่ผ่านการตรวจสิทธิ์แล้ว
  actor: string; // username ที่ใช้ระบุผู้แก้ไขใน Audit
  actorRole: "superadmin" | "admin"; // Role จาก session ปัจจุบัน
}) {
  // Next.js ส่ง searchParams แบบ asynchronous จึงต้อง await ก่อนอ่าน query
  const query = await searchParams;
  // query ซ้ำได้และกลายเป็น array; เลือกค่าแรกเพื่อให้มีแท็บเดียว
  const requestedTab = Array.isArray(query.tab) ? query.tab[0] : query.tab;
  // ใช้แท็บที่ร้องขอเมื่อได้รับสิทธิ์ มิฉะนั้นให้เปิดแท็บแรกที่อนุญาต
  const initialTab =
    allowedTabs.find(({ id }) => id === requestedTab)?.id ?? allowedTabs[0].id;

  // ส่งสิทธิ์ ข้อมูลผู้ใช้ และแท็บเริ่มต้นให้ Client Component ทำงานต่อ
  return (
    <SettingsView
      allowedTabs={allowedTabs}
      initialTab={initialTab}
      actor={actor}
      actorRole={actorRole}
    />
  );
}

export default async function Page(props: PageProps<"/settings">) {
  // ตรวจ session และสิทธิ์หน้า Settings ก่อน render เนื้อหา
  const user = await requirePage(SETTINGS_PAGES);
  // ซ่อนแท็บที่ไม่มีสิทธิ์แก้ไข ไม่ส่งไปให้ component ฝั่ง browser
  const allowedTabs = TABS.filter(({ key }) => accessFor(user, key) === "edit");

  // Suspense ใช้ fallback ระหว่างรอข้อมูล searchParams ของหน้า
  return (
    <Suspense fallback={<div className="min-h-full bg-page" />}>
      {/* ส่ง query กับข้อมูลผู้ใช้ไปให้ส่วนที่เลือกแท็บและแสดง UI */}
      <SettingsPageContent
        searchParams={props.searchParams}
        allowedTabs={allowedTabs}
        actor={user.username}
        actorRole={user.role}
      />
    </Suspense>
  );
}
