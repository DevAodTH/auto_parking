"use client";

/**
 * คลังไอคอนช่องจอดที่ผู้ดูแลเพิ่มเอง และ dialog สำหรับเพิ่ม/แก้ไขไอคอน
 * ไฟล์ SVG ถูกตรวจ/ทำความสะอาดก่อนส่งให้ saveCustomSlotIcon()
 * ฟังก์ชัน store จะ persist รายการใน localStorage domain "slot-icons"
 * component นี้ถือเฉพาะ draft ชั่วคราว; ปิด dialog โดยไม่บันทึกจะไม่เปลี่ยนข้อมูลถาวร
 */
import { ImagePlus, Pencil, Plus, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/tailgrids/core/button";
import { Card, CardBody, CardHeader } from "@/components/tailgrids/core/card";
import { ConfirmDialog } from "@/components/tailgrids/core/dialog";
import { Input } from "@/components/tailgrids/core/input";
import { SlotIcon } from "@/components/tailgrids/core/slot-icon";
import { MAX_SLOT_ICON_BYTES, SLOT_ICON_COLORS, type CustomSlotIcon } from "@/db/slot-icons/slot-icons";
import { saveCustomSlotIcon, useCustomSlotIcons } from "@/db/slot-icons/slot-icons-store";
import { sanitizeSlotSvg } from "@/db/slot-icons/svg-icon";
import { cn } from "@/utils/cn";
import { logSettingsAction } from "../setting-functions";

export type IconEditorTarget = CustomSlotIcon | "new" | null;

/** รายการไอคอนที่แสดงใน card และค่าที่ใช้เปิด dialog เพิ่มหรือแก้ไข */
export function SlotIconLibrary({ actor, role, onSaved, editing, onEdit }: {
  actor: string;
  role: "Superadmin" | "Admin";
  onSaved: (message: string) => void;
  editing: IconEditorTarget;
  onEdit: (icon: IconEditorTarget) => void;
}) {
  const icons = useCustomSlotIcons();
  return (
    <>
      <Card className="mt-5" id="slot-icon-library">
        <CardHeader title="แก้ไขไอคอน" description={`กำหนดชื่อประเภท อัปโหลด SVG และเลือกสี · ${icons.length}/9 ไอคอน`} action={
          <Button size="sm" icon={Plus} disabled={icons.length >= 9} onClick={() => onEdit("new")}>เพิ่มไอคอน</Button>
        } />
        <CardBody>
          {icons.length === 0 ? <p className="py-4 text-body text-fg-3">ยังไม่มีไอคอนที่เพิ่มเอง กดเพิ่มไอคอนเพื่อเริ่มต้น</p> : (
            <div className="grid gap-3 sm:grid-cols-3">
              {icons.map((icon) => (
                <Button key={icon.id} variant="secondary" onClick={() => onEdit(icon)} aria-label={`แก้ไขไอคอน ${icon.name}`} className="h-auto justify-start gap-3 py-3">
                  <SlotIcon icon={icon.id} size={24} className={cn(SLOT_ICON_COLORS.find((color) => color.id === icon.color)?.text)} aria-hidden />
                  <span className="min-w-0 flex-1 truncate text-left">{icon.name}</span>
                  <Pencil size={14} className="shrink-0 text-fg-3" aria-hidden />
                </Button>
              ))}
            </div>
          )}
        </CardBody>
      </Card>
      {editing !== null && <SlotIconEditor key={editing === "new" ? "new" : editing.id} icon={editing === "new" ? null : editing} actor={actor} role={role} onClose={() => onEdit(null)} onSaved={onSaved} />}
    </>
  );
}

function SlotIconEditor({ icon, actor, role, onClose, onSaved }: {
  icon: CustomSlotIcon | null; actor: string; role: "Superadmin" | "Admin";
  onClose: () => void; onSaved: (message: string) => void;
}) {
  const [name, setName] = useState(icon?.name ?? "");
  const [svg, setSvg] = useState(icon?.svg ?? "");
  const [color, setColor] = useState(icon?.color ?? "type-general");
  const [error, setError] = useState("");
  const [reading, setReading] = useState(false);
  // ref ของ input ที่ซ่อนไว้; ปุ่มเลือกไฟล์เรียก click() ผ่าน ref นี้
  const fileInput = useRef<HTMLInputElement>(null);
  // เลขรุ่นของการอ่านไฟล์ ป้องกันผลจากไฟล์เก่ามาทับ draft เมื่อผู้ใช้เลือกไฟล์ใหม่เร็ว ๆ
  const readVersion = useRef(0);

  /** ตรวจนามสกุล/ขนาดและ sanitize SVG ก่อนนำข้อความไปแสดงใน preview หรือบันทึก */
  async function readFile(file: File | undefined) {
    const version = ++readVersion.current;
    setError("");
    setReading(false);
    if (!file) return;
    setSvg("");
    if (!file.name.toLowerCase().endsWith(".svg") || file.size > MAX_SLOT_ICON_BYTES) {
      setError("กรุณาเลือกไฟล์ .svg ขนาดไม่เกิน 64 KB");
      return;
    }
    setReading(true);
    try {
      const parsed = sanitizeSlotSvg(await file.text());
      if (version === readVersion.current) setSvg(parsed.svg);
    } catch (cause) {
      if (version === readVersion.current) setError(cause instanceof Error ? cause.message : "อ่าน SVG ไม่สำเร็จ");
    } finally { if (version === readVersion.current) setReading(false); }
  }

  /** ตรวจและ persist draft ผ่าน domain store จากนั้นลง Audit และปิด dialog */
  function save() {
    if (reading) return;
    try {
      const saved = saveCustomSlotIcon({ name, svg, color }, icon?.id);
      logSettingsAction({ actor, role, action: icon ? "แก้ไข" : "สร้าง", detail: `${icon ? "แก้ไข" : "เพิ่ม"}ไอคอน ${saved.name}`, target: `System Settings · ไอคอน · ${saved.id}`, title: "บันทึกไอคอนแล้ว" });
      onSaved("บันทึกไอคอนแล้ว");
      onClose();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "บันทึกไอคอนไม่สำเร็จ"); }
  }

  return (
    <ConfirmDialog isOpen onOpenChange={(open) => { if (!open) onClose(); }} icon={ImagePlus} title={icon ? "แก้ไขไอคอน" : "เพิ่มไอคอน"} description="รองรับ SVG รูปทรงล้วน ขนาดไม่เกิน 64 KB สีของไฟล์จะใช้สีที่เลือก" confirmLabel="บันทึกไอคอน" pending={reading} onConfirm={save} showCloseButton className="w-112 max-h-dvh overflow-y-auto">
      <div className="mt-4 flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-body font-medium text-fg">ชื่อประเภทช่องจอด
          <Input aria-label="ชื่อประเภทช่องจอดของไอคอน" value={name} maxLength={32} onChange={(event) => setName(event.target.value)} />
        </label>
        <div className="flex flex-col gap-2">
          <p className="text-body font-medium text-fg">อัปโหลดไอคอน (.svg)</p>
          <input ref={fileInput} type="file" accept=".svg,image/svg+xml" aria-label="ไฟล์ SVG" className="sr-only" onChange={(event) => { void readFile(event.target.files?.[0]); event.target.value = ""; }} />
          <Button variant="secondary" icon={Upload} disabled={reading} onClick={() => fileInput.current?.click()}>{reading ? "กำลังอ่านไฟล์..." : "เลือกไฟล์ SVG"}</Button>
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-body font-medium text-fg">สีไอคอน</legend>
          <div className="flex flex-wrap gap-2.5">{SLOT_ICON_COLORS.map((item) => (
            <Button key={item.id} variant="ghost" aria-label={`สี${item.label}`} aria-pressed={color === item.id} onClick={() => setColor(item.id)} className={cn("size-8 rounded-full p-0", color === item.id && "ring-2 ring-primary ring-offset-2 ring-offset-surface")}><span className={cn("size-5 rounded-full", item.dot)} /></Button>
          ))}</div>
        </fieldset>
        {svg && <div className="flex items-center gap-3 rounded-lg bg-subtle p-4"><SlotIcon icon="preview" svg={svg} size={32} className={cn(SLOT_ICON_COLORS.find((item) => item.id === color)?.text)} aria-hidden /><span className="text-body text-fg">{name || "ตัวอย่างไอคอน"}</span></div>}
        {error && <p role="alert" className="text-label text-danger">{error}</p>}
      </div>
    </ConfirmDialog>
  );
}
