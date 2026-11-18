// In-memory user list (mock: per server process, lost on restart). It starts from user.json,
// and the seed file itself is never edited at runtime.
// Kept out of the "use server" actions file on purpose: every export there is a
// client-callable Server Action, so a setter exported from it would let anyone add or remove users.
// Read users through users.ts (getUsers / getUserById / findUserByIdentifier), not this module.

import type { User, UserRow } from "./users";
// The only importer of user.json. Client code may import users.ts, so user.json must never hold
// passwords (see user/credentials.json).
import data from "./user.json";

// Stored values are frozen copies, so neither the caller nor a reader can mutate the store.
function freezeUser(user: User): User {
  return Object.freeze({ ...user, permissions: Object.freeze({ ...user.permissions }) });
}

const SEED: readonly User[] = Object.freeze((data as User[]).map(freezeUser));

let users: readonly User[] = SEED;
// True once the list left the seed: a user was added, replaced or removed, or a saved list was restored.
let customized = false;

/** Whether the list was changed since the server started (so a saved copy must not overwrite it). */
export function isCustomized(): boolean {
  return customized;
}

/** Every user: seed order, then created users in creation order. Removed users are left out. */
export function listUsers(): readonly User[] {
  return users;
}

/** Appends a new user. Throws if the id is already taken. */
export function addUser(user: User): void {
  if (users.some((u) => u.id === user.id)) throw new Error(`User ${user.id} already exists`);
  users = Object.freeze([...users, freezeUser(user)]);
  customized = true;
}

/** Replaces the user with the same id, keeping its place. Throws if no such user exists. */
export function replaceUser(user: User): void {
  const index = users.findIndex((u) => u.id === user.id);
  if (index === -1) throw new Error(`User ${user.id} does not exist`);
  users = Object.freeze(users.with(index, freezeUser(user)));
  customized = true;
}

/** Removes the user with `id`. An unknown id is ignored. */
export function removeUser(id: string): void {
  const next = users.filter((u) => u.id !== id);
  if (next.length === users.length) return;
  users = Object.freeze(next);
  customized = true;
}

/**
 * Replaces the whole list with a saved copy (already validated by the caller). A seed user keeps its
 * name, theme and password flag and takes the saved email, role and permissions; any other user
 * is built like a freshly created one. Returns the ids of the users that are not in the seed.
 */
export function restoreAll(rows: readonly UserRow[]): string[] {
  const fresh: string[] = [];
  users = Object.freeze(
    rows.map((row) => {
      const seed = SEED.find((u) => u.id === row.id);
      if (seed) return freezeUser({ ...seed, email: row.email, role: row.role, permissions: row.permissions });
      fresh.push(row.id);
      return freezeUser({
        ...row,
        name: row.username,
        mustSetPassword: true,
        theme: "light",
      });
    }),
  );
  customized = true;
  return fresh;
}

/** Test-only: back to the seed. */
export function __resetUserStore(): void {
  users = SEED;
  customized = false;
}
