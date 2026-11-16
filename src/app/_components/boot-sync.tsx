"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { getBootId } from "@/db/boot/boot-actions";
import { syncBootId } from "@/db/store";
import { restoreSavedUsers } from "@/db/user/restore-saved-users";

/**
 * Renders nothing. After a server restart, resets this browser's demo stores to seed on the next page
 * load, then sends the user list saved in this browser back to the server and reloads the page's data.
 */
export function BootSync() {
  const router = useRouter();
  useEffect(() => {
    // If an action fails (offline, etc.), do nothing.
    getBootId()
      .then((id) => {
        syncBootId(id);
        return restoreSavedUsers();
      })
      .then((restored) => {
        if (restored) router.refresh();
      })
      .catch(() => {});
    // Runs once on mount; the router object is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
