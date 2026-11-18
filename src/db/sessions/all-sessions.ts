"use client";

/**
 * Every parking session the admin pages list: the Customer seed (customer-sessions.json) plus the
 * sessions store (sessions.json seed and whatever the demo created). A session that appears in both
 * (a Customer seed car copied into the store by ensureCustomerSession) is listed once, with the store's
 * version, because the store holds the newer state. Matching is by id, the key payments point at.
 */
import { useMemo } from "react";

import { getCustomerSessions } from "@/db/customer/customer";
import type { Session } from "./session-schema";
import { useSessions } from "./sessions-store";

export function mergeAllSessions(
  customerSeed: readonly Session[],
  stored: readonly Session[],
): readonly Session[] {
  const byId = new Map(customerSeed.map((session) => [session.id, session]));
  stored.forEach((session) => byId.set(session.id, session));
  return [...byId.values()];
}

export function useAllSessions(): readonly Session[] {
  const stored = useSessions();
  return useMemo(() => mergeAllSessions(getCustomerSessions(), stored), [stored]);
}
