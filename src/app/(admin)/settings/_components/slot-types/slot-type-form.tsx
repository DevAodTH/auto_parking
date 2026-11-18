"use client";
/**
 * ฟอร์มเพิ่ม/แก้ประเภทช่องจอดของ Settings
 * รับ draft และ callback จาก SlotTypesSettingsTab; แสดงตัวเลือกไอคอน/สีและคืนค่าที่ผู้ใช้แก้
 * โครงสร้างอิง System Settings เฟรม 10.1–10.2 และการจัดการประเภทใน 10.7–10.22
 * รายการไอคอน/สีเป็น ID ที่บันทึกใน slot-types store; จำนวนช่องทั้งหมดเป็น Settings field
 * component นี้ไม่เขียน DB เอง เพื่อให้ parent เป็นเจ้าของ validation, Audit และการบันทึก
 */
import {
  Info, Plus,
} from "lucide-react";
import { Button as AriaButton, Dialog, DialogTrigger, OverlayArrow, Popover } from "react-aria-components";
import { Button } from "@/components/tailgrids/core/button";
import { SlotIcon } from "@/components/tailgrids/core/slot-icon";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/tailgrids/core/tooltip";
import { BUILTIN_SLOT_ICONS, SLOT_ICON_COLORS } from "@/db/slot-icons/slot-icons";
import { useCustomSlotIcons } from "@/db/slot-icons/slot-icons-store";
import { Input } from "@/components/tailgrids/core/input";
import type { SlotType } from "@/db/slot-types/slot-types";
import { cn } from "@/utils/cn";

// ตัวเลือกไอคอนมี ID ที่บันทึกใน SlotType และ component อื่นใช้ ID เดิมเพื่อแสดงสัญลักษณ์
export const ICONS = BUILTIN_SLOT_ICONS;

// สีใช้ design token เท่านั้น; ID ที่เลือกถูกบันทึกและนำไปใช้วาดประเภทบนผังจอด
export const COLORS = SLOT_ICON_COLORS;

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
  name: "รถยนต์ทั่วไป",
  icon: "car",
  color: "type-general",
  width: "2.5",
  length: "5.0",
  totalSlots: "0",
};

