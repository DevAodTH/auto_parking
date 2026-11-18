"use client";

/**
 * Store สำหรับประเภทช่องจอดที่ผู้ดูแลตั้งค่าเพิ่ม/แก้ไข/ลบ
 * ข้อมูลเริ่มจาก SLOT_TYPES seed และค่าที่แก้เก็บใน key autoparking:v1:slot-types
 * ทุกการบันทึกผ่าน createStore() เพื่อ validate และ sync component/แท็บอื่น;
 * Parking Layout อ้างอิง type ID จากรายการนี้ จึงคง ID เมื่อเปลี่ยนชื่อหรือรายละเอียด
 */
import { useSyncExternalStore } from "react";

import { createStore } from "@/db/store";
import { deleteSlotTypeCapacity } from "@/db/settings/settings";
import { getLatestParkingLayout } from "@/db/floors/parking-layout-store";
import { positionOnFloor } from "@/db/floors/layout-geometry";
import { projectLayout, slotTypeBuildingViolation, SLOT_TYPE_BUILDING_ERROR } from "@/db/floors/layout-settings";
import { layoutGeometryError } from "@/db/floors/layout-collision";
import { getParkingLotTypes } from "@/db/parking-lot-types/parking-lot-types-store";
import { isSlotTypeList, SLOT_TYPES, type SlotType } from "./slot-types";

const store = createStore<readonly SlotType[]>({
  domain: "slot-types", // key แยกประเภทช่องจอดจากข้อมูล Settings domain อื่น
  seed: SLOT_TYPES, // ใช้ JSON seed เมื่อยังไม่มีรายการที่ผู้ดูแลบันทึก
  validate: isSlotTypeList, // ตรวจ schema ก่อนยอมรับข้อมูลจาก store
});

// อ่านรายการปัจจุบันโดยตรง ใช้เมื่อต้องตรวจหรือจัดการข้อมูลจาก store อื่น
export function getStoredSlotTypes(): readonly SlotType[] {
  // อ่านค่าล่าสุดโดยไม่ subscribe ใช้ใน operation ที่ต้องอ่านเพียงครั้งเดียว
  return store.getFresh();
}

// Hook สำหรับหน้า Settings และ Parking Layout ที่ต้องติดตามรายการประเภท
export function useSlotTypes(): readonly SlotType[] {
  // subscribe ให้ component render ใหม่เมื่อมีการเพิ่ม แก้ไข หรือลบประเภท
  return useSyncExternalStore(store.subscribe, store.get, store.getServerSnapshot);
}
export const subscribeSlotTypes = store.subscribe;

/** คลังไอคอนเปลี่ยนชื่อ/สี: ประเภทที่อ้างไอคอนเดียวกันต้องเปลี่ยนตาม โดยคง ID/ขนาด/จำนวนช่อง */
export function syncSlotIconMetadata(iconId: string, name: string, color: string): void {
  const types = store.getFresh();
  if (!types.some((type) => type.icon === iconId)) return;
  store.set(types.map((type) => type.icon === iconId ? { ...type, name, color } : type));
}

// เพิ่มประเภทใหม่ด้วย ID สุ่ม เพื่อไม่ชนกับ seed หรือประเภทที่ผู้ใช้เพิ่มไว้แล้ว
export function addSlotType(
  input: Omit<SlotType, "id">,
): SlotType {
  // สร้าง object ใหม่จากข้อมูลฟอร์ม พร้อม ID ที่ไม่พึ่งลำดับรายการ
  const slotType: SlotType = Object.freeze({
    ...input,
    id: `custom-${crypto.randomUUID()}`,
  });
  // ต่อท้ายรายการเดิมโดยไม่แก้ array เดิมใน store
  const next = [...store.get(), slotType];
  // ตรวจผลลัพธ์ทั้งชุดก่อนบันทึก เพื่อป้องกันข้อมูลผิดรูปแบบ
  if (!isSlotTypeList(next)) throw new Error("Cannot add an invalid slot type");
  // บันทึกผ่าน store กลางเพื่อให้ persistence และ subscriber ทำงานตามรูปแบบเดียวกัน
  store.set(next);
  // คืนรายการใหม่เพื่อให้หน้าเรียกใช้ ID ที่สร้างได้
  return slotType;
}

// แก้ไขข้อมูลประเภทโดยคง ID เดิมไว้ให้ช่องจอดในผังอ้างอิงต่อได้
export function updateSlotType(
  id: string,
  changes: Omit<SlotType, "id">,
): SlotType {
  // อ่านรายการล่าสุดก่อนค้นหา slot type เป้าหมาย
  const types = store.get();
  // เก็บตำแหน่งไว้เพื่ออัปเดตเฉพาะรายการที่ ID ตรงกัน
  const index = types.findIndex((slotType) => slotType.id === id);
  // ถ้า ID ไม่มีอยู่ ให้แจ้ง error แทนการคืนผลลัพธ์เหมือนบันทึกสำเร็จ
  if (index < 0) throw new Error(`Slot type ${id} does not exist`);

  // ผสานค่าที่แก้กับรายการเดิม โดยคง ID เดิมไว้
  const updated = Object.freeze({ ...types[index], ...changes });
  for (const building of getLatestParkingLayout()) for (const floor of building.floors) for (const slot of floor.slots) {
    if (slot.type === id && !positionOnFloor(floor, { ...slot, width: updated.width, length: updated.length }, slot.x, slot.y, false)) {
      throw new Error(`ขนาดช่องจอดไม่พอดีกับพื้นที่ ${building.name} ชั้น ${floor.name}`);
    }
  }
  const next = types.map((slotType, currentIndex) =>
    currentIndex === index ? updated : slotType,
  );
  // Settings owns dimensions: check the projected result before changing every slot of this type.
  const previousLayout = getLatestParkingLayout();
  const geometryError = layoutGeometryError(previousLayout, projectLayout(previousLayout, next, getParkingLotTypes()));
  if (geometryError) throw new Error(geometryError);
  // Changing ownership must not leave slots in the previous building using a foreign type.
  if (updated.parkingLotTypeId !== types[index].parkingLotTypeId &&
      slotTypeBuildingViolation(getLatestParkingLayout(), next, getParkingLotTypes())) {
    throw new Error(SLOT_TYPE_BUILDING_ERROR);
  }
  // ตรวจ schema ของข้อมูลใหม่ทั้งหมดก่อนเขียนลง store
  if (!isSlotTypeList(next)) throw new Error("Cannot save an invalid slot type");
  // persist ข้อมูลใหม่และแจ้ง component ที่ subscribe อยู่
  store.set(next);
  // คืน object ที่อัปเดตให้ caller นำไปใช้ต่อ
  return updated;
}

// เมื่อลบประเภท ให้ล้างจำนวนช่องที่ตั้งไว้ด้วย แต่ไม่แก้ช่องในผังที่อ้าง ID นี้
export function deleteSlotType(id: string): void {
  // อ่านประเภทที่จะลบเพื่อรายงาน error หากไม่พบ ID
  const types = store.get();
  const slotType = types.find((item) => item.id === id);
  if (!slotType) throw new Error(`Slot type ${id} does not exist`);
  // เอารายการนั้นออกจาก array โดยคงรายการอื่นไว้
  store.set(types.filter((item) => item.id !== id));
  // ล้างจำนวนช่องที่ตั้งไว้ใน Settings เพื่อไม่ให้เหลือ key ของประเภทที่ลบแล้ว
  deleteSlotTypeCapacity(id);
}
