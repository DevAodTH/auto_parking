/**
 * The clock of the demo. Seed data is dated 16 Nov 2026, but everything people do in the demo
 * (a car at /kiosk/demo, a payment) happens in real time, so pages ask this module for "now"
 * and "today" instead of reading the seed date. Tests move it with fake timers.
 */

const pad = (n: number) => String(n).padStart(2, "0");

/** "YYYY-MM-DD" of a date in local time. */
export function demoToday(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** "YYYY-MM-DD HH:mm" of a date in local time, the same shape as `Session.entryAt`. */
export function demoStamp(date: Date = new Date()): string {
  return `${demoToday(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** The time the seed data is drawn at (16 Nov 2026, 21:59). Pages show it on the server and while hydrating, then switch to the real clock. */
export const SEED_NOW = "2026-11-16 21:59";
