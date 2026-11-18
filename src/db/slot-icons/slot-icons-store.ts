"use client";

/**
 * Store ของ SVG ไอคอนประเภทช่องจอดที่ผู้ดูแลเพิ่มเอง
 * ค่าตั้งต้นเป็นรายการว่าง; รายการที่บันทึกอยู่ใน key autoparking:v1:slot-icons
 * createStore() เป็นผู้จัดการ localStorage และ fallback ส่วนฟังก์ชันด้านล่าง
 * ตรวจข้อมูลและ sanitize SVG ก่อน persist; component ห้ามเขียน browser storage เอง
 */
import { useSyncExternalStore } from "react";
import { createStore } from "@/db/store";
import { newSessionId } from "@/utils/id";
import { BUILTIN_SLOT_ICONS, MAX_CUSTOM_SLOT_ICONS, SLOT_ICON_COLORS, type CustomSlotIcon } from "./slot-icons";
import { sanitizeSlotSvg } from "./svg-icon";
import { syncSlotIconMetadata } from "@/db/slot-types/slot-types-store";

export function isCustomSlotIconList(value: unknown): value is readonly CustomSlotIcon[] {
  if (!Array.isArray(value) || value.length > MAX_CUSTOM_SLOT_ICONS) return false;
  try {
    return value.every((icon) => icon && typeof icon.id === "string" && icon.id.startsWith("svg-") &&
      typeof icon.name === "string" && icon.name.trim().length > 0 && icon.name.length <= 32 &&
      SLOT_ICON_COLORS.some((color) => color.id === icon.color) && typeof icon.svg === "string" && sanitizeSlotSvg(icon.svg).svg === icon.svg) &&
      new Set(value.map((icon) => icon.id)).size === value.length && new Set(value.map((icon) => icon.name.trim().toLocaleLowerCase())).size === value.length;
  } catch { return false; }
}
/** Store แยกจาก slot-types เพราะ SVG payload มีขนาดและวงจรแก้ไขของตัวเอง */
const store = createStore<readonly CustomSlotIcon[]>({ domain: "slot-icons", seed: [], validate: isCustomSlotIconList });
/** อ่านข้อมูลที่บันทึกล่าสุดทันที ใช้ใน event handler ที่กำลังแก้รายการ */
export const getCustomSlotIcons = () => store.getFresh();
/** Hook สำหรับคลังไอคอน; React จะ render ใหม่เมื่อมีการบันทึกจากแท็บใดแท็บหนึ่ง */
export function useCustomSlotIcons() { return useSyncExternalStore(store.subscribe, store.get, store.getServerSnapshot); }

/** เพิ่มหรือแทนไอคอนเดิม; คืน object ที่บันทึกแล้วให้ UI ใช้ทำ Audit/ปิด dialog */
export function saveCustomSlotIcon(input: Omit<CustomSlotIcon, "id">, id?: string): CustomSlotIcon {
  const icons = store.getFresh();
  if (id && !icons.some((icon) => icon.id === id)) throw new Error("ไม่พบไอคอนที่ต้องการแก้ไข");
  if (!id && icons.length >= MAX_CUSTOM_SLOT_ICONS) throw new Error("เพิ่มไอคอนได้สูงสุด 9 อัน");
  const name = input.name.trim();
  if (!name || name.length > 32) throw new Error("กรุณากรอกชื่อประเภทช่องจอดไม่เกิน 32 ตัวอักษร");
  if ([...BUILTIN_SLOT_ICONS, ...icons.filter((icon) => icon.id !== id)].some((icon) => icon.name.toLocaleLowerCase() === name.toLocaleLowerCase())) throw new Error("มีชื่อประเภทช่องจอดนี้แล้ว");
  const icon: CustomSlotIcon = { ...input, id: id ?? `svg-${newSessionId()}`, name, svg: sanitizeSlotSvg(input.svg).svg };
  const next = id ? icons.map((item) => item.id === id ? icon : item) : [...icons, icon];
  if (!isCustomSlotIconList(next)) throw new Error("ข้อมูลไอคอนหรือสีไม่ถูกต้อง");
  if (!store.setPersisted(next)) throw new Error("บันทึกไอคอนไม่สำเร็จ กรุณาตรวจสอบพื้นที่ Browser Storage");
  syncSlotIconMetadata(icon.id, icon.name, icon.color);
  return icon;
}
