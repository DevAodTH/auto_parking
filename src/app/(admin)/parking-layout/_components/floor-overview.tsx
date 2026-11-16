"use client";

import {
  Accessibility,
  Bike,
  Car,
  Crown,
  History,
  Search,
  SquareParking,
  Truck,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { KeyboardEvent } from "react";

import { Card } from "@/components/tailgrids/core/card";
import { Input } from "@/components/tailgrids/core/input";
import { useAuditLog } from "@/db/audit/audit";
import { countSlotsByStatus, type Floor, type SlotStatus } from "@/db/floors/floors";
import { useSlotTypes } from "@/db/slot-types/slot-types-store";
import { cn } from "@/utils/cn";

const TYPE_ICONS: Record<string, LucideIcon> = {
  car: Car,
  zap: Zap,
  accessibility: Accessibility,
  crown: Crown,
  truck: Truck,
  bike: Bike,
  parking: SquareParking,
};

const TYPE_COLORS: Record<string, string> = {
  "type-general": "text-type-general",
  "type-ev": "text-type-ev",
  "type-accessible": "text-type-accessible",
  "type-vip": "text-type-vip",
  primary: "text-primary",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
};

const STATUSES = {
  free: {
    label: "ว่าง",
    tile: "bg-slot-available-soft",
    dot: "bg-slot-available",
    badge: "bg-slot-available-soft text-slot-available",
  },
  occupied: {
    label: "ไม่ว่าง",
    tile: "bg-slot-occupied-soft",
    dot: "bg-slot-occupied",
    badge: "bg-slot-occupied-soft text-slot-occupied",
  },
  disabled: {
    label: "ปิดใช้งาน",
    tile: "bg-slot-disabled-soft",
    dot: "bg-slot-disabled",
    badge: "bg-slot-disabled-soft text-slot-disabled",
  },
  unknown: {
    label: "ไม่ทราบสถานะ",
    tile: "bg-page",
    dot: "bg-slot-unknown",
    badge: "border border-slot-unknown bg-slot-unknown-soft text-fg-2",
  },
} as const;

const STATUS_ORDER: readonly SlotStatus[] = ["free", "occupied", "disabled", "unknown"];
const TYPE_ORDER = ["car", "ev", "accessible", "vip"];
const TABS = [
  { id: "slots", label: "รายการช่องจอด" },
  { id: "activity", label: "กิจกรรมล่าสุด" },
] as const;

type OverviewTab = (typeof TABS)[number]["id"];

export function SlotTypeIcon({
  type,
  size = 16,
  className,
}: {
  type: string;
  size?: number;
  className?: string;
}) {
  const slotType = useSlotTypes().find((item) => item.id === type);
  const Icon = TYPE_ICONS[slotType?.icon ?? "parking"] ?? SquareParking;
  return (
    <Icon
      size={size}
      aria-hidden
      className={cn("shrink-0", TYPE_COLORS[slotType?.color ?? ""] ?? "text-fg-2", className)}
    />
  );
}

export function SlotStatusBadge({ status }: { status: SlotStatus }) {
  const appearance = STATUSES[status];
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full pl-2 pr-2.5 text-label font-medium",
        appearance.badge,
      )}
    >
      <span aria-hidden className={cn("size-2 shrink-0 rounded-full", appearance.dot)} />
      {appearance.label}
    </span>
  );
}

