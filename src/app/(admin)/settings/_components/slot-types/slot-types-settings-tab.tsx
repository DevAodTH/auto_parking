"use client";

/**
 * หน้าจัดการอาคารและประเภทช่องจอดในแท็บ Settings
 * อ่าน/เขียนผ่าน stores ของ parking-lot-types, slot-types, floors และ settings;
 * การเปลี่ยนแปลงสำคัญส่งต่อไป logSettingsAction เพื่อบันทึก Audit Log
 */

import {
  Building2,
  Check,
  ChevronDown,
  Info,
  Pencil,
  Plus,
  SquareParking,
  Trash2,
} from "lucide-react";
import { createElement, useState } from "react";

import { ConfirmDialog } from "@/components/tailgrids/core/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/tailgrids/core/dropdown";
import { Button } from "@/components/tailgrids/core/button";
import { Input } from "@/components/tailgrids/core/input";
import type { Building } from "@/db/floors/floors";
import { useParkingLayout } from "@/db/floors/parking-layout-store";
import {
  addParkingLotType,
  deleteParkingLotType,
  updateParkingLotType,
  useParkingLotTypes,
} from "@/db/parking-lot-types/parking-lot-types-store";
import type { ParkingLotType } from "@/db/parking-lot-types/parking-lot-types";
import { setSettings, useSettings } from "@/db/settings/settings";
import {
  addSlotType,
  deleteSlotType,
  updateSlotType,
  useSlotTypes,
} from "@/db/slot-types/slot-types-store";
import type { SlotType } from "@/db/slot-types/slot-types";
import {
  EMPTY_DRAFT,
  getColor,
  getIcon,
  SlotTypeForm,
  type SlotTypeDraft,
  typeToDraft,
} from "./slot-type-form";
import {
  logSettingsAction,
  type SettingsAuditChange as AuditChange,
} from "../setting-functions";

// ระบุว่า dialog ประเภทช่องจอดกำลังเพิ่มรายการใหม่หรือแก้รายการเดิม
type SlotTypeDialogState =
  | { mode: "add" } // ไม่มีรายการเดิมให้แก้
  | { mode: "edit"; slotType: SlotType }; // เก็บรายการเดิมไว้ใช้เติมฟอร์มและทำ Audit

// สถานะแยกสำหรับ dialog เพิ่ม/แก้ชื่ออาคาร
type BuildingDialogState =
  | { mode: "add" } // เปิดฟอร์มด้วยชื่อว่าง
  | { mode: "edit"; building: ParkingLotType }; // จำอาคารเป้าหมายระหว่างแก้ชื่อ

// นับจำนวนช่องในผังตาม ID ประเภท เพื่อแสดงจำนวนที่กำลังถูกใช้งานในตาราง Settings
function getUsageCounts(buildings: readonly Building[]): ReadonlyMap<string, number> {
  // key คือ ID ประเภทช่องจอด และ value คือจำนวนช่องในผังที่ใช้งานประเภทนั้น
  const counts = new Map<string, number>();
  // ไล่ดูทุกอาคารในผัง
  for (const building of buildings) {
    // ภายในอาคารอาจมีหลายชั้น
    for (const floor of building.floors) {
      // นับช่องทุกช่องตาม type ที่ระบุในข้อมูลผัง
      for (const slot of floor.slots) {
        counts.set(slot.type, (counts.get(slot.type) ?? 0) + 1);
      }
    }
  }
  return counts;
}

// ประเภทที่ไม่มี parkingLotTypeId มาจากข้อมูลเวอร์ชันก่อน จัดให้อยู่กับอาคารแรกเพื่อไม่ให้หายจากหน้าจอ
function getTypesForBuilding(
  types: readonly SlotType[],
  buildingId: string | undefined,
  defaultBuildingId: string | undefined,
): readonly SlotType[] {
  // ไม่มีอาคารที่เลือกก็ไม่มีรายการประเภทให้แสดง
  if (!buildingId) return [];
  // แสดงประเภทที่ผูกกับอาคารนี้ รวมถึงข้อมูล legacy ที่ยังไม่มี building ID ในอาคารแรก
  return types.filter(
    (type) =>
      type.parkingLotTypeId === buildingId ||
      (type.parkingLotTypeId === undefined && buildingId === defaultBuildingId),
  );
}

// ใช้ค่าที่ตั้งจำนวนช่องไว้ก่อน ถ้ายังไม่ตั้งจึงแสดงจำนวนช่องที่พบในผัง
function getTotalSlots(
  slotTypeId: string,
  settingsTotals: Readonly<Record<string, number>>,
  usageCounts: ReadonlyMap<string, number>,
): number {
  // ค่าที่ผู้ดูแลตั้งมาก่อน; ถ้าไม่มีจึงใช้จำนวนที่นับจากผัง และสุดท้ายใช้ศูนย์
  return settingsTotals[slotTypeId] ?? usageCounts.get(slotTypeId) ?? 0;
}

