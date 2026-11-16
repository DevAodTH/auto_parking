import { accessFor } from "@/db/user/access";
import type { PageKey, User } from "@/db/user/users";

export type SettingsTabId = "branch" | "slot-types" | "fees";

/** The System Settings tabs in page order; each one has its own permission key. Parking lot types are managed inside the slot types tab. */
export const SETTINGS_TABS: readonly { key: PageKey; id: SettingsTabId; label: string }[] = [
  { key: "settings.branch", id: "branch", label: "ข้อมูลสาขา" },
  { key: "settings.slot-types", id: "slot-types", label: "ประเภทช่องจอด" },
  { key: "settings.fees", id: "fees", label: "ค่าจอดและการชำระเงิน" },
];

export type SettingsTabOption = Pick<(typeof SETTINGS_TABS)[number], "id" | "label">;

/** The tabs this user may open. */
export function tabsFor(user: Pick<User, "role" | "permissions">) {
  return SETTINGS_TABS.filter(({ key }) => accessFor(user, key) === "edit");
}
