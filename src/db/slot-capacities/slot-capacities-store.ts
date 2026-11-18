"use client";

/**
 * Store จำนวนช่องสูงสุดที่ผู้ดูแลกำหนดแยกตามประเภทช่องจอด
 * key ของโดเมนมาจาก SLOT_CAPACITIES_DOMAIN (autoparking:v1:slot-capacities)
 * เมื่อเปิดครั้งแรกจะใช้ seed; ถ้าพบข้อมูลรุ่นเก่าที่เคยอยู่ใน Settings จะย้ายผ่าน
 * legacyField โดย createStore() ใน src/db/store.ts แล้วตรวจด้วย isSlotCapacities
 */
import { useSyncExternalStore } from "react";
import { createStore } from "@/db/store";
import { getSlotCapacitySeed, isSlotCapacities, LEGACY_SLOT_CAPACITIES, SLOT_CAPACITIES_DOMAIN, type SlotCapacities } from "./slot-capacities";

const store = createStore<SlotCapacities>({
  domain: SLOT_CAPACITIES_DOMAIN,
  seed: getSlotCapacitySeed(),
  validate: isSlotCapacities,
  legacyField: LEGACY_SLOT_CAPACITIES,
});

export function getSlotCapacities(): SlotCapacities { return store.getFresh(); }
export function useSlotCapacities(): SlotCapacities {
  return useSyncExternalStore(store.subscribe, store.get, store.getServerSnapshot);
}
/** Return durability so Settings can retain a legacy backup while migration writes are blocked. */
export function setSlotCapacities(next: SlotCapacities): boolean {
  if (!isSlotCapacities(next)) throw new Error("Slot capacities data is invalid");
  const current = store.getFresh();
  const keys = Object.keys(next);
  const unchanged = keys.length === Object.keys(current).length && keys.every((id) => next[id] === current[id]);
  const value = unchanged ? current : Object.freeze({ ...next });
  if (store.setPersisted(value)) return true;
  if (!unchanged) store.set(value); // Preserve the existing in-memory fallback for blocked storage.
  return false;
}
