// A copy of the user list in this browser's localStorage, so the list survives a server restart
// (the server keeps users in memory and starts again from the seed). It holds the fields of a
// UserRow only: never a password or a session. After a restart the browser sends it back to the
// server with restoreSavedUsers(). Client-safe: it must not import user-store.ts or user.json.
import { createStore } from "@/db/store";
import { ACCESS_RANK, PAGE_KEYS } from "@/db/user/access";
import type { UserRow } from "./users";

const isText = (v: unknown): v is string => typeof v === "string" && v !== "";

function isUserRow(v: unknown): v is UserRow {
  if (typeof v !== "object" || v === null) return false;
  const r = v as Record<string, unknown>;
  const p = r.permissions;
  return (
    isText(r.id) &&
    isText(r.username) &&
    isText(r.email) &&
    isText(r.createdAt) &&
    (r.role === "superadmin" || r.role === "admin") &&
    typeof p === "object" &&
    p !== null &&
    PAGE_KEYS.every((k) => Object.hasOwn(p, k) && Object.hasOwn(ACCESS_RANK, String((p as Record<string, unknown>)[k])))
  );
}

function isUserRowList(v: unknown): v is readonly UserRow[] {
  return Array.isArray(v) && v.every(isUserRow);
}

const store = createStore<readonly UserRow[]>({ domain: "users", seed: [], validate: isUserRowList });

/** The saved list; empty when nothing was saved or the saved data is not valid. */
export function getStoredUsers(): readonly UserRow[] {
  return store.getFresh();
}

/** Saves the list the Users page shows (what the server holds now). */
export function saveUsers(rows: readonly UserRow[]): void {
  store.set(rows);
}
