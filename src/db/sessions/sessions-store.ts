"use client";

import { useMemo, useSyncExternalStore } from "react";

import { createStore } from "@/db/store";
import { newSessionId } from "@/utils/id";
import { getCustomerSessions } from "@/db/customer/customer";
import { getFloors, hasSlot } from "@/db/floors/floors";
import { getParkingLayout } from "@/db/floors/parking-layout-store";
import data from "./sessions.json";
import { createSessionListValidator, loadSessions } from "./session-schema";
import type { Session } from "./session-schema";

// A stored session may point at a slot that was later deleted from the edited layout, or at one
// that only the edited layout has. Accept both, so editing the layout never resets the sessions.
const validateStoredSessions = createSessionListValidator(
  (floor, slot) =>
    hasSlot(getFloors(), floor, slot) || hasSlot(getParkingLayout(), floor, slot),
);

function isStoredSessionList(value: unknown): value is readonly Session[] {
  if (!validateStoredSessions(value)) return false;
  const storedIds = new Set(value.map((session) => session.id));
  const customerSeed = getCustomerSessions().filter(
    (session) => !storedIds.has(session.id),
  );
  return validateStoredSessions([...customerSeed, ...value]);
}

const SEED = loadSessions(data);
const SEED_SESSION_IDS = new Set(SEED.map((session) => session.id));
const store = createStore<readonly Session[]>({
  domain: "sessions",
  seed: SEED,
  validate: isStoredSessionList,
});

export function getStoredSessions(): readonly Session[] {
  return store.get();
}

export function ensureCustomerSession(sessionId: string): Session {
  const existing = store.get().find((session) => session.id === sessionId);
  if (existing) return existing;

  const seededSession = getCustomerSessions().find(
    (session) => session.id === sessionId,
  );
  if (!seededSession) {
    throw new Error(`Parking session ${sessionId} does not exist`);
  }

  const next = [...store.get(), seededSession];
  if (!isStoredSessionList(next)) throw new Error("Cannot save an invalid parking session");
  store.set(next);
  return seededSession;
}

export function useSessions(): readonly Session[] {
  return useSyncExternalStore(store.subscribe, store.get, store.getServerSnapshot);
}

export function useRuntimeSessions(): readonly Session[] {
  const sessions = useSessions();
  return useMemo(
    () => sessions.filter((session) => !SEED_SESSION_IDS.has(session.id)),
    [sessions],
  );
}

export function createSession(input: Omit<Session, "id">): Session {
  const session: Session = Object.freeze({ ...input, id: newSessionId() });
  const next = [...store.get(), session];
  if (!isStoredSessionList(next)) throw new Error("Cannot create an invalid parking session");
  store.set(next);
  return session;
}

export function updateSession(
  sessionId: string,
  changes: Partial<Omit<Session, "id">>,
): Session {
  const sessions = store.get();
  const index = sessions.findIndex((session) => session.id === sessionId);
  if (index < 0) throw new Error(`Parking session ${sessionId} does not exist`);

  const updated = Object.freeze({ ...sessions[index], ...changes });
  const next = sessions.map((session, currentIndex) =>
    currentIndex === index ? updated : session,
  );
  if (!isStoredSessionList(next)) throw new Error("Cannot save an invalid parking session");
  store.set(next);
  return updated;
}
