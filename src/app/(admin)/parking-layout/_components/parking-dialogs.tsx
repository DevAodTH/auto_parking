"use client";

import { Layers, Plus, Rows3, SquareParking } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { Dialog, Heading, Modal, ModalOverlay } from "react-aria-components";

import { Button } from "@/components/tailgrids/core/button";
import { Input } from "@/components/tailgrids/core/input";
import { SegmentedControl } from "@/components/tailgrids/core/segmented-control";
import type { Building, Floor, Slot } from "@/db/floors/floors";
import type { SlotType } from "@/db/slot-types/slot-types";
import { cn } from "@/utils/cn";
import { newSessionId } from "@/utils/id";

import { ParkingSelect } from "./parking-select";
import { GRID_SIZE_METRES, gridCells } from "./parking-grid";
import { MAX_SLOT_ID_LENGTH, type CapacityViolation } from "@/db/floors/layout-settings";
import { nextSlotId } from "./parking-editor-model";

type Rectangle = { x: number; y: number; width: number; length: number };
type Direction = "horizontal" | "vertical";

function overlaps(a: Rectangle, b: Rectangle): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.length && a.y + a.length > b.y;
}

function slotBounds(slot: Slot): Rectangle {
  const radians = slot.rotation * Math.PI / 180;
  const width = Math.abs(slot.width * Math.cos(radians)) + Math.abs(slot.length * Math.sin(radians));
  const length = Math.abs(slot.width * Math.sin(radians)) + Math.abs(slot.length * Math.cos(radians));
  return { x: slot.x + (slot.width - width) / 2, y: slot.y + (slot.length - length) / 2, width, length };
}

/** Arrow artwork is a background; solid objects and existing slots block placement. */
function findRowPosition(floor: Floor, width: number, length: number): { x: number; y: number } | null {
  if (width > floor.width || length > floor.length) return null;
  const obstacles: Rectangle[] = [
    ...floor.slots.map(slotBounds),
    ...floor.objects.filter((object) => object.kind !== "arrow"),
  ];
  const available = (x: number, y: number) =>
    x >= 0 && y >= 0 && x + width <= floor.width && y + length <= floor.length &&
    obstacles.every((obstacle) => !overlaps({ x, y, width, length }, obstacle));
  const preferred = floor.slots.length === 0 ? { x: 1, y: 1 } : { x: 4, y: 10 };
  if (available(preferred.x, preferred.y)) return preferred;
  const rows = Math.floor((floor.length - length) / GRID_SIZE_METRES);
  const columns = Math.floor((floor.width - width) / GRID_SIZE_METRES);
  for (let row = 0; row <= rows; row++) {
    const y = row * GRID_SIZE_METRES;
    for (let column = 0; column <= columns; column++) {
      const x = column * GRID_SIZE_METRES;
      if (available(x, y)) return { x, y };
    }
  }
  return null;
}

function rowPreview(floor: Floor, type: SlotType | undefined, prefix: string, first: string, total: string, direction: Direction) {
  const start = Number(first);
  const count = Number(total);
  if (!prefix) return { error: "กรุณาระบุ Prefix" };
  if (!Number.isSafeInteger(start) || start < 1 || !first.trim() || start > Number.MAX_SAFE_INTEGER - 100) {
    return { error: "เลขเริ่มต้องเป็นจำนวนเต็มตั้งแต่ 1 ขึ้นไป" };
  }
  if (!Number.isSafeInteger(count) || count < 1 || count > 100 || !total.trim()) {
    return { error: "จำนวนช่องต้องเป็นจำนวนเต็มตั้งแต่ 1–100 ช่อง" };
  }
  if (!type) return { error: "กรุณาเลือกประเภทช่องจอด" };
  const ids = Array.from({ length: count }, (_, index) => `${prefix}-${String(start + index).padStart(2, "0")}`);
  if (ids.some((id) => id.length > MAX_SLOT_ID_LENGTH)) return { error: `เลขช่องจอดต้องไม่เกิน ${MAX_SLOT_ID_LENGTH} ตัวอักษร กรุณาลด Prefix หรือเลขเริ่ม` };
  const used = new Set(floor.slots.map((slot) => slot.id.toUpperCase()));
  const duplicate = ids.find((id) => used.has(id));
  if (duplicate) return { error: `เลขช่อง ${duplicate} มีอยู่แล้วในชั้น ${floor.name}` };
  const width = direction === "horizontal" ? type.width * count : type.width;
  const length = direction === "vertical" ? type.length * count : type.length;
  const position = findRowPosition(floor, width, length);
  if (!position) return { error: "หาพื้นที่วางแถวไม่พบ กรุณาลดจำนวนช่องจอด" };
  const slots: Slot[] = ids.map((id, index) => ({
    id,
    type: type.id,
    x: position.x + (direction === "horizontal" ? index * type.width : 0),
    y: position.y + (direction === "vertical" ? index * type.length : 0),
    width: type.width,
    length: type.length,
    rotation: 0,
    status: "unknown",
  }));
  return { error: "", slots, width, length, ids };
}

