"use client";

import { useEffect, useSyncExternalStore } from "react";

import { audit } from "@/db/audit/audit";
import { getCustomerSessions } from "@/db/customer/customer";
import { createStore } from "@/db/store";
import {
  ensureCustomerSession,
  getStoredSessions,
  updateSession,
} from "@/db/sessions/sessions-store";
import data from "./payments.json";
import {
  isPaymentList,
  loadPayments,
  nextPaymentReference,
  type Payment,
} from "./payments";

const SEED = loadPayments(data);
const store = createStore<readonly Payment[]>({
  domain: "payments",
  seed: SEED,
  validate: (value): value is readonly Payment[] =>
    isPaymentList(value, [...getCustomerSessions(), ...getStoredSessions()]),
});

function migratePaymentReferences(payments: readonly Payment[]): readonly Payment[] {
  const byDate = new Map<string, { payment: Payment; index: number }[]>();
  payments.forEach((payment, index) => {
    const date = payment.paidAt.slice(0, 10).replaceAll("-", "");
    const rows = byDate.get(date) ?? [];
    rows.push({ payment, index });
    byDate.set(date, rows);
  });

  const references = new Map<number, string>();
  byDate.forEach((rows, date) => {
    const usedSequences = new Set<number>();
    const legacyRows = rows.filter((row) => {
      const match = /^PAY-(\d{8})-(\d{4})$/.exec(row.payment.ref);
      if (!match || match[1] !== date || Number(match[2]) === 0) return true;
      const sequence = Number(match[2]);
      if (usedSequences.has(sequence)) return true;
      usedSequences.add(sequence);
      references.set(row.index, row.payment.ref);
      return false;
    });

    legacyRows
      .sort(
        (a, b) =>
          a.payment.paidAt.localeCompare(b.payment.paidAt) ||
          a.payment.sessionId.localeCompare(b.payment.sessionId) ||
          a.index - b.index,
      )
      .forEach((row) => {
        let sequence = 1;
        while (usedSequences.has(sequence)) sequence += 1;
        if (sequence > 9999) {
          throw new Error(`Payment reference limit reached for ${date}`);
        }
        usedSequences.add(sequence);
        references.set(row.index, `PAY-${date}-${String(sequence).padStart(4, "0")}`);
      });
  });

  if (payments.every((payment, index) => payment.ref === references.get(index))) {
    return payments;
  }
  return payments.map((payment, index) => {
    const ref = references.get(index);
    if (!ref) throw new Error("Could not migrate a payment reference");
    return { ...payment, ref };
  });
}

export function usePayments(): readonly Payment[] {
  const payments = useSyncExternalStore(
    store.subscribe,
    store.get,
    store.getServerSnapshot,
  );
  useEffect(() => {
    const migrated = migratePaymentReferences(payments);
    if (migrated !== payments) store.set(migrated);
  }, [payments]);
  return payments;
}

export function recordMockPayment(input: {
  sessionId: string;
  amount: number;
  method?: "qr" | "bank";
  bank?: string | null;
  reference?: string;
  paidAt?: Date;
  source?: "customer" | "kiosk";
}): Payment {
  const method = input.method ?? "qr";
  const bank = method === "bank" ? input.bank ?? null : null;
  const paidAt = input.paidAt ?? new Date();
  const ref = input.reference ?? nextPaymentReference(paidAt, store.get());
  const existing = store.get().find((payment) => payment.ref === ref);
  if (existing) return existing;

  const session = ensureCustomerSession(input.sessionId);
  updateSession(input.sessionId, { fee: (session.fee ?? 0) + input.amount });
  const payment: Payment = Object.freeze({
    ref,
    sessionId: input.sessionId,
    amount: input.amount,
    method,
    bank,
    paidAt: `${paidAt.getFullYear()}-${String(paidAt.getMonth() + 1).padStart(2, "0")}-${String(paidAt.getDate()).padStart(2, "0")} ${String(paidAt.getHours()).padStart(2, "0")}:${String(paidAt.getMinutes()).padStart(2, "0")}`,
  });
  const next = [payment, ...store.get()];
  if (!isPaymentList(next, getStoredSessions())) {
    throw new Error("Cannot save an invalid payment");
  }
  store.set(next);
  const fromKiosk = input.source === "kiosk";
  audit({
    ip: "127.0.0.1",
    actor: fromKiosk ? "ระบบ" : "ลูกค้า",
    role: null,
    action: "สร้าง",
    page: fromKiosk ? "Kiosk ทางออก" : "Customer Web",
    detail: `ชำระค่าจอด ${payment.amount} บาท`,
    target: input.sessionId,
    device: fromKiosk ? "CAM-EXIT-01" : "Customer Web",
    result: "สำเร็จ",
    title: "ชำระค่าจอด",
    extras: [{ label: "ช่องทาง", value: method === "qr" ? "QR PromptPay" : "Mobile Banking" }],
  });
  return payment;
}
