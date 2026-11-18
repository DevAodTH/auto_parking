"use client";

/**
 * Browser store ของผังที่ผู้ดูแลกดบันทึกจาก Parking Layout
 * Settings/Kiosk/Customer อ่าน snapshot ผ่าน useParkingLayout(); ห้ามใช้ getFloors() ใน UI
 * Seed มาจาก floors.json และยังใช้ตรวจโครงสร้าง ส่วนการแก้ไขเก็บใน store domain "floors"
 */
import { useSyncExternalStore } from "react";

import { createStore } from "@/db/store";
import { getFloors, isBuildingList, type Building } from "./floors";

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
      ),
    ),
  );
}

const store = createStore<readonly Building[]>({
  domain: "floors",
  seed: getFloors(),
  validate: isParkingLayout,
});

/** Read from an event handler, effect, or external-store subscription only. */
export function getParkingLayout(): readonly Building[] {
  return store.get();
}

export function useParkingLayout(): readonly Building[] {
  return useSyncExternalStore(store.subscribe, store.get, store.getServerSnapshot);
}

/** The page records the actor and audit entry only after a valid save. */
export function saveParkingLayout(buildings: readonly Building[]): boolean {
  // Save ต้องเกิดใน browser event; validate ก่อน persist เพื่อไม่ให้ draft ที่ผิดรูปแบบกลายเป็นผังจริง
  if (typeof window === "undefined" || !isParkingLayout(buildings)) return false;
  // Keep draft/history objects separate from the saved snapshot.
  store.set(structuredClone(buildings));
  return true;
}
