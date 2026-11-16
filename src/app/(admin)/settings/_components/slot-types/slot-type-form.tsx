"use client";

/**
 * ฟอร์มเพิ่ม/แก้ประเภทช่องจอดของ Settings
 * รับ draft และ callback จาก SlotTypesSettingsTab; แสดงตัวเลือกไอคอน/สีและคืนค่าที่ผู้ใช้แก้
 */
import {
  Accessibility, Bike, CarFront, Crown, Info, SquareParking, Truck, Zap,
  type LucideIcon,
} from "lucide-react";
import { createElement } from "react";
import { Input } from "@/components/tailgrids/core/input";
import type { SlotType } from "@/db/slot-types/slot-types";
import { cn } from "@/utils/cn";

// รายการตัวเลือกที่ฟอร์มใช้จับคู่ ID กับไอคอน lucide และข้อความให้ผู้ใช้เห็น
export const ICONS: readonly { id: string; icon: LucideIcon; label: string }[] = [
  { id: "car", icon: CarFront, label: "รถยนต์ทั่วไป" },
  { id: "zap", icon: Zap, label: "EV" },
  { id: "accessibility", icon: Accessibility, label: "ผู้พิการ" },
  { id: "crown", icon: Crown, label: "VIP" },
  { id: "truck", icon: Truck, label: "รถตู้ / รถใหญ่" },
  { id: "bike", icon: Bike, label: "มอเตอร์ไซค์" },
  { id: "parking", icon: SquareParking, label: "ที่จอดรถ" },
];

// สีต้องเป็น token ที่กำหนดไว้ใน DESIGN-STYLE.md; id ใช้บันทึก ส่วน dot/text ใช้วาดตัวอย่าง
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
  name: string; // ชื่อประเภทที่กำลังแก้
  icon: string; // ID ไอคอนที่เลือกจาก ICONS
  color: string; // ID token สีที่เลือกจาก COLORS
  width: string; // ความกว้างเก็บเป็น string เพื่อรับค่าระหว่างพิมพ์
  length: string; // ความยาวเก็บเป็น string ด้วยเหตุผลเดียวกัน
  totalSlots: string; // จำนวนช่องทั้งหมดก่อนแปลงเป็น number ตอน save
};

// ค่าเริ่มต้นสำหรับการเพิ่มประเภทใหม่
export const EMPTY_DRAFT: SlotTypeDraft = {
  name: "",
  icon: "car",
  color: "type-general",
  width: "2.5",
  length: "5.0",
  totalSlots: "0",
};

// ใช้ไอคอนทั่วไปแทนเมื่อข้อมูลเก่ามีชื่อไอคอนที่ไม่มีในรายการปัจจุบัน
export function getIcon(id: string): LucideIcon {
  // ใช้ไอคอนตาม ID; หากเจอข้อมูลเก่าที่ไม่มีในตัวเลือกให้แสดงไอคอนทั่วไปแทน
  return ICONS.find((item) => item.id === id)?.icon ?? SquareParking;
}

export function getColor(id: string) {
  // คืน token สีตาม ID หรือสีเทาเริ่มต้นหากข้อมูลเก่าไม่รู้จักสีนี้
  return COLORS.find((item) => item.id === id) ?? COLORS[0];
}

// แปลงข้อมูลประเภทช่องจอดและจำนวนช่องให้เป็นข้อความที่ฟอร์ม input ใช้แก้ไขได้
export function typeToDraft(slotType: SlotType, totalSlots: number): SlotTypeDraft {
  // แปลงตัวเลขเป็น string เพราะ input type=number ต้องเก็บสถานะการพิมพ์ในรูปข้อความ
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
  // หาข้อมูล token สีครั้งเดียว เพื่อนำสีเดียวกันไปใช้ทั้งปุ่มเลือกและตัวอย่าง
  const color = getColor(draft.color);
  // ทุก input เป็น controlled input; การแก้แต่ละช่องส่ง draft ชุดใหม่ขึ้น parent
  return (
    <div className="mt-4 flex flex-col gap-4">
      {/* ช่องชื่อประเภทมีความยาวสูงสุด 32 ตัวอักษร */}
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

      {/* เลือกไอคอนจากรายการคงที่ ไม่รับชื่อไอคอนที่พิมพ์อิสระ */}
      <fieldset className="flex flex-col gap-2">
        <legend className="text-body font-medium text-fg">ไอคอน <span className="text-danger">*</span></legend>
        <div className="flex flex-wrap gap-2">
          {/* วาดปุ่มต่อไอคอน พร้อมทำเครื่องหมายปุ่มที่เลือกอยู่ */}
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

      {/* เลือกสีจาก token ของ Design System */}
      <fieldset className="flex flex-col gap-2">
        <legend className="text-body font-medium text-fg">สีไอคอน <span className="text-danger">*</span></legend>
        <div className="flex flex-wrap gap-2.5">
          {/* aria-pressed บอกสถานะสีที่เลือกให้เทคโนโลยีช่วยเหลือ */}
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

      {/* กำหนดขนาดตั้งต้นซึ่งใช้กับช่องที่สร้างใหม่ในอนาคต */}
      <label className="flex flex-col gap-1.5 text-body font-medium text-fg">
        ขนาดตั้งต้น (กว้าง × ยาว) <span className="text-danger">*</span>
        <div className="flex min-w-0 items-center gap-2">
          {/* ความกว้างต้องมากกว่า 0; step กำหนดช่วงการเพิ่มค่าด้วยปุ่ม spinner */}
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
          {/* ความยาวใช้เงื่อนไขเดียวกับความกว้าง */}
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

      {/* ตั้งจำนวนช่องทั้งหมดที่ผู้ดูแลกำหนดสำหรับประเภทนี้ */}
      <label className="flex flex-col gap-1.5 text-body font-medium text-fg">
        จำนวนช่องทั้งหมด
        {/* จำนวนช่องเป็นจำนวนเต็มตั้งแต่ศูนย์; ค่าจะถูกตรวจซ้ำใน saveType */}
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

      {/* Preview เปลี่ยนตามไอคอน สี ชื่อ และขนาดที่กำลังกรอก */}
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
      {/* แสดง validation error จาก parent ใต้ฟอร์ม */}
      {error && <p role="alert" className="text-label text-danger">{error}</p>}
    </div>
  );
}
