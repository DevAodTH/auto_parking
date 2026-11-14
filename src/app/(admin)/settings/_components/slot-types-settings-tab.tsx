"use client";

import {
  Accessibility,
  Bike,
  Building2,
  CarFront,
  Check,
  ChevronDown,
  Crown,
  Info,
  Pencil,
  Plus,
  SquareParking,
  Trash2,
  Truck,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { createElement, useMemo, useState } from "react";

import { ConfirmDialog } from "@/components/tailgrids/core/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/tailgrids/core/dropdown";
import { Button } from "@/components/tailgrids/core/button";
import { Input } from "@/components/tailgrids/core/input";
import { audit } from "@/db/audit/audit";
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
import { cn } from "@/utils/cn";

const ICONS: readonly { id: string; icon: LucideIcon; label: string }[] = [
  { id: "car", icon: CarFront, label: "รถยนต์ทั่วไป" },
  { id: "zap", icon: Zap, label: "EV" },
  { id: "accessibility", icon: Accessibility, label: "ผู้พิการ" },
  { id: "crown", icon: Crown, label: "VIP" },
  { id: "truck", icon: Truck, label: "รถตู้ / รถใหญ่" },
  { id: "bike", icon: Bike, label: "มอเตอร์ไซค์" },
  { id: "parking", icon: SquareParking, label: "ที่จอดรถ" },
];

const COLORS = [
  { id: "type-general", label: "เทา", dot: "bg-type-general", text: "text-type-general" },
  { id: "type-ev", label: "ฟ้า", dot: "bg-type-ev", text: "text-type-ev" },
  { id: "type-accessible", label: "ม่วง", dot: "bg-type-accessible", text: "text-type-accessible" },
  { id: "type-vip", label: "ส้ม", dot: "bg-type-vip", text: "text-type-vip" },
  { id: "success", label: "เขียว", dot: "bg-success", text: "text-success" },
  { id: "danger", label: "แดง", dot: "bg-danger", text: "text-danger" },
  { id: "warning", label: "น้ำตาลส้ม", dot: "bg-warning", text: "text-warning" },
  { id: "primary", label: "น้ำเงิน", dot: "bg-primary", text: "text-primary" },
] as const;

type SlotTypeDraft = {
  name: string;
  icon: string;
  color: string;
  width: string;
  length: string;
  totalSlots: string;
};

const EMPTY_DRAFT: SlotTypeDraft = {
  name: "",
  icon: "car",
  color: "type-general",
  width: "2.5",
  length: "5.0",
  totalSlots: "0",
};

function getIcon(id: string): LucideIcon {
  return ICONS.find((item) => item.id === id)?.icon ?? SquareParking;
}

function getUsageCounts(buildings: readonly Building[]): ReadonlyMap<string, number> {
  const counts = new Map<string, number>();
  buildings.forEach((building) =>
    building.floors.forEach((floor) =>
      floor.slots.forEach((slot) =>
        counts.set(slot.type, (counts.get(slot.type) ?? 0) + 1),
      ),
    ),
  );
  return counts;
}

function typeToDraft(slotType: SlotType, totalSlots: number): SlotTypeDraft {
  return {
    name: slotType.name,
    icon: slotType.icon,
    color: slotType.color,
    width: String(slotType.width),
    length: String(slotType.length),
    totalSlots: String(totalSlots),
  };
}

function SlotTypeForm({
  draft,
  onChange,
  error,
}: {
  draft: SlotTypeDraft;
  onChange: (draft: SlotTypeDraft) => void;
  error: string;
}) {
  const color = COLORS.find((item) => item.id === draft.color) ?? COLORS[0];
  return (
    <div className="mt-4 flex flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-body font-medium text-fg">
        ชื่อประเภท <span className="text-danger">*</span>
        <Input
          aria-label="ชื่อประเภท"
          value={draft.name}
          maxLength={32}
          onChange={(event) => onChange({ ...draft, name: event.target.value })}
          placeholder="เช่น รถบรรทุก"
        />
      </label>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-body font-medium text-fg">ไอคอน <span className="text-danger">*</span></legend>
        <div className="flex flex-wrap gap-2">
          {ICONS.map(({ id, icon: OptionIcon, label }) => (
            <button
              key={id}
              type="button"
              aria-label={label}
              aria-pressed={draft.icon === id}
              onClick={() => onChange({ ...draft, icon: id })}
              className={cn(
                "grid size-9 place-items-center rounded-lg border",
                draft.icon === id ? "border-primary bg-primary-soft text-primary" : "border-line text-fg-2",
              )}
            >
              <OptionIcon size={18} aria-hidden />
            </button>
          ))}
        </div>
        <p className="text-nano text-fg-3">เลือกจากไอคอน lucide</p>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-body font-medium text-fg">สีไอคอน <span className="text-danger">*</span></legend>
        <div className="flex flex-wrap gap-2.5">
          {COLORS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-label={`สี${item.label}`}
              aria-pressed={draft.color === item.id}
              onClick={() => onChange({ ...draft, color: item.id })}
              className={cn(
                "grid size-7 place-items-center rounded-full",
                draft.color === item.id && "ring-2 ring-primary ring-offset-2 ring-offset-surface",
              )}
            >
              <span className={cn("size-5 rounded-full", item.dot)} />
            </button>
          ))}
        </div>
      </fieldset>

      <label className="flex flex-col gap-1.5 text-body font-medium text-fg">
        ขนาดตั้งต้น (กว้าง × ยาว) <span className="text-danger">*</span>
        <div className="flex min-w-0 items-center gap-2">
          <Input
            aria-label="ความกว้างตั้งต้น"
            type="number"
            min="0.1"
            step="0.1"
            value={draft.width}
            onChange={(event) => onChange({ ...draft, width: event.target.value })}
            className="min-w-0 flex-1"
          />
          <span className="shrink-0 text-fg-3">×</span>
          <Input
            aria-label="ความยาวตั้งต้น"
            type="number"
            min="0.1"
            step="0.1"
            value={draft.length}
            onChange={(event) => onChange({ ...draft, length: event.target.value })}
            className="min-w-0 flex-1"
          />
          <span className="shrink-0 whitespace-nowrap text-label text-fg-3">เมตร</span>
        </div>
        <span className="text-label font-normal text-fg-3">ใช้กับช่องที่สร้างใหม่ ขนาดเปลี่ยนแปลงภายหลังได้</span>
      </label>

      <label className="flex flex-col gap-1.5 text-body font-medium text-fg">
        จำนวนช่องทั้งหมด
        <Input
          aria-label="จำนวนช่องทั้งหมด"
          type="number"
          min="0"
          step="1"
          value={draft.totalSlots}
          onChange={(event) => onChange({ ...draft, totalSlots: event.target.value })}
        />
        <span className="text-label font-normal text-fg-3">จำนวนช่องทั้งหมดที่กำหนดสำหรับประเภทนี้</span>
      </label>

      <div className="flex items-center gap-3 rounded-lg bg-primary-soft px-3 py-2.5 text-label text-fg-2">
        <Info size={16} className="shrink-0 text-primary" aria-hidden />
        <span className="min-w-0 flex-1">
          ตัวอย่างบนผัง
          <span className="ml-2 inline-flex items-center gap-1 rounded border border-success bg-success-soft px-2 py-1">
            {createElement(getIcon(draft.icon), { size: 14, className: color.text, "aria-hidden": true })}
            <span className="text-fg">{draft.name || "ประเภทรถ"}</span>
          </span>
        </span>
        <span className="text-label tabular-nums text-fg-3">{draft.width || "0"} × {draft.length || "0"} ม.</span>
      </div>
      {error && <p role="alert" className="text-label text-danger">{error}</p>}
    </div>
  );
}

