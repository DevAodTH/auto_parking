"use client";

import {
  Accessibility,
  Bike,
  Car,
  Copy,
  Cpu,
  Crown,
  Info,
  RotateCw,
  SquareParking,
  Trash2,
  Truck,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/tailgrids/core/button";
import { Card } from "@/components/tailgrids/core/card";
import { Checkbox } from "@/components/tailgrids/core/checkbox";
import { Input } from "@/components/tailgrids/core/input";
import type { Floor, Slot, SlotStatus } from "@/db/floors/floors";
import { useSlotTypes } from "@/db/slot-types/slot-types-store";
import { cn } from "@/utils/cn";

import { SlotStatusBadge } from "./floor-overview";
import { ParkingSelect } from "./parking-select";
import { GRID_SIZE_METRES, gridCells } from "./parking-grid";

const TYPE_ICONS: Record<string, LucideIcon> = {
  car: Car,
  zap: Zap,
  accessibility: Accessibility,
  crown: Crown,
  truck: Truck,
  bike: Bike,
  parking: SquareParking,
};

export function SlotEditorPanel({
  floor,
  slot,
  onUpdate,
  onClose,
  onDelete,
  onDuplicate,
  developer = false,
}: {
  floor: Floor;
  slot: Slot;
  onUpdate: (patch: Partial<Slot>) => void;
  onClose: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  developer?: boolean;
}) {
  const slotTypes = useSlotTypes();
  const slotType = slotTypes.find((type) => type.id === slot.type);
  const [name, setName] = useState(slot.id);
  const [nameError, setNameError] = useState("");
  const [width, setWidth] = useState(String(slot.width));
  const [length, setLength] = useState(String(slot.length));
  const [widthError, setWidthError] = useState("");
  const [lengthError, setLengthError] = useState("");
  const sensorStatus = useRef<SlotStatus>(slot.status === "disabled" ? "unknown" : slot.status);

  const saveName = () => {
    const next = name.trim();
    if (!next) {
      setNameError("กรุณาระบุเลขช่องจอด");
      return;
    }
    if (floor.slots.some((item) => item.id !== slot.id && item.id.toLowerCase() === next.toLowerCase())) {
      setNameError(`เลขช่อง ${next} มีอยู่แล้วในชั้น ${floor.name}`);
      return;
    }
    setNameError("");
    setName(next);
    if (next !== slot.id) onUpdate({ id: next });
  };

  const saveSize = (axis: "width" | "length") => {
    const draft = axis === "width" ? width : length;
    const value = Number(draft);
    const maximum = axis === "width" ? floor.width - slot.x : floor.length - slot.y;
    const setError = axis === "width" ? setWidthError : setLengthError;
    if (draft.trim() === "" || !Number.isFinite(value) || value <= 0) {
      setError("กรุณาระบุขนาดมากกว่า 0 เมตร");
      return;
    }
    if (value > maximum) {
      setError(`ขนาดต้องไม่เกินพื้นที่ชั้น ${maximum} เมตร`);
      return;
    }
    setError("");
    if (axis === "width") setWidth(String(value));
    else setLength(String(value));
    if (value !== slot[axis]) onUpdate({ [axis]: value });
  };

  const changeDisabled = (disabled: boolean) => {
    if (disabled) {
      if (slot.status !== "disabled") sensorStatus.current = slot.status;
      onUpdate({ status: "disabled" });
    } else {
      onUpdate({ status: sensorStatus.current });
    }
  };

  return (
    <Card className={cn("flex h-full min-h-0 w-full shrink-0 flex-col gap-4 overflow-hidden p-4 xl:w-80")}>
      <header className={cn("flex items-start justify-between gap-2")}>
        <div className={cn("flex min-w-0 flex-col gap-0.5")}>
          <h2 className={cn("text-lead font-semibold text-fg")}>ตั้งค่าช่องจอด</h2>
          <p className={cn("text-label text-fg-2")}>ชั้น {floor.name} · เลือก 1 ช่อง</p>
        </div>
        <Button variant="ghost" size="sm" aria-label="ปิดการตั้งค่าช่องจอด" onClick={onClose} className={cn("size-8 shrink-0 p-0")}>
          <X size={18} aria-hidden />
        </Button>
      </header>

      <div className={cn("flex items-center gap-4 border-b border-line")}>
        <span className={cn("border-b-2 border-primary px-1 py-2.5 text-body font-semibold text-primary")}>ทั่วไป</span>
        <button type="button" disabled className={cn("flex items-center gap-1.5 border-b-2 border-transparent px-1 py-2.5 text-body font-medium text-fg-3")}>
          <Cpu size={16} aria-hidden />
          IoT
          <span className={cn("rounded-md bg-page px-1.5 py-0.5 text-micro font-medium")}>เร็ว ๆ นี้</span>
        </button>
      </div>

      <div className={cn("flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto")}>
        <div className={cn("flex flex-col gap-1.5")}>
          <label htmlFor="parking-slot-number" className={cn("text-body font-medium text-fg")}>
            เลขช่องจอด <span className={cn("text-danger")}>*</span>
          </label>
          <Input
            id="parking-slot-number"
            required
            value={name}
            error={Boolean(nameError)}
            aria-describedby={nameError ? "parking-slot-number-error parking-slot-number-hint" : "parking-slot-number-hint"}
            onChange={(event) => {
              setName(event.target.value);
              setNameError("");
            }}
            onBlur={saveName}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
            }}
          />
          {nameError && <p id="parking-slot-number-error" role="alert" className={cn("text-label text-danger")}>{nameError}</p>}
          <p id="parking-slot-number-hint" className={cn("text-caption text-fg-3")}>
            ตั้งเอง · ระบบจะเตือนถ้าเลขซ้ำกับช่องอื่นในชั้น {floor.name}
          </p>
        </div>

        <div className={cn("flex flex-col gap-1.5")}>
          <p className={cn("text-body font-medium text-fg")}>
            ประเภทที่จอดรถ <span className={cn("text-danger")}>*</span>
          </p>
          <ParkingSelect
            label="ประเภทที่จอดรถ"
            options={slotTypes.map((type) => ({ id: type.id, label: type.name }))}
            value={slot.type}
            onChange={(type) => onUpdate({ type })}
            icon={TYPE_ICONS[slotType?.icon ?? "parking"] ?? SquareParking}
            className={cn("w-full")}
          />
        </div>

        <div className={cn("flex flex-col gap-2")}>
          <div className={cn("flex items-center justify-between gap-2")}>
            <h3 className={cn("text-body font-medium text-fg")}>ขนาด (เมตร)</h3>
            {slotType && <span className={cn("text-caption text-fg-3")}>ค่าตั้งต้นของ {slotType.name}</span>}
          </div>
          <div className={cn("grid grid-cols-2 gap-3")}>
            <div className={cn("flex min-w-0 flex-col gap-1.5")}>
              <label htmlFor="parking-slot-width" className={cn("text-caption text-fg-2")}>กว้าง</label>
              <Input
                id="parking-slot-width"
                type="number"
                min={0.1}
                max={floor.width - slot.x}
                step={0.1}
                inputMode="decimal"
                value={width}
                error={Boolean(widthError)}
                aria-describedby={widthError ? "parking-slot-width-error parking-slot-grid-size" : "parking-slot-grid-size"}
                onChange={(event) => {
                  setWidth(event.target.value);
                  setWidthError("");
                }}
                onBlur={() => saveSize("width")}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.currentTarget.blur();
                }}
                className={cn("tabular-nums")}
              />
              {widthError && <p id="parking-slot-width-error" role="alert" className={cn("text-label text-danger")}>{widthError}</p>}
            </div>
            <div className={cn("flex min-w-0 flex-col gap-1.5")}>
              <label htmlFor="parking-slot-length" className={cn("text-caption text-fg-2")}>ยาว</label>
              <Input
                id="parking-slot-length"
                type="number"
                min={0.1}
                max={floor.length - slot.y}
                step={0.1}
                inputMode="decimal"
                value={length}
                error={Boolean(lengthError)}
                aria-describedby={lengthError ? "parking-slot-length-error parking-slot-grid-size" : "parking-slot-grid-size"}
                onChange={(event) => {
                  setLength(event.target.value);
                  setLengthError("");
                }}
                onBlur={() => saveSize("length")}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.currentTarget.blur();
                }}
                className={cn("tabular-nums")}
              />
              {lengthError && <p id="parking-slot-length-error" role="alert" className={cn("text-label text-danger")}>{lengthError}</p>}
            </div>
          </div>
          <div id="parking-slot-grid-size" className={cn("flex flex-col gap-0.5 text-caption text-fg-3 tabular-nums")}>
            <p>ช่องจอดนี้: {gridCells(slot.width)} × {gridCells(slot.length)} ช่องตาราง</p>
            <p>1 ช่องตาราง = {GRID_SIZE_METRES} × {GRID_SIZE_METRES} ม.</p>
          </div>
        </div>

        <div className={cn("flex flex-col gap-2")}>
          <div className={cn("flex items-center justify-between gap-3")}>
            <h3 className={cn("text-body font-medium text-fg")}>การหมุน</h3>
            <span className={cn("text-label text-fg-2 tabular-nums")}>{slot.rotation}°</span>
          </div>
          <div className={cn("flex items-center gap-2")}>
            <Button variant="secondary" size="sm" icon={RotateCw} onClick={() => onUpdate({ rotation: (slot.rotation + 90) % 360 })}>หมุน 90°</Button>
            <Button variant="secondary" size="sm" icon={RotateCw} onClick={() => onUpdate({ rotation: (slot.rotation + 45) % 360 })}>หมุน 45°</Button>
          </div>
        </div>

        <div className={cn("flex items-center justify-between gap-3")}>
          <h3 className={cn("text-body font-medium text-fg")}>สถานะปัจจุบัน</h3>
          <SlotStatusBadge status={slot.status} />
        </div>

        <div className={cn("flex flex-col gap-2 border-t border-line pt-4")}>
          <Checkbox isSelected={slot.status === "disabled"} onChange={changeDisabled} className={cn("font-medium")}>
            ปิดใช้งาน / ซ่อมบำรุง
          </Checkbox>
          <p className={cn("text-caption text-fg-3")}>
            ช่องจะแสดงเป็นสีเทาเส้นประ และไม่นับในอัตราการใช้งาน
          </p>
        </div>

        <div className={cn("flex items-start gap-2 rounded-lg bg-primary-soft px-3 py-2.5")}>
          <Info size={16} aria-hidden className={cn("shrink-0 text-primary")} />
          <p className={cn("text-label text-fg-2")}>
            {developer ? "Developer Mode: เปลี่ยนสถานะ Mock ได้จากแถบ Developer ด้านบน และบันทึกอัตโนมัติ" : "สถานะ ว่าง / ไม่ว่าง จะมาจากเซนเซอร์ IoT"}
            {!developer && slot.status === "unknown" && " · ช่องนี้ยังไม่ได้ผูกเซนเซอร์ จึงเป็น “ไม่ทราบสถานะ”"}
          </p>
        </div>
      </div>

      <footer className={cn("mt-auto flex items-center justify-between gap-2 border-t border-line pt-3")}>
        <Button variant="danger" size="sm" icon={Trash2} onClick={onDelete}>ลบช่องจอด</Button>
        <Button variant="secondary" size="sm" icon={Copy} onClick={onDuplicate}>ทำสำเนา</Button>
      </footer>
    </Card>
  );
}
