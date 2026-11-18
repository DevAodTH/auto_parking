/**
 * The clock of the demo. Seed data ends "yesterday" (see seed-shift.ts), but everything people do in the demo
 * (a car at /kiosk/demo, a payment) happens in real time, so pages ask this module for "now"
 * and "today" instead of reading the seed date. Tests move it with fake timers.
 */

import { SEED_LAST_DAY, SEED_SHIFT_DAYS, shiftStamp } from "./seed-shift";

const pad = (n: number) => String(n).padStart(2, "0");

/** "YYYY-MM-DD" of a date in local time. */
export function demoToday(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** "YYYY-MM-DD HH:mm" of a date in local time, the same shape as `Session.entryAt`. */
export function demoStamp(date: Date = new Date()): string {
  return `${demoToday(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** The end of the seed's last day ("yesterday" once the seed is shifted). Pages show it on the server and while hydrating, then switch to the real clock. */
export const SEED_NOW = shiftStamp(`${SEED_LAST_DAY} 23:59`, SEED_SHIFT_DAYS);
