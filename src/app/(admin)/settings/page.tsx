import { Suspense } from "react";

import { requirePage } from "@/db/auth/auth";
import { SETTINGS_PAGES } from "@/db/user/access";
import { SettingsView } from "./_components/settings-view";
import { tabsFor } from "./_components/settings-tabs";

export const instant = false;

type SettingsTabAccess = ReturnType<typeof tabsFor>[number];

export default async function Page(props: PageProps<"/settings">) {
  const user = await requirePage(SETTINGS_PAGES);
  const allowedTabs = tabsFor(user);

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
