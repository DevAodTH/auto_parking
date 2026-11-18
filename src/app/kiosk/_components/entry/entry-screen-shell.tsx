"use client";

/**
 * เปลือกจอร่วมของ Kiosk ทางเข้า/ทางออกตาม Figma 16.x/18.x และ responsive frames
 * CameraFeed, RecognitionSummary และ SlotAvailability ประกอบด้านซ้าย; children เป็น panel ด้านขวา
 * ผัง/ประเภท/Settings อ่านจาก browser stores; สถานะกล้องกับทะเบียนเป็น mock ที่ผู้เรียกส่งมา
 */
import "bootstrap/dist/css/bootstrap-grid.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";

import Image from "next/image";
import type { ReactNode } from "react";

import { siteConfig } from "@/config/site";
import { SlotIcon } from "@/components/tailgrids/core/slot-icon";
import { useParkingLayout } from "@/db/floors/parking-layout-store";
import { useParkingLotTypes } from "@/db/parking-lot-types/parking-lot-types-store";
import { useSettings } from "@/db/settings/settings";
import { useSlotTypes } from "@/db/slot-types/slot-types-store";
import { cn } from "@/utils/cn";

import demoCar from "../../assets/demo-car.png";
import { useKioskCompactViewport } from "../use-kiosk-compact-viewport";

// state ที่ใช้ในหน้าจอทางเข้า ทั้ง preview และ panel สรุปผลจาก gate shell
type EntryFrameStatus = "waiting" | "reading" | "detected" | "failed" | "full";
// ใช้แยกป้าย/ข้อความของกล้องใน component ที่ใช้ร่วมกันระหว่างทางเข้าและทางออก
type GateMode = "entry" | "exit";
type GateFrameStatus =
  | EntryFrameStatus
  | "unpaid"
  | "paid"
  | "already-paid"
  | "saved";

// ชื่อเดือนและวันภาษาไทยที่ใช้ใน timestamp ของจอ Kiosk
const MONTHS = [
  "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
  "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค.",
];
const WEEKDAYS = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];

// map ค่า icon ID จาก slot-types.json เป็น Bootstrap Icon class สำหรับ Kiosk
const TYPE_ICONS: Record<string, string> = {
  car: "bi-car-front",
  zap: "bi-lightning-charge",
  accessibility: "bi-universal-access",
  crown: "bi-award",
  truck: "bi-truck",
  bike: "bi-bicycle",
};

// map color token ที่ slot type เก็บไว้เป็นคลาสข้อความ; fallback อยู่ใน SlotAvailability
const TYPE_COLORS: Record<string, string> = {
  "type-general": "text-type-general",
  "type-ev": "text-type-ev",
  "type-accessible": "text-type-accessible",
  "type-vip": "text-type-vip",
  success: "text-success", danger: "text-danger", warning: "text-warning", primary: "text-primary",
};

// ข้อความ overlay ใน camera mock; key ต้องครอบคลุมสถานะทุกแบบที่ shell รับได้
const CAMERA_MESSAGES: Record<GateFrameStatus, string> = {
  waiting: "รอรถเข้าจอดหน้าป้าย",
  reading: "กำลังอ่านป้ายทะเบียน...",
  detected: "อ่านทะเบียนสำเร็จ · 97%",
  failed: "อ่านทะเบียนไม่สำเร็จ · 38%",
  full: "ตรวจพบรถ · รอช่องจอดว่าง",
  unpaid: "มียอดค้างชำระ",
  paid: "ชำระเงินสำเร็จ · ไม้กั้นกำลังเปิด",
  "already-paid": "ชำระแล้ว · ผ่านได้เลย",
  saved: "บันทึกเวลาออกแล้ว · ไม้กั้นกำลังเปิด",
};

function pad(value: number): string {
  // ใช้เติมศูนย์ให้ส่วนวันที่/เวลาเป็นสองหลัก
  return String(value).padStart(2, "0");
}

