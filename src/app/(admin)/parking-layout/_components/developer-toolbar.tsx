"use client";

import { Bug, LogOut, RotateCcw, Save } from "lucide-react";

import { Button } from "@/components/tailgrids/core/button";
import { SLOT_STATUSES, type Slot, type SlotStatus } from "@/db/floors/floors";
import { cn } from "@/utils/cn";

const STATUS_LABEL: Record<SlotStatus, string> = { free: "Free", occupied: "Occupied", disabled: "Disabled", unknown: "Unknown" };
const STATUS_DOT: Record<SlotStatus, string> = { free: "bg-slot-available", occupied: "bg-slot-occupied", disabled: "bg-slot-disabled", unknown: "bg-slot-unknown" };

export function DeveloperToolbar({ slot, changed, onSave, onStatus, onRestore, onExit }: {
  slot: Slot | null;
  changed: boolean;
  onSave: () => void;
  onStatus: (status: SlotStatus) => void;
  onRestore: () => void;
  onExit: () => void;
}) {
  return (
    <section aria-label="Developer Mode" className={cn("flex flex-col gap-3 border-b border-primary bg-primary-soft px-4 py-3")}>
      <div className={cn("flex flex-wrap items-center gap-2")}>
        <Bug size={18} aria-hidden className={cn("text-primary")} />
        <h2 className={cn("text-control font-semibold text-primary")}>Developer Mode</h2>
        <span className={cn("text-label text-fg-2")}>{changed ? "มีการแก้ไขที่ยังไม่บันทึก" : "แก้ไขแล้วกดบันทึกเพื่อใช้การเปลี่ยนแปลง"}</span>
        <div className={cn("ml-auto flex flex-wrap gap-2")}>
          <Button size="sm" icon={Save} disabled={!changed} onClick={onSave}>บันทึก</Button>
          <Button variant="secondary" size="sm" icon={RotateCcw} onClick={onRestore}>Restore Default Layout</Button>
          <Button variant="secondary" size="sm" icon={LogOut} onClick={onExit}>Exit Developer Mode</Button>
        </div>
      </div>
      {slot ? <>
        <dl className={cn("flex flex-wrap gap-x-4 gap-y-1 text-label text-fg tabular-nums")}>
          {[["Slot ID", slot.id], ["Type", slot.type], ["Status", slot.status], ["X / Y", `${slot.x} / ${slot.y} ม.`], ["Width / Length", `${slot.width} / ${slot.length} ม.`], ["Rotation", `${slot.rotation}°`]].map(([label, value]) =>
            <div key={label} className={cn("flex gap-1.5")}><dt className={cn("text-fg-2")}>{label}:</dt><dd className={cn("font-medium")}>{value}</dd></div>,
          )}
        </dl>
        <div role="group" aria-label="Developer slot status" className={cn("flex flex-wrap gap-2")}>
          {SLOT_STATUSES.map((status) => <Button key={status} variant="secondary" size="sm" aria-pressed={slot.status === status} onClick={() => onStatus(status)} className={cn(slot.status === status && "border-primary text-primary")}><span aria-hidden className={cn("size-2 rounded-full", STATUS_DOT[status])} />{STATUS_LABEL[status]}</Button>)}
        </div>
      </> : <p className={cn("text-label text-fg-2")}>เลือกช่องจอดบนผังเพื่อดูข้อมูลและเปลี่ยนสถานะ Mock</p>}
      <p className={cn("text-caption text-fg-2")}>Free / Occupied เป็น Mock Override อาจไม่มี Session รองรับ และไม่ใช่ข้อมูล Sensor จริง · ใช้ทดสอบใน browser นี้เท่านั้น · Secret Code ไม่ใช่ระบบรักษาความปลอดภัย</p>
    </section>
  );
}
