"use client";

import {
  Accessibility, ArrowRight, ArrowUpDown, Bike, Car, Crown, DoorOpen,
  LogIn, LogOut, SquareParking, Truck, X, Zap, type LucideIcon,
} from "lucide-react";
import { useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import { Button } from "@/components/tailgrids/core/button";
import type { Floor, LayoutObject, Slot, SlotStatus } from "@/db/floors/floors";
import { useSlotTypes } from "@/db/slot-types/slot-types-store";
import { cn } from "@/utils/cn";

import { SlotStatusBadge, SlotTypeIcon } from "./floor-overview";
import { GRID_SIZE_METRES, PIXELS_PER_METRE, positionOnFloor } from "./parking-grid";

/** Floor geometry follows the design's scale: one metre is sixteen pixels. */
const UNIT = PIXELS_PER_METRE;
const px = (metres: number) => metres * UNIT;
const GRID_SIZE = px(GRID_SIZE_METRES);
const ICONS: Record<string, LucideIcon> = {
  car: Car, zap: Zap, accessibility: Accessibility, crown: Crown,
  truck: Truck, bike: Bike, parking: SquareParking,
};
const STATUS: Record<SlotStatus, { label: string; shape: string; icon: string }> = {
  free: { label: "ว่าง", shape: "fill-slot-available-soft stroke-slot-available", icon: "text-slot-available" },
  occupied: { label: "ไม่ว่าง", shape: "fill-slot-occupied-soft stroke-slot-occupied", icon: "text-slot-occupied" },
  disabled: { label: "ปิดใช้งาน", shape: "fill-slot-disabled-soft stroke-slot-disabled", icon: "text-slot-disabled" },
  unknown: { label: "ไม่ทราบสถานะ", shape: "fill-slot-unknown-soft stroke-slot-unknown", icon: "text-fg-3" },
};
const OBJECT_LABEL: Record<LayoutObject["kind"], string> = {
  lane: "ช่องทางวิ่ง", arrow: "ลูกศรทิศทาง", pillar: "เสา",
  "gate-in": "ทางเข้า", "gate-out": "ทางออก", elevator: "ลิฟต์", stairs: "บันได", door: "ประตูคนเดิน",
};
const objectTransform = (object: LayoutObject) => object.rotation
  ? `rotate(${object.rotation} ${px(object.x + object.width / 2)} ${px(object.y + object.length / 2)})`
  : undefined;

export type FloorMapViewProps = {
  floor: Floor;
  selectedId: string | null;
  onSelect: (id: string) => void;
  types?: readonly string[];
  statuses?: readonly SlotStatus[];
  zoom?: number;
  grid?: boolean;
  snap?: boolean;
  editableLanes?: boolean;
  edit?: boolean;
  onMove?: (id: string, x: number, y: number) => void;
  onPlace?: (x: number, y: number) => void;
  pan?: boolean;
  className?: string;
};

type Point = { x: number; y: number };
type Drag = {
  item: Slot | LayoutObject;
  start: Point;
  pointerId: number;
  next: Point;
  moved: boolean;
};

function floorPoint(svg: SVGSVGElement, clientX: number, clientY: number): Point | null {
  const transform = svg.getScreenCTM();
  if (!transform) return null;
  const point = svg.createSVGPoint();
  point.x = clientX;
  point.y = clientY;
  const local = point.matrixTransform(transform.inverse());
  return { x: local.x / UNIT, y: local.y / UNIT };
}

function Gate({ object, entering }: { object: LayoutObject; entering: boolean }) {
  const Icon = entering ? LogIn : LogOut;
  const height = px(object.length);
  return (
    <g aria-hidden transform={objectTransform(object)}>
      <rect
        x={px(object.x)} y={px(object.y)} width={px(object.width)} height={height}
        rx={height / 2} strokeWidth={1}
        className={cn("fill-surface", entering ? "stroke-primary" : "stroke-warning")}
      />
      <Icon x={px(object.x) + 10} y={px(object.y) + (height - 16) / 2} size={16}
        className={entering ? "text-primary" : "text-warning"} />
      <text x={px(object.x) + 33} y={px(object.y) + height / 2}
        dominantBaseline="central" className={cn("text-label font-medium", entering ? "fill-primary" : "fill-warning")}>
        {entering ? "ทางเข้า" : "ทางออก"}
      </text>
    </g>
  );
}

function Transit({ object, stairs }: { object: LayoutObject; stairs: boolean }) {
  const x = px(object.x);
  const y = px(object.y);
  const width = px(object.width);
  const height = px(object.length);
  return (
    <g aria-hidden transform={objectTransform(object)}>
      <rect x={x} y={y} width={width} height={height} rx={6} strokeWidth={1.5}
        className={cn("stroke-map-wall", stairs ? "fill-subtle" : "fill-surface")} />
      {stairs ? (
        <foreignObject x={x + width / 2 - 10} y={y + 9} width={20} height={20}>
          <span aria-hidden className="block size-5 bg-fg" style={{
            maskImage: "url(/parking-layout/stairs.svg)", maskRepeat: "no-repeat", maskPosition: "center", maskSize: "contain",
          }} />
        </foreignObject>
      ) : (
        <ArrowUpDown x={x + width / 2 - 10} y={y + 9} size={20} className="text-fg" />
      )}
      <text x={x + width / 2} y={y + height - 11} textAnchor="middle"
        className={cn("fill-fg-2 font-medium", stairs ? "text-micro" : "text-caption")}>
        {stairs ? "บันได" : "ลิฟต์"}
      </text>
    </g>
  );
}

/** Theme-aware floor map shared by the view and editor of this page. */
export function FloorMapView({
  floor, selectedId, onSelect, types = [], statuses = [], zoom = 1,
  grid = false, snap = true, editableLanes = false, edit = false, onMove, onPlace, pan = false, className,
}: FloorMapViewProps) {
  const slotTypes = useSlotTypes();
  const gridId = useId().replace(/:/g, "");
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  const skipClick = useRef(false);
  const [preview, setPreview] = useState<{ id: string; point: Point } | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const selected = floor.slots.find((slot) => slot.id === selectedId);
  const selectedType = slotTypes.find((type) => type.id === selected?.type);
  const width = px(floor.width);
  const height = px(floor.length);
  const objectItems = floor.objects.map((object) => preview?.id === object.id ? { ...object, ...preview.point } : object);
  const objects = (kind: LayoutObject["kind"]) => objectItems.filter((object) => object.kind === kind);

  const select = (id: string) => {
    setDismissed(null);
    onSelect(id);
  };
  const keyDown = (id: string) => (event: KeyboardEvent<SVGGElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      select(id);
    }
  };
  const startMove = (item: Slot | LayoutObject, event: PointerEvent<SVGGElement>) => {
    if (!edit || !onMove || onPlace || pan || event.button !== 0 || !svgRef.current) return;
    const point = floorPoint(svgRef.current, event.clientX, event.clientY);
    if (!point) return;
    event.preventDefault();
    event.stopPropagation();
    select(item.id);
    drag.current = { item, start: point, pointerId: event.pointerId, next: { x: item.x, y: item.y }, moved: false };
    svgRef.current.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent<SVGSVGElement>) => {
    const current = drag.current;
    if (!current) return;
    const point = floorPoint(event.currentTarget, event.clientX, event.clientY);
    if (!point) return;
    const next = positionOnFloor(floor, current.item, current.item.x + point.x - current.start.x, current.item.y + point.y - current.start.y, snap);
    if (!next) return;
    current.next = next;
    current.moved ||= Math.abs(next.x - current.item.x) + Math.abs(next.y - current.item.y) > 0.05;
    if (current.moved) setPreview({ id: current.item.id, point: current.next });
  };
  const finishMove = (event: PointerEvent<SVGSVGElement>, cancelled = false) => {
    const current = drag.current;
    drag.current = null;
    setPreview(null);
    if (!current) return;
    if (event.currentTarget.hasPointerCapture(current.pointerId)) event.currentTarget.releasePointerCapture(current.pointerId);
    if (!cancelled && current.moved) {
      skipClick.current = true;
      onMove?.(current.item.id, current.next.x, current.next.y);
    }
  };

  return (
    <div className={cn("relative mx-auto", zoom === 1 ? "w-full max-w-192" : "w-max max-w-none", className)}>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        width={width * zoom} height={height * zoom}
        className={cn("block overflow-visible", zoom === 1 ? "h-auto w-full" : "max-w-none", edit && "touch-none", pan ? "cursor-grab" : edit && onPlace ? "cursor-crosshair" : "")}
        role="group" aria-label={`ผังที่จอด ชั้น ${floor.name}`}
        onPointerMove={move} onPointerUp={finishMove}
        onPointerCancel={(event) => finishMove(event, true)}
        onClick={(event) => {
          if (skipClick.current) { skipClick.current = false; return; }
          if (!edit || !onPlace || pan) return;
          const point = floorPoint(event.currentTarget, event.clientX, event.clientY);
          if (point && point.x >= 0 && point.y >= 0 && point.x <= floor.width && point.y <= floor.length) onPlace(point.x, point.y);
        }}
      >
        <defs>
          <pattern id={gridId} width={GRID_SIZE} height={GRID_SIZE} patternUnits="userSpaceOnUse">
            <path d={`M ${GRID_SIZE} 0 L 0 0 0 ${GRID_SIZE}`} fill="none" strokeWidth={0.5} className="stroke-map-grid" />
          </pattern>
        </defs>
        <rect width={width} height={height} rx={3} className="fill-map-floor" />
        {objects("lane").map((object) => (
          <g key={object.id} transform={objectTransform(object)}
            role={edit && editableLanes ? "button" : undefined} tabIndex={edit && editableLanes ? 0 : undefined}
            aria-label={edit && editableLanes ? `${OBJECT_LABEL.lane} · ${object.id}` : undefined}
            aria-pressed={edit && editableLanes ? object.id === selectedId : undefined}
            className={cn(edit && editableLanes && "cursor-move outline-none")}
            onPointerDown={(event) => { if (editableLanes) startMove(object, event); }}
            onClick={(event) => {
              if (!edit || !editableLanes || onPlace || pan) return;
              event.stopPropagation();
              if (skipClick.current) { skipClick.current = false; return; }
              select(object.id);
            }} onKeyDown={edit && editableLanes ? keyDown(object.id) : undefined}>
            <rect x={px(object.x)} y={px(object.y)} width={px(object.width)} height={px(object.length)}
              strokeWidth={object.id === selectedId ? 2 : 0} className={cn("fill-map-lane", object.id === selectedId && "stroke-primary")} />
          </g>
        ))}
        {grid && <rect width={width} height={height} fill={`url(#${gridId})`} pointerEvents="none" />}
        {objects("arrow").map((object) => {
          const x = px(object.x + object.width / 2);
          const y = px(object.y + object.length / 2);
          return (
            <g key={object.id} transform={`rotate(${object.rotation ?? 0} ${x} ${y})`} aria-hidden>
              <ArrowRight x={x - 12} y={y - 12} size={24} className="text-fg-3" />
            </g>
          );
        })}

        {floor.slots.map((slot) => {
          const point = preview?.id === slot.id ? preview.point : slot;
          const x = px(point.x);
          const y = px(point.y);
          const w = px(slot.width);
          const h = px(slot.length);
          const type = slotTypes.find((item) => item.id === slot.type);
          const Icon = ICONS[type?.icon ?? "car"] ?? Car;
          const status = STATUS[slot.status];
          const muted = slot.status === "disabled" || slot.status === "unknown";
          const dimmed = (types.length > 0 && !types.includes(slot.type)) || (statuses.length > 0 && !statuses.includes(slot.status));
          const label = `${slot.id} · ${type?.name ?? slot.type} · ${status.label}`;
          return (
            <g key={slot.id} role="button" tabIndex={0} aria-label={label} aria-pressed={slot.id === selectedId}
              transform={slot.rotation ? `rotate(${slot.rotation} ${x + w / 2} ${y + h / 2})` : undefined}
              className={cn("group outline-none", edit && onMove ? "cursor-move" : "cursor-pointer", dimmed && "opacity-25")}
              onPointerDown={(event) => startMove(slot, event)}
              onClick={(event) => {
                event.stopPropagation();
                if (skipClick.current) { skipClick.current = false; return; }
                select(slot.id);
              }} onKeyDown={keyDown(slot.id)}>
              <title>{label}</title>
              <rect x={x} y={y} width={w} height={h} rx={4} strokeWidth={1.5}
                strokeDasharray={slot.status === "disabled" ? "3 2" : undefined}
                className={cn(status.shape, "group-hover:stroke-primary group-focus-visible:stroke-primary group-focus-visible:stroke-2")} />
              <text x={x + w / 2} y={y + h / 2 - 8} textAnchor="middle"
                className={cn("text-micro font-semibold tabular-nums", muted ? "fill-fg-2" : "fill-fg")}>
                {slot.id}
              </text>
              <Icon x={x + w / 2 - 9} y={y + h / 2 + 1} size={18} aria-hidden className={status.icon} />
              {slot.id === selectedId && (
                <rect x={x - 3} y={y - 3} width={w + 6} height={h + 6} rx={6} strokeWidth={2}
                  pointerEvents="none" className="fill-none stroke-primary" />
              )}
            </g>
          );
        })}

        {objects("pillar").map((object) => (
          <rect key={object.id} x={px(object.x)} y={px(object.y)} width={px(object.width)} height={px(object.length)} rx={2}
            transform={objectTransform(object)} className="fill-map-pillar" />
        ))}
        <rect width={width} height={height} rx={3} strokeWidth={3} pointerEvents="none" className="fill-none stroke-map-wall" />
        {objects("gate-in").map((object) => <Gate key={object.id} object={object} entering />)}
        {objects("gate-out").map((object) => <Gate key={object.id} object={object} entering={false} />)}
        {objects("elevator").map((object) => <Transit key={object.id} object={object} stairs={false} />)}
        {objects("stairs").map((object) => <Transit key={object.id} object={object} stairs />)}
        {objects("door").map((object) => (
          <g key={object.id} aria-hidden transform={objectTransform(object)}>
            <rect x={px(object.x)} y={px(object.y)} width={px(object.width)} height={px(object.length)} rx={2}
              strokeWidth={1.5} className="fill-surface stroke-map-wall" />
            <DoorOpen x={px(object.x) + (px(object.width) - 16) / 2} y={px(object.y) + (px(object.length) - 16) / 2}
              size={16} className="text-fg" />
          </g>
        ))}
        {edit && !onPlace && !pan && objectItems.filter((object) => object.kind !== "lane").map((object) => (
          <g key={`select-${object.id}`} role="button" tabIndex={0}
            aria-label={`${OBJECT_LABEL[object.kind]} · ${object.id}`} aria-pressed={object.id === selectedId}
            transform={objectTransform(object)} className="group cursor-move outline-none"
            onPointerDown={(event) => startMove(object, event)}
            onClick={(event) => {
              event.stopPropagation();
              if (skipClick.current) { skipClick.current = false; return; }
              select(object.id);
            }} onKeyDown={keyDown(object.id)}>
            <title>{OBJECT_LABEL[object.kind]}</title>
            <rect x={px(object.x)} y={px(object.y)} width={px(object.width)} height={px(object.length)} rx={4}
              pointerEvents="all" className="fill-none stroke-transparent group-hover:stroke-primary group-focus-visible:stroke-primary" />
            {object.id === selectedId && (
              <rect x={px(object.x) - 3} y={px(object.y) - 3} width={px(object.width) + 6} height={px(object.length) + 6}
                rx={6} strokeWidth={2} pointerEvents="none" className="fill-none stroke-primary" />
            )}
          </g>
        ))}
      </svg>

      {selected && !edit && dismissed !== selected.id && (
        <div role="dialog" aria-label={`รายละเอียดช่องจอด ${selected.id}`}
          className="absolute z-40 flex w-58 max-w-full flex-col gap-3 rounded-pop border border-line bg-surface p-3.5 text-body text-fg shadow-pop"
          // These coordinates follow floor geometry; appearance stays entirely on design tokens.
          style={{
            left: `${Math.max(0, Math.min(1 - 232 / width, selected.x / floor.width - 0.1)) * 100}%`,
            top: `${Math.max(0, Math.min(1 - 170 / height, selected.y / floor.length - 0.02)) * 100}%`,
          }}>
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-h3 font-semibold tabular-nums">{selected.id}</p>
              <p className="text-caption text-fg-2">เลขช่องจอด · ชั้น {floor.name}</p>
            </div>
            <Button variant="ghost" size="sm" className="size-6 shrink-0 p-0" aria-label="ปิดรายละเอียดช่องจอด"
              onClick={() => setDismissed(selected.id)}><X size={16} aria-hidden /></Button>
          </div>
          <dl className="flex flex-col gap-3 border-t border-line pt-3">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-label text-fg-2">ประเภทที่จอด</dt>
              <dd className="inline-flex items-center gap-1.5 rounded-md border border-line bg-subtle px-2 py-0.75 text-label font-medium">
                <SlotTypeIcon type={selected.type} size={14} />{selectedType?.name ?? selected.type}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-label text-fg-2">สถานะ</dt>
              <dd><SlotStatusBadge status={selected.status} /></dd>
            </div>
          </dl>
        </div>
      )}
    </div>
  );
}