// สร้างรายการเปลี่ยนแปลงสำหรับ Audit Log โดยเทียบค่าก่อนแก้กับค่าที่กำลังบันทึก
function getSlotTypeChanges(
  before: SlotType,
  after: Omit<SlotType, "id">,
  beforeTotal: number,
  afterTotal: number,
  beforeBuildingName: string,
  afterBuildingName: string,
): AuditChange[] {
  // เริ่มรายการว่าง แล้วเพิ่มเฉพาะฟิลด์ที่ค่าเก่าและค่าใหม่ไม่ตรงกัน
  const changes: AuditChange[] = [];
  // เปรียบเทียบชื่อประเภท
  if (before.name !== after.name) {
    changes.push({ field: "ชื่อประเภท", before: before.name, after: after.name });
  }
  // เปรียบเทียบไอคอน
  if (before.icon !== after.icon) {
    changes.push({ field: "ไอคอน", before: before.icon, after: after.icon });
  }
  // เปรียบเทียบ token สี
  if (before.color !== after.color) {
    changes.push({ field: "สี", before: before.color, after: after.color });
  }
  // เปรียบเทียบความกว้าง พร้อมใส่หน่วยเมตรใน log
  if (before.width !== after.width) {
    changes.push({
      field: "ความกว้าง",
      before: `${before.width} ม.`,
      after: `${after.width} ม.`,
    });
  }
  // เปรียบเทียบความยาว พร้อมใส่หน่วยเมตรใน log
  if (before.length !== after.length) {
    changes.push({
      field: "ความยาว",
      before: `${before.length} ม.`,
      after: `${after.length} ม.`,
    });
  }
  // เปรียบเทียบอาคารที่สังกัด
  if (before.parkingLotTypeId !== after.parkingLotTypeId) {
    changes.push({
      field: "อาคาร",
      before: beforeBuildingName,
      after: afterBuildingName,
    });
  }
  // เปรียบเทียบจำนวนช่องทั้งหมดที่ตั้งไว้
  if (beforeTotal !== afterTotal) {
    changes.push({
      field: "จำนวนช่องทั้งหมด",
      before: `${beforeTotal} ช่อง`,
      after: `${afterTotal} ช่อง`,
    });
  }
  // คืนเฉพาะรายการที่เปลี่ยนให้ caller แนบไปกับ Audit Log
  return changes;
}

