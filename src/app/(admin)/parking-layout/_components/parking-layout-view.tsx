"use client";

import {
  AlignStartVertical, ArrowRight, ArrowUpDown, Building2, ChevronRight, Clipboard, Copy,
  DoorOpen, Eye, Grid2X2, Hand, Info, Layers, LogIn, LogOut, Magnet, Maximize,
  Minus, MousePointer2, Pencil, Plus, Redo2, RotateCw, Rows3, Save, Square,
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
import { saveParkingLayout, useParkingLayout } from "@/db/floors/parking-layout-store";
import { useSlotTypes } from "@/db/slot-types/slot-types-store";
import { cn } from "@/utils/cn";
import { newSessionId } from "@/utils/id";
import { describeUserAgent } from "@/utils/user-agent";

import { FloorMapView } from "./floor-map-view";
import { FloorOverview } from "./floor-overview";
import { ParkingFilters } from "./parking-filters";
import { ParkingSelect } from "./parking-select";
import { SlotEditorPanel } from "./slot-editor-panel";
import { AddFloorDialog, RowDialog } from "./parking-dialogs";
import { addSlot, cloneBuildings, deleteSlot, duplicateSlot, moveSlot, replaceFloor, updateSlot } from "./parking-editor-model";
import { GRID_SIZE_METRES, gridCells, positionOnFloor } from "./parking-grid";

type Mode = "view" | "edit";
type Tool = "select" | "pan" | "slot" | LayoutObject["kind"];
type Params = Record<string, string | string[] | undefined>;
type Actor = { username: string; role: "superadmin" | "admin" };
const first = (value: string | string[] | undefined) => Array.isArray(value) ? value[0] : value;

function ToolButton({ icon: Icon, label, active, disabled, onClick, children }: {
  icon?: LucideIcon; label: string; active?: boolean; disabled?: boolean; onClick: () => void; children?: ReactNode;
}) {
  return <Button variant="ghost" size="sm" aria-label={label} title={label} aria-pressed={active} disabled={disabled} onClick={onClick} className={cn("size-8 shrink-0 px-0", active && "bg-primary-soft text-primary hover:bg-primary-soft")}>{Icon && <Icon size={16} aria-hidden />}{children}</Button>;
}

/** A page-local editor: drafts stay separate from the persisted snapshot until Save. */
export function ParkingLayoutView({ initialParams, actor }: { initialParams: Params; actor: Actor }) {
  const saved = useParkingLayout();
  const slotTypes = useSlotTypes();
  const [params, setParams] = useState(initialParams);
  const [history, setHistory] = useState<readonly (readonly Building[])[]>([]);
  const [cursor, setCursor] = useState(-1);
  const [savedDraft, setSavedDraft] = useState("");
  const [tool, setTool] = useState<Tool>("select");
  const [placeType, setPlaceType] = useState("car");
  const [grid, setGrid] = useState(true);
  const [snap, setSnap] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [rowOpen, setRowOpen] = useState(false);
  const [floorOpen, setFloorOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [toast, setToast] = useState({ open: false, title: "", error: false });
  const clipboard = useRef<Slot | null>(null);
  const [canPaste, setCanPaste] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  const fullscreen = useRef<HTMLDivElement>(null);
  const pan = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const mode: Mode = first(params.mode) === "edit" ? "edit" : "view";
  const buildings = history[cursor] ?? saved;
  const building = buildings.find((item) => item.id === first(params.building)) ?? buildings[0];
  const floor = building.floors.find((item) => item.name === first(params.floor) || item.id === first(params.floor)) ?? building.floors[0];
  const selected = floor.slots.find((slot) => slot.id === first(params.slot)) ?? null;
  const selectedObject = floor.objects.find((object) => object.id === first(params.slot)) ?? null;
  const placementTool = tool !== "select" && tool !== "pan";
  const placementType = slotTypes.find((type) => type.id === placeType);
  const types = (first(params.type) ?? "").split(",").filter(Boolean);
  const statuses = (first(params.status) ?? "").split(",").filter((status): status is SlotStatus => SLOT_STATUSES.includes(status as SlotStatus));
  const query = first(params.q) ?? "";
  const tab = first(params.tab) === "activity" ? "activity" : "slots";
  const changed = cursor >= 0 && JSON.stringify(buildings) !== savedDraft;

  const change = (patch: Params) => {
    const next = { ...params, building: building.id, floor: floor.name, ...patch };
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
    const draft = cloneBuildings(saved);
    setHistory([draft]); setCursor(0); setSavedDraft(JSON.stringify(saved)); setTool("select");
    change({ mode: "edit", slot: undefined });
  };
  const push = (next: readonly Building[]) => {
    if (cursor < 0) {
      setSavedDraft(JSON.stringify(saved));
      setHistory([cloneBuildings(saved), next]);
      setCursor(1);
      return;
    }
    setHistory([...history.slice(0, cursor + 1), next]);
    setCursor(cursor + 1);
  };
  const commit = (next: Floor) => { if (next !== floor) push(replaceFloor(buildings, building.id, next)); };
  const select = (id: string) => change({ slot: id });
  const notify = (title: string, error = false) => setToast({ open: true, title, error });
  const leaveEdit = () => {
    setHistory([]); setCursor(-1); setTool("select"); setDiscardOpen(false);
    change({ mode: "view", slot: undefined });
  };
  const save = () => {
    if (!saveParkingLayout(buildings)) { notify("ไม่สามารถบันทึกผังได้ กรุณาตรวจสอบข้อมูล", true); return; }
    audit({ action: "แก้ไข", page: "Parking Layout", actor: actor.username, role: actor.role === "superadmin" ? "Superadmin" : "Admin", target: `${building.name} · ชั้น ${floor.name}`, detail: `บันทึกผังที่จอด · ${building.name} · ชั้น ${floor.name} · ${floor.slots.length} ช่อง`, result: "บันทึกสำเร็จ", ip: "127.0.0.1", device: describeUserAgent(navigator.userAgent).label, changes: [{ field: "จำนวนช่องจอด", before: String(saved.find((item) => item.id === building.id)?.floors.find((item) => item.id === floor.id)?.slots.length ?? 0), after: String(floor.slots.length) }] });
    setSavedDraft(JSON.stringify(buildings)); setHistory([cloneBuildings(buildings)]); setCursor(0);
    notify("บันทึกผังที่จอดสำเร็จ");
  };
  const mutateSlot = (patch: Partial<Slot>) => {
    if (!selected) return;
    commit(updateSlot(floor, selected.id, patch, snap));
    if (patch.id) select(patch.id.trim().toUpperCase());
  };
  const duplicate = () => {
    if (!selected) return;
    const next = duplicateSlot(floor, selected.id, snap);
    if (next === floor) return;
    commit(next);
    select(next.slots[next.slots.length - 1].id);
  };
  const paste = () => {
    if (!clipboard.current) return;
    const source = clipboard.current;
    const type = slotTypes.find((item) => item.id === source.type);
    if (!type) return;
    const next = addSlot(floor, { ...type, width: source.width, length: source.length }, source.x + 1, source.y + 1, source.id.replace(/-\d+$/, ""), snap);
    if (next === floor) { notify("ขนาดช่องจอดเกินพื้นที่ชั้นนี้", true); return; }
    commit(next); select(next.slots[next.slots.length - 1].id);
  };
  const place = (x: number, y: number) => {
    if (mode !== "edit" || tool === "select" || tool === "pan") return;
    if (tool === "slot") {
      const type = slotTypes.find((item) => item.id === placeType);
      if (!type) return;
      const next = addSlot(floor, type, x, y, floor.slots.length ? "E" : "A", snap);
      if (next === floor) { notify("ขนาดช่องจอดเกินพื้นที่ชั้นนี้", true); return; }
      commit(next); select(next.slots[next.slots.length - 1]?.id ?? "");
    } else {
      const dimensions: Record<LayoutObject["kind"], [number, number]> = { lane: [12, 6], arrow: [1.5, 1.5], pillar: [0.875, 0.875], "gate-in": [5.1, 2], "gate-out": [5.5, 2], elevator: [3.5, 3.5], stairs: [3.5, 3.5], door: [1.75, 1.75] };
      const [width, length] = dimensions[tool];
      const position = positionOnFloor(floor, { width, length }, x, y, snap);
      if (!position) return;
      const object: LayoutObject = { id: `obj_${newSessionId()}`, kind: tool, ...position, width, length, rotation: 0 };
      commit({ ...floor, objects: [...floor.objects, object] });
    }
  };
  const startPan = (event: PointerEvent<HTMLDivElement>) => {
    if (tool !== "pan" || !viewport.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pan.current = { x: event.clientX, y: event.clientY, left: viewport.current.scrollLeft, top: viewport.current.scrollTop };
  };
  const moveItem = (id: string, x: number, y: number) => {
    const object = floor.objects.find((item) => item.id === id);
    if (!object) { commit(moveSlot(floor, id, x, y, snap)); return; }
    const position = positionOnFloor(floor, object, x, y, snap);
    if (!position || (position.x === object.x && position.y === object.y)) return;
    commit({ ...floor, objects: floor.objects.map((item) => item.id === id ? { ...item, ...position } : item) });
  };
  const rotate = () => {
    if (selected) mutateSlot({ rotation: (selected.rotation + 90) % 360 });
    else if (selectedObject) {
      const rotated = { ...selectedObject, rotation: ((selectedObject.rotation ?? 0) + 90) % 360 };
      const position = positionOnFloor(floor, rotated, rotated.x, rotated.y, snap);
      if (position) commit({ ...floor, objects: floor.objects.map((item) => item.id === rotated.id ? { ...rotated, ...position } : item) });
    }
  };

  return (
    <div ref={fullscreen} className={cn("flex h-full min-h-176 flex-col gap-4 bg-page lg:flex-row")}>
      <Card className={cn("flex min-h-160 min-w-0 flex-1 flex-col")}>
        <header className={cn("flex flex-wrap items-center gap-2 border-b border-line bg-surface px-4 py-3")}>
          <ParkingSelect label="อาคาร" icon={Building2} value={building.id} options={buildings.map((item) => ({ id: item.id, label: item.name }))} onChange={(id) => { const next = buildings.find((item) => item.id === id); change({ building: id, floor: next?.floors[0]?.name, slot: undefined }); }} className={cn("w-34")} />
          <ChevronRight size={16} className={cn("text-fg-3")} aria-hidden />
          <ParkingSelect label="ชั้น" icon={Layers} value={floor.id} options={[...building.floors].sort((a, b) => a.order - b.order).map((item) => ({ id: item.id, label: `ชั้น ${item.name}` }))} onChange={(id) => { const next = building.floors.find((item) => item.id === id); change({ floor: next?.name, slot: undefined }); setZoom(1); }} className={cn("w-30")} />
          {mode === "edit" && <ToolButton icon={Plus} label="เพิ่มชั้น" onClick={() => setFloorOpen(true)} />}
          <div className={cn("flex-1")} />
          <ParkingFilters floor={floor} types={types} statuses={statuses} onApply={(nextTypes, nextStatuses) => change({ type: nextTypes.join(","), status: nextStatuses.join(",") })} />
          <SegmentedControl aria-label="โหมดผังที่จอด" options={[{ value: "view", label: "ดูผัง", icon: Eye }, { value: "edit", label: "แก้ไขผัง", icon: Pencil }]} value={mode} onChange={(next) => { if (next === "edit") beginEdit(); else if (changed) setDiscardOpen(true); else leaveEdit(); }} />
        </header>
        {mode === "edit" && <>
          <div className={cn("flex flex-wrap items-center gap-0.5 border-b border-line bg-surface px-3 py-2")} role="toolbar" aria-label="เครื่องมือแก้ไขผัง">
            <ToolButton icon={SquareParking} label="วางช่องจอด" active={tool === "slot"} onClick={() => setTool("slot")} />
            <ToolButton icon={Rows3} label="วางเป็นแถว" onClick={() => setRowOpen(true)} />
            <ToolButton icon={LogIn} label="วางทางเข้า" active={tool === "gate-in"} onClick={() => setTool("gate-in")} />
            <ToolButton icon={LogOut} label="วางทางออก" active={tool === "gate-out"} onClick={() => setTool("gate-out")} />
            <ToolButton icon={DoorOpen} label="วางประตูคนเดิน" active={tool === "door"} onClick={() => setTool("door")} />
            <ToolButton icon={ArrowRight} label="วางลูกศร" active={tool === "arrow"} onClick={() => setTool("arrow")} />
            <ToolButton icon={Square} label="วางเสา" active={tool === "pillar"} onClick={() => setTool("pillar")} />
            <ToolButton icon={ArrowUpDown} label="วางลิฟต์" active={tool === "elevator"} onClick={() => setTool("elevator")} />
            <ToolButton label="วางบันได" active={tool === "stairs"} onClick={() => setTool("stairs")}><span aria-hidden className={cn("block size-5 bg-current")} style={{ maskImage: "url(/parking-layout/stairs.svg)", maskRepeat: "no-repeat", maskPosition: "center" }} /></ToolButton>
            <span className={cn("mx-1.5 h-5 w-px bg-line")} />
            <ToolButton icon={MousePointer2} label="เลือกวัตถุ" active={tool === "select"} onClick={() => setTool("select")} />
            <ToolButton icon={Hand} label="เลื่อนผัง" active={tool === "pan"} onClick={() => setTool("pan")} />
            <ToolButton icon={RotateCw} label="หมุน 90 องศา" disabled={!selected && !selectedObject} onClick={rotate} />
            <ToolButton icon={AlignStartVertical} label="จัดแนวเข้ากริด" disabled={!selected} onClick={() => { if (selected) commit(moveSlot(floor, selected.id, selected.x, selected.y, true)); }} />
            <ToolButton icon={Copy} label="คัดลอก" disabled={!selected} onClick={() => { clipboard.current = selected; setCanPaste(true); }} />
            <ToolButton icon={Clipboard} label="วางสำเนา" disabled={!canPaste} onClick={paste} />
            <ToolButton icon={Trash2} label="ลบวัตถุที่เลือก" disabled={!selected && !selectedObject} onClick={() => { if (selectedObject) { commit({ ...floor, objects: floor.objects.filter((item) => item.id !== selectedObject.id) }); change({ slot: undefined }); } else setDeleteOpen(true); }} />
            <span className={cn("mx-1.5 h-5 w-px bg-line")} />
            <ToolButton icon={Undo2} label="ย้อนกลับ" disabled={cursor <= 0} onClick={() => setCursor(cursor - 1)} />
            <ToolButton icon={Redo2} label="ทำซ้ำ" disabled={cursor >= history.length - 1} onClick={() => setCursor(cursor + 1)} />
            <span className={cn("mx-1.5 h-5 w-px bg-line")} />
            <ToolButton icon={Grid2X2} label="แสดงกริด" active={grid} onClick={() => setGrid(!grid)} />
            <ToolButton icon={Magnet} label="ยึดเข้ากริด" active={snap} onClick={() => setSnap(!snap)} />
            <Button size="sm" icon={Save} disabled={!changed} onClick={save} className={cn("ml-auto")}>บันทึก</Button>
          </div>
          {tool === "slot" && <div className={cn("flex flex-wrap items-center gap-3 border-b border-line bg-subtle px-4 py-2")}><ParkingSelect label="ประเภทช่องจอด" options={slotTypes.map((type) => ({ id: type.id, label: type.name }))} value={placeType} onChange={setPlaceType} /><div className={cn("flex flex-col gap-0.5 text-label text-fg-2")}><p>คลิกบนผังเพื่อวางช่องจอด</p>{placementType && <p className={cn("text-caption tabular-nums")}>{placementType.width} × {placementType.length} ม. = {gridCells(placementType.width)} × {gridCells(placementType.length)} ช่องตาราง</p>}</div></div>}
        </>}
        <div className={cn("relative flex min-h-0 flex-1 flex-col overflow-hidden bg-canvas")}>
          <div ref={viewport} className={cn("flex min-h-0 flex-1 overflow-auto p-6", tool === "pan" && "cursor-grab touch-none")} onPointerDown={startPan} onPointerMove={(event) => { if (!pan.current || !viewport.current) return; viewport.current.scrollLeft = pan.current.left + pan.current.x - event.clientX; viewport.current.scrollTop = pan.current.top + pan.current.y - event.clientY; }} onPointerUp={() => { pan.current = null; }} onPointerCancel={() => { pan.current = null; }}>
            <div className={cn("m-auto flex w-full min-w-0 flex-col gap-3", zoom !== 1 && "w-max shrink-0")}>
              <p className={cn("text-label font-semibold text-fg-2 tabular-nums")}>ชั้น {floor.name} · {floor.width} × {floor.length} ม. · {floor.slots.length} ช่องจอด</p>
              {mode === "edit" && <p className={cn("text-caption text-fg-2 tabular-nums")}>1 ช่องตาราง = {GRID_SIZE_METRES} × {GRID_SIZE_METRES} ม. · {snap ? "ยึดเข้ากริด" : "วางอิสระ"}</p>}
              <div className={cn("relative")}>
                <FloorMapView floor={floor} selectedId={selected?.id ?? selectedObject?.id ?? null} onSelect={select} types={types} statuses={statuses} zoom={zoom} grid={mode === "edit" && grid} snap={snap} edit={mode === "edit"} pan={tool === "pan"} onMove={tool === "select" ? moveItem : undefined} onPlace={placementTool ? place : undefined} />
                {floor.slots.length === 0 && floor.objects.length === 0 && !placementTool && <div className={cn("pointer-events-none absolute inset-0 flex items-center justify-center p-5")}><div className={cn("pointer-events-auto flex max-w-105 flex-col items-center gap-3 rounded-modal border border-line bg-surface p-7 text-center shadow-sm")}>
                  <div className={cn("grid size-14 place-items-center rounded-full", mode === "edit" ? "bg-primary-soft text-primary" : "bg-page text-fg-3")}><SquareParking size={28} aria-hidden /></div>
                  <h2 className={cn("text-lead font-semibold text-fg")}>ชั้น {floor.name} {mode === "edit" ? "ยังไม่มีช่องจอด" : "ยังไม่มีผังที่จอด"}</h2>
                  <p className={cn("text-body text-fg-2")}>{mode === "edit" ? "เลือกวัตถุจากแถบเครื่องมือด้านบนแล้วคลิกบนผังเพื่อวาง หรือใช้ “วางเป็นแถว” เพื่อสร้างหลายช่องพร้อมรันเลขอัตโนมัติ" : "ผู้ดูแลที่มีสิทธิ์แก้ไข สามารถสลับเป็นโหมดแก้ไขเพื่อเริ่มวางช่องจอดได้"}</p>
                  <Button size="sm" icon={mode === "edit" ? Rows3 : Pencil} onClick={() => { if (mode !== "edit") beginEdit(); else setRowOpen(true); }}>{mode === "edit" ? "วางเป็นแถว" : "แก้ไขผัง"}</Button>
                </div></div>}
              </div>
            </div>
          </div>
          <footer className={cn("pointer-events-none flex flex-wrap items-end justify-between gap-3 p-4 pt-0")}>
            {changed ? <div className={cn("pointer-events-auto flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 shadow-md")}><Info size={16} className={cn("text-warning")} aria-hidden /><span className={cn("text-label text-fg tabular-nums")}>มีการแก้ไขที่ยังไม่บันทึก {Math.max(1, cursor)} รายการ</span><Button variant="ghost" size="sm" className={cn("h-auto px-1 text-label text-primary")} onClick={() => { setHistory([cloneBuildings(saved)]); setCursor(0); setSavedDraft(JSON.stringify(saved)); }}>ย้อนกลับทั้งหมด</Button></div> : <span />}
            <div className={cn("pointer-events-auto flex items-center gap-0.5 rounded-pop border border-line bg-surface p-1 shadow-md")}>
              <ToolButton icon={Minus} label="ย่อผัง" disabled={zoom <= 0.5} onClick={() => setZoom((value) => Math.max(0.5, Math.round((value - 0.1) * 10) / 10))} />
              <Button variant="ghost" size="sm" aria-label="รีเซ็ตซูม 100 เปอร์เซ็นต์" className={cn("px-1 text-label tabular-nums")} onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</Button>
              <ToolButton icon={Plus} label="ขยายผัง" disabled={zoom >= 2} onClick={() => setZoom((value) => Math.min(2, Math.round((value + 0.1) * 10) / 10))} />
              <span className={cn("mx-0.5 h-5 w-px bg-line")} /><ToolButton icon={Maximize} label="เต็มจอ" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); else void fullscreen.current?.requestFullscreen().catch(() => notify("ไม่สามารถแสดงเต็มจอได้", true)); }} />
            </div>
          </footer>
        </div>
      </Card>
      <div className={cn("w-full shrink-0 lg:w-80")}>
        {mode === "edit" && selected ? <SlotEditorPanel key={`${floor.id}:${selected.id}:${cursor}`} floor={floor} slot={selected} onUpdate={mutateSlot} onClose={() => change({ slot: undefined })} onDelete={() => setDeleteOpen(true)} onDuplicate={duplicate} /> : <FloorOverview buildingName={building.name} floor={floor} selectedId={selected?.id ?? null} onSelect={select} query={query} onQueryChange={(value) => change({ q: value })} tab={tab} onTabChange={(value) => change({ tab: value })} />}
      </div>
      <RowDialog open={rowOpen} onOpenChange={setRowOpen} floor={floor} onPlace={(next) => { commit(next); setRowOpen(false); setTool("select"); }} />
      <AddFloorDialog open={floorOpen} onOpenChange={setFloorOpen} building={building} onAdd={(next) => { push(buildings.map((item) => item.id === building.id ? { ...item, floors: [...item.floors, next] } : item)); change({ floor: next.name, slot: undefined }); setFloorOpen(false); }} />
      <ConfirmDialog isOpen={discardOpen} onOpenChange={setDiscardOpen} icon={Info} iconTone="warning" title="มีการแก้ไขที่ยังไม่บันทึก" description="ต้องการออกโดยไม่บันทึกการแก้ไขหรือไม่?" confirmLabel="ออกโดยไม่บันทึก" onConfirm={leaveEdit} />
      <ConfirmDialog isOpen={deleteOpen} onOpenChange={setDeleteOpen} icon={Trash2} iconTone="danger" title="ลบช่องจอด?" description={selected ? `ต้องการลบช่อง ${selected.id} ออกจากผังหรือไม่?` : "เลือกช่องจอดที่ต้องการลบ"} confirmVariant="danger-solid" confirmLabel="ลบช่องจอด" onConfirm={() => { if (selected) { commit(deleteSlot(floor, selected.id)); change({ slot: undefined }); } setDeleteOpen(false); }} />
      <Toast open={toast.open} title={toast.title} icon={toast.error ? TriangleAlert : undefined} iconClassName={toast.error ? "text-danger" : "text-success"} onClose={() => setToast((previous) => ({ ...previous, open: false }))} />
    </div>
  );
}
