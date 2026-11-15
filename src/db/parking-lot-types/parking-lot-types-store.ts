"use client";

import { useSyncExternalStore } from "react";

import { createStore } from "@/db/store";
import { deleteParkingLotTypeRate } from "@/db/settings/settings";
import {
  deleteSlotType,
  getStoredSlotTypes,
} from "@/db/slot-types/slot-types-store";
import {
  isParkingLotTypeList,
  PARKING_LOT_TYPES,
  type ParkingLotType,
} from "./parking-lot-types";

const store = createStore<readonly ParkingLotType[]>({
  domain: "parking-lot-types",
  seed: PARKING_LOT_TYPES,
  validate: isParkingLotTypeList,
});

// อ่านข้อมูลอาคารปัจจุบันโดยตรง ใช้ในโค้ดฝั่ง client ที่ไม่ต้อง subscribe
export function getParkingLotTypes(): readonly ParkingLotType[] {
  return store.get();
}

// Hook สำหรับหน้า Settings และส่วนอื่นที่ต้องอัปเดตเมื่อรายการอาคารเปลี่ยน
export function useParkingLotTypes(): readonly ParkingLotType[] {
  return useSyncExternalStore(store.subscribe, store.get, store.getServerSnapshot);
}

// เพิ่มอาคารใหม่หลังตรวจชื่อว่างและชื่อซ้ำ แล้วคืนรายการที่สร้างให้ผู้เรียก
export function addParkingLotType(name: string): ParkingLotType {
  const trimmedName = name.trim();
  if (!trimmedName) throw new Error("Parking lot type name is required");

  const types = store.get();
  if (types.some((type) => type.name.toLocaleLowerCase() === trimmedName.toLocaleLowerCase())) {
    throw new Error(`Parking lot type ${trimmedName} already exists`);
  }

  const created = Object.freeze({
    id: `lot-${crypto.randomUUID()}`,
    name: trimmedName,
  });
  const next = [...types, created];
  if (!isParkingLotTypeList(next)) throw new Error("Cannot add an invalid parking lot type");
  store.set(next);
  return created;
}

// เปลี่ยนชื่ออาคารโดยคง ID เดิม เพื่อให้ประเภทช่องจอดและราคาเดิมยังอ้างอิงได้
export function updateParkingLotType(id: string, name: string): ParkingLotType {
  const trimmedName = name.trim();
  if (!trimmedName) throw new Error("Parking lot type name is required");

  const types = store.get();
  const index = types.findIndex((type) => type.id === id);
  if (index < 0) throw new Error(`Parking lot type ${id} does not exist`);
  if (
    types.some(
      (type) =>
        type.id !== id &&
        type.name.toLocaleLowerCase() === trimmedName.toLocaleLowerCase(),
    )
  ) {
    throw new Error(`Parking lot type ${trimmedName} already exists`);
  }

  const updated = Object.freeze({ ...types[index], name: trimmedName });
  const next = types.map((type, currentIndex) =>
    currentIndex === index ? updated : type,
  );
  if (!isParkingLotTypeList(next)) throw new Error("Cannot save an invalid parking lot type");
  store.set(next);
  return updated;
}

// ลบประเภทช่องจอดและราคาที่ผูกกับอาคาร ก่อนนำอาคารออกจาก store
export function deleteParkingLotType(id: string): void {
  const types = store.get();
  const index = types.findIndex((type) => type.id === id);
  if (index < 0) {
    throw new Error(`Parking lot type ${id} does not exist`);
  }
  getStoredSlotTypes()
    .filter(
      (type) =>
        type.parkingLotTypeId === id ||
        (type.parkingLotTypeId === undefined && index === 0),
    )
    .forEach((type) => deleteSlotType(type.id));
  store.set(types.filter((type) => type.id !== id));
  deleteParkingLotTypeRate(id);
}
