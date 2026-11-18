"use client";

/**
 * Browser store ของผังที่ผู้ดูแลกดบันทึกจาก Parking Layout
 * Settings/Kiosk/Customer อ่าน snapshot ผ่าน useParkingLayout(); ห้ามใช้ getFloors() ใน UI
 * Seed มาจาก floors.json และยังใช้ตรวจโครงสร้าง ส่วนการแก้ไขเก็บใน store domain "floors"
 * key autoparking:v1:floors มีผังที่บันทึกไว้เท่านั้น; รถจอดอยู่หรือช่องว่างถูกคำนวณ
 * จาก sessions แยกต่างหาก จึงไม่ถูกเก็บเป็นสถานะถาวรภายในผังโดยการแก้ไข layout
 * createStore() จัดการ localStorage และ fallback; UI อ่านผ่าน hook/getter ของไฟล์นี้
 */
import { useSyncExternalStore } from "react";

import { createStore } from "@/db/store";
import { getFloors, isBuildingList, type Building } from "./floors";
import { getStoredSlotTypes, subscribeSlotTypes } from "@/db/slot-types/slot-types-store";
import { SLOT_TYPES } from "@/db/slot-types/slot-types";
import { getParkingLotTypes, subscribeParkingLotTypes } from "@/db/parking-lot-types/parking-lot-types-store";
import { PARKING_LOT_TYPES } from "@/db/parking-lot-types/parking-lot-types";
import { capacityViolation, projectLayout, slotTypeBuildingViolation, SLOT_TYPE_BUILDING_ERROR } from "./layout-settings";
import { removeLegacyRoads } from "./layout-migrations";
import { layoutGeometryError } from "./layout-collision";
import { layoutsEqual } from "./layout-merge";
import { getStoredSettings } from "@/db/settings/settings";
import { getSessions } from "@/db/sessions/sessions";
import { getFreshStoredSessions, getStoredSessions, subscribeSessions } from "@/db/sessions/sessions-store";
import { applyOccupancy, parkedSlotKeys } from "./occupancy";
import { clearDemoOccupancy } from "./demo-occupancy";

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;
const text = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

/**
 * The seed validator recognises only the original slot-type IDs. Normalise a
 * validation copy so layouts can also contain types added through Settings.
 * The stored data keeps the real type ID; no seed or shared getter is changed.
 */
export function isParkingLayout(value: unknown): value is readonly Building[] {
  if (!Array.isArray(value) || value.length === 0) return false;

  // validator seed ตรวจได้เฉพาะ slot type เดิม; สำเนานี้ใช้ตรวจ shape โดยคงข้อมูลจริงไม่เปลี่ยน
  const validationCopy: unknown = value.map((building: unknown) => {
    if (!record(building) || !Array.isArray(building.floors)) return building;
    return {
      ...building,
      floors: building.floors.map((floor: unknown) => {
        if (!record(floor) || !Array.isArray(floor.slots)) return floor;
        return {
          ...floor,
          slots: floor.slots.map((slot: unknown) =>
            record(slot) && text(slot.type) ? { ...slot, type: "car" } : slot,
          ),
        };
      }),
    };
  });

  if (!isBuildingList(validationCopy)) return false;
  const validated: readonly Building[] = validationCopy;
  return validated.every((building) =>
    text(building.id) &&
    text(building.name) &&
    building.floors.length > 0 &&
    building.floors.every((floor) =>
      text(floor.id) &&
      text(floor.name) &&
      floor.width > 0 &&
      floor.length > 0 &&
      floor.slots.every((slot) =>
        text(slot.id) &&
        slot.width > 0 &&
        slot.length > 0 &&
        slot.x + slot.width <= floor.width + 0.000001 &&
        slot.y + slot.length <= floor.length + 0.000001,
      ) &&
      floor.objects.every((object) =>
        text(object.id) && object.width > 0 && object.length > 0 &&
        object.x + object.width <= floor.width + 0.000001 &&
        object.y + object.length <= floor.length + 0.000001,
      ),
    ),
  );
}