// เวลา 24 ชั่วโมงที่ใช้ใน header ของจอ
function formatClock(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// วันที่ภาษาไทยแบบย่อที่ใช้คู่กับเวลาใน header
function formatDate(date: Date): string {
  return `${WEEKDAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

// timestamp บนภาพกล้อง mock รวมวินาทีเพื่อเลียนแบบ overlay CCTV
function formatTimestamp(date: Date): string {
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function PlateScanFrame({ status }: { status: Exclude<GateFrameStatus, "waiting"> }) {
  // สีของกรอบอ่านป้ายสื่อสถานะที่กำลังประมวลผล; waiting ไม่มีกรอบตาม Figma
  const colorClass =
    status === "failed"
      ? "text-danger"
      : status === "reading" || status === "full"
        ? "text-warning"
        : "text-success";
  // class พื้นฐานของมุมทั้งสี่; แต่ละ span กำหนดขอบคนละมุม
  const cornerClass = "absolute size-6 border-current";

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute left-1/2 top-2/3 aspect-video w-1/4 -translate-x-1/2 -translate-y-1/2"
    >
      <span className={cn(cornerClass, "left-0 top-0 border-l-4 border-t-4", colorClass)} />
      <span className={cn(cornerClass, "right-0 top-0 border-r-4 border-t-4", colorClass)} />
      <span className={cn(cornerClass, "bottom-0 left-0 border-b-4 border-l-4", colorClass)} />
      <span className={cn(cornerClass, "bottom-0 right-0 border-b-4 border-r-4", colorClass)} />
      {status === "reading" && (
        <span className="absolute inset-x-2 top-1/2 h-0.5 animate-pulse bg-warning" />
      )}
    </div>
  );
}

function CameraFeed({
  now,
  status,
  mode,
  compact,
}: {
  now: Date;
  status: GateFrameStatus;
  mode: GateMode;
  compact: boolean;
}) {
  // ภาพ/ข้อความในกล้องเป็น mock; mode/status กำหนด overlay ส่วน compact จำกัดขนาดตาม viewport
  return (
    <div
      role="img"
      aria-label={`ภาพจำลองกล้อง CCTV ${mode === "entry" ? "ทางเข้า" : "ทางออก"}`}
      className="relative aspect-video w-11/12 self-center overflow-hidden rounded-2xl bg-fg"
      style={compact ? { width: "min(91.666667%, calc(177.777778dvh - 720px))" } : undefined}
    >
      {status === "waiting" ? (
        <>
          <div className="absolute inset-0 bg-fg" />
          <div className="absolute inset-x-0 bottom-0 h-2/5 bg-map-wall" />
          <div className="absolute inset-x-0 bottom-0 h-1/4 bg-map-pillar" />
        </>
      ) : (
        <>
          <Image
            src={demoCar}
            alt=""
            fill
            sizes="(min-width: 1280px) 60vw, 100vw"
            className="object-contain"
          />
          <PlateScanFrame status={status} />
        </>
      )}
      <div className="absolute inset-x-4 top-4 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 rounded-full bg-fg px-3 py-1.5 text-control font-medium text-on-primary">
          <span className="size-2 rounded-full bg-danger" />
          LIVE · CAM-{mode === "entry" ? "ENTRY" : "EXIT"}-01
        </span>
        <span className="rounded-full bg-fg px-3 py-1.5 text-control tabular-nums text-on-primary">
          {formatTimestamp(now)}
        </span>
      </div>
      {mode === "entry" && (
        <div className="absolute inset-x-0 top-7 flex justify-center">
          <span className="rounded-lg bg-success px-6 py-2 text-lead font-semibold text-on-primary">
            ENTRANCE · ทางเข้า
          </span>
        </div>
      )}
      <div className="absolute inset-x-4 bottom-4 flex justify-center">
        <span className="max-w-full truncate rounded-full bg-fg px-3 py-1 text-control font-medium text-on-primary">
          {mode === "exit" && status === "waiting" ? "รอรถเข้าจุดอ่านป้าย" : CAMERA_MESSAGES[status]}
        </span>
      </div>
    </div>
  );
}

function RecognitionSummary({
  now,
  status,
  mode,
  plate,
  compact,
}: {
  now: Date;
  status: GateFrameStatus;
  mode: GateMode;
  plate?: string;
  compact: boolean;
}) {
  // read ใช้แยกสถานะที่มีผลอ่านแล้ว; ค่า label/confidence/progress คำนวณจาก status
  const read =
    status === "detected" ||
    status === "full" ||
    status === "unpaid" ||
    status === "paid" ||
    status === "already-paid" ||
    status === "saved";
  const failed = status === "failed";
  const reading = status === "reading";
  const plateLabel = read
    ? plate ?? (mode === "entry" ? "ผบ 9371" : "ผบ 9370")
    : failed
      ? "อ่านไม่สำเร็จ"
      : reading
        ? "กำลังอ่าน..."
        : "รอรถ";
  const confidence = read ? "97%" : failed ? "38%" : reading ? "กำลังอ่าน" : "รออ่าน";
  const progressClass = read ? "w-full bg-success" : failed ? "w-1/2 bg-danger" : "w-0";

  return (
    <section className={cn(
      "row min-h-24 items-center rounded-2xl border border-line bg-surface px-5 py-4",
      compact ? "g-2 min-h-20 px-4 py-3" : "g-3",
    )}>
      <div className="col-12 col-sm-4 min-w-0">
        <p className="text-control text-fg-3">ทะเบียนที่อ่านได้ (AI)</p>
        <p className={`mt-1 truncate text-title font-semibold tabular-nums ${failed ? "text-danger" : "text-fg"}`}>
          {plateLabel}
        </p>
      </div>
      <div className="col-12 col-sm-4 min-w-0">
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
      <div className="col-12 col-sm-4 min-w-0 sm:text-right">
        <p className="text-control text-fg-3">เวลาที่อ่าน</p>
        <p className="mt-1 text-title font-semibold tabular-nums text-fg">
          {read || failed ? formatClock(now) : "ยังไม่เกิด"}
        </p>
      </div>
    </section>
  );
}

function SlotAvailability({ status, compact }: { status: EntryFrameStatus; compact: boolean }) {
  const settings = useSettings();
  const buildings = useParkingLayout();
  const parkingLots = useParkingLotTypes();
  const slotTypes = useSlotTypes();
  const slotCounts = new Map<string, { free: number; total: number }>();

  for (const building of buildings) {
    for (const floor of building.floors) {
      for (const slot of floor.slots) {
        const counts = slotCounts.get(slot.type) ?? { free: 0, total: 0 };
        counts.total += 1;
        if (slot.status === "free") counts.free += 1;
        slotCounts.set(slot.type, counts);
      }
    }
  }

  const lotSummaries = parkingLots.map((parkingLot, index) => {
    const types = slotTypes
      .filter(
        (type) =>
          type.parkingLotTypeId === parkingLot.id ||
          (type.parkingLotTypeId === undefined && index === 0),
      )
      .map((type) => {
        const counts = slotCounts.get(type.id);
        return {
          ...type,
          free: counts?.free ?? 0,
          total: settings.totalSlotsByType[type.id] ?? counts?.total ?? 0,
        };
      });

    return {
      ...parkingLot,
      types,
      free: types.reduce((total, type) => total + type.free, 0),
      total: types.reduce((total, type) => total + type.total, 0),
      hourlyRate:
        settings.pricePerHourByParkingLotType[parkingLot.id] ?? settings.pricePerHour,
    };
  });

  return (
    <section className={cn(
      "flex min-w-0 flex-col gap-2 rounded-2xl border border-line bg-surface px-4 py-3",
      compact && "gap-1 px-3 py-2",
    )}>
      <p className="text-control text-fg-3">ช่องว่างที่จอดได้ (จากเซนเซอร์)</p>
      <div className={cn("flex min-w-0 flex-col gap-2", compact && "gap-1")}>
        {lotSummaries.map((parkingLot) => {
          const hourlyRate = new Intl.NumberFormat("th-TH", {
            maximumFractionDigits: 2,
          }).format(parkingLot.hourlyRate);

          return (
            <div
              key={parkingLot.id}
              className={cn(
                "flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-page px-3 py-2",
                compact && "gap-2 py-1",
              )}
            >
              <div className={cn("flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1", compact && "gap-x-2 gap-y-0")}>
                <p className="text-control font-semibold text-fg">{parkingLot.name}</p>
                <p className="text-title font-bold tabular-nums text-success">
                  {parkingLot.free}
                  <span className="ml-1 text-control font-normal text-fg-3">
                    / {parkingLot.total} ช่อง
                  </span>
                </p>
                <p className="text-label tabular-nums text-fg-2">{hourlyRate} บาท/ชม.</p>
              </div>
              <div className={cn("flex flex-wrap gap-2", compact && "gap-1")}>
                {parkingLot.types.map((type) => {
                  const iconClass = TYPE_ICONS[type.icon] ?? "bi-car-front";
                  const colorClass = TYPE_COLORS[type.color] ?? "text-fg-2";

                  return (
                    <div
                      key={type.id}
                      className={cn("inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-2 py-1", compact && "gap-1")}
                    >
                      {status !== "waiting" && (
                        type.icon.startsWith("svg-")
                          ? <SlotIcon icon={type.icon} size={18} className={colorClass} aria-hidden />
                          : <i className={cn("bi text-control leading-none", iconClass, colorClass)} aria-hidden="true" />
                      )}
                      <span className="text-control text-fg-2">{type.name}</span>
                      <span className="text-control font-semibold tabular-nums text-fg">
                        {type.free}
                      </span>
                    </div>
                  );
                })}
              </div>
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
  mode = "entry",
  plate,
  children,
}: {
  now: Date;
  status: GateFrameStatus;
  mode?: GateMode;
  plate?: string;
  children: ReactNode;
}) {
  // isEntry ควบคุมส่วนที่มีเฉพาะทางเข้า; isCompact มาจาก hook ที่ตรวจความสูง viewport
  const isEntry = mode === "entry";
  const isCompact = useKioskCompactViewport();
  return (
    <div className="grid h-full min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] overflow-hidden bg-page text-fg">
      <header className="flex h-20 shrink-0 items-center justify-between gap-4 border-b border-line bg-surface px-4 py-3 sm:px-8 sm:py-4">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary text-on-primary sm:size-12">
            <i className="bi bi-p-square-fill text-h2 leading-none" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-h2 font-bold text-fg">{siteConfig.brandName}</h1>
            <p className="truncate text-control text-fg-3">{isEntry ? "ทางเข้า" : "ทางออก"} · ประตู 1 (ชั้น B1)</p>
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

      <main className="grid min-h-0 grid-cols-1 content-start items-start gap-3 overflow-x-hidden overflow-y-auto p-3 sm:gap-4 sm:p-5 xl:grid-cols-5 xl:gap-6 xl:px-6 xl:py-5 portrait:grid-cols-1 portrait:content-start">
        <div className={cn(
          "flex min-w-0 flex-col gap-2 sm:gap-3 xl:col-span-3 xl:gap-3",
          isEntry && isCompact && "gap-2 sm:gap-2 xl:gap-2",
        )}>
          <div className="flex items-center gap-2 text-control font-semibold text-fg">
            <i className="bi bi-camera-video text-title leading-none text-fg-3" aria-hidden="true" />
            กล้อง CCTV · {isEntry ? "ทางเข้า" : "ทางออก"} ประตู 1
            <span className="ml-auto text-control font-normal text-fg-3">วิดีโอสด · 1080p</span>
          </div>
          <CameraFeed now={now} status={status} mode={mode} compact={isCompact} />
          <RecognitionSummary
            now={now}
            status={status}
            mode={mode}
            plate={plate}
            compact={isEntry && isCompact}
          />
          {isEntry && <SlotAvailability status={status as EntryFrameStatus} compact={isCompact} />}
        </div>
        <section className="flex min-w-0 flex-col gap-3 sm:gap-4 xl:col-span-2 xl:gap-3">{children}</section>
      </main>
    </div>
  );
}
