// Client side of the restart restore: sends the list saved in this browser to the server.
import { restoreUsers } from "./user-actions";
import { getStoredUsers } from "./users-store";

/** True when the server took the saved list back (so the page should reload its data). */
export async function restoreSavedUsers(): Promise<boolean> {
  const rows = getStoredUsers();
  if (rows.length === 0) return false;
  try {
    return (await restoreUsers([...rows])).ok;
  } catch {
    return false;
  }
}
