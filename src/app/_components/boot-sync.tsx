"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { reloadPage } from "@/app/_components/reload-page";
import { getBootId } from "@/db/boot/boot-actions";
import { syncBootId } from "@/db/store";
import { restoreSavedUsers } from "@/db/user/restore-saved-users";

const POLL_MS = 5_000;
const MAX_WAIT_MS = 60_000;

/**
 * The wait before the next check: 5 s, and still 5 s after the first failed check (a restarting server is usually back
 * in a few seconds), then doubling (10, 20, 40 s) up to 60 s.
 */
export const delayAfter = (failures: number) => (failures <= 1 ? POLL_MS : Math.min(MAX_WAIT_MS, POLL_MS * 2 ** (failures - 1)));

/**
 * Renders nothing. Keeps this browser's demo stores in step with the server process:
 * - on mount it resets the stores to seed when the server restarted, sends the user list saved in this browser back
 *   to the server and reloads the page's data;
 * - while the page stays open it asks for the boot id every 5 s (only while the tab is visible, and at once when the
 *   tab is shown again). If the id is not the one this page first saw, the server restarted: it resets, restores the
 *   users and reloads the whole page. The reference is the id seen by this page, not the one in storage, so a browser
 *   that cannot store it never reloads in a loop.
 * - when the server does not answer it does nothing and waits longer (see delayAfter).
 */
export function BootSync() {
  const router = useRouter();
  useEffect(() => {
    let seen: string | null = null;
    let failures = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let busy = false;
    let stopped = false;

    const schedule = () => {
      clearTimeout(timer);
      if (!stopped) timer = setTimeout(() => void check(false), delayAfter(failures));
    };

    async function check(force: boolean) {
      // A hidden tab does not ask (it asks when it is shown again); one request at a time.
      if (stopped || busy || (!force && document.visibilityState !== "visible")) return;
      busy = true;
      try {
        const id = await getBootId();
        failures = 0;
        if (stopped) return;
        if (seen === null) {
          seen = id;
          syncBootId(id);
          if (await restoreSavedUsers().catch(() => false)) router.refresh();
        } else if (id !== seen) {
          // The server restarted while this page was open.
          stopped = true;
          clearTimeout(timer);
          syncBootId(id);
          await restoreSavedUsers().catch(() => false);
          reloadPage();
          return;
        }
      } catch {
        // Offline or the server is down: do nothing and wait longer.
        failures += 1;
      } finally {
        busy = false;
      }
      schedule();
    }

    const onVisibility = () => {
      if (document.visibilityState !== "visible") return;
      clearTimeout(timer);
      void check(false);
    };
    document.addEventListener("visibilitychange", onVisibility);
    void check(true);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
    // Runs once on mount; the router object is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
