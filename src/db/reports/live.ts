/**
 * The live part of the report numbers (Phase 4, option A): the pages show the fixture as the base and add what
 * happened after the seed, meaning sessions and payments whose id / ref is not in a seed file.
 * Pure: it imports no store, so it is easy to test. Every date is "YYYY-MM-DD", every stamp "YYYY-MM-DD HH:mm".
 */
import type { Payment } from "@/db/payments/payments";
import type { Session } from "@/db/sessions/session-schema";

export type LiveDelta = { sessions: readonly Session[]; payments: readonly Payment[] };

export const NO_LIVE: LiveDelta = { sessions: [], payments: [] };

/**
 * What is new since the seed. A new payment of a seed car counts as money only: the car itself is in the fixture,
 * so it is not added again.
 */
export function splitSeedAndLive(
  sessions: readonly Session[],
  payments: readonly Payment[],
  seedSessionIds: ReadonlySet<string>,
  seedPaymentRefs: ReadonlySet<string>,
): LiveDelta {
  return {
    sessions: sessions.filter((session) => !seedSessionIds.has(session.id)),
    payments: payments.filter((payment) => !seedPaymentRefs.has(payment.ref)),
  };
}

const DAY_MS = 86_400_000;
const dayOf = (stamp: string) => stamp.slice(0, 10);
const hourOf = (stamp: string) => Number(stamp.slice(11, 13));
const inRange = (stamp: string, from: string, to: string) => dayOf(stamp) >= from && dayOf(stamp) <= to;
const minutesOf = (stamp: string) => Date.parse(`${dayOf(stamp)}T${stamp.slice(11, 16)}:00Z`) / 60_000;

export function shiftDate(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Cars that entered between two days, both included. */
export function entriesBetween(delta: LiveDelta, from: string, to: string): number {
  return delta.sessions.filter((session) => inRange(session.entryAt, from, to)).length;
}

export function revenueBetween(delta: LiveDelta, from: string, to: string): number {
  return delta.payments.filter((payment) => inRange(payment.paidAt, from, to)).reduce((sum, payment) => sum + payment.amount, 0);
}

/** Parked minutes of the cars that left between two days; a car still parked has no stay yet. */
export function stayBetween(delta: LiveDelta, from: string, to: string): { minutes: number; count: number } {
  let minutes = 0;
  let count = 0;
  for (const session of delta.sessions) {
    if (session.exitAt === null || !inRange(session.exitAt, from, to)) continue;
    minutes += Math.max(0, minutesOf(session.exitAt) - minutesOf(session.entryAt));
    count += 1;
  }
  return { minutes, count };
}

export function hourlyCounts(delta: LiveDelta, day: string): { entries: number[]; exits: number[] } {
  const entries = Array.from({ length: 24 }, () => 0);
  const exits = Array.from({ length: 24 }, () => 0);
  for (const session of delta.sessions) {
    if (dayOf(session.entryAt) === day) entries[hourOf(session.entryAt)] += 1;
    if (session.exitAt !== null && dayOf(session.exitAt) === day) exits[hourOf(session.exitAt)] += 1;
  }
  return { entries, exits };
}

/** Entries and exits per day, in the order of `days`. */
export function dailyCounts(delta: LiveDelta, days: readonly string[]): { entries: number[]; exits: number[] } {
  return {
    entries: days.map((day) => entriesBetween(delta, day, day)),
    exits: days.map((day) => delta.sessions.filter((session) => session.exitAt !== null && dayOf(session.exitAt) === day).length),
  };
}

export function dailyRevenue(delta: LiveDelta, days: readonly string[]): number[] {
  return days.map((day) => revenueBetween(delta, day, day));
}

/** The base average (over `baseCount` cars) with the live stays added in, as a whole number of minutes. */
export function mergeAverage(baseAverage: number, baseCount: number, live: { minutes: number; count: number }): number {
  const count = baseCount + live.count;
  return count === 0 ? 0 : Math.round((baseAverage * baseCount + live.minutes) / count);
}
