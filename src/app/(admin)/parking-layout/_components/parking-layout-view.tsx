"use client";

import {
  AlignStartVertical, ArrowRight, ArrowUpDown, Building2, ChevronRight, Clipboard, Copy,
  DoorOpen, Eye, Grid2X2, Hand, Info, Layers, LogIn, LogOut, Magnet, Maximize,
  Minus, MousePointer2, Pencil, Plus, Redo2, RotateCcw, RotateCw, Rows3, Save, Scan, Square,
  SquareParking, Trash2, TriangleAlert, Undo2, type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";

import { Button } from "@/components/tailgrids/core/button";
import { Card } from "@/components/tailgrids/core/card";
import { ConfirmDialog } from "@/components/tailgrids/core/dialog";
import { SegmentedControl } from "@/components/tailgrids/core/segmented-control";
import { Toast } from "@/components/tailgrids/core/toast";
import { audit } from "@/db/audit/audit";
import { SLOT_STATUSES, type Building, type Floor, type LayoutObject, type Slot, type SlotStatus } from "@/db/floors/floors";
import { useSlotTypes } from "@/db/slot-types/slot-types-store";
import { useParkingLotTypes } from "@/db/parking-lot-types/parking-lot-types-store";
import { cn } from "@/utils/cn";
import { newSessionId } from "@/utils/id";
import { describeUserAgent } from "@/utils/user-agent";

import { FloorMapView } from "./floor-map-view";
import { FloorOverview } from "./floor-overview";
import { ParkingFilters } from "./parking-filters";
import { ParkingSelect } from "./parking-select";
import { SlotEditorPanel } from "./slot-editor-panel";
import { AddFloorDialog, RowDialog, CapacityDialog } from "./parking-dialogs";
import { addSlot, moveSlot, removeFloor, replaceFloor, updateSlot } from "./parking-editor-model";
import { GRID_SIZE_METRES, gridCells, positionOnFloor } from "./parking-grid";
import { DeveloperToolbar } from "./developer-toolbar";
import { useHiddenDeveloperMode } from "./use-hidden-developer-mode";
import { useParkingEditor } from "./use-parking-editor";
import { useEditorShortcuts } from "./use-editor-shortcuts";
import { deleteSelection, moveSelection, pasteSelection } from "./parking-selection";
import { capacityViolation, slotCapacity, slotTypesForBuilding, SLOT_TYPE_BUILDING_ERROR, type CapacityViolation } from "@/db/floors/layout-settings";
import { getStoredSettings, initializeSlotCapacities, useSettings } from "@/db/settings/settings";

type Mode = "view" | "edit";
type Tool = "select" | "pan" | "marquee" | "slot" | LayoutObject["kind"];
type Params = Record<string, string | string[] | undefined>;
type Actor = { username: string; role: "superadmin" | "admin" };
const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] : value;
function selectionParam(value: string | string[] | undefined): string[] {
  try { const parsed: unknown = JSON.parse(first(value) ?? "[]"); return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : []; } catch { return []; }
}

function ToolButton({ icon: Icon, label, active, disabled, onClick, children }: {
  icon?: LucideIcon; label: string; active?: boolean; disabled?: boolean; onClick: () => void; children?: ReactNode;
}) {
  const shortcut = ({ คัดลอก: "Ctrl/Cmd+C", วางสำเนา: "Ctrl/Cmd+V", ลบวัตถุที่เลือก: "Delete / Backspace", ย้อนกลับ: "Ctrl/Cmd+Z", ทำซ้ำ: "Ctrl/Cmd+Shift+Z / Ctrl/Cmd+Y" } as Record<string, string>)[label];
  return <Button variant="ghost" size="sm" aria-label={label} title={shortcut ? `${label} · ${shortcut}` : label} aria-pressed={active} disabled={disabled} onClick={onClick} className={cn("size-8 shrink-0 px-0", active && "bg-primary-soft text-primary hover:bg-primary-soft")}>{Icon && <Icon size={16} aria-hidden />}{children}</Button>;
}