export function SlotTypesSettingsTab({
  actor,
  role,
  onSaved,
}: {
  actor: string;
  role: "Superadmin" | "Admin";
  onSaved: (message: string) => void;
}) {
  const allTypes = useSlotTypes();
  const parkingLotTypes = useParkingLotTypes();
  const buildings = useParkingLayout();
  const settings = useSettings();
  const usageCounts = useMemo(() => getUsageCounts(buildings), [buildings]);
  const [buildingId, setBuildingId] = useState("");
  const selectedBuilding =
    parkingLotTypes.find((building) => building.id === buildingId) ??
    parkingLotTypes[0];
  const types = allTypes.filter(
    (type) =>
      selectedBuilding !== undefined &&
      (type.parkingLotTypeId === selectedBuilding.id ||
        (type.parkingLotTypeId === undefined &&
          selectedBuilding.id === parkingLotTypes[0]?.id)),
  );
  const [editing, setEditing] = useState<SlotType | null>(null);
  const [draft, setDraft] = useState<SlotTypeDraft>(EMPTY_DRAFT);
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<SlotType | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [buildingDialogOpen, setBuildingDialogOpen] = useState(false);
  const [editingBuilding, setEditingBuilding] = useState<ParkingLotType | null>(null);
  const [deleteBuildingTarget, setDeleteBuildingTarget] = useState<ParkingLotType | null>(null);
  const [buildingName, setBuildingName] = useState("");
  const [buildingError, setBuildingError] = useState("");

  function openAdd() {
    if (!selectedBuilding) {
      setError("กรุณาเพิ่มอาคารก่อนเพิ่มประเภทช่องจอด");
      return;
    }
    setEditing(null);
    setDraft(EMPTY_DRAFT);
    setError("");
    setFormOpen(true);
  }

  function openAddBuilding() {
    setEditingBuilding(null);
    setBuildingName("");
    setBuildingError("");
    setBuildingDialogOpen(true);
  }

  function openEditBuilding() {
    if (!selectedBuilding) return;
    setEditingBuilding(selectedBuilding);
    setBuildingName(selectedBuilding.name);
    setBuildingError("");
    setBuildingDialogOpen(true);
  }

  function saveBuilding() {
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
      if (editingBuilding.name !== name) {
        updateParkingLotType(editingBuilding.id, name);
        audit({
          ip: "127.0.0.1",
          actor,
          role,
          action: "แก้ไข",
          page: "System Settings",
          detail: `แก้ไขชื่ออาคาร ${editingBuilding.name}`,
          target: `System Settings · ประเภทช่องจอด · ${editingBuilding.id}`,
          device: "Admin Web",
          result: "สำเร็จ",
          title: "แก้ไขชื่ออาคารแล้ว",
          changes: [{ field: "ชื่ออาคาร", before: editingBuilding.name, after: name }],
        });
        onSaved("แก้ไขชื่ออาคารแล้ว");
      }
    } else {
      const created = addParkingLotType(name);
      audit({
        ip: "127.0.0.1",
        actor,
        role,
        action: "สร้าง",
        page: "System Settings",
        detail: `เพิ่มอาคาร ${created.name}`,
        target: `System Settings · ประเภทช่องจอด · ${created.id}`,
        device: "Admin Web",
        result: "สำเร็จ",
        title: "เพิ่มอาคารแล้ว",
      });
      setBuildingId(created.id);
      onSaved("เพิ่มอาคารแล้ว");
    }

    setBuildingDialogOpen(false);
    setEditingBuilding(null);
  }

  function confirmDeleteBuilding() {
    if (!deleteBuildingTarget) return;
    const index = parkingLotTypes.findIndex(
      (building) => building.id === deleteBuildingTarget.id,
    );
    const relatedTypes = allTypes.filter(
      (type) =>
        type.parkingLotTypeId === deleteBuildingTarget.id ||
        (type.parkingLotTypeId === undefined &&
          deleteBuildingTarget.id === parkingLotTypes[0]?.id),
    );
    deleteParkingLotType(deleteBuildingTarget.id);
    audit({
      ip: "127.0.0.1",
      actor,
      role,
      action: "ลบ",
      page: "System Settings",
      detail: `ลบอาคาร ${deleteBuildingTarget.name} และประเภทช่องจอด ${relatedTypes.length} รายการ`,
      target: `System Settings · ประเภทช่องจอด · ${deleteBuildingTarget.id}`,
      device: "Admin Web",
      result: "สำเร็จ",
      title: "ลบอาคารแล้ว",
      changes: [
        { field: "ชื่ออาคาร", before: deleteBuildingTarget.name, after: "ลบแล้ว" },
        ...(relatedTypes.length > 0
          ? [{ field: "ประเภทช่องจอด", before: relatedTypes.map((type) => type.name).join(", "), after: "ลบแล้ว" }]
          : []),
        { field: "ค่าจอด", before: "ตั้งค่าไว้หรือใช้ค่าตั้งต้น", after: "ลบแล้ว" },
      ],
    });
    const nextBuilding = parkingLotTypes.find(
      (building, currentIndex) => currentIndex !== index,
    );
    if (buildingId === deleteBuildingTarget.id) {
      setBuildingId(nextBuilding?.id ?? "");
    }
    setDeleteBuildingTarget(null);
    onSaved("ลบอาคารและข้อมูลที่เกี่ยวข้องแล้ว");
  }

  function openEdit(slotType: SlotType) {
    setEditing(slotType);
    const totalSlots =
      settings.totalSlotsByType[slotType.id] ?? usageCounts.get(slotType.id) ?? 0;
    setDraft(typeToDraft(slotType, totalSlots));
    setError("");
    setFormOpen(true);
  }

  function saveType() {
    if (!selectedBuilding) {
      setError("กรุณาเพิ่มอาคารก่อนเพิ่มประเภทช่องจอด");
      return;
    }
    const name = draft.name.trim();
    const width = Number(draft.width);
    const length = Number(draft.length);
    const totalSlots = Number(draft.totalSlots);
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
    if (duplicate) {
      setError("มีชื่อประเภทนี้แล้ว กรุณาใช้ชื่ออื่น");
      return;
    }

    let savedId: string;
    let savedMessage: string;
    const previousTotalSlots = editing
      ? settings.totalSlotsByType[editing.id] ?? usageCounts.get(editing.id) ?? 0
      : 0;

    if (editing) {
      savedId = editing.id;
      savedMessage = "บันทึกการแก้ไขประเภทช่องจอดแล้ว";
      updateSlotType(editing.id, values);
      audit({
        ip: "127.0.0.1",
        actor,
        role,
        action: "แก้ไข",
        page: "System Settings",
        detail: `แก้ไขประเภทช่องจอด ${editing.name}`,
        target: `System Settings · ประเภทช่องจอด · ${editing.id}`,
        device: "Admin Web",
        result: "สำเร็จ",
        title: "แก้ไขประเภทช่องจอด",
        changes: [
          ...(editing.name !== name ? [{ field: "ชื่อประเภท", before: editing.name, after: name }] : []),
          ...(editing.icon !== draft.icon ? [{ field: "ไอคอน", before: editing.icon, after: draft.icon }] : []),
          ...(editing.color !== draft.color ? [{ field: "สี", before: editing.color, after: draft.color }] : []),
          ...(editing.width !== width ? [{ field: "ความกว้าง", before: `${editing.width} ม.`, after: `${width} ม.` }] : []),
          ...(editing.length !== length ? [{ field: "ความยาว", before: `${editing.length} ม.`, after: `${length} ม.` }] : []),
          ...(editing.parkingLotTypeId !== selectedBuilding.id
            ? [{ field: "อาคาร", before: parkingLotTypes.find((building) => building.id === editing.parkingLotTypeId)?.name ?? parkingLotTypes[0]?.name ?? "ยังไม่ระบุ", after: selectedBuilding.name }]
            : []),
          ...(previousTotalSlots !== totalSlots
            ? [{ field: "จำนวนช่องทั้งหมด", before: `${previousTotalSlots} ช่อง`, after: `${totalSlots} ช่อง` }]
            : []),
        ],
      });
    } else {
      const created = addSlotType(values);
      savedId = created.id;
      savedMessage = "เพิ่มประเภทช่องจอดแล้ว";
      audit({
        ip: "127.0.0.1",
        actor,
        role,
        action: "สร้าง",
        page: "System Settings",
        detail: `เพิ่มประเภทช่องจอด ${created.name} · ${selectedBuilding.name}`,
        target: `System Settings · ประเภทช่องจอด · ${created.id}`,
        device: "Admin Web",
        result: "สำเร็จ",
        title: "เพิ่มประเภทช่องจอดแล้ว",
      });
    }

    const totalSlotsByType = { ...settings.totalSlotsByType };
    types.forEach((slotType) => {
      if (totalSlotsByType[slotType.id] === undefined) {
        totalSlotsByType[slotType.id] = usageCounts.get(slotType.id) ?? 0;
      }
    });
    totalSlotsByType[savedId] = totalSlots;
    setSettings({ ...settings, totalSlotsByType });
    onSaved(savedMessage);
    setFormOpen(false);
    setEditing(null);
  }

  function confirmDelete() {
    if (!deleteTarget) return;
    const removed = deleteTarget;
    deleteSlotType(removed.id);
    audit({
      ip: "127.0.0.1",
      actor,
      role,
      action: "ลบ",
      page: "System Settings",
      detail: `ลบประเภทช่องจอด ${removed.name} · ${parkingLotTypes.find((building) => building.id === removed.parkingLotTypeId)?.name ?? parkingLotTypes[0]?.name ?? ""}`,
      target: `System Settings · ประเภทช่องจอด · ${removed.id}`,
      device: "Admin Web",
      result: "สำเร็จ",
      title: "ลบประเภทช่องจอดแล้ว",
    });
    setDeleteTarget(null);
    onSaved("ลบประเภทช่องจอดแล้ว");
  }

  return (
    <>
      <section className="overflow-hidden rounded-xl border border-line bg-surface">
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
                {parkingLotTypes.map((building) => {
                  const selected = building.id === selectedBuilding?.id;
                  return (
                    <DropdownMenuItem
                      key={building.id}
                      id={building.id}
                      textValue={building.name}
                      onAction={() => setBuildingId(building.id)}
                    >
                      <span className="truncate">{building.name}</span>
                      {selected && <Check size={16} aria-hidden className="ml-auto shrink-0" />}
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button size="sm" variant="secondary" icon={Plus} aria-label="เพิ่มอาคาร" onClick={openAddBuilding}>
              เพิ่ม
            </Button>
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
              onClick={() => {
                if (selectedBuilding) setDeleteBuildingTarget(selectedBuilding);
              }}
              className="size-8 p-0"
            />
            <Button size="sm" icon={Plus} onClick={openAdd} disabled={!selectedBuilding}>
              เพิ่มประเภท
            </Button>
          </div>
        </header>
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
              {types.map((slotType) => {
                const color = COLORS.find((item) => item.id === slotType.color) ?? COLORS[0];
                const usage = usageCounts.get(slotType.id) ?? 0;
                const totalSlots = settings.totalSlotsByType[slotType.id] ?? usage;
                return (
                  <tr key={slotType.id} className="border-t border-line text-body text-fg">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <span className="grid size-9 place-items-center rounded-lg bg-subtle">
                          {createElement(getIcon(slotType.icon), { size: 18, className: color.text, "aria-hidden": true })}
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
                          onClick={() => setDeleteTarget(slotType)}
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
        <footer className="flex items-start gap-2 border-t border-line bg-subtle px-5 py-3 text-label text-fg-3">
          <Info size={14} className="mt-0.5 shrink-0" aria-hidden />
          ลบประเภทได้ทุกประเภท แม้ยังมีช่องจอดใช้ประเภทนั้นอยู่
        </footer>
      </section>

      <ConfirmDialog
        isOpen={buildingDialogOpen}
        onOpenChange={(open) => {
          setBuildingDialogOpen(open);
          if (!open) {
            setBuildingName("");
            setBuildingError("");
            setEditingBuilding(null);
          }
        }}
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
            onChange={(event) => {
              setBuildingName(event.target.value);
              setBuildingError("");
            }}
            placeholder="เช่น อาคารB"
          />
          {buildingError && <span role="alert" className="text-label text-danger">{buildingError}</span>}
        </label>
      </ConfirmDialog>

      <ConfirmDialog
        isOpen={deleteBuildingTarget !== null}
        onOpenChange={(open) => !open && setDeleteBuildingTarget(null)}
        icon={Trash2}
        iconTone="danger"
        title={`ลบ ${deleteBuildingTarget?.name ?? "อาคาร"}?`}
        description="ประเภทช่องจอดและค่าจอดที่ผูกกับอาคารนี้จะถูกลบด้วย"
        confirmLabel="ลบอาคาร"
        confirmVariant="danger-solid"
        onConfirm={confirmDeleteBuilding}
        showCloseButton
      />

      <ConfirmDialog
        isOpen={formOpen}
        onOpenChange={(open) => {
          if (!open) {
            setFormOpen(false);
            setEditing(null);
            setError("");
          }
        }}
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

      <ConfirmDialog
        isOpen={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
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
