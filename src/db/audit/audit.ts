/**
 * Audit Log store กลางที่ Settings และ Kiosk ใช้บันทึกการเปลี่ยนแปลงสำคัญ
 * audit-logs.json เป็น seed อ้างอิง Figma; รายการ runtime บันทึกผ่าน createStore domain "audit"
 * Customer payment เรียก audit ผ่าน recordMockPayment() ใน payments-store.ts
 * key ใน browser คือ autoparking:v1:audit; createStore() ตรวจข้อมูลและทำ sync ข้ามแท็บ
 * ผู้เรียกไม่แตะ localStorage เอง แต่เรียก audit() เพื่อให้ Audit Logs เห็นเหตุการณ์ร่วมกัน
 */
import { useSyncExternalStore } from "react";

import { createStore } from "../store";
import seed from "./audit-logs.json";

export const AUDIT_ACTIONS = [
  "สร้าง",
  "แก้ไข",
  "ลบ",
  "เข้าสู่ระบบ",
  "ออกจากระบบ",
  "ล้มเหลว",
  "ส่งออก",
] as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export type AuditChange = { field: string; before: string; after: string };
export type AuditExtra = { label: string; value: string };

export type AuditEntry = {
  id: string;
  time: string;
  ip: string;
  actor: string;
  role: "Superadmin" | "Admin" | null;
  action: AuditAction;
  page: string;
  detail: string;
  target: string;
  device: string;
  result: string;
  /** Drawer heading; callers fall back to `detail`. */
  title?: string;
  /** Before/after rows shown in the detail drawer. */
  changes?: readonly AuditChange[];
  /** Extra meta rows shown after the result row. */
  extras?: readonly AuditExtra[];
};

const STRING_FIELDS = ["id", "time", "ip", "actor", "page", "detail", "target", "device", "result"] as const;

const isStringRecord = (keys: readonly string[]) => (v: unknown) =>
  typeof v === "object" && v !== null && keys.every((k) => typeof (v as Record<string, unknown>)[k] === "string");
const isChange = isStringRecord(["field", "before", "after"]);
const isExtra = isStringRecord(["label", "value"]);

function isAuditEntry(value: unknown): value is AuditEntry {
  if (typeof value !== "object" || value === null) return false;
  const e = value as Record<string, unknown>;
  return (
    STRING_FIELDS.every((k) => typeof e[k] === "string") &&
    (e.role === null || e.role === "Superadmin" || e.role === "Admin") &&
    AUDIT_ACTIONS.includes(e.action as AuditAction) &&
    (e.title === undefined || typeof e.title === "string") &&
    (e.changes === undefined || (Array.isArray(e.changes) && e.changes.every(isChange))) &&
    (e.extras === undefined || (Array.isArray(e.extras) && e.extras.every(isExtra)))
  );
}

export function isAuditLog(value: unknown): value is readonly AuditEntry[] {
  return Array.isArray(value) && value.every(isAuditEntry);
}

/** Checks the JSON seed, since a JSON import is only loosely typed. Throws so bad seed data fails at load. */
export function loadAuditSeed(data: unknown): readonly AuditEntry[] {
  if (!isAuditLog(data)) throw new Error("src/db/audit/audit-logs.json is not a valid audit log");
  return Object.freeze(data.map((entry) => Object.freeze({ ...entry })));
}

/** The 20 audit entries of the Figma Audit Logs frames (08, 08.19, 08.2, 08.20–08.38), newest first, dated as in Figma. */
export const FIGMA_AUDIT_SEED = loadAuditSeed(seed);

const DAY_MS = 86_400_000;
const pad2 = (n: number) => String(n).padStart(2, "0");
const dayNumber = (date: string) => Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)) / DAY_MS;

/**
 * Moves the seed's dates so its newest day is the day before `now`, keeping each entry's time of day.
 * The seed then always sits in the past and inside the default 7-day filter. Free text that mentions
 * a date (e.g. "11–17 ต.ค. 2026") is left as in Figma.
 */
export function shiftSeedDates(log: readonly AuditEntry[], now: Date): readonly AuditEntry[] {
  if (log.length === 0) return log;
  const newest = Math.max(...log.map((e) => dayNumber(e.time)));
  const yesterday = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() - 1) / DAY_MS;
  const shift = yesterday - newest;
  return Object.freeze(
    log.map((e) => {
      const d = new Date((dayNumber(e.time) + shift) * DAY_MS);
      const date = `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
      return Object.freeze({ ...e, time: `${date}${e.time.slice(10)}` });
    }),
  );
}

/** The seed as the app shows it: the Figma entries moved to the real clock once, when the module loads. */
export const AUDIT_SEED = shiftSeedDates(FIGMA_AUDIT_SEED, new Date());

const store = createStore<readonly AuditEntry[]>({
  domain: "audit", // แยก key ของ Audit Log ใน localStorage ตามกฎ autoparking:v1:<domain>
  seed: [], // seed จาก Figma ถูกรวมแยกใน AUDIT_SEED ไม่เขียนซ้ำลง store
  validate: isAuditLog, // ตรวจข้อมูล runtime ก่อนนำไปใช้ในหน้า Audit Logs
  // Demo รุ่นเก่าเคยลง log; ตัดเฉพาะแหล่งนี้ออกตามนโยบายใหม่ ไม่แตะ Audit ของผู้ดูแล
  migrate: (value) => Array.isArray(value) ? value.filter((entry) => entry?.page !== "Kiosk Demo") : value,
});

// Stored entries come first, then the Figma seed. Memoised per stored snapshot so
// useSyncExternalStore sees the same array until the stored entries change.
let lastStored: readonly AuditEntry[] | undefined;
let lastCombined: readonly AuditEntry[] = AUDIT_SEED;

function combined(): readonly AuditEntry[] {
  const stored = store.get();
  if (stored !== lastStored) {
    lastStored = stored;
    lastCombined = stored.length === 0 ? AUDIT_SEED : Object.freeze([...stored, ...AUDIT_SEED]);
  }
  return lastCombined;
}

export function getAuditLog(): readonly AuditEntry[] {
  return combined();
}

export function useAuditLog(): readonly AuditEntry[] {
  return useSyncExternalStore(store.subscribe, combined, () => AUDIT_SEED);
}

const pad = (n: number, width = 2) => String(n).padStart(width, "0");

function formatTime(d: Date): string {
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  );
}

function newId(): string {
  const [n] = crypto.getRandomValues(new Uint32Array(1));
  return `#AL-${pad(n % 100000, 5)}`;
}

/**
 * How many entries the app keeps in this browser. The audit log is the one store that grows without a limit (it gets
 * an entry for every admin action, payment and export), so the oldest are dropped past this. The Figma seed is not counted.
 */
export const AUDIT_MAX_STORED = 1_000;

/** Prepend an entry to the audit log (keeping the newest AUDIT_MAX_STORED). Call only from event handlers. */
export function audit(entry: Omit<AuditEntry, "id" | "time">, now: Date = new Date()): AuditEntry {
  const full: AuditEntry = Object.freeze({ ...entry, id: newId(), time: formatTime(now) });
  // อ่านจาก storage ล่าสุดก่อนเขียน เพื่อไม่ทับรายการที่อีกแท็บเพิ่งบันทึก
  store.set([full, ...store.getFresh()].slice(0, AUDIT_MAX_STORED));
  return full;
}
