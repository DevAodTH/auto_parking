/**
 * Keeps the seed data "fresh": the JSON files are authored with their last data day on 18 Nov 2026,
 * and on load every date is moved by the same number of days so that this last day becomes
 * "yesterday" by the machine's local date. Reports then always show a full 7 / 30 / 90 days and
 * a populated "yesterday" without anyone editing the files. The shift is applied once per process
 * (a server restart before each demo day picks up the new date; stored data is not shifted again).
 */
import type { Payment } from "@/db/payments/payments";
import type { Session } from "@/db/sessions/session-schema";
import { shiftDate } from "@/utils/thai-date";

/** The last day with data in sessions.json and payments.json, as authored. */
export const SEED_LAST_DAY = "2026-11-18";

const DAY_MS = 86_400_000;
const pad = (n: number) => String(n).padStart(2, "0");
const localDay = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Whole days from the authored last day to the local "yesterday" of `now`. */
export function seedShiftDays(now: Date): number {
  const yesterday = shiftDate(localDay(now), -1);
  return Math.round((Date.parse(`${yesterday}T00:00:00Z`) - Date.parse(`${SEED_LAST_DAY}T00:00:00Z`)) / DAY_MS);
}

/** Days applied to the seed in this process; 0 under test so fixtures keep their authored dates. */
export const SEED_SHIFT_DAYS = process.env.NODE_ENV === "test" ? 0 : seedShiftDays(new Date());

/** "YYYY-MM-DD HH:mm" moved by `days`, time of day unchanged. */
export function shiftStamp(stamp: string, days: number): string {
  return `${shiftDate(stamp.slice(0, 10), days)}${stamp.slice(10)}`;
}

/** Sessions with entry and exit moved by `days`; ids, fees and parked state are untouched. */
export function shiftSessions(sessions: readonly Session[], days: number): Session[] {
  return sessions.map((s) => ({
    ...s,
    entryAt: shiftStamp(s.entryAt, days),
    exitAt: s.exitAt === null ? null : shiftStamp(s.exitAt, days),
  }));
}

/** Payments with `paidAt` and the date part of `PAY-YYYYMMDD-NNNN` moved by `days`; the sequence stays. */
export function shiftPayments(payments: readonly Payment[], days: number): Payment[] {
  return payments.map((p) => {
    const paidAt = shiftStamp(p.paidAt, days);
    return { ...p, paidAt, ref: p.ref.replace(/^PAY-\d{8}-/, `PAY-${paidAt.slice(0, 10).replaceAll("-", "")}-`) };
  });
}
