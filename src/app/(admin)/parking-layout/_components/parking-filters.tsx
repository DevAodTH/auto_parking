"use client";

import { Filter } from "lucide-react";
import { useState } from "react";
import { Button as AriaButton, Dialog, DialogTrigger, Popover } from "react-aria-components";

import { Button } from "@/components/tailgrids/core/button";
import { Checkbox } from "@/components/tailgrids/core/checkbox";
import { SLOT_STATUSES, type Floor, type SlotStatus } from "@/db/floors/floors";
import { useSlotTypes } from "@/db/slot-types/slot-types-store";
import { cn } from "@/utils/cn";

import { SlotStatusBadge, SlotTypeIcon } from "./floor-overview";

export function ParkingFilters({ floor, types, statuses, onApply }: {
  floor: Floor;
  types: readonly string[];
  statuses: readonly SlotStatus[];
  onApply: (types: string[], statuses: SlotStatus[]) => void;
}) {
  const slotTypes = useSlotTypes();
  const [draftTypes, setDraftTypes] = useState([...types]);
  const [draftStatuses, setDraftStatuses] = useState([...statuses]);
  const count = floor.slots.filter((slot) => (!draftTypes.length || draftTypes.includes(slot.type)) && (!draftStatuses.length || draftStatuses.includes(slot.status))).length;
  const toggleType = (id: string) => setDraftTypes((previous) => previous.includes(id) ? previous.filter((type) => type !== id) : [...previous, id]);
  const toggleStatus = (id: SlotStatus) => setDraftStatuses((previous) => previous.includes(id) ? previous.filter((status) => status !== id) : [...previous, id]);
  return (
    <DialogTrigger onOpenChange={(open) => { if (open) { setDraftTypes([...types]); setDraftStatuses([...statuses]); } }}>
      <AriaButton className={cn("inline-flex h-8 items-center gap-2 rounded-md border border-line bg-surface px-3 text-body font-medium text-fg outline-none hover:bg-subtle data-focus-visible:ring-2 data-focus-visible:ring-focus", (types.length > 0 || statuses.length > 0) && "border-primary bg-primary-soft text-primary")}>
        <Filter size={16} aria-hidden />ตัวกรอง{types.length + statuses.length > 0 && <span className={cn("tabular-nums")}>({types.length + statuses.length})</span>}
      </AriaButton>
      <Popover placement="bottom end" className={cn("z-40 w-68 rounded-pop border border-line bg-surface px-3.5 py-3 shadow-pop")}>
        <Dialog aria-label="ตัวกรอง" className={cn("flex flex-col gap-2.5 outline-none")}>
          {({ close }) => <>
            <div className={cn("flex items-center justify-between")}><h2 className={cn("text-control font-semibold text-fg")}>ตัวกรอง</h2><Button variant="ghost" size="sm" className={cn("h-auto px-0 text-label font-semibold text-primary")} onClick={() => { setDraftTypes([]); setDraftStatuses([]); }}>ล้างทั้งหมด</Button></div>
            <p className={cn("text-label font-medium text-fg-2")}>ประเภทที่จอดรถ</p>
            {slotTypes.filter((type) => floor.slots.some((slot) => slot.type === type.id) || ["car", "ev", "accessible", "vip"].includes(type.id)).map((type) => <Checkbox key={type.id} isSelected={draftTypes.includes(type.id)} onChange={() => toggleType(type.id)}>
              <span className={cn("inline-flex items-center gap-1.5 rounded-md border border-line bg-subtle px-2 py-0.75 text-label font-medium")}><SlotTypeIcon type={type.id} size={14} />{type.name}</span>
            </Checkbox>)}
            <div className={cn("h-px bg-line")} /><p className={cn("text-label font-medium text-fg-2")}>สถานะ</p>
            {SLOT_STATUSES.map((status) => <Checkbox key={status} isSelected={draftStatuses.includes(status)} onChange={() => toggleStatus(status)}><SlotStatusBadge status={status} /></Checkbox>)}
            <div className={cn("flex items-center justify-between gap-2 pt-1")}><p className={cn("text-label text-fg-2 tabular-nums")}>พบ {count} ช่อง</p><Button size="sm" onClick={() => { onApply(draftTypes, draftStatuses); close(); }}>ใช้ตัวกรอง</Button></div>
          </>}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