export function SlotTypesSettingsTab({
  actor,
  role,
  onSaved,
}: {
  actor: string; // username ที่ต้องบันทึกใน Audit Log
  role: "Superadmin" | "Admin"; // Role ของผู้ที่ทำรายการ
  onSaved: (message: string) => void; // แจ้ง parent ให้แสดง toast หลังบันทึก
}) {
  // อ่านข้อมูลจาก store กลาง แล้วใช้ผังปัจจุบันนับจำนวนช่องของแต่ละประเภท
  // รายการประเภททั้งหมดใช้สำหรับกรองประเภทของอาคารที่เลือก
  const allTypes = useSlotTypes();
  // อาคารที่สร้าง/แก้ไข/ลบได้จาก dropdown ของแท็บนี้
  const parkingLotTypes = useParkingLotTypes();
  // ผังปัจจุบันใช้คำนวณจำนวนช่องที่กำลังอ้างอิงแต่ละประเภท
  const buildings = useParkingLayout();
  // Settings เก็บจำนวนช่องที่ผู้ดูแลกำหนดและราคาแยกตามอาคาร
  const settings = useSettings();
  // คำนวณจำนวนครั้งเดียวแล้วใช้ทั้งตาราง ฟอร์ม และรายละเอียดลบ
  const usageCounts = getUsageCounts(buildings);

  // ถ้ายังไม่ได้เลือกอาคาร ให้แสดงอาคารแรกในรายการเป็นค่าเริ่มต้น
  // ค่าเริ่มต้นว่างช่วยให้ selectedBuilding fallback ไปยังอาคารแรก
  const [buildingId, setBuildingId] = useState("");
  // หาอาคารจาก ID ที่เลือก; ถ้าหาไม่เจอให้ใช้รายการแรก หรือ undefined เมื่อไม่มีอาคาร
  const selectedBuilding =
    parkingLotTypes.find((building) => building.id === buildingId) ??
    parkingLotTypes[0];
  // ตารางและฟอร์มจะแสดงเฉพาะประเภทของอาคารที่เลือก
  const types = getTypesForBuilding(
    allTypes,
    selectedBuilding?.id,
    parkingLotTypes[0]?.id,
  );

  // เก็บค่าฟอร์มและรายการที่กำลังเปิด dialog แยกกัน เพื่อไม่ให้สถานะของ dialog ซ้ำซ้อน
  // draft ใช้แก้ประเภทช่องจอดก่อนกดบันทึก
  const [draft, setDraft] = useState<SlotTypeDraft>(EMPTY_DRAFT);
  // error แสดงข้อความตรวจฟอร์มประเภทช่องจอด
  const [error, setError] = useState("");
  // รายการประเภทที่ผู้ใช้กำลังยืนยันลบ; null คือไม่เปิด confirm
  const [deleteTarget, setDeleteTarget] = useState<SlotType | null>(null);
  // ระบุโหมดและข้อมูลรายการสำหรับ dialog ประเภทช่องจอด
  const [slotTypeDialog, setSlotTypeDialog] =
    useState<SlotTypeDialogState | null>(null);
  // ระบุโหมดและข้อมูลรายการสำหรับ dialog อาคาร
  const [buildingDialog, setBuildingDialog] =
    useState<BuildingDialogState | null>(null);
  // อาคารที่รอการยืนยันลบ
  const [deleteBuildingTarget, setDeleteBuildingTarget] = useState<ParkingLotType | null>(null);
  // ข้อความในช่องชื่ออาคารของ dialog
  const [buildingName, setBuildingName] = useState("");
  // error สำหรับชื่ออาคาร แยกจาก error ของประเภทช่องจอด
  const [buildingError, setBuildingError] = useState("");
  // สร้างค่า editing จาก dialog state เพื่อให้ JSX ไม่ต้องตรวจ mode ซ้ำ
  const editing =
    slotTypeDialog?.mode === "edit" ? slotTypeDialog.slotType : null;
  // สร้างค่า editingBuilding จาก dialog state แบบเดียวกัน
  const editingBuilding =
    buildingDialog?.mode === "edit" ? buildingDialog.building : null;

  // เปิดฟอร์มเพิ่มหรือแก้ไขประเภท โดยใช้ state เดียวระบุทั้ง dialog และรายการที่เลือก
  function openAdd() {
    // หากไม่มีอาคาร ห้ามเปิดฟอร์มประเภทเพราะประเภทต้องสังกัดอาคาร
    if (!selectedBuilding) {
      setError("กรุณาเพิ่มอาคารก่อนเพิ่มประเภทช่องจอด");
      return;
    }
    // ล้างข้อมูลฟอร์มเก่าก่อนเพิ่มรายการใหม่
    setDraft(EMPTY_DRAFT);
    // ล้าง error เดิมจากการเพิ่ม/แก้ไขครั้งก่อน
    setError("");
    // ตั้ง dialog เป็นโหมดเพิ่ม
    setSlotTypeDialog({ mode: "add" });
  }

  // เติมค่าจากประเภทเดิมและจำนวนช่องปัจจุบันก่อนเปิด dialog แก้ไข
  function openEdit(slotType: SlotType) {
    // จำนวนช่องใช้ค่าที่ตั้งไว้ก่อน; ถ้าไม่มีให้คำนวณจากผัง
    const totalSlots = getTotalSlots(
      slotType.id,
      settings.totalSlotsByType,
      usageCounts,
    );
    // แปลงข้อมูลเดิมเป็นค่าข้อความที่ input ใช้ได้
    setDraft(typeToDraft(slotType, totalSlots));
    // ล้าง error ก่อนเริ่มแก้ไข
    setError("");
    // เก็บรายการเดิมใน dialog state เพื่อเทียบและบันทึกต่อ
    setSlotTypeDialog({ mode: "edit", slotType });
  }

  // เปิด dialog เพิ่มอาคารหรือเตรียมชื่อปัจจุบันไว้สำหรับแก้ไข
  function openAddBuilding() {
    // ตั้ง dialog เป็นโหมดเพิ่มอาคาร
    setBuildingDialog({ mode: "add" });
    // เริ่มต้นชื่อว่าง ไม่ใช้ค่าที่แก้จากครั้งก่อน
    setBuildingName("");
    // ล้าง error ของ dialog ก่อนหน้า
    setBuildingError("");
  }

  // เปิด dialog แก้ชื่ออาคารที่เลือกอยู่
  function openEditBuilding() {
    // ไม่มีอาคารให้แก้จึงไม่เปิด dialog
    if (!selectedBuilding) return;
    // เก็บอาคารเป้าหมายและนำชื่อเดิมมาใส่ใน input
    setBuildingDialog({ mode: "edit", building: selectedBuilding });
    setBuildingName(selectedBuilding.name);
    // ล้าง error เก่า
    setBuildingError("");
  }

  // ตรวจชื่อว่างหรือชื่อซ้ำก่อนบันทึก แล้วแยกการเพิ่มกับแก้ไขเพื่อบันทึก Audit ให้ตรงเหตุการณ์
  function saveBuilding() {
    // ตัดช่องว่างหัวท้ายก่อนตรวจและบันทึก
    const name = buildingName.trim();
    // ไม่ให้เพิ่มหรือแก้เป็นชื่อว่าง
    if (!name) {
      setBuildingError("กรุณากรอกชื่ออาคาร");
      return;
    }
    // เช็กชื่อซ้ำแบบไม่สนตัวพิมพ์; ยกเว้นอาคารเดิมขณะแก้ชื่อ
    if (
      parkingLotTypes.some(
        (building) =>
          building.id !== editingBuilding?.id &&
          building.name.toLocaleLowerCase() === name.toLocaleLowerCase(),
      )
    ) {
      setBuildingError("มีชื่ออาคารนี้แล้ว กรุณาใช้ชื่ออื่น");
      return;
    }

    if (editingBuilding) {
      // ไม่ต้องเขียน store หรือสร้าง Audit ถ้าชื่อไม่ได้เปลี่ยน
      if (editingBuilding.name === name) {
        setBuildingDialog(null);
        return;
      }

      // เปลี่ยนชื่อโดยคง ID เดิม เพื่อไม่ให้ประเภทและราคาแยกอาคารหลุดการเชื่อมโยง
      updateParkingLotType(editingBuilding.id, name);
      // บันทึกเฉพาะค่าเดิมและค่าใหม่ของชื่ออาคาร
      logSettingsAction({
        actor,
        role,
        action: "แก้ไข",
        detail: `แก้ไขชื่ออาคาร ${editingBuilding.name}`,
        target: `System Settings · ประเภทช่องจอด · ${editingBuilding.id}`,
        title: "แก้ไขชื่ออาคารแล้ว",
        changes: [{ field: "ชื่ออาคาร", before: editingBuilding.name, after: name }],
      });
      // แจ้ง parent ว่าการแก้ชื่อสำเร็จ
      onSaved("แก้ไขชื่ออาคารแล้ว");
    } else {
      // เพิ่มอาคารใหม่และรับ ID ที่ store สร้างกลับมา
      const created = addParkingLotType(name);
      // บันทึกเหตุการณ์สร้างอาคารใน Audit Logs
      logSettingsAction({
        actor,
        role,
        action: "สร้าง",
        detail: `เพิ่มอาคาร ${created.name}`,
        target: `System Settings · ประเภทช่องจอด · ${created.id}`,
        title: "เพิ่มอาคารแล้ว",
      });
      // เลือกอาคารใหม่ทันทีหลังสร้าง
      setBuildingId(created.id);
      // แจ้ง parent ว่าการเพิ่มสำเร็จ
      onSaved("เพิ่มอาคารแล้ว");
    }

    // ปิด dialog หลังบันทึกเสร็จ
    setBuildingDialog(null);
  }

  // ลบอาคารผ่าน store ซึ่งจัดการลบประเภท ค่าจอด และจำนวนช่องที่ผูกอยู่ด้วย
  function confirmDeleteBuilding() {
    // หากไม่มีรายการรอยืนยัน ให้จบโดยไม่เรียก store
    if (!deleteBuildingTarget) return;
    // เก็บตำแหน่งอาคารไว้เพื่อเลือกอาคารถัดไปหลังลบ
    const index = parkingLotTypes.findIndex(
      (building) => building.id === deleteBuildingTarget.id,
    );
    // รวบรวมประเภทที่อยู่กับอาคารนี้ รวมถึงข้อมูล legacy ของอาคารแรก
    const relatedTypes = getTypesForBuilding(
      allTypes,
      deleteBuildingTarget.id,
      parkingLotTypes[0]?.id,
    );
    // เก็บราคาเดิมไว้สร้างรายละเอียด Audit ก่อนลบข้อมูลใน store
    const buildingRate =
      settings.pricePerHourByParkingLotType[deleteBuildingTarget.id];
    // store จะลบประเภทที่เกี่ยวข้อง จำนวนช่อง และราคาเฉพาะอาคารให้ด้วย
    deleteParkingLotType(deleteBuildingTarget.id);

    // เริ่ม Audit ด้วยข้อมูลชื่ออาคารที่ถูกลบ
    const changes: AuditChange[] = [
      { field: "ชื่ออาคาร", before: deleteBuildingTarget.name, after: "ลบแล้ว" },
    ];
    // แนบชื่อประเภทที่ถูกลบ ถ้าอาคารมีประเภทอยู่
    if (relatedTypes.length > 0) {
      changes.push({
        field: "ประเภทช่องจอด",
        before: relatedTypes.map((type) => type.name).join(", "),
        after: "ลบแล้ว",
      });
    }
    // แนบราคาเดิมเฉพาะกรณีที่มีการตั้งราคาแยกไว้จริง
    if (buildingRate !== undefined) {
      changes.push({
        field: "ค่าจอดต่อชั่วโมง",
        before: `${buildingRate} บาท`,
        after: "ลบแล้ว",
      });
    }

    // บันทึกเหตุการณ์ลบอาคารพร้อมรายการข้อมูลลูกที่ถูกลบไปด้วย
    logSettingsAction({
      actor,
      role,
      action: "ลบ",
      detail: `ลบอาคาร ${deleteBuildingTarget.name} และประเภทช่องจอด ${relatedTypes.length} รายการ`,
      target: `System Settings · ประเภทช่องจอด · ${deleteBuildingTarget.id}`,
      title: "ลบอาคารแล้ว",
      changes,
    });
    // หาอาคารรายการแรกที่ไม่ใช่อาคารเป้าหมาย
    const nextBuilding = parkingLotTypes.find(
      (building, currentIndex) => currentIndex !== index,
    );
    // ถ้าลบอาคารที่กำลังเลือก ให้สลับไปอาคารถัดไปหรือกลับเป็นค่าว่าง
    if (buildingId === deleteBuildingTarget.id) {
      setBuildingId(nextBuilding?.id ?? "");
    }
    // ปิดหน้าต่างยืนยันการลบ
    setDeleteBuildingTarget(null);
    // แจ้งผลการลบให้ parent แสดง toast
    onSaved("ลบอาคารและข้อมูลที่เกี่ยวข้องแล้ว");
  }

  // ตรวจข้อมูลฟอร์ม บันทึกประเภทกับจำนวนช่อง แล้วเขียน Audit Log เฉพาะค่าที่เปลี่ยน
  function saveType() {
    // ประเภทใหม่หรือประเภทที่แก้ต้องมีอาคารปลายทางเสมอ
    if (!selectedBuilding) {
      setError("กรุณาเพิ่มอาคารก่อนเพิ่มประเภทช่องจอด");
      return;
    }
    // ตัดช่องว่างชื่อ และแปลงค่าตัวเลขจาก input ก่อน validation
    const name = draft.name.trim();
    const width = Number(draft.width);
    const length = Number(draft.length);
    const totalSlots = Number(draft.totalSlots);
    // ตรวจชื่อ ขนาดที่ต้องมากกว่าศูนย์ และจำนวนช่องที่ต้องเป็นจำนวนเต็มไม่ติดลบ
    if (
      !name ||
      !Number.isFinite(width) ||
      width <= 0 ||
      !Number.isFinite(length) ||
      length <= 0 ||
      !Number.isSafeInteger(totalSlots) ||
      totalSlots < 0
    ) {
      setError("กรุณากรอกชื่อประเภท ขนาด และจำนวนช่องทั้งหมดให้ถูกต้อง");
      return;
    }

    // สร้าง payload ที่ store ใช้เพิ่มหรือแก้ไข โดยผูกกับอาคารปัจจุบัน
    const values = {
      name,
      parkingLotTypeId: selectedBuilding.id,
      icon: draft.icon,
      color: draft.color,
      width,
      length,
    };
    // ห้ามชื่อซ้ำภายในอาคารเดียวกัน แต่ไม่ห้ามชื่อเดียวกันในคนละอาคาร
    const duplicate = types.some(
      (item) => item.id !== editing?.id && item.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase(),
    );
    if (duplicate) {
      setError("มีชื่อประเภทนี้แล้ว กรุณาใช้ชื่ออื่น");
      return;
    }

    // เก็บจำนวนเดิมไว้เทียบใน Audit; ประเภทใหม่ถือว่าก่อนเพิ่มเป็นศูนย์
    const previousTotalSlots = editing
      ? getTotalSlots(editing.id, settings.totalSlotsByType, usageCounts)
      : 0;
    // เรียก operation ตามโหมด dialog และเก็บรายการที่ store คืนมา
    const savedType = editing
      ? updateSlotType(editing.id, values)
      : addSlotType(values);

    if (editing) {
      // หาอาคารเดิมไว้บันทึกก่อน/หลัง หากข้อมูลเดิมไม่มี ID ใช้อาคารแรกตามกติกา legacy
      const oldBuildingName =
        parkingLotTypes.find(
          (building) => building.id === editing.parkingLotTypeId,
        )?.name ?? parkingLotTypes[0]?.name ?? "ยังไม่ระบุ";
      // บันทึกเฉพาะฟิลด์ที่เปลี่ยนจากค่าก่อนแก้
      logSettingsAction({
        actor,
        role,
        action: "แก้ไข",
        detail: `แก้ไขประเภทช่องจอด ${editing.name} · ${selectedBuilding.name}`,
        target: `System Settings · ประเภทช่องจอด · ${editing.id}`,
        title: "แก้ไขประเภทช่องจอด",
        changes: getSlotTypeChanges(
          editing,
          values,
          previousTotalSlots,
          totalSlots,
          oldBuildingName,
          selectedBuilding.name,
        ),
      });
    } else {
      // การเพิ่มเป็นเหตุการณ์สร้าง จึงบันทึกชื่อและอาคารของรายการใหม่
      logSettingsAction({
        actor,
        role,
        action: "สร้าง",
        detail: `เพิ่มประเภทช่องจอด ${savedType.name} · ${selectedBuilding.name}`,
        target: `System Settings · ประเภทช่องจอด · ${savedType.id}`,
        title: "เพิ่มประเภทช่องจอดแล้ว",
      });
    }

    // คัดลอก map จำนวนช่องเดิมเพื่อเพิ่มค่าที่จำเป็นโดยไม่แก้ object เดิม
    const totalSlotsByType = { ...settings.totalSlotsByType };
    // เติมค่าให้ประเภทเดิมที่ยังไม่มีจำนวนตั้งไว้ โดยใช้จำนวนจริงจากผัง
    for (const slotType of types) {
      if (totalSlotsByType[slotType.id] === undefined) {
        totalSlotsByType[slotType.id] = usageCounts.get(slotType.id) ?? 0;
      }
    }
    // บันทึกจำนวนช่องทั้งหมดที่ผู้ดูแลกรอกให้ประเภทที่เพิ่งเพิ่มหรือแก้
    totalSlotsByType[savedType.id] = totalSlots;
    // เขียน map ใหม่กลับใน Settings store โดยรักษาฟิลด์อื่นไว้
    setSettings({ ...settings, totalSlotsByType });
    // แจ้ง parent ด้วยข้อความที่ตรงกับโหมดเพิ่มหรือแก้ไข
    onSaved(editing ? "บันทึกการแก้ไขประเภทช่องจอดแล้ว" : "เพิ่มประเภทช่องจอดแล้ว");
    // ปิด dialog หลัง store บันทึกและส่งข้อความเรียบร้อย
    setSlotTypeDialog(null);
  }

  // ลบประเภทที่เลือกผ่าน store เพื่อให้จำนวนช่องที่ตั้งไว้ถูกลบตามไปด้วย
  function confirmDelete() {
    // ยกเลิกทันทีถ้าไม่มีรายการที่รอการยืนยัน
    if (!deleteTarget) return;
    // เก็บข้อมูลที่ต้องใช้ใน Audit ไว้ก่อนลบจาก store
    const removed = deleteTarget;
    // หาอาคารเพื่อให้ข้อความ Audit แสดงบริบทของประเภทที่ลบ
    const buildingName =
      parkingLotTypes.find(
        (building) => building.id === removed.parkingLotTypeId,
      )?.name ?? parkingLotTypes[0]?.name ?? "";

    // store ลบประเภทและจำนวนช่องที่ตั้งไว้
    deleteSlotType(removed.id);
    // บันทึกเหตุการณ์หลัง store ลบสำเร็จ
    logSettingsAction({
      actor,
      role,
      action: "ลบ",
      detail: `ลบประเภทช่องจอด ${removed.name} · ${buildingName}`,
      target: `System Settings · ประเภทช่องจอด · ${removed.id}`,
      title: "ลบประเภทช่องจอดแล้ว",
    });
    // ปิด confirmation dialog
    setDeleteTarget(null);
    // แจ้งผลการลบให้ parent แสดง toast
    onSaved("ลบประเภทช่องจอดแล้ว");
  }

  // เมื่อปิด dialog ให้ล้างข้อมูลชั่วคราว เพื่อไม่ให้ค่าเก่าค้างเมื่อเปิดครั้งถัดไป
  function handleSlotTypeDialogOpenChange(open: boolean) {
    // ไม่ทำอะไรเมื่อ dialog ยังคงเปิด; handler นี้ใช้จัดการเฉพาะตอนปิด
    if (!open) {
      // ล้างโหมดเพิ่ม/แก้และรายการที่กำลังแก้
      setSlotTypeDialog(null);
      // ล้าง validation error ของฟอร์ม
      setError("");
    }
  }

  function handleBuildingDialogOpenChange(open: boolean) {
    if (!open) {
      // ล้างโหมด dialog และข้อความชื่ออาคารชั่วคราว
      setBuildingDialog(null);
      setBuildingName("");
      // ล้าง error เพื่อไม่ให้ข้อความเก่าปรากฏเมื่อเปิดใหม่
      setBuildingError("");
    }
  }

  function handleBuildingNameChange(value: string) {
    // เก็บค่าที่ผู้ใช้พิมพ์ใน state ของ dialog
    setBuildingName(value);
    // เมื่อเริ่มแก้ชื่อใหม่ ให้ซ่อน error จากค่าก่อนหน้า
    setBuildingError("");
  }

  // ปิดสถานะรอยืนยันเมื่อผู้ใช้ยกเลิก dialog ลบอาคาร
  function handleDeleteBuildingDialogOpenChange(open: boolean) {
    if (!open) setDeleteBuildingTarget(null);
  }

  // ปิดสถานะรอยืนยันเมื่อผู้ใช้ยกเลิก dialog ลบประเภท
  function handleDeleteSlotTypeDialogOpenChange(open: boolean) {
    if (!open) setDeleteTarget(null);
  }

  // เปิด dialog ยืนยันลบสำหรับอาคารที่กำลังเลือก
  function openDeleteBuilding() {
    if (selectedBuilding) setDeleteBuildingTarget(selectedBuilding);
  }

  // เปิด dialog ยืนยันลบสำหรับประเภทที่กดจากแถวในตาราง
  function openDeleteSlotType(slotType: SlotType) {
    setDeleteTarget(slotType);
  }

  // จำ ID อาคารจาก dropdown เพื่อคำนวณประเภทและข้อมูลในตารางรอบใหม่
  function selectBuilding(id: string) {
    setBuildingId(id);
  }

  // JSX ด้านล่างมีหน้าที่แสดงผล โดยใช้ handler ที่ประกาศไว้ด้านบน
  // แบ่งเป็นตารางหลักและ dialog สำหรับเพิ่ม/แก้/ลบ โดยไม่มี logic บันทึก inline
  return (
    <>
      {/* ตารางหลักแสดงประเภทช่องจอดของอาคารที่เลือก */}
      <section className="overflow-hidden rounded-xl border border-line bg-surface">
        {/* Header รวมชื่อแท็บ dropdown เลือกอาคาร และปุ่มจัดการ */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-h3 font-semibold text-fg">ประเภทช่องจอด</h2>
            <p className="mt-1 text-label text-fg-3">จัดการประเภทช่องจอดแยกตามอาคาร</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {/* Dropdown นี้เปลี่ยนอาคารที่ใช้กรองรายการประเภทด้านล่าง */}
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label={`เลือกอาคาร: ${selectedBuilding?.name ?? ""}`}
                className="flex h-9 min-w-48 cursor-default items-center gap-2 rounded-md border border-line bg-surface pr-2.5 pl-3 text-control text-fg aria-expanded:border-focus aria-expanded:ring-1 aria-expanded:ring-focus data-focus-visible:border-focus data-focus-visible:ring-1 data-focus-visible:ring-focus"
              >
                {/* แสดงชื่ออาคารปัจจุบัน พร้อมไอคอนและลูกศรเปิดรายการ */}
                <Building2 size={16} className="shrink-0 text-fg-2" aria-hidden />
                <span className="min-w-0 flex-1 truncate text-left">
                  {selectedBuilding?.name ?? "เลือกอาคาร"}
                </span>
                <ChevronDown size={16} className="shrink-0 text-fg-3" aria-hidden />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                aria-label="เลือกอาคาร"
                placement="bottom start"
                className="min-w-52 p-1.5"
              >
                {/* หนึ่งรายการต่อหนึ่งอาคาร; เครื่องหมายถูกแสดงตัวเลือกปัจจุบัน */}
                {parkingLotTypes.map((building) => {
                  // ใช้ ID เทียบสถานะ ไม่ใช้ชื่อเพราะชื่ออาจถูกแก้ไข
                  const selected = building.id === selectedBuilding?.id;
                  return (
                    <DropdownMenuItem
                      key={building.id}
                      id={building.id}
                      textValue={building.name}
                      onAction={() => selectBuilding(building.id)}
                    >
                      <span className="truncate">{building.name}</span>
                      {selected && <Check size={16} aria-hidden className="ml-auto shrink-0" />}
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuContent>
            </DropdownMenu>
            {/* เปิด dialog สร้างอาคารใหม่ */}
            <Button size="sm" variant="secondary" icon={Plus} aria-label="เพิ่มอาคาร" onClick={openAddBuilding}>
              เพิ่ม
            </Button>
            {/* ปุ่มแก้ไข/ลบถูกปิดใช้งานเมื่อยังไม่มีอาคารให้เลือก */}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              icon={Pencil}
              aria-label={`แก้ไขชื่อ ${selectedBuilding?.name ?? "อาคาร"}`}
              disabled={!selectedBuilding}
              onClick={openEditBuilding}
              className="size-8 p-0"
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              icon={Trash2}
              aria-label={`ลบ ${selectedBuilding?.name ?? "อาคาร"}`}
              disabled={!selectedBuilding}
              onClick={openDeleteBuilding}
              className="size-8 p-0"
            />
            {/* เพิ่มประเภทใหม่เข้าอาคารที่เลือกอยู่ */}
            <Button size="sm" icon={Plus} onClick={openAdd} disabled={!selectedBuilding}>
              เพิ่มประเภท
            </Button>
          </div>
        </header>
        {/* ตารางเลื่อนได้แนวนอนเมื่อหน้าจอแคบ เพื่อไม่บีบคอลัมน์ */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-140 border-collapse text-left">
            {/* หัวตารางระบุชื่อและหน่วยของข้อมูลแต่ละคอลัมน์ */}
            <thead>
              <tr className="bg-subtle text-label font-medium text-fg-3">
                <th scope="col" className="px-5 py-3">ประเภท</th>
                <th scope="col" className="px-5 py-3">ขนาดตั้งต้น</th>
                <th scope="col" className="px-5 py-3">ช่องที่ใช้อยู่</th>
                <th scope="col" className="px-5 py-3">จำนวนช่องทั้งหมด</th>
                <th scope="col" className="px-5 py-3 text-right">จัดการ</th>
              </tr>
            </thead>
            {/* แสดงข้อความว่าง หรือแถวประเภทตามข้อมูลของอาคาร */}
            <tbody>
              {types.length === 0 && (
                <tr className="border-t border-line text-body text-fg-3">
                  <td colSpan={5} className="px-5 py-8 text-center">
                    {selectedBuilding
                      ? "อาคารนี้ยังไม่มีประเภทช่องจอด"
                      : "ยังไม่มีอาคาร กรุณาเพิ่มอาคารก่อน"}
                  </td>
                </tr>
              )}
              {types.map((slotType) => {
                // เลือก token สีและจำนวนช่องที่ใช้จริงของประเภทนี้
                const color = getColor(slotType.color);
                const usage = usageCounts.get(slotType.id) ?? 0;
                // จำนวนทั้งหมดมาจาก Settings หรือ fallback เป็นจำนวนจากผัง
                const totalSlots = getTotalSlots(
                  slotType.id,
                  settings.totalSlotsByType,
                  usageCounts,
                );
                return (
                  <tr key={slotType.id} className="border-t border-line text-body text-fg">
                    {/* ID ประเภทกำหนด icon; สีใช้กับ icon เท่านั้น */}
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <span className="grid size-9 place-items-center rounded-lg bg-subtle">
                          {createElement(getIcon(slotType.icon), { size: 18, className: color.text, "aria-hidden": true })}
                        </span>
                        <span className="font-medium">{slotType.name}</span>
                      </div>
                    </td>
                    {/* แสดงขนาดตั้งต้นพร้อมทศนิยมหนึ่งตำแหน่งและหน่วยเมตร */}
                    <td className="px-5 py-3 tabular-nums">{slotType.width.toFixed(1)} × {slotType.length.toFixed(1)} ม.</td>
                    {/* แยกข้อความระหว่างประเภทที่ใช้ในผังและยังไม่มีช่องใช้งาน */}
                    <td className="px-5 py-3">
                      {usage > 0 ? (
                        <span>{usage} ช่อง</span>
                      ) : (
                        <span className="text-fg-3">ยังไม่มีช่องที่ใช้</span>
                      )}
                    </td>
                    {/* จำนวนทั้งหมดเป็นค่าที่ผู้ดูแลตั้งหรือ fallback ที่คำนวณได้ */}
                    <td className="px-5 py-3 tabular-nums">{totalSlots} ช่อง</td>
                    {/* ปุ่มแก้ไขและลบส่งรายการแถวนี้ให้ handler */}
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          icon={Pencil}
                          aria-label={`แก้ไข ${slotType.name}`}
                          onClick={() => openEdit(slotType)}
                          className="size-8 p-0"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          icon={Trash2}
                          aria-label={`ลบ ${slotType.name}`}
                          onClick={() => openDeleteSlotType(slotType)}
                          className="size-8 p-0"
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {/* เตือนว่าการลบประเภททำได้แม้มีช่องในผังอ้างอิงอยู่ */}
        <footer className="flex items-start gap-2 border-t border-line bg-subtle px-5 py-3 text-label text-fg-3">
          <Info size={14} className="mt-0.5 shrink-0" aria-hidden />
          ลบประเภทได้ทุกประเภท แม้ยังมีช่องจอดใช้ประเภทนั้นอยู่
        </footer>
      </section>

      {/* Dialog เพิ่มหรือแก้ชื่ออาคาร; state mode กำหนดข้อความและปุ่มยืนยัน */}
      <ConfirmDialog
        isOpen={buildingDialog !== null}
        onOpenChange={handleBuildingDialogOpenChange}
        icon={Building2}
        title={editingBuilding ? "แก้ไขชื่ออาคาร" : "เพิ่มอาคาร"}
        description={editingBuilding ? "แก้ไขชื่ออาคารที่เลือก" : "ระบุชื่ออาคารที่ต้องการเพิ่ม"}
        confirmLabel={editingBuilding ? "บันทึก" : "เพิ่ม"}
        onConfirm={saveBuilding}
        showCloseButton
        className="w-112"
      >
        {/* ช่องเดียวของ dialog นี้เก็บชื่ออาคารและแสดง error จาก validation */}
        <label className="mt-2 flex flex-col gap-1.5 text-body font-medium text-fg">
          ชื่ออาคาร
          <Input
            aria-label="ชื่ออาคาร"
            value={buildingName}
            maxLength={60}
            error={Boolean(buildingError)}
            onChange={(event) => handleBuildingNameChange(event.target.value)}
            placeholder="เช่น อาคารB"
          />
          {buildingError && <span role="alert" className="text-label text-danger">{buildingError}</span>}
        </label>
      </ConfirmDialog>

      {/* Confirm dialog ลบอาคาร; คำอธิบายแจ้งผลกระทบต่อประเภทและค่าจอด */}
      <ConfirmDialog
        isOpen={deleteBuildingTarget !== null}
        onOpenChange={handleDeleteBuildingDialogOpenChange}
        icon={Trash2}
        iconTone="danger"
        title={`ลบ ${deleteBuildingTarget?.name ?? "อาคาร"}?`}
        description="ประเภทช่องจอดและค่าจอดที่ผูกกับอาคารนี้จะถูกลบด้วย"
        confirmLabel="ลบอาคาร"
        confirmVariant="danger-solid"
        onConfirm={confirmDeleteBuilding}
        showCloseButton
      />

      {/* Dialog เพิ่มหรือแก้ประเภท; ฟอร์มแยกเป็น SlotTypeForm เพื่อให้อ่านง่าย */}
      <ConfirmDialog
        isOpen={slotTypeDialog !== null}
        onOpenChange={handleSlotTypeDialogOpenChange}
        icon={SquareParking}
        title={editing ? "แก้ไขประเภทช่องจอด" : "เพิ่มประเภทช่องจอด"}
        description={editing
          ? `${editing.name} · ใช้อยู่ ${usageCounts.get(editing.id) ?? 0} ช่อง`
          : "ประเภทใหม่ยังไม่มีช่องที่ใช้อยู่"}
        confirmLabel={editing ? "บันทึก" : "เพิ่มประเภท"}
        onConfirm={saveType}
        showCloseButton
        className="w-140 max-h-dvh overflow-y-auto"
      >
        <SlotTypeForm draft={draft} onChange={setDraft} error={error} />
      </ConfirmDialog>

      {/* Confirm dialog ลบประเภทที่เลือกจากตาราง */}
      <ConfirmDialog
        isOpen={deleteTarget !== null}
        onOpenChange={handleDeleteSlotTypeDialogOpenChange}
        icon={Trash2}
        iconTone="danger"
        title={`ลบประเภท ${deleteTarget?.name ?? ""}?`}
        description="ประเภทนี้จะถูกลบถาวรและไม่สามารถเลือกสร้างช่องจอดได้อีก"
        confirmLabel="ลบประเภท"
        confirmVariant="danger-solid"
        onConfirm={confirmDelete}
        showCloseButton
      />
    </>
  );
}
