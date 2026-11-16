import type { PageKey } from "@/db/user/users";

export type SettingsTabId = "branch" | "slot-types" | "parking-lot-types" | "fees";

/** The System Settings tabs in page order; each one has its own permission key. */
export const SETTINGS_TABS: readonly { key: PageKey; id: SettingsTabId; label: string }[] = [
  { key: "settings.branch", id: "branch", label: "ข้อมูลสาขา" },
  { key: "settings.slot-types", id: "slot-types", label: "ประเภทช่องจอด" },
  { key: "settings.parking-lot-types", id: "parking-lot-types", label: "ประเภทลานจอด" },
  { key: "settings.fees", id: "fees", label: "ค่าจอดและการชำระเงิน" },
];

export type SettingsTabOption = Pick<(typeof SETTINGS_TABS)[number], "id" | "label">;
