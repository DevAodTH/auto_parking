"use client";

import { Building2, SquareParking, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { SlotIcon } from "@/components/tailgrids/core/slot-icon";
import { BUILTIN_SLOT_ICONS } from "@/db/slot-icons/slot-icons";
import { getCustomSlotIcons } from "@/db/slot-icons/slot-icons-store";
import { SlotIconLibrary, type IconEditorTarget } from "./slot-icon-library";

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
import { slotCapacity } from "@/db/floors/layout-settings";
import { useParkingLayout } from "@/db/floors/parking-layout-store";
import {
  addParkingLotType,
  deleteParkingLotType,
  updateParkingLotType,
  useParkingLotTypes,
} from "@/db/parking-lot-types/parking-lot-types-store";
import type { ParkingLotType } from "@/db/parking-lot-types/parking-lot-types";
import { initializeSlotCapacities, setSettings, useSettings } from "@/db/settings/settings";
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
  SlotTypeForm,
  type SlotTypeDraft,
  typeToDraft,
} from "./slot-type-form";
import {
  logSettingsAction,
  type SettingsAuditChange as AuditChange,
} from "../setting-functions";
type SlotTypeDialogState =
  | { mode: "add" } // ไม่มีรายการเดิมให้แก้
  | { mode: "edit"; slotType: SlotType }; // เก็บรายการเดิมไว้ใช้เติมฟอร์มและทำ Audit
type BuildingDialogState =
  | { mode: "add" } // เปิดฟอร์มด้วยชื่อว่าง
  | { mode: "edit"; building: ParkingLotType }; // จำอาคารเป้าหมายระหว่างแก้ชื่อ

// นับจำนวนช่องใช้งานจากผังปัจจุบัน ไม่ใช่จากยอดที่ผู้ดูแลกำหนดไว้ใน Settings
function getUsageCounts(buildings: readonly Building[]): ReadonlyMap<string, number> {
  const counts = new Map<string, number>();
  // เดินผังทุกอาคาร/ชั้น/ช่อง แล้วสะสมตาม slot.type ซึ่งเป็น ID ของประเภทช่อง
  for (const building of buildings) {
    for (const floor of building.floors) {
      for (const slot of floor.slots) {
        counts.set(slot.type, (counts.get(slot.type) ?? 0) + 1);
      }
    }
  }
  return counts;
}

// เลือกประเภทของอาคารที่กำลังเปิด; ข้อมูลเก่าที่ไม่มี building ID ถือว่าอยู่กับอาคารแรก
function getTypesForBuilding(
  types: readonly SlotType[],
  buildingId: string | undefined,
  defaultBuildingId: string | undefined,
): readonly SlotType[] {
  // ไม่มีอาคารที่เลือกก็ไม่มีรายการให้กรอง; caller จะแสดงสถานะว่างแทน
  if (!buildingId) return [];
  return types.filter(
    // รองรับข้อมูลใหม่ที่มี parkingLotTypeId และ seed เก่าที่ผูกกับอาคารแรกโดยปริยาย
    (type) =>
      type.parkingLotTypeId === buildingId ||
      (type.parkingLotTypeId === undefined && buildingId === defaultBuildingId),
  );
}

// ค่าจำนวนทั้งหมดที่ผู้ดูแลกำหนดมาก่อนมีลำดับแรก; ถ้าไม่มี ใช้จำนวนช่องในผังเป็น fallback
function getTotalSlots(
  slotTypeId: string,
  settingsTotals: Readonly<Record<string, number>>,
  usageCounts: ReadonlyMap<string, number>,
): number {
  // ค่าที่ผู้ดูแลตั้งมาก่อน; ถ้าไม่มีจึงใช้จำนวนที่นับจากผัง และสุดท้ายใช้ศูนย์
  void usageCounts;
  return slotCapacity(settingsTotals, slotTypeId);
}

