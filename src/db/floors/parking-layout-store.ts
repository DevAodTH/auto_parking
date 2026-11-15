"use client";

import { useSyncExternalStore } from "react";

import { createStore } from "@/db/store";
import { getFloors, isBuildingList, type Building } from "./floors";
import { getStoredSlotTypes, subscribeSlotTypes } from "@/db/slot-types/slot-types-store";
import { SLOT_TYPES } from "@/db/slot-types/slot-types";
import { getParkingLotTypes, subscribeParkingLotTypes } from "@/db/parking-lot-types/parking-lot-types-store";
import { PARKING_LOT_TYPES } from "@/db/parking-lot-types/parking-lot-types";
import { projectLayout, slotTypeBuildingViolation } from "./layout-settings";
import { removeLegacyRoads } from "./layout-migrations";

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
  migrate: removeLegacyRoads,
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

export function useParkingLayout(): readonly Building[] {
  return useSyncExternalStore(subscribe, getParkingLayout, () => serverLayout);
}

export function resolveParkingLayout(source: readonly Building[]): readonly Building[] {
  return projectLayout(source, getStoredSlotTypes(), getParkingLotTypes());
}

/** The page records the actor and audit entry only after a valid save. */
export function saveParkingLayout(buildings: readonly Building[]): boolean {
  if (typeof window === "undefined") return false;
  // Keep draft/history objects separate from the saved snapshot.
  try {
    const current = resolveParkingLayout(buildings);
    if (!isParkingLayout(current)) return false;
    if (slotTypeBuildingViolation(current, getStoredSlotTypes(), getParkingLotTypes())) return false;
    return store.setPersisted(structuredClone(current));
  } catch {
    return false;
  }
}

/** Always clone the immutable source seed, never a previously saved browser snapshot. */
export function restoreDefaultParkingLayout(): boolean {
  return saveParkingLayout(getFloors());
}
