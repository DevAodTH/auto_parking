"use client";

/**
 * Store ของประเภทลานจอด/อาคารที่ Settings จัดการ
 * เริ่มจาก PARKING_LOT_TYPES seed; รายการ runtime เก็บใน key
 * autoparking:v1:parking-lot-types ผ่าน createStore() ใน src/db/store.ts
 * Settings, ผัง และการคิดค่าจอดอ้างอิง ID ที่คงที่ ไม่อ่าน localStorage โดยตรง
 */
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
  domain: "parking-lot-types", // key แยกข้อมูลอาคารออกจาก domain อื่นใน store
  seed: PARKING_LOT_TYPES, // ใช้ JSON เป็นค่าเริ่มต้นเมื่อยังไม่เคยบันทึก
  validate: isParkingLotTypeList, // ตรวจข้อมูลทุกครั้งก่อนนำค่าจาก store มาใช้
});

// อ่านข้อมูลอาคารปัจจุบันโดยตรง ใช้ในโค้ดฝั่ง client ที่ไม่ต้อง subscribe
export function getParkingLotTypes(): readonly ParkingLotType[] {
  // คืนค่าปัจจุบันโดยไม่ subscribe; ใช้ใน operation ที่ต้องอ่านค่าครั้งเดียว
  return store.getFresh();
}

// Hook สำหรับหน้า Settings และส่วนอื่นที่ต้องอัปเดตเมื่อรายการอาคารเปลี่ยน
export function useParkingLotTypes(): readonly ParkingLotType[] {
  // React จะ render ใหม่เมื่อ store แจ้งว่ารายการอาคารเปลี่ยน
  return useSyncExternalStore(store.subscribe, store.get, store.getServerSnapshot);
}
export const subscribeParkingLotTypes = store.subscribe;

// เพิ่มอาคารใหม่หลังตรวจชื่อว่างและชื่อซ้ำ แล้วคืนรายการที่สร้างให้ผู้เรียก
export function addParkingLotType(name: string): ParkingLotType {
  // ตัดช่องว่างหัวท้ายก่อนตรวจและบันทึกชื่อ
  const trimmedName = name.trim();
  // ป้องกันชื่อว่างแม้มี caller ที่ไม่ได้ผ่าน validation ของหน้า
  if (!trimmedName) throw new Error("Parking lot type name is required");

  // อ่านรายการล่าสุดจาก store ก่อนตรวจความซ้ำ
  const types = store.get();
  // เปรียบเทียบแบบไม่สนตัวพิมพ์เพื่อห้ามชื่ออาคารซ้ำกัน
  if (types.some((type) => type.name.toLocaleLowerCase() === trimmedName.toLocaleLowerCase())) {
    throw new Error(`Parking lot type ${trimmedName} already exists`);
  }

  // สร้าง ID แบบสุ่มเพื่อให้ไม่ชนกับ ID ของ seed และรายการอื่น
  const created = Object.freeze({
    id: `lot-${crypto.randomUUID()}`,
    name: trimmedName,
  });
  // สร้าง array ใหม่โดยคงรายการเดิมทั้งหมดและต่อท้ายอาคารที่เพิ่งเพิ่ม
  const next = [...types, created];
  // ตรวจผลลัพธ์ทั้งชุดก่อนบันทึก เพื่อไม่ให้ store มีข้อมูลผิด schema
  if (!isParkingLotTypeList(next)) throw new Error("Cannot add an invalid parking lot type");
  // บันทึกผ่าน createStore เพื่อให้จัดการ persistence และแจ้ง subscriber
  store.set(next);
  // คืนรายการใหม่ให้หน้าเลือกอาคารนั้นต่อได้ทันที
  return created;
}

// เปลี่ยนชื่ออาคารโดยคง ID เดิม เพื่อให้ประเภทช่องจอดและราคาเดิมยังอ้างอิงได้
export function updateParkingLotType(id: string, name: string): ParkingLotType {
  // ใช้ชื่อที่ตัดช่องว่างแล้วทั้งใน validation และการบันทึก
  const trimmedName = name.trim();
  // ชื่ออาคารว่างใช้เป็นค่าที่บันทึกไม่ได้
  if (!trimmedName) throw new Error("Parking lot type name is required");

  // อ่าน array ปัจจุบันเพื่อหาอาคารเป้าหมาย
  const types = store.get();
  // เก็บ index ไว้เพื่อแทนรายการเดิม โดยคงลำดับของรายการไว้
  const index = types.findIndex((type) => type.id === id);
  // แจ้ง error หาก caller ส่ง ID ที่ไม่มีอยู่
  if (index < 0) throw new Error(`Parking lot type ${id} does not exist`);
  // อนุญาตชื่อเดิมของรายการนี้ แต่ห้ามซ้ำกับอาคารอื่น
  if (
    types.some(
      (type) =>
        type.id !== id &&
        type.name.toLocaleLowerCase() === trimmedName.toLocaleLowerCase(),
    )
  ) {
    throw new Error(`Parking lot type ${trimmedName} already exists`);
  }

  // สร้าง object ใหม่ คง ID เดิมเพื่อให้ราคาและประเภทช่องจอดอ้างอิงต่อได้
  const updated = Object.freeze({ ...types[index], name: trimmedName });
  // แทนเฉพาะตำแหน่งที่ตรงกับ ID โดยไม่แก้ array เดิม
  const next = types.map((type, currentIndex) =>
    currentIndex === index ? updated : type,
  );
  // ตรวจข้อมูลใหม่ทั้งชุดก่อนเขียนลง store
  if (!isParkingLotTypeList(next)) throw new Error("Cannot save an invalid parking lot type");
  // บันทึกการเปลี่ยนชื่อและแจ้ง subscriber
  store.set(next);
  // คืนอาคารที่แก้แล้วให้ caller ใช้งานต่อได้
  return updated;
}

// ลบประเภทช่องจอดและราคาที่ผูกกับอาคาร ก่อนนำอาคารออกจาก store
export function deleteParkingLotType(id: string): void {
  // อ่านรายการปัจจุบันและหาตำแหน่งของอาคารที่จะลบ
  const types = store.get();
  const index = types.findIndex((type) => type.id === id);
  // ถ้าไม่มี ID นี้ให้หยุดและรายงาน error แทนการทำเหมือนลบสำเร็จ
  if (index < 0) {
    throw new Error(`Parking lot type ${id} does not exist`);
  }
  // ลบประเภทที่ผูกกับอาคารนี้; ประเภทเก่าที่ไม่มี building ID ถือว่าอยู่กับอาคารแรก
  // deleteSlotType ยังล้างจำนวนช่องที่ตั้งไว้ของแต่ละประเภทให้ด้วย
  getStoredSlotTypes()
    .filter(
      (type) =>
        type.parkingLotTypeId === id ||
        (type.parkingLotTypeId === undefined && index === 0),
    )
    .forEach((type) => deleteSlotType(type.id));
  // คัดอาคารเป้าหมายออกจากรายการ หลังลบข้อมูลลูกที่อ้างถึงแล้ว
  store.set(types.filter((type) => type.id !== id));
  // ลบอัตราค่าจอดเฉพาะอาคาร เพื่อไม่ทิ้ง key ที่ไม่มีอาคารรองรับ
  deleteParkingLotTypeRate(id);
}