// สร้างรายการ field ที่เปลี่ยนระหว่างก่อน/หลัง เพื่อส่งต่อให้ Audit Log
function getSlotTypeChanges(
  before: SlotType,
  after: Omit<SlotType, "id">,
  beforeTotal: number,
  afterTotal: number,
  beforeBuildingName: string,
  afterBuildingName: string,
): AuditChange[] {
  const changes: AuditChange[] = [];
  // ตรวจทีละฟิลด์ เพื่อให้ log แสดงเฉพาะสิ่งที่ผู้ดูแลแก้จริง
  if (before.name !== after.name) {
    changes.push({ field: "ชื่อประเภท", before: before.name, after: after.name });
  }
  if (before.icon !== after.icon) {
    changes.push({ field: "ไอคอน", before: before.icon, after: after.icon });
  }
  if (before.color !== after.color) {
    changes.push({ field: "สี", before: before.color, after: after.color });
  }
  if (before.width !== after.width) {
    changes.push({
      field: "ความกว้าง",
      before: `${before.width} ม.`,
      after: `${after.width} ม.`,
    });
  }
  if (before.length !== after.length) {
    changes.push({
      field: "ความยาว",
      before: `${before.length} ม.`,
      after: `${after.length} ม.`,
    });
  }
  if (before.parkingLotTypeId !== after.parkingLotTypeId) {
    changes.push({
      field: "อาคาร",
      before: beforeBuildingName,
      after: afterBuildingName,
    });
  }
  if (beforeTotal !== afterTotal) {
    changes.push({
      field: "จำนวนช่องทั้งหมด",
      before: `${beforeTotal} ช่อง`,
      after: `${afterTotal} ช่อง`,
    });
  }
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
  // แหล่งข้อมูลที่สังเกตการเปลี่ยนแปลงจาก browser stores
  const allTypes = useSlotTypes();
  const parkingLotTypes = useParkingLotTypes();
  const buildings = useParkingLayout();
  const settings = useSettings();
  // คำนวณจำนวนครั้งเดียวแล้วใช้ทั้งตาราง ฟอร์ม และรายละเอียดลบ
  const usageCounts = useMemo(() => getUsageCounts(buildings), [buildings]);
  useEffect(() => {
    initializeSlotCapacities(Object.fromEntries(allTypes.map((type) => [type.id, usageCounts.get(type.id) ?? 0])));
  }, [allTypes, usageCounts]);

  // ถ้ายังไม่ได้เลือกอาคาร ให้แสดงอาคารแรกในรายการเป็นค่าเริ่มต้น
  // ค่าเริ่มต้นว่างช่วยให้ selectedBuilding fallback ไปยังอาคารแรก
  const [buildingId, setBuildingId] = useState("");
  const selectedBuilding =
    parkingLotTypes.find((building) => building.id === buildingId) ??
    parkingLotTypes[0];
  const types = getTypesForBuilding(
    allTypes,
    selectedBuilding?.id,
    parkingLotTypes[0]?.id,
  );
  // draft/error ใช้เฉพาะ dialog ประเภทช่องจอด; ค่าจะยังไม่เปลี่ยนใน store จน saveType
  const [draft, setDraft] = useState<SlotTypeDraft>(EMPTY_DRAFT);
  const [error, setError] = useState("");
  const [iconEditing, setIconEditing] = useState<IconEditorTarget>(null);
  const [returnToType, setReturnToType] = useState<SlotTypeDialogState | null>(null);
  // targets เก็บรายการที่ผู้ใช้ยืนยันจะลบ เพื่อให้ dialog แสดงชื่อและรอการยืนยัน
  const [deleteTarget, setDeleteTarget] = useState<SlotType | null>(null);
  const [slotTypeDialog, setSlotTypeDialog] =
    useState<SlotTypeDialogState | null>(null);
  const [buildingDialog, setBuildingDialog] =
    useState<BuildingDialogState | null>(null);
  // dialog ลบอาคาร/ช่องจอดเก็บ target แยกกัน เพื่อยืนยันผลกระทบของแต่ละรายการ
  const [deleteBuildingTarget, setDeleteBuildingTarget] = useState<ParkingLotType | null>(null);
  // draft ชื่อและ error ของ dialog อาคาร แยกจาก draft ประเภทช่องจอด
  const [buildingName, setBuildingName] = useState("");
  const [buildingError, setBuildingError] = useState("");
  // ค่าที่กำลังแก้จาก union state ทำให้ dialog ใช้ร่วมกันระหว่างเพิ่มและแก้ไขได้
  const editing =
    slotTypeDialog?.mode === "edit" ? slotTypeDialog.slotType : null;
  const editingBuilding =
    buildingDialog?.mode === "edit" ? buildingDialog.building : null;
  function openAdd() {
    // ประเภทช่องจอดต้องสังกัดอาคาร; ไม่มีอาคารจึงยังเปิดฟอร์มเพิ่มไม่ได้
    if (!selectedBuilding) {
      setError("กรุณาเพิ่มอาคารก่อนเพิ่มประเภทช่องจอด");
      return;
    }
    // เริ่มจากค่าเริ่มต้นใหม่เสมอ ไม่ใช้ draft ที่ค้างจาก dialog ก่อนหน้า
    setDraft(EMPTY_DRAFT);
    setError("");
    setSlotTypeDialog({ mode: "add" });
  }
  function openEdit(slotType: SlotType) {
    // เติมฟอร์มด้วยค่าที่บันทึกแล้วและจำนวนรวมจาก Settings/ผังปัจจุบัน
    const totalSlots = getTotalSlots(
      slotType.id,
      settings.totalSlotsByType,
      usageCounts,
    );
    // typeToDraft แปลง number เป็นข้อความให้ input ควบคุมค่าได้ขณะพิมพ์
    setDraft(typeToDraft(slotType, totalSlots));
    setError("");
    setSlotTypeDialog({ mode: "edit", slotType });
  }
  function openAddBuilding() {
    // เริ่มรายการใหม่ด้วยชื่อว่างและล้าง validation ของ dialog รอบก่อน
    setBuildingDialog({ mode: "add" });
    setBuildingName("");
    setBuildingError("");
  }
  function openEditBuilding() {
    // จำอาคารปัจจุบันทั้งตัวและชื่อเดิม เพื่อบันทึกการเปลี่ยนชื่อและ Audit
    if (!selectedBuilding) return;
    setBuildingDialog({ mode: "edit", building: selectedBuilding });
    setBuildingName(selectedBuilding.name);
    setBuildingError("");
  }
  function saveBuilding() {
    // ตรวจชื่อก่อนเรียก store; ป้องกันชื่อว่างและชื่อซ้ำโดยไม่สนตัวพิมพ์
    const name = buildingName.trim();
    if (!name) {
      setBuildingError("กรุณากรอกชื่ออาคาร");
      return;
    }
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
      // การแก้ชื่อคง ID เดิม ทำให้ราคาและประเภทช่องจอดยังอ้างอาคารเดิมได้
      if (editingBuilding.name === name) {
        setBuildingDialog(null);
        return;
      }
      updateParkingLotType(editingBuilding.id, name);
      // บันทึกทั้งผู้กระทำและค่าเดิม/ใหม่ เพื่อให้ตรวจสอบย้อนหลังใน Audit Logs
      logSettingsAction({
        actor,
        role,
        action: "แก้ไข",
        detail: `แก้ไขชื่ออาคาร ${editingBuilding.name}`,
        target: `System Settings · ประเภทช่องจอด · ${editingBuilding.id}`,
        title: "แก้ไขชื่ออาคารแล้ว",
        changes: [{ field: "ชื่ออาคาร", before: editingBuilding.name, after: name }],
      });
      onSaved("แก้ไขชื่ออาคารแล้ว");
    } else {
      // store สร้าง ID ใหม่และคืน record เพื่อเลือกอาคารที่เพิ่งเพิ่มเป็นรายการปัจจุบัน
      const created = addParkingLotType(name);
      logSettingsAction({
        actor,
        role,
        action: "สร้าง",
        detail: `เพิ่มอาคาร ${created.name}`,
        target: `System Settings · ประเภทช่องจอด · ${created.id}`,
        title: "เพิ่มอาคารแล้ว",
      });
      // เลือกอาคารที่เพิ่งสร้างเพื่อให้เพิ่มประเภทช่องจอดต่อได้โดยไม่ต้องเลือกซ้ำ
      setBuildingId(created.id);
      onSaved("เพิ่มอาคารแล้ว");
    }
    setBuildingDialog(null);
  }
  function confirmDeleteBuilding() {
    // deleteParkingLotType ลบประเภทลูกและราคาอาคารที่ผูกอยู่ด้วย
    // ผังจอดอยู่คนละ store; การลบนี้ไม่เขียนทับข้อมูลช่องใน floors
    if (!deleteBuildingTarget) return;
    const index = parkingLotTypes.findIndex(
      (building) => building.id === deleteBuildingTarget.id,
    );
    // เก็บข้อมูลก่อนลบไว้ประกอบ Audit; store จะเป็นผู้ลบรายการจริง
    const relatedTypes = getTypesForBuilding(
      allTypes,
      deleteBuildingTarget.id,
      parkingLotTypes[0]?.id,
    );
    const buildingRate =
      settings.pricePerHourByParkingLotType[deleteBuildingTarget.id];
    // store ลบอาคารพร้อมประเภทลูกและ rate; จำนวนช่องที่ตั้งไว้ถูกล้างโดย deleteSlotType
    deleteParkingLotType(deleteBuildingTarget.id);
    const changes: AuditChange[] = [
      { field: "ชื่ออาคาร", before: deleteBuildingTarget.name, after: "ลบแล้ว" },
    ];
    if (relatedTypes.length > 0) {
      changes.push({
        field: "ประเภทช่องจอด",
        before: relatedTypes.map((type) => type.name).join(", "),
        after: "ลบแล้ว",
      });
    }
    if (buildingRate !== undefined) {
      changes.push({
        field: "ค่าจอดต่อชั่วโมง",
        before: `${buildingRate} บาท`,
        after: "ลบแล้ว",
      });
    }
    logSettingsAction({
      actor,
      role,
      action: "ลบ",
      detail: `ลบอาคาร ${deleteBuildingTarget.name} และประเภทช่องจอด ${relatedTypes.length} รายการ`,
      target: `System Settings · ประเภทช่องจอด · ${deleteBuildingTarget.id}`,
      title: "ลบอาคารแล้ว",
      changes,
    });
    const nextBuilding = parkingLotTypes.find(
      (building, currentIndex) => currentIndex !== index,
    );
    // หากลบอาคารที่เปิดอยู่ ให้เลือกอาคารอื่นตัวแรกเพื่อไม่ให้หน้าค้างกับ ID ที่ลบแล้ว
    if (buildingId === deleteBuildingTarget.id) {
      setBuildingId(nextBuilding?.id ?? "");
    }
    setDeleteBuildingTarget(null);
    onSaved("ลบอาคารและข้อมูลที่เกี่ยวข้องแล้ว");
  }
  function saveType() {
    // ข้อมูลฟอร์มเป็น string; ตรวจและแปลงเป็นค่าจริงก่อนส่งเข้า slot type store
    if (!selectedBuilding) {
      setError("กรุณาเพิ่มอาคารก่อนเพิ่มประเภทช่องจอด");
      return;
    }
    // ช่องตัวเลขเก็บเป็น string ระหว่างพิมพ์; แปลงครั้งเดียวก่อนตรวจและ persist
    const selectedIcon = [...BUILTIN_SLOT_ICONS, ...getCustomSlotIcons()].find((icon) => icon.id === draft.icon);
    const name = selectedIcon?.name ?? draft.name.trim();
    const width = Number(draft.width);
    const length = Number(draft.length);
    const totalSlots = Number(draft.totalSlots);
    // ป้องกันชื่อว่าง ขนาดไม่เป็นบวก และจำนวนรวมที่ไม่ใช่จำนวนเต็มตั้งแต่ศูนย์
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
    // ค่ารายการประเภทที่บันทึก; ID อาคารทำให้ราคาและประเภทอยู่ในกลุ่มเดียวกัน
    const values = {
      name,
      parkingLotTypeId: selectedBuilding.id,
      icon: draft.icon,
      color: draft.color,
      width,
      length,
    };
    const duplicate = types.some(
      (item) => item.id !== editing?.id && item.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase(),
    );
    // ชื่อประเภทไม่ซ้ำภายในอาคารที่เลือก; ตอนแก้ยกเว้น ID ของรายการเดิม
    if (duplicate) {
      setError("มีประเภทนี้ในอาคารแล้ว กรุณาเลือกไอคอนประเภทอื่นหรือแก้ไขประเภทเดิม");
      return;
    }
    // อ่านจำนวนเดิมก่อนบันทึกเพื่อให้ Audit แสดง before/after ได้ถูกต้อง
    const previousTotalSlots = editing
      ? getTotalSlots(editing.id, settings.totalSlotsByType, usageCounts)
      : 0;
    // เรียก operation ตามโหมด dialog และเก็บรายการที่ store คืนมา
    let savedType: SlotType;
    try {
      savedType = editing ? updateSlotType(editing.id, values) : addSlotType(values);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ไม่สามารถบันทึกประเภทช่องจอดได้");
      return;
    }

    if (editing) {
      // เปลี่ยนชื่ออาคารเดิม/ใหม่เป็น label อ่านง่ายก่อนบันทึก diff ลง Audit
      const oldBuildingName =
        parkingLotTypes.find(
          (building) => building.id === editing.parkingLotTypeId,
        )?.name ?? parkingLotTypes[0]?.name ?? "ยังไม่ระบุ";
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
      logSettingsAction({
        actor,
        role,
        action: "สร้าง",
        detail: `เพิ่มประเภทช่องจอด ${savedType.name} · ${selectedBuilding.name}`,
        target: `System Settings · ประเภทช่องจอด · ${savedType.id}`,
        title: "เพิ่มประเภทช่องจอดแล้ว",
      });
    }
    // เก็บจำนวนรวมใน Settings แยกจากผัง ซึ่งคำนวณช่องที่ใช้งานจริงจาก useParkingLayout
    const totalSlotsByType = { ...settings.totalSlotsByType };
    // เติมค่าเก่าที่ไม่มีใน Settings จากจำนวนช่องจริง เพื่อไม่ให้ save ประเภทหนึ่งลบข้อมูลอื่น
    for (const slotType of types) {
      if (totalSlotsByType[slotType.id] === undefined) {
        totalSlotsByType[slotType.id] = usageCounts.get(slotType.id) ?? 0;
      }
    }
    totalSlotsByType[savedType.id] = totalSlots;
    // บันทึกจำนวนเป้าหมายแยกจาก slot-types store; Dashboard/รายงานอ่านค่านี้เป็นยอดกำหนด
    setSettings({ ...settings, totalSlotsByType });
    onSaved(editing ? "บันทึกการแก้ไขประเภทช่องจอดแล้ว" : "เพิ่มประเภทช่องจอดแล้ว");
    setSlotTypeDialog(null);
  }
  function confirmDelete() {
    // ลบจาก slot-type store และล้าง capacity ใน Settings ผ่าน deleteSlotType
    // ช่องในผังเป็นข้อมูลคนละ store; handler นี้ไม่ได้แก้ผัง
    if (!deleteTarget) return;
    const removed = deleteTarget;
    const buildingName =
      parkingLotTypes.find(
        (building) => building.id === removed.parkingLotTypeId,
      )?.name ?? parkingLotTypes[0]?.name ?? "";
    deleteSlotType(removed.id);
    // Audit บันทึกชื่อและอาคารก่อนลบ เพราะหลัง store update จะค้น record เดิมไม่พบ
    logSettingsAction({
      actor,
      role,
      action: "ลบ",
      detail: `ลบประเภทช่องจอด ${removed.name} · ${buildingName}`,
      target: `System Settings · ประเภทช่องจอด · ${removed.id}`,
      title: "ลบประเภทช่องจอดแล้ว",
    });
    setDeleteTarget(null);
    onSaved("ลบประเภทช่องจอดแล้ว");
  }
  function handleSlotTypeDialogOpenChange(open: boolean) {
    // ปิด dialog แล้วทิ้ง validation เก่า เพื่อให้เปิดครั้งถัดไปเริ่มสะอาด
    if (!open) {
      setSlotTypeDialog(null);
      setError("");
    }
  }

  function handleBuildingDialogOpenChange(open: boolean) {
    // ล้าง draft ชื่อและ error เมื่อยกเลิก/ปิด dialog
    if (!open) {
      setBuildingDialog(null);
      setBuildingName("");
      setBuildingError("");
    }
  }

  function handleBuildingNameChange(value: string) {
    // การแก้ข้อความใหม่เริ่ม validation รอบใหม่
    setBuildingName(value);
    setBuildingError("");
  }
  function handleDeleteBuildingDialogOpenChange(open: boolean) {
    // เมื่อปิด dialog ให้ล้างเป้าหมายที่เคยเลือกไว้
    if (!open) setDeleteBuildingTarget(null);
  }
  function handleDeleteSlotTypeDialogOpenChange(open: boolean) {
    // เมื่อปิด dialog ให้ล้างเป้าหมายลบประเภท
    if (!open) setDeleteTarget(null);
  }
  function openDeleteBuilding() {
    // เก็บอาคารที่เลือกเพื่อให้ confirmation dialog ระบุรายการก่อนลบ
    if (selectedBuilding) setDeleteBuildingTarget(selectedBuilding);
  }
  function openDeleteSlotType(slotType: SlotType) {
    // ยังไม่ลบทันที; รอผู้ใช้ยืนยันผ่าน ConfirmDialog
    setDeleteTarget(slotType);
  }
  function selectBuilding(id: string) {
    // เปลี่ยนตัวกรองอาคาร; ตารางจะแสดงเฉพาะประเภทที่ผูกกับ ID นี้
    setBuildingId(id);
  }
  return (
    <>

      {/* ตารางอ่านข้อมูลจาก stores; ปุ่มจัดการจะเปิด dialog ที่ทำการตรวจและบันทึก */}
      <section className="overflow-hidden rounded-xl border border-line bg-surface">

        {/* ตัวเลือกอาคารกรองตาราง; ปุ่มเพิ่ม/แก้/ลบอาคารเปลี่ยน parking-lot-types store */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-h3 font-semibold text-fg">ประเภทช่องจอด</h2>
            <p className="mt-1 text-label text-fg-3">จัดการประเภทช่องจอดแยกตามอาคาร</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">

            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label={`เลือกอาคาร: ${selectedBuilding?.name ?? ""}`}
                className="flex h-9 min-w-48 cursor-default items-center gap-2 rounded-md border border-line bg-surface pr-2.5 pl-3 text-control text-fg aria-expanded:border-focus aria-expanded:ring-1 aria-expanded:ring-focus data-focus-visible:border-focus data-focus-visible:ring-1 data-focus-visible:ring-focus"
              >

                <i className="bi bi-building shrink-0 text-control text-fg-2" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-left">
                  {selectedBuilding?.name ?? "เลือกอาคาร"}
                </span>
                <i className="bi bi-chevron-down shrink-0 text-control text-fg-3" aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                aria-label="เลือกอาคาร"
                placement="bottom start"
                className="min-w-52 p-1.5"
              >

                {parkingLotTypes.map((building) => {
                  const selected = building.id === selectedBuilding?.id;
                  return (
                    <DropdownMenuItem
                      key={building.id}
                      id={building.id}
                      textValue={building.name}
                      onAction={() => selectBuilding(building.id)}
                    >
                      <span className="truncate">{building.name}</span>
                      {selected && <i className="bi bi-check-lg ml-auto shrink-0 text-control" aria-hidden="true" />}
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuContent>
            </DropdownMenu>

            <Button size="sm" variant="secondary" aria-label="เพิ่มอาคาร" onClick={openAddBuilding}>
              <i className="bi bi-plus-lg text-control leading-none" aria-hidden="true" />
              เพิ่ม
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={`แก้ไขชื่อ ${selectedBuilding?.name ?? "อาคาร"}`}
              disabled={!selectedBuilding}
              onClick={openEditBuilding}
              className="size-8 p-0"
            >
              <i className="bi bi-pencil text-control leading-none" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-label={`ลบ ${selectedBuilding?.name ?? "อาคาร"}`}
              disabled={!selectedBuilding}
              onClick={openDeleteBuilding}
              className="size-8 p-0"
            >
              <i className="bi bi-trash text-control leading-none" aria-hidden="true" />
            </Button>

            <Button size="sm" onClick={openAdd} disabled={!selectedBuilding}>
              <i className="bi bi-plus-lg text-control leading-none" aria-hidden="true" />
              เพิ่มประเภท
            </Button>
          </div>
        </header>

        {/* ตารางแสดงประเภทที่สังกัดอาคารปัจจุบัน; ไม่มีการแก้จำนวนช่องที่ใช้งานจากหน้านี้ */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-140 border-collapse text-left">

            <thead>
              <tr className="bg-subtle text-label font-medium text-fg-3">
                <th scope="col" className="px-5 py-3">ประเภท</th>
                <th scope="col" className="px-5 py-3">ขนาดตั้งต้น</th>
                <th scope="col" className="px-5 py-3">ช่องที่ใช้อยู่</th>
                <th scope="col" className="px-5 py-3">จำนวนช่องทั้งหมด</th>
                <th scope="col" className="px-5 py-3 text-right">จัดการ</th>
              </tr>
            </thead>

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
              {/* จำนวนช่องใช้งานมาจากผัง ส่วนจำนวนช่องทั้งหมดมาจาก Settings/fallback */}
              {types.map((slotType) => {
                const color = getColor(slotType.color);
                const usage = usageCounts.get(slotType.id) ?? 0;
                const totalSlots = getTotalSlots(
                  slotType.id,
                  settings.totalSlotsByType,
                  usageCounts,
                );
                return (
                  <tr key={slotType.id} className="border-t border-line text-body text-fg">

                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <span className="grid size-9 place-items-center rounded-lg bg-subtle">
                          <SlotIcon icon={slotType.icon} size={18} className={color.text} aria-hidden />
                        </span>
                        <span className="font-medium">{slotType.name}</span>
                      </div>
                    </td>

                    <td className="px-5 py-3 tabular-nums">{slotType.width.toFixed(1)} × {slotType.length.toFixed(1)} ม.</td>

                    <td className="px-5 py-3">
                      {usage > 0 ? (
                        <span>{usage} ช่อง</span>
                      ) : (
                        <span className="text-fg-3">ยังไม่มีช่องที่ใช้</span>
                      )}
                    </td>

                    <td className="px-5 py-3 tabular-nums">{totalSlots} ช่อง</td>

                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          aria-label={`แก้ไข ${slotType.name}`}
                          onClick={() => openEdit(slotType)}
                          className="size-8 p-0"
                        >
                          <i className="bi bi-pencil text-control leading-none" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          aria-label={`ลบ ${slotType.name}`}
                          onClick={() => openDeleteSlotType(slotType)}
                          className="size-8 p-0"
                        >
                          <i className="bi bi-trash text-control leading-none" aria-hidden="true" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <footer className="flex items-start gap-2 border-t border-line bg-subtle px-5 py-3 text-label text-fg-3">
          <i className="bi bi-info-circle mt-0.5 shrink-0 text-label leading-none" aria-hidden="true" />
          ลบประเภทได้ทุกประเภท แม้ยังมีช่องจอดใช้ประเภทนั้นอยู่
        </footer>
      </section>


      <SlotIconLibrary actor={actor} role={role} onSaved={onSaved} editing={iconEditing} onEdit={(target) => {
        setIconEditing(target);
        if (target === null && returnToType) {
          setSlotTypeDialog(returnToType);
          setReturnToType(null);
        }
      }} />

      {/* Dialog อาคาร: saveBuilding ตรวจชื่อ, เขียน store, ลง Audit และแจ้ง parent */}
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


      {/* ต้องยืนยันก่อนลบ เพราะการลบอาคารลบประเภทลูกและราคาเฉพาะอาคารด้วย */}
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


      {/* SlotTypeForm ส่ง draft กลับมา; saveType เป็นจุดแปลง/ตรวจและบันทึกค่าจริง */}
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
        <SlotTypeForm draft={draft} onChange={setDraft} error={error} onAddIcon={() => {
          setReturnToType(slotTypeDialog);
          setSlotTypeDialog(null);
          setIconEditing("new");
        }} />
      </ConfirmDialog>


      {/* การลบประเภทไม่แก้ผังช่องจอด; dialog ช่วยยืนยันก่อนลบรายการประเภท */}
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
