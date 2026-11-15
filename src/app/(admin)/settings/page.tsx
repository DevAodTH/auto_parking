import { Suspense } from "react";

import { requirePage } from "@/db/auth/auth";
import { SETTINGS_PAGES, accessFor } from "@/db/user/access";
import { SettingsView } from "./_components/settings-view";

export const instant = false;

const TABS = [
  { key: "settings.branch", id: "branch", label: "ข้อมูลสาขา" },
  { key: "settings.slot-types", id: "slot-types", label: "ประเภทช่องจอด" },
  { key: "settings.fees", id: "fees", label: "ค่าจอดและการชำระเงิน" },
] as const;
type SettingsTabAccess = (typeof TABS)[number];

// อ่านแท็บจาก URL และใช้แท็บแรกที่ผู้ใช้ได้รับสิทธิ์เมื่อค่าไม่ถูกต้องหรือไม่มีสิทธิ์
async function SettingsPageContent({
  searchParams,
  allowedTabs,
  actor,
  actorRole,
}: {
  searchParams: PageProps<"/settings">["searchParams"];
  allowedTabs: readonly SettingsTabAccess[];
  actor: string;
  actorRole: "superadmin" | "admin";
}) {
  const query = await searchParams;
  const requestedTab = Array.isArray(query.tab) ? query.tab[0] : query.tab;
  const initialTab =
    allowedTabs.find(({ id }) => id === requestedTab)?.id ?? allowedTabs[0].id;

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
  const user = await requirePage(SETTINGS_PAGES);
  const allowedTabs = TABS.filter(({ key }) => accessFor(user, key) === "edit");

  return (
    <Suspense fallback={<div className="min-h-full bg-page" />}>
      <SettingsPageContent
        searchParams={props.searchParams}
        allowedTabs={allowedTabs}
        actor={user.username}
        actorRole={user.role}
      />
    </Suspense>
  );
}