const store = createStore<readonly Building[]>({
  domain: "floors",
  seed: getFloors(),
  validate: isParkingLayout,
  // ผังที่เก็บโดยรุ่นเก่ามี demoClaimId และช่อง occupied ที่ Demo จอง: ล้างทิ้ง เพราะตอนนี้ช่องไม่ว่างมาจากรถ
  migrate: (value) => clearDemoOccupancy(removeLegacyRoads(value)),
});

/** Read from an event handler, effect, or external-store subscription only. */
const serverLayout = projectLayout(getFloors(), SLOT_TYPES, PARKING_LOT_TYPES);
let lastSource: readonly Building[] | undefined;
let lastTypes: ReturnType<typeof getStoredSlotTypes> | undefined;
let lastLots: ReturnType<typeof getParkingLotTypes> | undefined;
let lastLayout = serverLayout;
export function getParkingLayout(): readonly Building[] {
  const source = store.get(), types = getStoredSlotTypes(), lots = getParkingLotTypes();
  if (source !== lastSource || types !== lastTypes || lots !== lastLots) {
    lastSource = source; lastTypes = types; lastLots = lots;
    lastLayout = projectLayout(source, types, lots);
  }
  return lastLayout;
}
const subscribe = (listener: () => void) => {
  const unsubscribe = [store.subscribe(listener), subscribeSlotTypes(listener), subscribeParkingLotTypes(listener)];
  return () => unsubscribe.forEach((stop) => stop());
};

/** The layout as the admin saved it: no slot is shown occupied because of a parked car. Editors build on this. */
export function useStoredParkingLayout(): readonly Building[] {
  return useSyncExternalStore(subscribe, getParkingLayout, () => serverLayout);
}

// The saved layout with the parked cars shown as occupied slots. Cached per (layout, sessions) pair so the snapshot is stable.
const serverLive = applyOccupancy(serverLayout, getSessions());
let lastLiveLayout: readonly Building[] | undefined;
let lastLiveSessions: ReturnType<typeof getStoredSessions> | undefined;
let lastLive = serverLive;
/** For display only: never save the result back. Read it from a handler, an effect or a subscription. */
export function getLiveParkingLayout(): readonly Building[] {
  const layout = getParkingLayout(), sessions = getStoredSessions();
  if (layout !== lastLiveLayout || sessions !== lastLiveSessions) {
    lastLiveLayout = layout; lastLiveSessions = sessions;
    lastLive = applyOccupancy(layout, sessions);
  }
  return lastLive;
}
const subscribeLive = (listener: () => void) => {
  const stops = [subscribe(listener), subscribeSessions(listener)];
  return () => stops.forEach((stop) => stop());
};

/** The layout for every page that shows occupancy: it follows the cars in real time, in every tab. */
export function useParkingLayout(): readonly Building[] {
  return useSyncExternalStore(subscribeLive, getLiveParkingLayout, () => serverLive);
}

export function resolveParkingLayout(source: readonly Building[]): readonly Building[] {
  return projectLayout(source, getStoredSlotTypes(), getParkingLotTypes());
}

/** Event-handler read; catches writes whose storage event has not reached this tab yet. */
export function getLatestParkingLayout(): readonly Building[] {
  store.getFresh();
  return getParkingLayout();
}

/**
 * A slot that holds a parked car must stay where it is until the car leaves: the car's session names the
 * floor and the slot number, so deleting, renaming or moving the slot would leave the car in a slot that no
 * longer exists. Looking only at the cars means seed cars and Demo cars are guarded alike.
 */
function parkedSlotError(before: readonly Building[], after: readonly Building[]): string | null {
  const parked = parkedSlotKeys(before, getFreshStoredSessions());
  if (parked.size === 0) return null;
  const kept = new Set(after.flatMap((building) => building.floors.flatMap((floor) => floor.slots.map((slot) => `${building.id}/${floor.id}/${slot.id}`))));
  for (const building of before) for (const floor of building.floors) for (const slot of floor.slots) {
    const key = `${building.id}/${floor.id}/${slot.id}`;
    if (parked.has(key) && !kept.has(key)) return `ช่อง ${slot.id} (ชั้น ${floor.name}) มีรถจอดอยู่ ลบ ย้าย หรือเปลี่ยนเลขช่องไม่ได้จนกว่ารถจะออก`;
  }
  return null;
}

