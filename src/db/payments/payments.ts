import { BANKS } from "@/db/banks/banks";
import { getSessions } from "@/db/sessions/sessions";
import type { Session } from "@/db/sessions/sessions";
import data from "./payments.json";

export type Payment = {
  /** Payment reference, e.g. "PP171343" */
  ref: string;
  /** A session id from the sessions store */
  sessionId: string;
  /** Baht paid in this transaction */
  amount: number;
  method: "qr" | "bank";
  /** A bank id from banks.json when method is "bank", otherwise null */
  bank: string | null;
  /** "YYYY-MM-DD HH:MM" */
  paidAt: string;
};

const rec = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const isText = (v: unknown): v is string => typeof v === "string" && v !== "";
const isTime = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(v);

function isPayment(v: unknown, sessions: readonly Session[]): v is Payment {
  if (!rec(v) || !isText(v.ref) || !isText(v.sessionId) || !isTime(v.paidAt)) return false;
  if (
    typeof v.amount !== "number" ||
    !Number.isFinite(v.amount) ||
    v.amount <= 0 ||
    Math.abs(Math.round(v.amount * 100) - v.amount * 100) >= 1e-9
  ) return false;
  const session = sessions.find((s) => s.id === v.sessionId);
  if (!session) return false;
  if (v.method === "qr") return v.bank === null;
  return v.method === "bank" && BANKS.some((b) => b.id === v.bank);
}

export function isPaymentList(
  value: unknown,
  sessions: readonly Session[] = getSessions(),
): value is readonly Payment[] {
  return (
    Array.isArray(value) &&
    value.every((payment) => isPayment(payment, sessions)) &&
    new Set(value.map((p: Payment) => p.ref)).size === value.length
  );
}

function deepFreeze<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

/** Validates the seed and returns it deep-frozen. Throws naming the file when it is invalid. */
export function loadPayments(input: unknown): readonly Payment[] {
  if (!isPaymentList(input)) throw new Error("payments.json is invalid");
  return deepFreeze(structuredClone(input));
}

const PAYMENTS: readonly Payment[] = loadPayments(data);

export function getPayments(): readonly Payment[] {
  return PAYMENTS;
}

export function paymentForSession(sessionId: string): Payment | undefined {
  return PAYMENTS.find((p) => p.sessionId === sessionId);
}

export type PaymentStatus = "paid" | "unpaid";

function parsePaymentTime(value: string): Date {
  const [date, time] = value.split(" ");
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  return new Date(year, month - 1, day, hour, minute);
}

export function getSessionPaymentStatus(
  session: Pick<Session, "id" | "exitAt">,
  payments: readonly Payment[],
  exitGraceMinutes: number,
  recalcOvertime: boolean,
  now = new Date(),
): PaymentStatus {
  const lastPayment = payments
    .filter((payment) => payment.sessionId === session.id)
    .sort((a, b) => b.paidAt.localeCompare(a.paidAt))[0];
  if (!lastPayment) return "unpaid";
  if (session.exitAt !== null || !recalcOvertime) return "paid";

  const deadline =
    parsePaymentTime(lastPayment.paidAt).getTime() + exitGraceMinutes * 60_000;
  return now.getTime() <= deadline ? "paid" : "unpaid";
}

/** Returns the mock handoff result; it never opens or deep-links to a real banking app. */
export async function openBankApp(): Promise<"pending"> {
  return "pending";
}
