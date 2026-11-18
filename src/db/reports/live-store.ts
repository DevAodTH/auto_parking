"use client";

/** The live part of the report numbers for the pages: sessions and payments that are not in a seed file (see live.ts). */
import { useMemo } from "react";

import { getCustomerSessions } from "@/db/customer/customer";
import { getPayments } from "@/db/payments/payments";
import { usePayments } from "@/db/payments/payments-store";
import { getSessions } from "@/db/sessions/sessions";
import { useSessions } from "@/db/sessions/sessions-store";

import { splitSeedAndLive, type LiveDelta } from "./live";

const SEED_SESSION_IDS: ReadonlySet<string> = new Set([...getSessions(), ...getCustomerSessions()].map((session) => session.id));
const SEED_PAYMENT_REFS: ReadonlySet<string> = new Set(getPayments().map((payment) => payment.ref));

export function useLiveDelta(): LiveDelta {
  const sessions = useSessions();
  const payments = usePayments();
  return useMemo(() => splitSeedAndLive(sessions, payments, SEED_SESSION_IDS, SEED_PAYMENT_REFS), [sessions, payments]);
}
