"use client";

import { useSyncExternalStore } from "react";

import { createStore } from "@/db/store";
import { deleteSlotTypeCapacity } from "@/db/settings/settings";
import { isSlotTypeList, SLOT_TYPES, type SlotType } from "./slot-types";

const store = createStore<readonly SlotType[]>({
  domain: "slot-types",
  seed: SLOT_TYPES,
  validate: isSlotTypeList,
});

// อ่านรายการปัจจุบันโดยตรง ใช้เมื่อต้องตรวจหรือจัดการข้อมูลจาก store อื่น
export function getStoredSlotTypes(): readonly SlotType[] {
  return store.get();
}

// Hook สำหรับหน้า Settings และ Parking Layout ที่ต้องติดตามรายการประเภท
export function useSlotTypes(): readonly SlotType[] {
  return useSyncExternalStore(store.subscribe, store.get, store.getServerSnapshot);
}

// เพิ่มประเภทใหม่ด้วย ID สุ่ม เพื่อไม่ชนกับ seed หรือประเภทที่ผู้ใช้เพิ่มไว้แล้ว
export function addSlotType(
  input: Omit<SlotType, "id">,
): SlotType {
  const slotType: SlotType = Object.freeze({
    ...input,
    id: `custom-${crypto.randomUUID()}`,
  });
  const next = [...store.get(), slotType];
  if (!isSlotTypeList(next)) throw new Error("Cannot add an invalid slot type");
  store.set(next);
  return slotType;
}

// แก้ไขข้อมูลประเภทโดยคง ID เดิมไว้ให้ช่องจอดในผังอ้างอิงต่อได้
export function updateSlotType(
  id: string,
  changes: Omit<SlotType, "id">,
): SlotType {
  const types = store.get();
  const index = types.findIndex((slotType) => slotType.id === id);
  if (index < 0) throw new Error(`Slot type ${id} does not exist`);

  const updated = Object.freeze({ ...types[index], ...changes });
  const next = types.map((slotType, currentIndex) =>
    currentIndex === index ? updated : slotType,
  );
  if (!isSlotTypeList(next)) throw new Error("Cannot save an invalid slot type");
  store.set(next);
  return updated;
}

// เมื่อลบประเภท ให้ล้างจำนวนช่องที่ตั้งไว้ด้วย แต่ไม่แก้ช่องในผังที่อ้าง ID นี้
export function deleteSlotType(id: string): void {
  const types = store.get();
  const slotType = types.find((item) => item.id === id);
  if (!slotType) throw new Error(`Slot type ${id} does not exist`);
  store.set(types.filter((item) => item.id !== id));
  deleteSlotTypeCapacity(id);
}