export const PARKING_SAVE_ERROR = "ไม่สามารถบันทึกผังลง Browser Storage ได้ กรุณาตรวจสอบพื้นที่หรือสิทธิ์การจัดเก็บข้อมูล";
export function parkingLayoutChangeError(before: readonly Building[], after: readonly Building[], restoredDefaults?: readonly Building[]): string | null {
  if (!isParkingLayout(after)) return "ข้อมูลผังไม่ถูกต้อง กรุณาตรวจสอบขนาด พื้นที่ และเลขช่องจอด";
  for (const building of after) for (const floor of building.floors) {
    if (new Set(floor.slots.map((slot) => slot.id.toUpperCase())).size !== floor.slots.length) return `เลขช่องจอดซ้ำในชั้น ${floor.name}`;
  }
  const parkedError = parkedSlotError(before, after);
  if (parkedError) return parkedError;
  if (slotTypeBuildingViolation(after, getStoredSlotTypes(), getParkingLotTypes())) return SLOT_TYPE_BUILDING_ERROR;
  const limit = capacityViolation(before, after, getStoredSettings().totalSlotsByType, restoredDefaults);
  if (limit) return `จำนวนช่องจอดประเภทนี้ถึงขีดจำกัดแล้ว (${limit.building}: ${limit.requested} / ${limit.limit} ช่อง)`;
  return layoutGeometryError(before, after);
}

/** Check the expected snapshot immediately before writing. localStorage still has no atomic CAS. */
export function persistParkingLayout(buildings: readonly Building[], expected: readonly Building[], restoredDefaults?: readonly Building[]):
  { ok: true; layout: readonly Building[] } | { ok: false; error: string } {
  if (typeof window === "undefined") return { ok: false, error: PARKING_SAVE_ERROR };
  try {
    const current = resolveParkingLayout(buildings);
    const error = parkingLayoutChangeError(expected, current, restoredDefaults);
    if (error) return { ok: false, error };
    if (!layoutsEqual(expected, getLatestParkingLayout())) return { ok: false, error: "ผังถูกเปลี่ยนจากอีกแท็บระหว่างบันทึก Draft ยังอยู่ กรุณากดบันทึกใหม่เพื่อตรวจและรวมข้อมูลอีกครั้ง" };
    if (!store.setPersisted(structuredClone(current))) return { ok: false, error: PARKING_SAVE_ERROR };
    return { ok: true, layout: getParkingLayout() };
  } catch { return { ok: false, error: PARKING_SAVE_ERROR }; }
}

/** The page records the actor and audit entry only after a valid save. */
export function saveParkingLayout(buildings: readonly Building[]): boolean {
  return persistParkingLayout(buildings, getLatestParkingLayout()).ok;
}

/** Always clone the immutable source seed, never a previously saved browser snapshot. */
export function defaultParkingLayoutDraft(): { ok: true; layout: readonly Building[] } | { ok: false; error: string } {
  // Restore is explicitly destructive and is allowed to restore the seed's original slot count.
  // Configuration remains owned by Settings; the same projection is used on the next read.
  if (typeof window === "undefined") return { ok: false, error: PARKING_SAVE_ERROR };
  const seed = resolveParkingLayout(getFloors());
  if (!isParkingLayout(seed)) return { ok: false, error: "คืนค่าผังไม่ได้: ขนาดจาก System Settings ไม่พอดีกับผังเริ่มต้น" };
  if (slotTypeBuildingViolation(seed, getStoredSlotTypes(), getParkingLotTypes())) return { ok: false, error: SLOT_TYPE_BUILDING_ERROR };
  const geometryError = layoutGeometryError(getFloors(), seed);
  if (geometryError) return { ok: false, error: `คืนค่าผังไม่ได้: ${geometryError} กรุณาตรวจสอบขนาดใน System Settings` };
  return { ok: true, layout: structuredClone(seed) };
}
export function persistDefaultParkingLayout(): { ok: true } | { ok: false; error: string } {
  const prepared = defaultParkingLayoutDraft();
  if (!prepared.ok) return prepared;
  return store.setPersisted(prepared.layout) ? { ok: true } : { ok: false, error: PARKING_SAVE_ERROR };
}
export function restoreDefaultParkingLayout(): boolean {
  return persistDefaultParkingLayout().ok;
}