export function RowDialog({ open, onOpenChange, floor, slotTypes, buildingName = "", remaining = {}, onPlace }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  floor: Floor;
  slotTypes: readonly SlotType[];
  buildingName?: string;
  remaining?: Readonly<Record<string, number>>;
  onPlace: (next: Floor) => void;
}) {
  return (
    <ModalOverlay isOpen={open} onOpenChange={onOpenChange} isDismissable className={cn("fixed inset-0 z-50 flex items-center justify-center bg-overlay p-4")}>
      <Modal className={cn("max-h-full w-105 max-w-full overflow-y-auto rounded-modal border border-line bg-surface shadow-modal outline-none")}>
        <Dialog className={cn("outline-none")}>
          {open && <RowForm key={floor.id} floor={floor} slotTypes={slotTypes} buildingName={buildingName} remaining={remaining} onClose={() => onOpenChange(false)} onPlace={onPlace} />}
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

function RowForm({ floor, slotTypes, buildingName, remaining, onClose, onPlace }: { floor: Floor; slotTypes: readonly SlotType[]; buildingName: string; remaining: Readonly<Record<string, number>>; onClose: () => void; onPlace: (next: Floor) => void }) {
  const [typeId, setTypeId] = useState(slotTypes[0]?.id ?? "");
  const [prefix, setPrefix] = useState("E");
  const [first, setFirst] = useState(() => nextSlotId(floor, "E").split("-").at(-1)!);
  const [total, setTotal] = useState(() => String(Math.min(16, Math.max(1, remaining[slotTypes[0]?.id] ?? 16))));
  const [direction, setDirection] = useState<Direction>("horizontal");
  const type = slotTypes.find((item) => item.id === typeId) ?? slotTypes[0];
  const preview = useMemo(() => rowPreview(floor, type, prefix, first, total, direction), [floor, type, prefix, first, total, direction]);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (preview.error || !preview.slots) return;
    onPlace({ ...floor, slots: [...floor.slots, ...preview.slots] });
    onClose();
  };
  const count = Number(total);
  const start = Number(first);
  const last = start + count - 1;
  const example = Number.isSafeInteger(start) && start > 0 && Number.isSafeInteger(count) && count > 0 && count <= 100
    ? count === 1
      ? `${prefix}-${String(start).padStart(2, "0")}`
      : `${prefix}-${String(start).padStart(2, "0")}, ${prefix}-${String(start + 1).padStart(2, "0")}${count > 2 ? ` … ${prefix}-${String(last).padStart(2, "0")}` : ""}`
    : "";

  return (
    <form noValidate onSubmit={submit} className={cn("flex flex-col gap-4 p-4")}>
      <div className={cn("flex items-center gap-2")}>
        <Rows3 size={16} aria-hidden className={cn("text-fg-2")} />
        <Heading slot="title" className={cn("text-title font-semibold text-fg")}>สร้างช่องจอดเป็นแถว</Heading>
      </div>
      <p className={cn("text-label text-fg-2 tabular-nums")}>{buildingName} · ชั้น {floor.name} · พื้นที่ {floor.width} × {floor.length} ม.</p>
      <p className={cn("text-caption text-fg-3")}>เลือกจำนวนช่องที่จะสร้างต่อเนื่องกัน ระบบจะหาพื้นที่ว่างและรันเลขตาม Prefix ให้อัตโนมัติ</p>
      <div className={cn("flex flex-col gap-1.5")}>
        <p className={cn("text-label font-medium text-fg-2")}>ประเภทช่องจอด</p>
        <ParkingSelect label="ประเภทช่องจอด" options={slotTypes.map((item) => ({ id: item.id, label: item.name }))} value={type?.id ?? ""} onChange={setTypeId} icon={SquareParking} className={cn("w-full")} />
      </div>
      <div className={cn("grid grid-cols-3 gap-2")}>
        <div className={cn("flex min-w-0 flex-col gap-1.5")}>
          <label htmlFor="parking-row-prefix" className={cn("text-label font-medium text-fg-2")}>Prefix</label>
          <Input id="parking-row-prefix" maxLength={8} value={prefix} onChange={(event) => setPrefix(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} autoComplete="off" />
        </div>
        <div className={cn("flex min-w-0 flex-col gap-1.5")}>
          <label htmlFor="parking-row-first" className={cn("text-label font-medium text-fg-2")}>เลขเริ่ม</label>
          <Input id="parking-row-first" type="number" min={1} step={1} inputMode="numeric" value={first} onChange={(event) => setFirst(event.target.value)} className={cn("tabular-nums")} />
        </div>
        <div className={cn("flex min-w-0 flex-col gap-1.5")}>
          <label htmlFor="parking-row-count" className={cn("text-label font-medium text-fg-2")}>จำนวน</label>
          <Input id="parking-row-count" type="number" min={1} max={100} step={1} inputMode="numeric" value={total} onChange={(event) => setTotal(event.target.value)} className={cn("tabular-nums")} />
        </div>
      </div>
      <SegmentedControl<Direction> aria-label="ทิศทางแถวช่องจอด" options={[{ value: "horizontal", label: "แนวนอน" }, { value: "vertical", label: "แนวตั้ง" }]} value={direction} onChange={setDirection} size="md" />
      <div className={cn("flex flex-col gap-1 rounded-lg bg-subtle px-3 py-2.5 text-label text-fg-2 tabular-nums")}>
        <p className={cn("break-words")}>ตัวอย่าง: {example || "กรอกข้อมูลแถวช่องจอด"}</p>
        {type && <p>ต่อช่องจอด: {gridCells(type.width)} × {gridCells(type.length)} ช่องตาราง</p>}
        {type && remaining[type.id] !== undefined && <p>อาคารนี้เพิ่มประเภท {type.name} ได้อีก {remaining[type.id]} ช่อง (รวมทุกชั้น)</p>}
        <p className={cn("text-caption text-fg-3")}>1 ช่องตาราง = {GRID_SIZE_METRES} × {GRID_SIZE_METRES} ม.</p>
        {type && Number.isFinite(count) && count > 0 && count <= 100 && (
          <p className={cn("text-caption text-fg-3")}>
            {direction === "horizontal" ? type.width * count : type.width} × {direction === "vertical" ? type.length * count : type.length} ม.
          </p>
        )}
      </div>
      {preview.error && <p id="parking-row-error" role="alert" className={cn("text-label text-danger")}>{preview.error}</p>}
      <div className={cn("flex justify-end gap-2 border-t border-line pt-3")}>
        <Button variant="secondary" size="sm" onClick={onClose}>ยกเลิก</Button>
        <Button type="submit" size="sm" icon={Rows3} disabled={Boolean(preview.error)} aria-describedby={preview.error ? "parking-row-error" : undefined}>สร้าง {Number.isSafeInteger(count) && count > 0 ? count : 0} ช่องจอด</Button>
      </div>
    </form>
  );
}

export function CapacityDialog({ violation, typeName, onClose }: { violation: CapacityViolation | null; typeName: string; onClose: () => void }) {
  return <ModalOverlay isOpen={violation !== null} onOpenChange={(open) => { if (!open) onClose(); }} isDismissable className={cn("fixed inset-0 z-50 flex items-center justify-center bg-overlay p-4")}><Modal className={cn("w-105 max-w-full rounded-modal bg-surface p-6 shadow-modal outline-none")}><Dialog className={cn("flex flex-col gap-4 outline-none")}><Heading slot="title" className={cn("text-lead font-semibold text-fg")}>จำนวนช่องจอดประเภทนี้ถึงขีดจำกัดแล้ว</Heading>{violation && <p className={cn("text-body text-fg-2 tabular-nums")}>{violation.building} กำหนดประเภท {typeName} ได้สูงสุด {violation.limit} ช่อง รวมทุกชั้น ปัจจุบันใช้ {violation.used} ช่อง การทำรายการนี้จะเป็น {violation.requested} ช่อง กรุณาลดจำนวนหรือเพิ่มจำนวนที่ System Settings</p>}<Button className={cn("self-end")} onClick={onClose}>ตกลง</Button></Dialog></Modal></ModalOverlay>;
}

export function AddFloorDialog({ open, onOpenChange, building, onAdd }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  building: Building;
  onAdd: (floor: Floor) => void;
}) {
  return (
    <ModalOverlay isOpen={open} onOpenChange={onOpenChange} isDismissable className={cn("fixed inset-0 z-50 flex items-center justify-center bg-overlay p-4")}>
      <Modal className={cn("max-h-full w-130 max-w-full overflow-y-auto rounded-modal bg-surface shadow-modal outline-none")}>
        <Dialog className={cn("outline-none")}>
          {open && <AddFloorForm building={building} onClose={() => onOpenChange(false)} onAdd={onAdd} />}
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

function nextFloorName(building: Building): string {
  const numbers = building.floors.map((floor) => /^B(\d+)$/i.exec(floor.name)).filter((match) => match !== null).map((match) => Number(match[1]));
  return `B${Math.max(0, ...numbers) + 1}`;
}

function AddFloorForm({ building, onClose, onAdd }: { building: Building; onClose: () => void; onAdd: (floor: Floor) => void }) {
  const [name, setName] = useState(() => nextFloorName(building));
  const [order, setOrder] = useState(() => String(Math.max(0, ...building.floors.map((floor) => floor.order)) + 1));
  const [width, setWidth] = useState("48");
  const [length, setLength] = useState("32");
  const trimmedName = name.trim();
  const orderValue = Number(order);
  const widthValue = Number(width);
  const lengthValue = Number(length);
  const nameError = !trimmedName ? "กรุณาระบุชื่อชั้น" : building.floors.some((floor) => floor.name.toLowerCase() === trimmedName.toLowerCase()) ? "ชื่อชั้นนี้มีอยู่แล้ว" : "";
  const orderError = !order.trim() || !Number.isSafeInteger(orderValue) || orderValue < 0 ? "ลำดับชั้นต้องเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป" : "";
  const widthError = !width.trim() || !Number.isFinite(widthValue) || widthValue < 1 || widthValue > 200 ? "ระบุความกว้างตั้งแต่ 1–200 เมตร" : "";
  const lengthError = !length.trim() || !Number.isFinite(lengthValue) || lengthValue < 1 || lengthValue > 200 ? "ระบุความยาวตั้งแต่ 1–200 เมตร" : "";
  const invalid = Boolean(nameError || orderError || widthError || lengthError);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (invalid) return;
    onAdd({ id: newSessionId(), name: trimmedName, order: orderValue, width: widthValue, length: lengthValue, slots: [], objects: [] });
    onClose();
  };

  return (
    <form noValidate onSubmit={submit} className={cn("flex flex-col gap-5 p-6")}>
      <div className={cn("flex items-center gap-3")}>
        <span className={cn("grid size-11 shrink-0 place-items-center rounded-full bg-primary-soft text-primary")}><Layers size={22} aria-hidden /></span>
        <div className={cn("flex min-w-0 flex-col gap-0.5")}>
          <Heading slot="title" className={cn("text-h3 font-semibold text-fg")}>เพิ่มชั้นจอดรถ</Heading>
          <p className={cn("text-body text-fg-2")}>{building.name}</p>
        </div>
      </div>
      <div className={cn("grid grid-cols-2 gap-4")}>
        <div className={cn("flex min-w-0 flex-col gap-1.5")}>
          <label htmlFor="parking-floor-name" className={cn("text-body font-medium text-fg")}>ชื่อชั้น <span className={cn("text-danger")}>*</span></label>
          <Input id="parking-floor-name" required value={name} error={Boolean(nameError)} aria-describedby="parking-floor-name-hint" onChange={(event) => setName(event.target.value)} />
          <p id="parking-floor-name-hint" role={nameError ? "alert" : undefined} className={cn("text-caption", nameError ? "text-danger" : "text-fg-3")}>{nameError || "เช่น B2, 1F, Rooftop"}</p>
        </div>
        <div className={cn("flex min-w-0 flex-col gap-1.5")}>
          <label htmlFor="parking-floor-order" className={cn("text-body font-medium text-fg")}>ลำดับชั้น <span className={cn("text-danger")}>*</span></label>
          <Input id="parking-floor-order" required type="number" min={0} step={1} inputMode="numeric" value={order} error={Boolean(orderError)} aria-describedby="parking-floor-order-hint" onChange={(event) => setOrder(event.target.value)} className={cn("tabular-nums")} />
          <p id="parking-floor-order-hint" role={orderError ? "alert" : undefined} className={cn("text-caption", orderError ? "text-danger" : "text-fg-3")}>{orderError || "เรียงจากน้อยไปมาก"}</p>
        </div>
      </div>
      <div className={cn("flex flex-col gap-2")}>
        <h3 className={cn("text-body font-medium text-fg")}>ขนาดพื้นที่ (กว้าง × ยาว) <span className={cn("text-danger")}>*</span></h3>
        <div className={cn("flex items-center gap-2")}>
          <Input aria-label="ความกว้างพื้นที่" required type="number" min={1} max={200} step={0.1} inputMode="decimal" value={width} error={Boolean(widthError)} aria-describedby="parking-floor-size-hint" onChange={(event) => setWidth(event.target.value)} className={cn("min-w-0 flex-1 tabular-nums")} />
          <span aria-hidden className={cn("text-body text-fg-3")}>×</span>
          <Input aria-label="ความยาวพื้นที่" required type="number" min={1} max={200} step={0.1} inputMode="decimal" value={length} error={Boolean(lengthError)} aria-describedby="parking-floor-size-hint" onChange={(event) => setLength(event.target.value)} className={cn("min-w-0 flex-1 tabular-nums")} />
          <span className={cn("shrink-0 text-body text-fg-2")}>เมตร</span>
        </div>
        <p id="parking-floor-size-hint" role={widthError || lengthError ? "alert" : undefined} className={cn("text-caption tabular-nums", widthError || lengthError ? "text-danger" : "text-fg-3")}>
          {widthError || lengthError || `ใช้กำหนดขอบเขตผังและสเกลพื้นที่จริง · พื้นที่ ${(widthValue * lengthValue).toLocaleString("en-US", { maximumFractionDigits: 2 })} ตร.ม.`}
        </p>
      </div>
      <footer className={cn("flex justify-end gap-2 border-t border-line pt-4")}>
        <Button variant="secondary" onClick={onClose}>ยกเลิก</Button>
        <Button type="submit" icon={Plus} disabled={invalid}>เพิ่มชั้น</Button>
      </footer>
    </form>
  );
}
