"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  Accessibility,
  ArrowRight,
  Bike,
  Camera,
  CarFront,
  Crown,
  ScanLine,
  SquareParking,
  Timer,
  Truck,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { buttonVariants } from "@/components/tailgrids/core/button";
import { siteConfig } from "@/config/site";
import { useSettings } from "@/db/settings/settings";
import { useParkingLayout } from "@/db/floors/parking-layout-store";
import { useSlotTypes } from "@/db/slot-types/slot-types-store";
import { cn } from "@/utils/cn";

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
  warning: "text-warning",
  success: "text-success",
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

function formatCameraTimestamp(date: Date): string {
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function CameraFeed({ now }: { now: Date }) {
  return (
    <div
      role="img"
      aria-label="ภาพจำลองกล้อง CCTV ทางเข้า"
      className="relative aspect-video overflow-hidden rounded-xl bg-fg"
    >
      <div className="absolute inset-0 bg-fg" />
      <div className="absolute inset-x-0 bottom-0 h-2/5 bg-map-wall" />
      <div className="absolute inset-x-0 bottom-0 h-1/4 bg-map-pillar" />
      <div className="absolute bottom-1/4 left-1/2 h-1/4 w-1 border-x-2 border-dashed border-map-marking" />
      <div className="absolute bottom-1/2 left-16 h-16 w-8 rounded-t-sm bg-surface" />
      <div className="absolute bottom-1/2 left-16 h-10 w-8 rounded-lg bg-warning" />
      <div className="absolute bottom-1/2 left-24 flex h-2 w-1/2 overflow-hidden rounded-full bg-danger">
        {Array.from({ length: 10 }, (_, index) => (
          <span
            key={index}
            className={cn("h-full flex-1", index % 2 === 0 && "bg-surface")}
          />
        ))}
      </div>

      <div className="absolute inset-x-5 top-5 flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 rounded-full bg-fg px-3 py-1.5 text-control font-medium text-on-primary">
          <span className="size-2 rounded-full bg-danger" />
          LIVE · CAM-ENTRY-01
        </span>
        <span className="rounded-full bg-fg px-3 py-1.5 text-control tabular-nums text-on-primary">
          {formatCameraTimestamp(now)}
        </span>
      </div>

      <div className="absolute inset-x-0 top-7 flex justify-center">
        <span className="rounded-lg bg-success px-6 py-2 text-lead font-semibold text-on-primary">
          ENTRANCE · ทางเข้า
        </span>
      </div>
      <div className="absolute bottom-1/3 left-1/2 -translate-x-1/2 rounded-full bg-fg px-3 py-1 text-control font-medium text-on-primary">
        รอรถเข้าจอดหน้าป้าย
      </div>
      <div className="absolute bottom-6 left-1/4 right-1/4 h-1 rounded-full bg-surface" />
    </div>
  );
}

function SlotTypeCounts({
  buildings,
  slotTypes,
}: {
  buildings: ReturnType<typeof useParkingLayout>;
  slotTypes: ReturnType<typeof useSlotTypes>;
}) {
  const slots = useMemo(
    () =>
      buildings
        .flatMap((building) => building.floors)
        .find((floor) => floor.slots.length > 0)?.slots ?? [],
    [buildings],
  );
  const freeByType = useMemo(
    () =>
      slotTypes.flatMap((type) => {
        const typeSlots = slots.filter((slot) => slot.type === type.id);
        const free = typeSlots.filter((slot) => slot.status === "free").length;
        if (free === 0) return [];
        return [{ ...type, free }];
      }),
    [slotTypes, slots],
  );
  const freeCount = slots.filter((slot) => slot.status === "free").length;
  return (
    <div className="rounded-xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-control text-fg-3">ช่องว่างที่จอดได้ (จากเซนเซอร์)</p>
          <p className="mt-1 text-kpi font-bold tabular-nums text-success">
            {freeCount}
            <span className="ml-2 text-control font-normal text-fg-3">
              / {slots.length} ช่อง
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {freeByType.map((type) => {
            const Icon = TYPE_ICONS[type.icon] ?? CarFront;
            const colorClass = TYPE_COLORS[type.color] ?? "text-fg-2";
            return (
              <div
                key={type.id}
                className="inline-flex items-center gap-2 rounded-lg border border-line bg-page px-3 py-2"
              >
                <Icon size={16} className={colorClass} aria-hidden />
                <span className="text-control text-fg-2">{type.name}</span>
                <span className="text-control font-semibold tabular-nums text-fg">
                  {type.free}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function EntryWaitingView({ now }: { now: Date }) {
  const settings = useSettings();
  const buildings = useParkingLayout();
  const slotTypes = useSlotTypes();
  const floorName =
    buildings
      .flatMap((building) => building.floors)
      .find((floor) => floor.slots.length > 0)?.name ?? "—";

  return (
    <div className="min-h-full flex-1 bg-page text-fg">
      <header className="flex min-h-20 items-center justify-between gap-4 border-b border-line bg-surface px-8 py-4">
        <div className="flex min-w-0 items-center gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-primary text-on-primary">
            <SquareParking size={30} aria-hidden />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-h2 font-bold text-fg">{siteConfig.brandName}</h1>
            <p className="truncate text-control text-fg-3">
              ทางเข้า · ประตู 1 (ชั้น {floorName})
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-6">
          <span className="inline-flex items-center gap-2 rounded-full bg-success-soft px-3 py-1.5 text-control font-medium text-success">
            <span className="size-2 rounded-full bg-success" />
            ระบบพร้อมใช้งาน
          </span>
          <div className="text-right">
            <p className="text-h2 font-bold tabular-nums leading-none text-fg">
              {formatClock(now)}
            </p>
            <p className="mt-1 text-control text-fg-3">{formatDate(now)}</p>
          </div>
        </div>
      </header>

      <main className="grid flex-1 grid-cols-5 items-start gap-8 p-8 portrait:grid-cols-1 portrait:content-start portrait:gap-4 portrait:p-6">
        <div className="col-span-3 flex min-w-0 flex-col gap-4 portrait:col-span-1">
          <section className="flex flex-col gap-3">
            <div className="flex items-center gap-2 text-control font-semibold text-fg">
              <Camera size={18} className="text-fg-3" aria-hidden />
              กล้อง CCTV · ทางเข้า ประตู 1
              <span className="ml-auto text-control font-normal text-fg-3">
                วิดีโอสด · 1080p
              </span>
            </div>
            <CameraFeed now={now} />
          </section>

          <section className="grid grid-cols-3 gap-4 rounded-xl border border-line bg-surface px-5 py-4">
            <div>
              <p className="text-control text-fg-3">ทะเบียนที่อ่านได้ (AI)</p>
              <p className="mt-1 text-title font-semibold tabular-nums text-fg-3">—</p>
            </div>
            <div>
              <p className="text-control text-fg-3">ความมั่นใจในการอ่าน</p>
              <div className="mt-1 flex items-center gap-2">
                <div className="h-2 flex-1 rounded-full bg-subtle" />
                <span className="text-control text-fg-3">—</span>
              </div>
            </div>
            <div className="text-right">
              <p className="text-control text-fg-3">เวลาที่เข้า</p>
              <p className="mt-1 text-title font-semibold tabular-nums text-fg-3">—</p>
            </div>
          </section>

          <SlotTypeCounts buildings={buildings} slotTypes={slotTypes} />
        </div>

        <div className="col-span-2 flex min-w-0 flex-col gap-4 portrait:col-span-1">
          <section className="rounded-xl border border-line bg-surface p-5">
            <p className="text-control text-fg-3">ทะเบียนรถ</p>
            <div className="mt-3 flex items-center gap-4">
              <div className="grid h-32 w-2/5 shrink-0 place-items-center rounded-lg border border-dashed border-line-strong bg-page text-fg-3">
                <ScanLine size={28} aria-hidden />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-title font-bold text-fg">รอรถเข้าจอดหน้าป้าย</h2>
                <p className="mt-1 text-control text-fg-3">
                  กรุณาหยุดรถก่อนเส้นหยุด
                  <br />
                  ระบบจะอ่านป้ายและบันทึกเวลาเข้าอัตโนมัติ
                </p>
              </div>
              <Link
                href="/kiosk/entry?step=edit"
                aria-label="จำลองรถเข้าและกรอกข้อมูล"
                className={cn(buttonVariants({ variant: "secondary", size: "md" }), "size-10 shrink-0 p-0")}
              >
                <ArrowRight size={20} aria-hidden />
              </Link>
            </div>
            <div className="my-4 border-t border-line" />
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="inline-flex items-center gap-2 text-control text-fg-3">
                  <Timer size={16} aria-hidden />
                  เวลาเข้า
                </p>
                <p className="mt-1 text-title font-semibold tabular-nums text-fg-3">—</p>
              </div>
              <div>
                <p className="text-control text-fg-3">อัตราค่าจอด</p>
                <p className="mt-1 text-title font-semibold tabular-nums text-fg">
                  {formatMoney(settings.pricePerHour)} บาท/ชม.
                </p>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between rounded-lg bg-page px-4 py-3">
              <span className="text-control text-fg-2">เริ่มนับเวลาจอด</span>
              <span className="text-title font-semibold tabular-nums text-fg-3">—</span>
            </div>
          </section>

          <section className="flex items-center gap-4 rounded-xl border border-line bg-surface px-5 py-4">
            <CarFront size={32} className="shrink-0 text-fg-3" aria-hidden />
            <div className="min-w-0 flex-1">
              <h2 className="text-title font-semibold text-fg-2">ยินดีต้อนรับ</h2>
              <p className="mt-1 text-control text-fg-3">
                ไม่ต้องรับบัตรจอด ระบบใช้ป้ายทะเบียนแทนบัตร · ชำระได้ทางเว็บหรือที่ทางออก
              </p>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

function formatMoney(value: number): string {
  return new Intl.NumberFormat("th-TH", {
    maximumFractionDigits: 2,
  }).format(value);
}
