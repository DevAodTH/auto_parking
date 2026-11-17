"use client";

import {
  Accessibility,
  Bike,
  Camera,
  CarFront,
  Crown,
  SquareParking,
  Truck,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import { siteConfig } from "@/config/site";
import { useParkingLayout } from "@/db/floors/parking-layout-store";
import { useSettings } from "@/db/settings/settings";
import { useSlotTypes } from "@/db/slot-types/slot-types-store";

type EntryFrameStatus = "waiting" | "reading" | "detected" | "failed" | "full";

const MONTHS = [
  "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
  "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค.",
];
const WEEKDAYS = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];

const TYPE_ICONS: Record<string, LucideIcon> = {
  car: CarFront,
  zap: Zap,
  accessibility: Accessibility,
  crown: Crown,
  truck: Truck,
  bike: Bike,
};

const TYPE_COLORS: Record<string, string> = {
  "type-general": "text-type-general",
  "type-ev": "text-type-ev",
  "type-accessible": "text-type-accessible",
  "type-vip": "text-type-vip",
};

const CAMERA_MESSAGES: Record<EntryFrameStatus, string> = {
  waiting: "รอรถเข้าจอดหน้าป้าย",
  reading: "กำลังอ่านป้ายทะเบียน...",
  detected: "อ่านทะเบียนสำเร็จ · 97%",
  failed: "อ่านทะเบียนไม่สำเร็จ · 38%",
  full: "ตรวจพบรถ · รอช่องจอดว่าง",
};

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function formatClock(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatDate(date: Date): string {
  return `${WEEKDAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

function formatTimestamp(date: Date): string {
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function CameraFeed({ now, status }: { now: Date; status: EntryFrameStatus }) {
  return (
    <div
      role="img"
      aria-label="ภาพจำลองกล้อง CCTV ทางเข้า"
      className="relative aspect-video w-full overflow-hidden rounded-2xl bg-fg"
    >
      <div className="absolute inset-0 bg-fg" />
      <div className="absolute inset-x-0 bottom-0 h-2/5 bg-map-wall" />
      <div className="absolute inset-x-0 bottom-0 h-1/4 bg-map-pillar" />
      <CarFront
        size={64}
        className="absolute bottom-1/4 left-1/2 -translate-x-1/2 text-surface"
        aria-hidden
      />
      <div className="absolute inset-x-4 top-4 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 rounded-full bg-fg px-3 py-1.5 text-control font-medium text-on-primary">
          <span className="size-2 rounded-full bg-danger" />
          LIVE · CAM-ENTRY-01
        </span>
        <span className="rounded-full bg-fg px-3 py-1.5 text-control tabular-nums text-on-primary">
          {formatTimestamp(now)}
        </span>
      </div>
      <div className="absolute inset-x-0 top-7 flex justify-center">
        <span className="rounded-lg bg-success px-6 py-2 text-lead font-semibold text-on-primary">
          ENTRANCE · ทางเข้า
        </span>
      </div>
      <div className="absolute bottom-1/3 left-1/2 max-w-full -translate-x-1/2 truncate rounded-full bg-fg px-3 py-1 text-control font-medium text-on-primary">
        {CAMERA_MESSAGES[status]}
      </div>
    </div>
  );
}

function RecognitionSummary({
  now,
  status,
}: {
  now: Date;
  status: EntryFrameStatus;
}) {
  const read = status === "detected" || status === "full";
  const failed = status === "failed";
  const reading = status === "reading";
  const plateLabel = read ? "ผบ 9371" : failed ? "อ่านไม่สำเร็จ" : reading ? "กำลังอ่าน..." : "รอรถ";
  const confidence = read ? "97%" : failed ? "38%" : reading ? "กำลังอ่าน" : "รออ่าน";
  const progressClass = read ? "w-full bg-success" : failed ? "w-1/2 bg-danger" : "w-0";

  return (
    <section className="grid min-h-24 grid-cols-1 items-center gap-3 rounded-2xl border border-line bg-surface px-5 py-4 sm:grid-cols-3 sm:gap-6">
      <div className="min-w-0">
        <p className="text-control text-fg-3">ทะเบียนที่อ่านได้ (AI)</p>
        <p className={`mt-1 truncate text-title font-semibold tabular-nums ${failed ? "text-danger" : "text-fg"}`}>
          {plateLabel}
        </p>
      </div>
      <div className="min-w-0">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-control text-fg-3">ความมั่นใจในการอ่าน</p>
          <span className={`text-control font-semibold tabular-nums ${failed ? "text-danger" : "text-fg"}`}>
            {confidence}
          </span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-subtle">
          <div className={`h-full rounded-full ${progressClass}`} />
        </div>
      </div>
      <div className="sm:text-right">
        <p className="text-control text-fg-3">เวลาที่อ่าน</p>
        <p className="mt-1 text-title font-semibold tabular-nums text-fg">
          {read || failed ? formatClock(now) : "ยังไม่เกิด"}
        </p>
      </div>
    </section>
  );
}

function SlotAvailability() {
  const settings = useSettings();
  const buildings = useParkingLayout();
  const slotTypes = useSlotTypes();
  const floors = buildings.flatMap((building) => building.floors);
  const floor =
    floors.find((item) => item.id.toLocaleLowerCase() === "b1") ??
    floors.find((item) => item.slots.length > 0);
  const slots = floor?.slots ?? [];
  const freeCount = slots.filter((slot) => slot.status === "free").length;
  const counts = slotTypes
    .map((type) => {
      const typeSlots = slots.filter((slot) => slot.type === type.id);
      return {
        ...type,
        free: typeSlots.filter((slot) => slot.status === "free").length,
        total: settings.totalSlotsByType[type.id] ?? typeSlots.length,
      };
    })
    .filter((type) => type.total > 0 || type.free > 0);
  const totalCount = counts.reduce((total, type) => total + type.total, 0);

  return (
    <section className="flex min-w-0 flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface px-5 py-4">
      <div>
        <p className="text-control text-fg-3">ช่องว่างที่จอดได้ (จากเซนเซอร์)</p>
        <p className="mt-1 text-kpi font-bold tabular-nums text-success">
          {freeCount}
          <span className="ml-2 text-control font-normal text-fg-3">/ {totalCount} ช่อง</span>
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {counts.map((type) => {
          const Icon = TYPE_ICONS[type.icon] ?? CarFront;
          const colorClass = TYPE_COLORS[type.color] ?? "text-fg-2";
          return (
            <div
              key={type.id}
              className="inline-flex items-center gap-2 rounded-lg border border-line bg-page px-3 py-2"
            >
              <Icon size={16} className={colorClass} aria-hidden />
              <span className="text-control text-fg-2">{type.name}</span>
              <span className="text-control font-semibold tabular-nums text-fg">{type.free}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function EntryScreenShell({
  now,
  status,
  children,
}: {
  now: Date;
  status: EntryFrameStatus;
  children: ReactNode;
}) {
  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden bg-page text-fg">
      <header className="flex h-20 shrink-0 items-center justify-between gap-4 border-b border-line bg-surface px-4 py-3 sm:px-8 sm:py-4">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary text-on-primary sm:size-12">
            <SquareParking size={28} aria-hidden />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-h2 font-bold text-fg">{siteConfig.brandName}</h1>
            <p className="truncate text-control text-fg-3">ทางเข้า · ประตู 1 (ชั้น B1)</p>
          </div>
        </div>
        <div className="hidden items-center gap-6 sm:flex">
          <span className="inline-flex items-center gap-2 rounded-full bg-success-soft px-3 py-1.5 text-control font-medium text-success">
            <span className="size-2 rounded-full bg-success" />
            ระบบพร้อมใช้งาน
          </span>
          <div className="text-right">
            <p className="text-h2 font-bold tabular-nums leading-none text-fg">{formatClock(now)}</p>
            <p className="mt-1 text-control text-fg-3">{formatDate(now)}</p>
          </div>
        </div>
        <div className="text-right sm:hidden">
          <p className="text-h3 font-bold tabular-nums leading-none text-fg">{formatClock(now)}</p>
          <p className="mt-1 text-caption text-fg-3">{formatDate(now)}</p>
        </div>
      </header>

      <main className="grid min-h-0 flex-1 grid-cols-1 content-start items-start gap-3 overflow-x-hidden overflow-y-auto p-3 sm:gap-4 sm:p-5 xl:grid-cols-5 xl:content-center xl:gap-6 xl:p-6 portrait:grid-cols-1 portrait:content-start">
        <div className="flex min-w-0 flex-col gap-2 sm:gap-3 xl:col-span-3 xl:gap-4">
          <div className="flex items-center gap-2 text-control font-semibold text-fg">
            <Camera size={18} className="text-fg-3" aria-hidden />
            กล้อง CCTV · ทางเข้า ประตู 1
            <span className="ml-auto text-control font-normal text-fg-3">วิดีโอสด · 1080p</span>
          </div>
          <CameraFeed now={now} status={status} />
          <RecognitionSummary now={now} status={status} />
          <SlotAvailability />
        </div>
        <section className="flex min-w-0 flex-col gap-3 sm:gap-4 xl:col-span-2">{children}</section>
      </main>
    </div>
  );
}
