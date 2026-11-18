import type { PageKey } from "@/db/user/users";

export type SettingsTabId = "branch" | "slot-types" | "parking-lot-types" | "fees";

/** รายการแท็บ Settings ตามลำดับที่แสดง; key ใช้ตรวจสิทธิ์แยกต่อแท็บ */
export const SETTINGS_TABS: readonly { key: PageKey; id: SettingsTabId; label: string }[] = [
  // ข้อมูลสาขาแก้ชื่อและโลโก้สาขา
  { key: "settings.branch", id: "branch", label: "ข้อมูลสาขา" },
  // ประเภทช่องจอดรวมการจัดการอาคารและประเภทช่องจอด
  { key: "settings.slot-types", id: "slot-types", label: "ประเภทช่องจอด" },
  // กำหนดชื่อประเภทอาคารที่นำไปผูกกับประเภทช่องและราคาจอด
  { key: "settings.parking-lot-types", id: "parking-lot-types", label: "ประเภทลานจอด" },
  // กำหนดราคาและเงื่อนไขการชำระเงิน
  { key: "settings.fees", id: "fees", label: "ค่าจอดและการชำระเงิน" },
];

// รูปแบบ option สำหรับส่งให้ UI โดยไม่ต้องส่ง permission key ไปใช้ซ้ำ
export type SettingsTabOption = Pick<(typeof SETTINGS_TABS)[number], "id" | "label">;
