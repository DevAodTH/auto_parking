"use client";
/**
 * ฟอร์มเพิ่ม/แก้ประเภทช่องจอดของ Settings
 * รับ draft และ callback จาก SlotTypesSettingsTab; แสดงตัวเลือกไอคอน/สีและคืนค่าที่ผู้ใช้แก้
 * โครงสร้างอิง System Settings เฟรม 10.1–10.2 และการจัดการประเภทใน 10.7–10.22
 * รายการไอคอน/สีเป็น ID ที่บันทึกใน slot-types store; จำนวนช่องทั้งหมดเป็น Settings field
 * component นี้ไม่เขียน DB เอง เพื่อให้ parent เป็นเจ้าของ validation, Audit และการบันทึก
 */
import {
  Accessibility, Bike, CarFront, Crown, Info, SquareParking, Truck, Zap,
  type LucideIcon,
} from "lucide-react";
import { createElement } from "react";
import { Input } from "@/components/tailgrids/core/input";
import type { SlotType } from "@/db/slot-types/slot-types";
import { cn } from "@/utils/cn";

// ตัวเลือกไอคอนมี ID ที่บันทึกใน SlotType และ component อื่นใช้ ID เดิมเพื่อแสดงสัญลักษณ์
export const ICONS: readonly { id: string; icon: LucideIcon; label: string }[] = [
  { id: "car", icon: CarFront, label: "รถยนต์ทั่วไป" },
  { id: "zap", icon: Zap, label: "EV" },
  { id: "accessibility", icon: Accessibility, label: "ผู้พิการ" },
  { id: "crown", icon: Crown, label: "VIP" },
  { id: "truck", icon: Truck, label: "รถตู้ / รถใหญ่" },
  { id: "bike", icon: Bike, label: "มอเตอร์ไซค์" },
  { id: "parking", icon: SquareParking, label: "ที่จอดรถ" },
];

// สีใช้ design token เท่านั้น; ID ที่เลือกถูกบันทึกและนำไปใช้วาดประเภทบนผังจอด
export const COLORS = [
  { id: "type-general", label: "เทา", dot: "bg-type-general", text: "text-type-general" },
  { id: "type-ev", label: "ฟ้า", dot: "bg-type-ev", text: "text-type-ev" },
  { id: "type-accessible", label: "ม่วง", dot: "bg-type-accessible", text: "text-type-accessible" },
  { id: "type-vip", label: "ส้ม", dot: "bg-type-vip", text: "text-type-vip" },
  { id: "success", label: "เขียว", dot: "bg-success", text: "text-success" },
  { id: "danger", label: "แดง", dot: "bg-danger", text: "text-danger" },
  { id: "warning", label: "น้ำตาลส้ม", dot: "bg-warning", text: "text-warning" },
  { id: "primary", label: "น้ำเงิน", dot: "bg-primary", text: "text-primary" },
] as const;

export type SlotTypeDraft = {
  name: string; // ชื่อที่ผู้ดูแลพิมพ์; parent ตรวจชื่อซ้ำและบันทึก
  icon: string; // ID ไอคอนจาก ICONS ซึ่งจะถูกใช้แสดงในตารางและผัง
  color: string; // ID token จาก COLORS ซึ่งจะถูกใช้แสดงสีไอคอน
  width: string; // เก็บเป็น string ระหว่างพิมพ์; parent แปลง/ตรวจเป็น number ตอนบันทึก
  length: string; // เก็บเป็น string ระหว่างพิมพ์; parent แปลง/ตรวจเป็น number ตอนบันทึก
  totalSlots: string; // จำนวนช่องที่กำหนด; parent นำไปเก็บใน settings.totalSlotsByType
};

// ค่าเริ่มต้นของแบบฟอร์มเพิ่มใหม่; ไม่ได้เขียนลง store จนกว่า parent จะบันทึก
export const EMPTY_DRAFT: SlotTypeDraft = {
  name: "",
  icon: "car",
  color: "type-general",
  width: "2.5",
  length: "5.0",
  totalSlots: "0",
};

// แปลง ID ที่เก็บใน SlotType เป็น component icon; fallback กัน ID เก่าหรือผิดรูปแบบ
export function getIcon(id: string): LucideIcon {
  return ICONS.find((item) => item.id === id)?.icon ?? SquareParking;
}

// คืนคลาสสีที่ตรงกับ ID ที่บันทึกไว้; ใช้ค่าแรกเป็น fallback สำหรับข้อมูลที่ไม่รู้จัก
export function getColor(id: string) {
  return COLORS.find((item) => item.id === id) ?? COLORS[0];
}

// เตรียมข้อมูลที่บันทึกแล้วให้เป็น string เพื่อเติมลงช่องกรอกของฟอร์มแก้ไข
export function typeToDraft(slotType: SlotType, totalSlots: number): SlotTypeDraft {
  return {
    name: slotType.name,
    icon: slotType.icon,
    color: slotType.color,
    width: String(slotType.width),
    length: String(slotType.length),
    totalSlots: String(totalSlots),
  };
}

export function SlotTypeForm({
  draft,
  onChange,
  error,
}: {
  draft: SlotTypeDraft; // ค่าปัจจุบันของทุกช่องในฟอร์ม
  onChange: (draft: SlotTypeDraft) => void; // ส่ง draft ใหม่กลับไปเก็บใน parent
  error: string; // ข้อความ validation ที่ parent ตรวจพบ
}) {
  // ใช้ token ของสีปัจจุบันใน preview; เมื่อเปลี่ยนสี parent ส่ง draft ใหม่มาให้
  const color = getColor(draft.color);
  return (
    <div className="mt-4 flex flex-col gap-4">

      {/* ช่องข้อความเป็น controlled input; ทุกการพิมพ์ส่ง draft ใหม่กลับให้ parent */}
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


      {/* เลือก icon ด้วย ID คงที่ เพื่อให้ store เก็บค่าอ้างอิงแทน component React */}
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


      {/* เลือกเฉพาะสีที่มี token ในระบบ ป้องกันการเก็บค่าสี arbitrary */}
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


      {/* ขนาดเริ่มต้นถูกใช้เมื่อสร้างช่องใหม่; ขนาดของช่องที่มีอยู่แก้แยกในผังได้ */}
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


      {/* จำนวนรวมเป็นค่ากำหนดใน Settings; จำนวนที่ใช้งานจริงคำนวณจากผังจอด */}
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


      {/* Preview ช่วยตรวจชื่อ/ไอคอน/สี/ขนาดจาก draft ก่อน parent บันทึก */}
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