/** A page-local editor: drafts stay separate from the persisted snapshot until Save. */
export function ParkingLayoutView({ initialParams, actor }: { initialParams: Params; actor: Actor }) {
  const slotTypes = useSlotTypes();
  const lots = useParkingLotTypes();
  const settings = useSettings();
  const [params, setParams] = useState(initialParams);
  const [tool, setTool] = useState<Tool>("select");
  const [placeType, setPlaceType] = useState("car");
  const [grid, setGrid] = useState(true);
  const [snap, setSnap] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [rowOpen, setRowOpen] = useState(false);
  const [floorOpen, setFloorOpen] = useState(false);
  const [deleteFloorTarget, setDeleteFloorTarget] = useState<{ buildingId: string; floorId: string; name: string; slots: number; objects: number } | null>(null);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [discardTarget, setDiscardTarget] = useState<"view" | "developer">("view");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [limitError, setLimitError] = useState<CapacityViolation | null>(null);
  const [toast, setToast] = useState({ open: false, title: "", error: false });
  const notify = (title: string, error = false) => setToast({ open: true, title, error });
  const recordChange = (before: readonly Building[], after: readonly Building[], detail: string) => {
    const total = (data: readonly Building[]) => data.reduce((sum, item) => sum + item.floors.reduce((count, level) => count + level.slots.length, 0), 0);
    audit({ action: "แก้ไข", page: "Parking Layout", actor: actor.username, role: actor.role === "superadmin" ? "Superadmin" : "Admin", target: "ผังที่จอด", detail, result: "บันทึกสำเร็จ", ip: "127.0.0.1", device: describeUserAgent(navigator.userAgent).label, changes: [{ field: "จำนวนช่องจอดทั้งหมด", before: String(total(before)), after: String(total(after)) }] });
  };
  const editor = useParkingEditor({ onPersist: recordChange, onError: (message) => notify(message, true), validate: (before, after, restoredDefaults) => {
    const violation = capacityViolation(before, after, getStoredSettings().totalSlotsByType, restoredDefaults);
    if (violation) { setLimitError(violation); return false; }
    return true;
  } });
  const { buildings, changed, developer } = editor;
  useEffect(() => {
    const counts: Record<string, number> = Object.fromEntries(slotTypes.map((type) => [type.id, 0]));
    buildings.forEach((item) => item.floors.forEach((level) => level.slots.forEach((slot) => { counts[slot.type] = (counts[slot.type] ?? 0) + 1; })));
    initializeSlotCapacities(counts);
  }, [buildings, slotTypes]);
  const clipboard = useRef<readonly Slot[]>([]);
  const [canPaste, setCanPaste] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  const fullscreen = useRef<HTMLDivElement>(null);
  const pan = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const mode: Mode = first(params.mode) === "edit" ? "edit" : "view";
  const building = buildings.find((item) => item.id === first(params.building)) ?? buildings[0];
  const buildingTypes = slotTypesForBuilding(building, slotTypes, lots);
  const floor = building.floors.find((item) => item.name === first(params.floor) || item.id === first(params.floor)) ?? building.floors[0];
  const ids = selectionParam(params.selection);
  const selectedIds = (ids.length ? ids : [first(params.slot) ?? ""]).filter((id) => [...floor.slots, ...floor.objects].some((item) => item.id === id));
  const selectedSlots = floor.slots.filter((slot) => selectedIds.includes(slot.id));
  const selected = selectedIds.length === 1 ? selectedSlots[0] ?? null : null;
  const selectedObject = selectedIds.length === 1 ? floor.objects.find((object) => object.id === selectedIds[0]) ?? null : null;
  const placementTool = tool !== "select" && tool !== "pan" && tool !== "marquee";
  const placementType = buildingTypes.find((type) => type.id === placeType) ?? buildingTypes[0];
  const types = (first(params.type) ?? "").split(",").filter((id) => buildingTypes.some((type) => type.id === id));
  const statuses = (first(params.status) ?? "").split(",").filter((status): status is SlotStatus => SLOT_STATUSES.includes(status as SlotStatus));
  const query = first(params.q) ?? "";
  const tab = first(params.tab) === "activity" ? "activity" : "slots";

  const change = (patch: Params) => {
    const next = { ...params, building: building.id, floor: floor.name, ...("slot" in patch ? { selection: undefined } : {}), ...patch };
    setParams(next);
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(next)) {
      const text = first(value);
      if (text) search.set(key, text);
    }
    window.history.replaceState(null, "", `/parking-layout?${search.toString()}`);
  };

  useEffect(() => {
    if (!changed) return;
    const prevent = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", prevent);
    return () => window.removeEventListener("beforeunload", prevent);
  }, [changed]);

  const beginEdit = () => {
    editor.begin(); setTool("select");
    change({ mode: "edit", slot: undefined });
  };
  const commit = (transform: (source: Floor) => Floor, detail = "แก้ไขผังที่จอด") => editor.apply((source) => {
    const currentFloor = source.find((item) => item.id === building.id)?.floors.find((item) => item.id === floor.id);
    if (!currentFloor) return source;
    const next = transform(currentFloor);
    return next === currentFloor ? source : replaceFloor(source, building.id, next);
  }, developer ? `Developer: ${detail}` : detail);
  const clearTemporaryState = () => {
    setTool("select"); setRowOpen(false); setFloorOpen(false); setDeleteFloorTarget(null); setDeleteOpen(false); setDiscardOpen(false);
    clipboard.current = []; setCanPaste(false); pan.current = null;
  };
  const selectMany = (ids: readonly string[]) => change({ slot: ids[0], selection: ids.length > 1 ? JSON.stringify(ids) : undefined });
  const select = (id: string) => selectMany([id]);
  const leaveEdit = () => {
    editor.discard(); setTool("select"); setDiscardOpen(false);
    if (developer) clearTemporaryState();
    change({ mode: "view", slot: undefined });
  };
  const save = () => {
    if (editor.save()) notify("บันทึกผังที่จอดสำเร็จ");
  };
  const enterDeveloper = () => {
    editor.enableDeveloper(); clearTemporaryState();
    change({ mode: "edit", slot: undefined });
  };
  const secret = useHiddenDeveloperMode(developer, enterDeveloper);
  const exitDeveloper = () => { editor.exitDeveloper(); clearTemporaryState(); secret.reset(); change({ slot: undefined }); };
  const requestExitDeveloper = () => {
    if (changed) { setDiscardTarget("developer"); setDiscardOpen(true); }
    else exitDeveloper();
  };
  const restore = () => {
    if (!editor.restore()) return;
    clearTemporaryState(); setRestoreOpen(false); setZoom(1); setGrid(true); setSnap(true); setPlaceType("car");
    const defaults = editor.current()[0];
    change({ mode: "edit", building: defaults.id, floor: defaults.floors[0].name, slot: undefined, type: undefined, status: undefined, q: undefined, tab: "slots" });
    notify("คืนค่าผังเริ่มต้นในฉบับร่างแล้ว กดบันทึกเพื่อใช้การเปลี่ยนแปลง");
  };
  const mutateSlot = (patch: Partial<Slot>) => {
    if (!selected) return;
    if (patch.type) {
      const type = buildingTypes.find((item) => item.id === patch.type);
      if (!type) return;
      patch = { ...patch, width: type.width, length: type.length };
      if (!positionOnFloor(floor, { ...selected, width: type.width, length: type.length }, selected.x, selected.y, snap)) { notify("ขนาดช่องจอดประเภทนี้ไม่พอดีกับพื้นที่ชั้น กรุณาตรวจสอบ System Settings", true); return; }
    }
    if (commit((current) => {
      const next = updateSlot(current, selected.id, patch, snap);
      if (next === current && ["x", "y", "width", "length", "rotation"].some((key) => key in patch && patch[key as keyof Slot] !== current.slots.find((slot) => slot.id === selected.id)?.[key as keyof Slot])) notify("แก้ไขตำแหน่งไม่ได้: ช่องจอดซ้อนกันหรือขนาดไม่พอดีกับพื้นที่", true);
      return next;
    }, `แก้ไขช่อง ${selected.id}`) && patch.id) select(patch.id.trim().toUpperCase());
  };
  const copy = () => { if (selectedSlots.length && selectedSlots.length === selectedIds.length) { clipboard.current = selectedSlots.map((slot) => ({ ...slot })); setCanPaste(true); } };
  const pasteSlots = (sources: readonly Slot[], detail: string) => {
    if (!sources.length) return;
    if (sources.some((slot) => !buildingTypes.some((type) => type.id === slot.type))) { notify(SLOT_TYPE_BUILDING_ERROR, true); return; }
    let created: string[] = [];
    if (commit((current) => { const result = pasteSelection(current, sources, buildingTypes, snap); created = result.ids; if (!created.length) notify("ไม่พบพื้นที่ว่างสำหรับวางสำเนาทั้งชุด กรุณาลดจำนวนช่องหรือเพิ่มพื้นที่ชั้น", true); return result.floor; }, detail)) selectMany(created);
  };
  const duplicate = () => {
    if (selectedSlots.length === selectedIds.length) pasteSlots(selectedSlots, `ทำสำเนาช่องจอด ${selectedSlots.length} ช่อง`);
  };
  const paste = () => pasteSlots(clipboard.current, "วางสำเนาช่องจอด");
  const requestDelete = () => { if (selectedIds.length) setDeleteOpen(true); };
  const deleteFloor = () => {
    if (!deleteFloorTarget) return;
    const target = deleteFloorTarget;
    let nextFloorName = "";
    const removed = editor.apply((source) => {
      const next = removeFloor(source, target.buildingId, target.floorId);
      if (next === source) { notify("อาคารต้องเหลืออย่างน้อย 1 ชั้น หรือชั้นนี้ถูกลบไปแล้ว", true); return source; }
      nextFloorName = next.find((item) => item.id === target.buildingId)!.floors[0].name;
      return next;
    }, `${developer ? "Developer: " : ""}ลบชั้น ${target.name}`);
    if (removed) { clearTemporaryState(); setZoom(1); change({ building: target.buildingId, floor: nextFloorName, slot: undefined, q: undefined }); }
  };
  const place = (x: number, y: number) => {
    if (mode !== "edit" || tool === "select" || tool === "pan" || tool === "marquee") return;
    if (tool === "slot") {
      const type = placementType;
      if (!type) return;
      let id = "";
      if (commit((current) => {
        const next = addSlot(current, type, x, y, current.slots.length ? "E" : "A", snap);
        if (next === current) { notify("วางช่องจอดไม่ได้: ช่องจอดซ้อนกันหรือขนาดไม่พอดีกับพื้นที่", true); return current; }
        id = next.slots[next.slots.length - 1].id; return next;
      }, "เพิ่มช่องจอด")) select(id);
    } else {
      const dimensions: Record<LayoutObject["kind"], [number, number]> = { arrow: [1.5, 1.5], pillar: [0.875, 0.875], "gate-in": [5.1, 2], "gate-out": [5.5, 2], elevator: [3.5, 3.5], stairs: [3.5, 3.5], door: [1.75, 1.75] };
      const size = dimensions[tool];
      if (!size) { setTool("select"); return; }
      const [width, length] = size;
      commit((current) => {
        const position = positionOnFloor(current, { width, length }, x, y, snap);
        if (!position) { notify("ขนาดวัตถุไม่พอดีกับพื้นที่ชั้น กรุณาตรวจสอบขนาด", true); return current; }
        const object: LayoutObject = { id: `obj_${newSessionId()}`, kind: tool, ...position, width, length, rotation: 0 };
        return { ...current, objects: [...current.objects, object] };
      }, "เพิ่มองค์ประกอบผัง");
    }
  };
  const startPan = (event: PointerEvent<HTMLDivElement>) => {
    if (tool !== "pan" || !viewport.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pan.current = { x: event.clientX, y: event.clientY, left: viewport.current.scrollLeft, top: viewport.current.scrollTop };
  };
  const moveItem = (id: string, x: number, y: number) => {
    commit((current) => {
      const object = current.objects.find((item) => item.id === id);
      if (!object) return moveSlot(current, id, x, y, snap);
      const position = positionOnFloor(current, object, x, y, snap);
      if (!position || (position.x === object.x && position.y === object.y)) return current;
      return { ...current, objects: current.objects.map((item) => item.id === id ? { ...item, ...position } : item) };
    }, `ย้าย ${id}`);
  };
  const rotate = (degrees: number) => {
    if (selected) mutateSlot({ rotation: (selected.rotation + degrees + 360) % 360 });
    else if (selectedObject) {
      commit((current) => {
        const object = current.objects.find((item) => item.id === selectedObject.id);
        if (!object) return current;
        const rotated = { ...object, rotation: ((object.rotation ?? 0) + degrees + 360) % 360 };
        const position = positionOnFloor(current, rotated, rotated.x, rotated.y, snap);
        return position ? { ...current, objects: current.objects.map((item) => item.id === rotated.id ? { ...rotated, ...position } : item) } : current;
      }, `หมุน ${selectedObject.id}`);
    }
  };
  useEditorShortcuts(mode === "edit", {
    copy, paste, remove: requestDelete, duplicate,
    undo: () => editor.undo(), redo: () => editor.redo(),
    save: () => { if (changed) save(); },
    selectAll: () => selectMany(floor.slots.map((slot) => slot.id)),
    clear: () => { selectMany([]); setTool("select"); },
  });
  const remaining = Object.fromEntries(buildingTypes.map((type) => [type.id, Math.max(0, slotCapacity(settings.totalSlotsByType, type.id) - building.floors.reduce((sum, level) => sum + level.slots.filter((slot) => slot.type === type.id).length, 0))]));

  return (
    <div ref={fullscreen} className={cn("flex h-full min-h-176 flex-col gap-4 bg-page lg:flex-row")}>
      <Card className={cn("flex min-h-160 min-w-0 flex-1 flex-col")}>
        <header className={cn("flex flex-wrap items-center gap-2 border-b border-line bg-surface px-4 py-3")}>
          <ParkingSelect label="อาคาร" icon={Building2} value={building.id} options={buildings.map((item) => ({ id: item.id, label: item.name }))} onChange={(id) => { const next = buildings.find((item) => item.id === id); setRowOpen(false); change({ building: id, floor: next?.floors[0]?.name, slot: undefined, type: undefined }); }} className={cn("w-34")} />
          <ChevronRight size={16} className={cn("text-fg-3")} aria-hidden />
          <ParkingSelect label="ชั้น" icon={Layers} value={floor.id} options={[...building.floors].sort((a, b) => a.order - b.order).map((item) => ({ id: item.id, label: `ชั้น ${item.name}` }))} onChange={(id) => { const next = building.floors.find((item) => item.id === id); change({ floor: next?.name, slot: undefined }); setZoom(1); }} className={cn("w-30")} />
          {mode === "edit" && <ToolButton icon={Plus} label="เพิ่มชั้น" onClick={() => setFloorOpen(true)} />}
          {mode === "edit" && <ToolButton icon={Trash2} label={building.floors.length <= 1 ? "ลบชั้น (อาคารต้องเหลืออย่างน้อย 1 ชั้น)" : "ลบชั้นนี้"} disabled={building.floors.length <= 1} onClick={() => setDeleteFloorTarget({ buildingId: building.id, floorId: floor.id, name: `${building.name} · ${floor.name}`, slots: floor.slots.length, objects: floor.objects.length })} />}
          <div className={cn("flex-1")} />
          <ParkingFilters key={building.id} floor={floor} slotTypes={buildingTypes} types={types} statuses={statuses} onApply={(nextTypes, nextStatuses) => change({ type: nextTypes.join(","), status: nextStatuses.join(",") })} />
          <div data-parking-mode-control><SegmentedControl aria-label="โหมดผังที่จอด" options={[{ value: "view", label: "ดูผัง", icon: Eye }, { value: "edit", label: "แก้ไขผัง", icon: Pencil }]} value={mode} onChange={(next) => { if (next === "edit") beginEdit(); else if (changed) { setDiscardTarget("view"); setDiscardOpen(true); } else leaveEdit(); }} /></div>
        </header>
        {developer && <DeveloperToolbar slot={selected} changed={changed} onSave={save} onStatus={(status) => mutateSlot({ status })} onRestore={() => setRestoreOpen(true)} onExit={requestExitDeveloper} />}
        {mode === "edit" && <>
          <div className={cn("flex flex-wrap items-center gap-0.5 border-b border-line bg-surface px-3 py-2")} role="toolbar" aria-label="เครื่องมือแก้ไขผัง">
            <ToolButton icon={SquareParking} label="วางช่องจอด" active={tool === "slot"} disabled={!buildingTypes.length} onClick={() => setTool("slot")} />
            <ToolButton icon={Rows3} label="วางเป็นแถว" disabled={!buildingTypes.length} onClick={() => setRowOpen(true)} />
            <ToolButton icon={LogIn} label="วางทางเข้า" active={tool === "gate-in"} onClick={() => setTool("gate-in")} />
            <ToolButton icon={LogOut} label="วางทางออก" active={tool === "gate-out"} onClick={() => setTool("gate-out")} />
            <ToolButton icon={DoorOpen} label="วางประตูคนเดิน" active={tool === "door"} onClick={() => setTool("door")} />
            <ToolButton icon={ArrowRight} label="วางลูกศร" active={tool === "arrow"} onClick={() => setTool("arrow")} />
            <ToolButton icon={Square} label="วางเสา" active={tool === "pillar"} onClick={() => setTool("pillar")} />
            <ToolButton icon={ArrowUpDown} label="วางลิฟต์" active={tool === "elevator"} onClick={() => setTool("elevator")} />
            <ToolButton label="วางบันได" active={tool === "stairs"} onClick={() => setTool("stairs")}><span aria-hidden className={cn("block size-5 bg-current")} style={{ maskImage: "url(/parking-layout/stairs.svg)", maskRepeat: "no-repeat", maskPosition: "center" }} /></ToolButton>
            <span className={cn("mx-1.5 h-5 w-px bg-line")} />
            <ToolButton icon={MousePointer2} label="เลือกวัตถุ" active={tool === "select"} onClick={() => setTool("select")} />
            <ToolButton icon={Scan} label="ลากครอบเลือก" active={tool === "marquee"} onClick={() => setTool("marquee")} />
            <ToolButton icon={Hand} label="เลื่อนผัง" active={tool === "pan"} onClick={() => setTool("pan")} />
            <ToolButton icon={RotateCcw} label="หมุนซ้าย 90 องศา" disabled={!selected && !selectedObject} onClick={() => rotate(-90)} />
            <ToolButton icon={RotateCw} label="หมุน 90 องศา" disabled={!selected && !selectedObject} onClick={() => rotate(90)} />
            <ToolButton icon={AlignStartVertical} label="จัดแนวเข้ากริด" disabled={!selected} onClick={() => { if (selected) commit((current) => { const slot = current.slots.find((item) => item.id === selected.id); return slot ? moveSlot(current, slot.id, slot.x, slot.y, true) : current; }); }} />
            <ToolButton icon={Copy} label="คัดลอก" disabled={!selectedSlots.length || selectedSlots.length !== selectedIds.length} onClick={copy} />
            <ToolButton icon={Clipboard} label="วางสำเนา" disabled={!canPaste} onClick={paste} />
            <ToolButton icon={Trash2} label="ลบวัตถุที่เลือก" disabled={!selectedIds.length} onClick={requestDelete} />
            <span className={cn("mx-1.5 h-5 w-px bg-line")} />
            <ToolButton icon={Undo2} label="ย้อนกลับ" disabled={!editor.canUndo} onClick={() => editor.undo()} />
            <ToolButton icon={Redo2} label="ทำซ้ำ" disabled={!editor.canRedo} onClick={() => editor.redo()} />
            <span className={cn("mx-1.5 h-5 w-px bg-line")} />
            <ToolButton icon={Grid2X2} label="แสดงกริด" active={grid} onClick={() => setGrid(!grid)} />
            <ToolButton icon={Magnet} label="ยึดเข้ากริด" active={snap} onClick={() => setSnap(!snap)} />
            {!developer && <Button size="sm" icon={Save} disabled={!changed} onClick={save} className={cn("ml-auto")}>บันทึก</Button>}
          </div>
          {tool === "slot" && placementType && <div className={cn("flex flex-wrap items-center gap-3 border-b border-line bg-subtle px-4 py-2")}><ParkingSelect label="ประเภทช่องจอด" options={buildingTypes.map((type) => ({ id: type.id, label: type.name }))} value={placementType.id} onChange={setPlaceType} /><div className={cn("flex flex-col gap-0.5 text-label text-fg-2")}><p>คลิกบนผังเพื่อวางช่องจอด</p><p className={cn("text-caption tabular-nums")}>{placementType.width} × {placementType.length} ม. = {gridCells(placementType.width)} × {gridCells(placementType.length)} ช่องตาราง</p></div></div>}
        </>}
        <div className={cn("relative flex min-h-0 flex-1 flex-col overflow-hidden bg-canvas")}>
          <div ref={viewport} className={cn("flex min-h-0 flex-1 overflow-auto p-6", tool === "pan" && "cursor-grab touch-none")} onPointerDown={startPan} onPointerMove={(event) => { if (!pan.current || !viewport.current) return; viewport.current.scrollLeft = pan.current.left + pan.current.x - event.clientX; viewport.current.scrollTop = pan.current.top + pan.current.y - event.clientY; }} onPointerUp={() => { pan.current = null; }} onPointerCancel={() => { pan.current = null; }}>
            <div className={cn("m-auto flex w-full min-w-0 flex-col gap-3", zoom !== 1 && "w-max shrink-0")}>
              <p className={cn("text-label font-semibold text-fg-2 tabular-nums")}>ชั้น {floor.name} · {floor.width} × {floor.length} ม. · {floor.slots.length} ช่องจอด</p>
              {mode === "edit" && <p className={cn("text-caption text-fg-2 tabular-nums")}>1 ช่องตาราง = {GRID_SIZE_METRES} × {GRID_SIZE_METRES} ม. · {snap ? "ยึดเข้ากริด" : "วางอิสระ"} · ลากครอบเพื่อเลือกหลายช่อง หรือ Shift + คลิก </p>}
              {mode === "edit" && <p className={cn("text-caption text-fg-2")}>คีย์ลัด (คลิกผังก่อน): Ctrl/Cmd+C คัดลอก · V วาง · D ทำสำเนา · A เลือกทุกช่องจอด · S บันทึก · Z ย้อนกลับ · Shift+Z / Y ทำซ้ำ · Delete/Backspace ลบ · Esc ยกเลิกการเลือก (ใช้ได้ทั้งแป้นไทยและอังกฤษ)</p>}<div className={cn("relative")}>
                <FloorMapView onInvalidMove={(reason) => notify(reason, true)} floor={floor} selectedId={selectedIds[0] ?? null} selectedIds={selectedIds} onSelect={select} onSelectMany={selectMany} marquee={tool === "marquee"} onMoveMany={tool === "select" ? (ids, dx, dy) => { commit((current) => moveSelection(current, ids, dx, dy, snap), `ย้าย ${ids.length} รายการ`); } : undefined} types={types} statuses={statuses} zoom={zoom} grid={mode === "edit" && grid} snap={snap} edit={mode === "edit"} pan={tool === "pan"} onMove={tool === "select" ? moveItem : undefined} onPlace={placementTool ? place : undefined} />
                {floor.slots.length === 0 && floor.objects.length === 0 && !placementTool && <div className={cn("pointer-events-none absolute inset-0 flex items-center justify-center p-5")}><div className={cn("pointer-events-auto flex max-w-105 flex-col items-center gap-3 rounded-modal border border-line bg-surface p-7 text-center shadow-sm")}>
                  <div className={cn("grid size-14 place-items-center rounded-full", mode === "edit" ? "bg-primary-soft text-primary" : "bg-page text-fg-3")}><SquareParking size={28} aria-hidden /></div>
                  <h2 className={cn("text-lead font-semibold text-fg")}>ชั้น {floor.name} {mode === "edit" ? "ยังไม่มีช่องจอด" : "ยังไม่มีผังที่จอด"}</h2>
                  <p className={cn("text-body text-fg-2")}>{building.name} · ชั้น {floor.name} · เลือกประเภท จำนวนช่อง และทิศทาง ระบบจะสร้างช่องจอดพร้อมเลขอัตโนมัติ โดยใช้ขนาดและจำนวนสูงสุดจาก System Settings</p>
                  <Button size="sm" icon={mode === "edit" ? Rows3 : Pencil} disabled={mode === "edit" && !buildingTypes.length} onClick={() => { if (mode !== "edit") beginEdit(); if (buildingTypes.length) setRowOpen(true); }}>{mode === "edit" ? "สร้างช่องจอด" : "เริ่มแก้ไขลานจอด"}</Button>
                </div></div>}
              </div>
            </div>
          </div>
          <footer className={cn("pointer-events-none flex flex-wrap items-end justify-between gap-3 p-4 pt-0")}>
            {changed ? <div className={cn("pointer-events-auto flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 shadow-md")}><Info size={16} className={cn("text-warning")} aria-hidden /><span className={cn("text-label text-fg tabular-nums")}>มีการแก้ไขที่ยังไม่บันทึก {Math.max(1, editor.cursor)} รายการ</span><Button variant="ghost" size="sm" className={cn("h-auto px-1 text-label text-primary")} onClick={editor.resetDraft}>ย้อนกลับทั้งหมด</Button></div> : <span />}
            <div className={cn("pointer-events-auto flex items-center gap-0.5 rounded-pop border border-line bg-surface p-1 shadow-md")}>
              <ToolButton icon={Minus} label="ย่อผัง" disabled={zoom <= 0.5} onClick={() => setZoom((value) => Math.max(0.5, Math.round((value - 0.1) * 10) / 10))} />
              <Button variant="ghost" size="sm" aria-label="รีเซ็ตซูม 100 เปอร์เซ็นต์" className={cn("px-1 text-label tabular-nums")} onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</Button>
              <ToolButton icon={Plus} label="ขยายผัง" disabled={zoom >= 2} onClick={() => setZoom((value) => Math.min(2, Math.round((value + 0.1) * 10) / 10))} />
              <span className={cn("mx-0.5 h-5 w-px bg-line")} /><ToolButton icon={Maximize} label="เต็มจอ" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); else void fullscreen.current?.requestFullscreen().catch(() => notify("ไม่สามารถแสดงเต็มจอได้", true)); }} />
            </div>
          </footer>
        </div>
      </Card>
      <div className={cn("flex w-full shrink-0 flex-col gap-4 lg:w-80")}>
        {selectedIds.length > 1 && <Card className={cn("flex flex-col gap-3 p-4")}><h2 className={cn("text-title font-semibold text-fg tabular-nums")}>เลือก {selectedIds.length} {selectedSlots.length === selectedIds.length ? "ช่องจอด" : "รายการ"}</h2><p className={cn("break-words text-label text-fg-2")}>{selectedIds.join(", ")}</p><p className={cn("text-caption text-fg-3")}>ลากวัตถุที่เลือกเพื่อย้ายทั้งชุด · Shift + คลิก เพื่อเพิ่มหรือลดรายการ</p><div className={cn("flex gap-2")}><Button variant="secondary" size="sm" icon={Copy} disabled={selectedSlots.length !== selectedIds.length} onClick={copy}>คัดลอกช่องจอด</Button><Button variant="danger" size="sm" icon={Trash2} onClick={requestDelete}>ลบที่เลือก</Button></div></Card>}
        {mode === "edit" && selected && <SlotEditorPanel key={`${floor.id}:${selected.id}:${editor.cursor}:${developer}`} floor={floor} slot={selected} storedStatus={editor.layout.find((item) => item.id === building.id)?.floors.find((item) => item.id === floor.id)?.slots.find((item) => item.id === selected.id)?.status ?? selected.status} slotTypes={buildingTypes} developer={developer} onUpdate={mutateSlot} onClose={() => change({ slot: undefined })} onDelete={() => setDeleteOpen(true)} onDuplicate={duplicate} />}
        {(developer || mode !== "edit" || !selected) && <FloorOverview buildingName={building.name} floor={floor} selectedId={selected?.id ?? null} onSelect={select} query={query} onQueryChange={(value) => change({ q: value })} tab={tab} onTabChange={(value) => change({ tab: value })} />}
      </div>
      <RowDialog open={rowOpen} onOpenChange={setRowOpen} floor={floor} slotTypes={buildingTypes} buildingName={building.name} remaining={remaining} onPlace={(next) => {
        commit((current) => {
          if (JSON.stringify(current) !== JSON.stringify(floor)) { notify("ผังมีการเปลี่ยนแปลง กรุณาลองวางแถวใหม่", true); return current; }
          return next;
        }, "วางช่องจอดเป็นแถว"); setRowOpen(false); setTool("select");
      }} />
      <AddFloorDialog open={floorOpen} onOpenChange={setFloorOpen} building={building} onAdd={(next) => {
        if (editor.apply((source) => source.map((item) => item.id === building.id ? { ...item, floors: [...item.floors, next] } : item), developer ? "Developer: เพิ่มชั้น" : "เพิ่มชั้น")) change({ floor: next.name, slot: undefined });
        setFloorOpen(false);
      }} />
      <ConfirmDialog isOpen={discardOpen} onOpenChange={setDiscardOpen} icon={Info} iconTone="warning" title="มีการแก้ไขที่ยังไม่บันทึก" description={discardTarget === "developer" ? "ต้องการออกจาก Developer Mode โดยไม่บันทึกการแก้ไขหรือไม่?" : "ต้องการออกโดยไม่บันทึกการแก้ไขหรือไม่?"} confirmLabel="ออกโดยไม่บันทึก" onConfirm={discardTarget === "developer" ? exitDeveloper : leaveEdit} />
      <ConfirmDialog isOpen={deleteOpen} onOpenChange={setDeleteOpen} icon={Trash2} iconTone="danger" title={selectedIds.length > 1 ? `ลบที่เลือก ${selectedIds.length} รายการ?` : selectedObject ? "ลบวัตถุ?" : "ลบช่องจอด?"} description={`ต้องการลบ ${selectedIds.join(", ")} จาก ${building.name} ชั้น ${floor.name} หรือไม่? สามารถกดย้อนกลับเพื่อคืนรายการได้`} confirmVariant="danger-solid" confirmLabel="ลบที่เลือก" onConfirm={() => { if (commit((current) => deleteSelection(current, selectedIds), `ลบ ${selectedIds.length} รายการ`)) selectMany([]); setDeleteOpen(false); }} />
      <ConfirmDialog isOpen={deleteFloorTarget !== null} onOpenChange={(open) => { if (!open) setDeleteFloorTarget(null); }} icon={Trash2} iconTone="danger" title="ลบชั้นนี้?" description={deleteFloorTarget ? `ต้องการลบ ${deleteFloorTarget.name} พร้อมช่องจอด ${deleteFloorTarget.slots} ช่อง และวัตถุ ${deleteFloorTarget.objects} รายการหรือไม่? สามารถใช้ Undo คืนทั้งชั้นได้` : ""} confirmLabel="ลบชั้น" confirmVariant="danger-solid" onConfirm={deleteFloor} />
      <CapacityDialog violation={limitError} typeName={slotTypes.find((type) => type.id === limitError?.type)?.name ?? "ประเภทนี้"} onClose={() => setLimitError(null)} />
      <ConfirmDialog isOpen={restoreOpen} onOpenChange={setRestoreOpen} icon={RotateCcw} iconTone="danger" title="Restore Default Parking Layout?" description="แทนที่ฉบับร่างปัจจุบันด้วยผังเริ่มต้น แล้วกดบันทึกเพื่อใช้จริง หรือออกโดยไม่บันทึกเพื่อคงผังที่บันทึกไว้" cancelLabel="Cancel" confirmLabel="Restore Default" confirmVariant="danger-solid" onConfirm={restore} />
      <Toast open={toast.open} title={toast.title} icon={toast.error ? TriangleAlert : undefined} iconClassName={toast.error ? "text-danger" : "text-success"} onClose={() => setToast((previous) => ({ ...previous, open: false }))} />
    </div>
  );
}
