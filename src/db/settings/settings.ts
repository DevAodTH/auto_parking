import { useSyncExternalStore } from "react";

import data from "./settings.json";
import { createStore } from "../store";

/** Shared branch and parking-charge settings. */
export type Settings = {
  branchName: string;
  branchLogo: string | null;
  /** Fallback baht per started hour. Greater than 0, at most 2 decimals. */
  pricePerHour: number;
  /** Optional per-parking-lot-type hourly rates; missing entries use pricePerHour. */
  pricePerHourByParkingLotType: Readonly<Record<string, number>>;
  /** Total parking spaces configured for each slot type. */
  totalSlotsByType: Readonly<Record<string, number>>;
  /** Initial hours free per parking session. Zero preserves the existing rate behavior. */
  freeParkingHours: number;
  /** Minutes a car may take to leave after paying. */
  exitGraceMinutes: number;
  /** Charge again, from the last payment, when a car leaves after the grace period. */
  recalcOvertime: boolean;
};

type StoredSettings = {
  branchName: string;
  branchLogo?: string | null;
  pricePerHour: number;
  pricePerHourByParkingLotType?: Readonly<Record<string, number>>;
  totalSlotsByType?: Readonly<Record<string, number>>;
  freeParkingHours?: number;
  exitGraceMinutes: number;
  recalcOvertime: boolean;
};

const hasTwoDecimalsAtMost = (n: number) => Math.abs(Math.round(n * 100) - n * 100) < 1e-9;
const isHourlyRate = (value: unknown): value is number =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value > 0 &&
  hasTwoDecimalsAtMost(value);

function isRateMap(value: unknown): value is Readonly<Record<string, number>> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  return Object.entries(value).every(([id, rate]) => id !== "" && isHourlyRate(rate));
}

function isCountMap(value: unknown): value is Readonly<Record<string, number>> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  return Object.entries(value).every(
    ([id, count]) => id !== "" && typeof count === "number" &&
      Number.isSafeInteger(count) && count >= 0,
  );
}

export function isSettings(value: unknown): value is StoredSettings {
  if (typeof value !== "object" || value === null) return false;
  const settings = value as Record<string, unknown>;
  const branchLogo = settings.branchLogo;
  const freeParkingHours = settings.freeParkingHours;
  const exitGraceMinutes = settings.exitGraceMinutes;

  if (typeof settings.branchName !== "string" || settings.branchName === "") return false;
  if (
    branchLogo !== undefined &&
    branchLogo !== null &&
    (typeof branchLogo !== "string" ||
      !/^data:image\/(?:png|svg\+xml);base64,/.test(branchLogo))
  ) {
    return false;
  }
  if (!isHourlyRate(settings.pricePerHour)) return false;
  if (
    settings.pricePerHourByParkingLotType !== undefined &&
    !isRateMap(settings.pricePerHourByParkingLotType)
  ) {
    return false;
  }
  if (settings.totalSlotsByType !== undefined && !isCountMap(settings.totalSlotsByType)) {
    return false;
  }
  if (
    freeParkingHours !== undefined &&
    (typeof freeParkingHours !== "number" ||
      !Number.isSafeInteger(freeParkingHours) ||
      freeParkingHours < 0)
  ) {
    return false;
  }
  return (
    typeof exitGraceMinutes === "number" &&
    Number.isInteger(exitGraceMinutes) &&
    exitGraceMinutes > 0 &&
    typeof settings.recalcOvertime === "boolean"
  );
}

/** Checks the JSON seed and throws, naming the file, when it is invalid. */
export function loadSettings(input: unknown): Settings {
  if (!isSettings(input)) throw new Error("settings.json is invalid");
  return normalizeSettings(input);
}

function normalizeSettings(input: StoredSettings): Settings {
  return Object.freeze({
    branchName: input.branchName,
    branchLogo: input.branchLogo ?? null,
    pricePerHour: input.pricePerHour,
    pricePerHourByParkingLotType: Object.freeze({
      ...input.pricePerHourByParkingLotType,
    }),
    totalSlotsByType: Object.freeze({ ...input.totalSlotsByType }),
    freeParkingHours: input.freeParkingHours ?? 0,
    exitGraceMinutes: input.exitGraceMinutes,
    recalcOvertime: input.recalcOvertime,
  });
}

const SEED: Settings = loadSettings(data);

const store = createStore<StoredSettings>({
  domain: "settings",
  seed: SEED,
  validate: isSettings,
});

// Server-safe seed read. Client components should call useSettings() instead.
export function getSettings(): Settings {
  return { ...SEED };
}
/** Event-handler read of current browser settings. */
export function getStoredSettings(): Settings { return normalizeSettings(store.get()); }

/** Migrate the old implicit "total = current usage" once, so deleting slots never shrinks the limit. */
export function initializeSlotCapacities(usage: Readonly<Record<string, number>>): void {
  const settings = normalizeSettings(store.get());
  const totals = { ...settings.totalSlotsByType };
  let changed = false;
  for (const [type, count] of Object.entries(usage)) {
    if (totals[type] === undefined) { totals[type] = count; changed = true; }
  }
  if (changed) setSettings({ ...settings, totalSlotsByType: totals });
}

export function useSettings(): Settings {
  const stored = useSyncExternalStore(
    store.subscribe,
    store.get,
    store.getServerSnapshot,
  );
  return normalizeSettings(stored);
}

export function setSettings(next: Settings): void {
  if (!isSettings(next)) throw new Error("Settings data is invalid");
  store.set(next);
}

export function deleteParkingLotTypeRate(id: string): void {
  const settings = normalizeSettings(store.get());
  if (settings.pricePerHourByParkingLotType[id] === undefined) return;

  const rates = { ...settings.pricePerHourByParkingLotType };
  delete rates[id];
  setSettings({ ...settings, pricePerHourByParkingLotType: rates });
}

export function deleteSlotTypeCapacity(id: string): void {
  const settings = normalizeSettings(store.get());
  if (settings.totalSlotsByType[id] === undefined) return;

  const totals = { ...settings.totalSlotsByType };
  delete totals[id];
  setSettings({ ...settings, totalSlotsByType: totals });
}

export function getPricePerHourForParkingLotType(
  settings: Settings,
  parkingLotTypeId: string | null,
): number {
  return (
    (parkingLotTypeId
      ? settings.pricePerHourByParkingLotType[parkingLotTypeId]
      : undefined) ??
    settings.pricePerHour
  );
}

/** @deprecated Use getPricePerHourForParkingLotType with a parking-lot type ID. */
export function getPricePerHourForSlotType(
  settings: Settings,
  slotTypeId: string | null,
): number {
  void slotTypeId;
  return settings.pricePerHour;
}

export function calculateParkingCharge(
  durationMinutes: number,
  pricePerHour: number,
  freeParkingHours: number,
): { billableMinutes: number; billedHours: number; amount: number } {
  const safeDuration = Number.isFinite(durationMinutes)
    ? Math.max(0, Math.floor(durationMinutes))
    : 0;
  const billableMinutes = Math.max(0, safeDuration - freeParkingHours * 60);
  const billedHours = Math.ceil(billableMinutes / 60);
  return {
    billableMinutes,
    billedHours,
    amount: billedHours * pricePerHour,
  };
}