export function FloorOverview({
  buildingName,
  floor,
  selectedId,
  onSelect,
  query,
  onQueryChange,
  tab,
  onTabChange,
}: {
  buildingName: string;
  floor: Floor;
  selectedId: string | null;
  onSelect: (id: string) => void;
  query: string;
  onQueryChange: (value: string) => void;
  tab: OverviewTab;
  onTabChange: (tab: OverviewTab) => void;
}) {
  const slotTypes = useSlotTypes();
  const auditLog = useAuditLog();
  const counts = countSlotsByStatus(floor);
  const activeSlots = counts.free + counts.occupied;
  const occupancy = activeSlots > 0 ? Math.round((counts.occupied / activeSlots) * 100) : 0;
  const types = [...slotTypes].sort((a, b) => {
    const aOrder = TYPE_ORDER.indexOf(a.id);
    const bOrder = TYPE_ORDER.indexOf(b.id);
    return (aOrder < 0 ? TYPE_ORDER.length : aOrder) - (bOrder < 0 ? TYPE_ORDER.length : bOrder);
  }).filter((type) => floor.slots.some((slot) => slot.type === type.id));
  const search = query.replace(/\s+/g, "").toLowerCase();
  const slots = [
    ...floor.slots.filter((slot) => slot.id.startsWith("B-")),
    ...floor.slots.filter((slot) => !slot.id.startsWith("B-")),
  ].filter((slot) => slot.id.toLowerCase().includes(search));
  const activity = auditLog.filter((entry) => entry.page === "Parking Layout");

  const navigateTab = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next: OverviewTab = event.key === "Home" ? "slots" : event.key === "End" ? "activity" : tab === "slots" ? "activity" : "slots";
    onTabChange(next);
    event.currentTarget.parentElement?.querySelector<HTMLButtonElement>(`#parking-${next}-tab`)?.focus();
  };

  return (
    <Card className={cn("flex h-full w-full shrink-0 flex-col gap-4 overflow-auto p-4 xl:w-80")}>
      <header className={cn("flex flex-col gap-0.5")}>
        <h2 className={cn("text-title font-semibold text-fg")}>ภาพรวมชั้น {floor.name}</h2>
        <p className={cn("text-label text-fg-2 tabular-nums")}>
          {buildingName} · ทั้งหมด {floor.slots.length} ช่อง
        </p>
      </header>

      <div className={cn("flex flex-col gap-3")}>
        <dl className={cn("grid grid-cols-2 gap-2")}>
          {STATUS_ORDER.map((status) => (
            <div key={status} className={cn("flex flex-col gap-1 rounded-lg px-3 py-2.5", STATUSES[status].tile)}>
              <dt className={cn("flex items-center gap-1.5 text-label font-medium text-fg-2")}>
                <span aria-hidden className={cn("size-2 shrink-0 rounded-full", STATUSES[status].dot)} />
                {STATUSES[status].label}
              </dt>
              <dd className={cn("text-h2 font-bold text-fg tabular-nums")}>{counts[status]}</dd>
            </div>
          ))}
        </dl>
        <div className={cn("flex flex-col gap-1.5")}>
          <p className={cn("flex justify-between gap-3 text-label text-fg-2")}>
            <span>อัตราการใช้งาน</span>
            <span className={cn("font-semibold text-fg tabular-nums")}>{occupancy}%</span>
          </p>
          <svg
            viewBox="0 0 100 6"
            preserveAspectRatio="none"
            className={cn("h-1.5 w-full overflow-hidden rounded-full")}
            role="meter"
            aria-label="อัตราการใช้งาน"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={occupancy}
          >
            <rect width={100} height={6} rx={3} className={cn("fill-page")} />
            <rect width={occupancy} height={6} rx={3} className={cn("fill-slot-occupied")} />
          </svg>
        </div>
      </div>

      <section className={cn("flex flex-col gap-2.5")}>
        <h3 className={cn("text-body font-semibold text-fg")}>แยกตามประเภท</h3>
        <ul className={cn("flex flex-col gap-2")}>
          {types.map((type) => {
            const typedSlots = floor.slots.filter((slot) => slot.type === type.id);
            const free = typedSlots.filter((slot) => slot.status === "free").length;
            return (
              <li key={type.id} className={cn("flex items-center justify-between gap-2")}>
                <span className={cn("inline-flex min-w-0 items-center gap-1.5 rounded-md border border-line bg-subtle px-2 py-0.75 text-label font-medium text-fg")}>
                  <SlotTypeIcon type={type.id} size={14} />
                  <span className={cn("truncate")}>{type.name}</span>
                </span>
                <span className={cn("shrink-0 text-label text-fg-2 tabular-nums")}>
                  ว่าง <strong className={cn("font-semibold text-fg")}>{free}</strong> / {typedSlots.length}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className={cn("flex flex-col gap-2.5")}>
        <h3 className={cn("text-body font-semibold text-fg")}>สัญลักษณ์</h3>
        <div className={cn("flex flex-wrap gap-2")}>
          {STATUS_ORDER.map((status) => <SlotStatusBadge key={status} status={status} />)}
        </div>
      </section>

      <div className={cn("flex flex-col gap-3")}>
        <div role="tablist" aria-label="ข้อมูลชั้นจอดรถ" className={cn("flex gap-4 border-b border-line")}>
          {TABS.map((item) => (
            <button
              key={item.id}
              id={`parking-${item.id}-tab`}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              aria-controls={`parking-${item.id}-panel`}
              tabIndex={tab === item.id ? 0 : -1}
              onClick={() => onTabChange(item.id)}
              onKeyDown={navigateTab}
              className={cn(
                "border-b-2 border-transparent px-1 py-2.5 text-body font-medium text-fg-2 transition-colors hover:text-fg",
                tab === item.id && "border-primary font-semibold text-primary",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === "slots" ? (
          <div id="parking-slots-panel" role="tabpanel" aria-labelledby="parking-slots-tab" className={cn("flex flex-col gap-2.5")}>
            <Input icon={Search} aria-label="ค้นหาเลขช่องจอด" placeholder="ค้นหาเลขช่อง เช่น B-03" value={query} onChange={(event) => onQueryChange(event.target.value)} />
            <ul className={cn("flex max-h-44 flex-col gap-0.5 overflow-y-auto")}>
              {slots.map((slot) => (
                <li key={slot.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(slot.id)}
                    aria-pressed={selectedId === slot.id}
                    className={cn(
                      "flex h-8.5 w-full items-center gap-2 rounded-md px-2 text-left transition-colors hover:bg-subtle",
                      selectedId === slot.id && "bg-primary-soft hover:bg-primary-soft",
                    )}
                  >
                    <span title={slot.id} className={cn("w-16 min-w-0 shrink-0 truncate text-body font-semibold text-fg tabular-nums")}>{slot.id}</span>
                    <span className={cn("flex min-w-0 flex-1 items-center gap-1.5 text-label text-fg-2")}>
                      <SlotTypeIcon type={slot.type} />
                      <span className={cn("truncate")}>{slotTypes.find((type) => type.id === slot.type)?.name ?? "ประเภทช่องจอด"}</span>
                    </span>
                    <SlotStatusBadge status={slot.status} />
                  </button>
                </li>
              ))}
              {slots.length === 0 && <li className={cn("py-5 text-center text-body text-fg-3")}>{floor.slots.length === 0 ? "ยังไม่มีช่องจอดในชั้นนี้" : "ไม่พบช่องจอด"}</li>}
            </ul>
            <p className={cn("text-caption text-fg-3 tabular-nums")}>
              แสดง {slots.length} จาก {floor.slots.length} ช่อง · คลิกแถวเพื่อไฮไลต์บนผัง
            </p>
          </div>
        ) : (
          <div id="parking-activity-panel" role="tabpanel" aria-labelledby="parking-activity-tab" className={cn("max-h-52 overflow-y-auto")}>
            {activity.length > 0 ? (
              <ul className={cn("flex flex-col gap-3")}>
                {activity.map((entry) => (
                  <li key={entry.id} className={cn("flex items-start gap-2 rounded-md bg-subtle p-3")}>
                    <History size={16} aria-hidden className={cn("shrink-0 text-fg-3")} />
                    <div className={cn("flex min-w-0 flex-col gap-1")}>
                      <p className={cn("text-body text-fg")}>{entry.detail}</p>
                      <p className={cn("text-caption text-fg-3 tabular-nums")}>{entry.actor} · {entry.time}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={cn("py-5 text-center text-body text-fg-3")}>ยังไม่มีกิจกรรม</p>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