// แปลง ID ที่เก็บใน SlotType เป็น component icon; fallback กัน ID เก่าหรือผิดรูปแบบ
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
  onAddIcon,
}: {
  draft: SlotTypeDraft; // ค่าปัจจุบันของทุกช่องในฟอร์ม
  onChange: (draft: SlotTypeDraft) => void; // ส่ง draft ใหม่กลับไปเก็บใน parent
  error: string; // ข้อความ validation ที่ parent ตรวจพบ
  onAddIcon: () => void;
}) {
  // ไอคอนที่ผู้ดูแลอัปโหลดเอง; รวมกับ ICONS เพื่อให้เลือก/แสดง preview ได้ด้วย ID เดียวกัน
  const customIcons = useCustomSlotIcons();
  // ชื่อประเภทผูกกับไอคอนที่เลือก; ใช้เติมช่องชื่อซึ่ง read-only และแสดงใน preview
  const selectedName = [...ICONS, ...customIcons].find((icon) => icon.id === draft.icon)?.name ?? draft.name;
  // เก็บ ID ไอคอน พร้อมชื่อและสีเริ่มต้นของไอคอนกลับไปยัง draft ใน parent
  function selectIcon(icon: { id: string; name: string; color: string }) {
    onChange({ ...draft, icon: icon.id, name: icon.name, color: icon.color });
  }
  // หา token สีจาก ID ใน draft; ใช้กับ preview โดยไม่บันทึกค่าสี hex ลงข้อมูล
  const color = getColor(draft.color);
  return (
    <div className="mt-4 flex flex-col gap-4">

      {/* ช่องข้อความเป็น controlled input; ทุกการพิมพ์ส่ง draft ใหม่กลับให้ parent */}
      <label className="flex flex-col gap-1.5 text-body font-medium text-fg">
        ชื่อประเภท <span className="text-danger">*</span>
        <Input
          aria-label="ชื่อประเภท"
          value={selectedName}
          maxLength={32}
          readOnly
          aria-describedby="slot-type-name-hint"
        />
        <span id="slot-type-name-hint" className="text-label font-normal text-fg-3">ชื่อประเภทมาจากไอคอนที่เลือก</span>
      </label>


      {/* เลือก icon ด้วย ID คงที่ เพื่อให้ store เก็บค่าอ้างอิงแทน component React */}
      <fieldset className="flex flex-col gap-2">
        <legend className="text-body font-medium text-fg">ไอคอน <span className="text-danger">*</span></legend>
        <div className="flex flex-wrap gap-2">

          {ICONS.map((icon) => (
            <Tooltip key={icon.id}>
            <TooltipTrigger asChild>
            <Button
              variant="ghost"
              aria-label={icon.name}
              aria-pressed={draft.icon === icon.id}
              onClick={() => selectIcon(icon)}
              className={cn(
                "grid size-9 place-items-center rounded-lg border p-0",
                draft.icon === icon.id ? "border-primary bg-primary-soft text-primary" : "border-line text-fg-2",
              )}
            >
              <SlotIcon icon={icon.id} size={18} aria-hidden />
            </Button>
            </TooltipTrigger>
            <TooltipContent className="z-50 text-label">{icon.name}</TooltipContent>
            </Tooltip>
          ))}
          <DialogTrigger>
            <AriaButton aria-label="ไอคอนเพิ่มเติม" className={cn("grid size-9 place-items-center rounded-lg border border-line text-fg-2 hover:bg-subtle", draft.icon.startsWith("svg-") && "border-primary bg-primary-soft text-primary")}><Plus size={18} aria-hidden /></AriaButton>
            <Popover placement="bottom" className="group z-50 w-56 rounded-pop border border-line bg-surface p-3 shadow-pop">
              <OverlayArrow><svg width="12" height="12" viewBox="0 0 12 12" className="block fill-surface stroke-line group-data-[placement=bottom]:rotate-180"><path d="M0 0L6 6L12 0" /></svg></OverlayArrow>
              <Dialog aria-label="ไอคอนที่เพิ่มเอง" className="outline-none">
                {({ close }) => <div className="flex flex-col gap-3">
                  {customIcons.length > 0 && <div className="grid grid-cols-3 gap-2">{customIcons.map((icon) => (
                    <Tooltip key={icon.id}><TooltipTrigger asChild><Button variant="ghost" aria-label={icon.name} aria-pressed={draft.icon === icon.id} onClick={() => { selectIcon(icon); close(); }} className={cn("size-10 p-0", getColor(icon.color).text, draft.icon === icon.id && "bg-primary-soft ring-1 ring-primary")}><SlotIcon icon={icon.id} size={22} aria-hidden /></Button></TooltipTrigger><TooltipContent className="z-50">{icon.name}</TooltipContent></Tooltip>
                  ))}</div>}
                  {customIcons.length < 9 && <Button size="sm" variant="secondary" icon={Plus} onClick={() => { close(); onAddIcon(); }}>เพิ่มไอคอน</Button>}
                </div>}
              </Dialog>
            </Popover>
          </DialogTrigger>
        </div>
        <p className="text-label text-fg-3">เลือกไอคอนเพื่อกำหนดชื่อประเภท หรือกด + เพื่อเลือกไอคอนที่เพิ่มเอง</p>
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
            <SlotIcon icon={draft.icon} size={14} className={color.text} aria-hidden />
            <span className="text-fg">{selectedName || "ประเภทรถ"}</span>
          </span>
        </span>
        <span className="text-label tabular-nums text-fg-3">{draft.width || "0"} × {draft.length || "0"} ม.</span>
      </div>

      {error && <p role="alert" className="text-label text-danger">{error}</p>}
    </div>
  );
}
