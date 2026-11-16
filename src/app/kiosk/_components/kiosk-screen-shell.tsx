import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CarFront, CheckCircle2, SquareParking } from "lucide-react";

import { buttonVariants } from "@/components/tailgrids/core/button";
import { siteConfig } from "@/config/site";
import { cn } from "@/utils/cn";

export type KioskMode = "entry" | "exit";
export type KioskStep = "waiting" | "edit" | "saved";

const MONTHS = [
  "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
  "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค.",
];
const WEEKDAYS = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];

function formatClock(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

function formatDate(date: Date): string {
  return `${WEEKDAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export function KioskRoadMarking() {
  return (
    <svg
      viewBox="0 0 800 480"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    >
      <path
        d="M400 260v22m0 22v22m0 22v22m0 22v22"
        className="stroke-warning"
        strokeWidth={7}
        strokeDasharray="12 10"
        fill="none"
      />
    </svg>
  );
}

function CameraArea({
  mode,
  step,
  now,
}: {
  mode: KioskMode;
  step: KioskStep;
  now: Date;
}) {
  return (
    <div
      role="img"
      aria-label={`พื้นที่ภาพกล้อง${mode === "entry" ? "ทางเข้า" : "ทางออก"}`}
      className="relative aspect-video overflow-hidden rounded-xl bg-fg"
    >
      {mode === "entry" && (
        <>
          <div className="absolute inset-x-0 bottom-0 h-2/5 bg-map-wall" />
          <div className="absolute inset-x-0 bottom-0 h-1/4 bg-map-pillar" />
          <KioskRoadMarking />
          <CarFront
            size={64}
            className="absolute bottom-1/4 left-1/2 -translate-x-1/2 text-surface"
            aria-hidden
          />
          <div
            className={cn(
              "absolute bottom-1/3 left-1/2 h-1.5 w-1/2 origin-left rounded-full bg-danger",
              step === "edit" && "-rotate-90 bg-success",
            )}
          />
          {step !== "waiting" && (
            <span
              className={cn(
                "absolute bottom-5 left-1/2 -translate-x-1/2 rounded-full px-3 py-1 text-control font-medium text-on-primary",
                step === "edit" ? "bg-success" : "bg-danger",
              )}
            >
              {step === "edit" ? "ไม้กั้นกำลังเปิด" : "อ่านทะเบียนไม่สำเร็จ"}
            </span>
          )}
        </>
      )}
      <div className="absolute inset-x-4 top-4 flex items-center justify-between gap-2">
        <span className="rounded-full bg-fg px-2.5 py-1 text-caption font-medium text-on-primary">
          CAM-{mode === "entry" ? "ENTRY" : "EXIT"}-01
        </span>
        <span className="rounded-full bg-fg px-2.5 py-1 text-caption font-medium tabular-nums text-on-primary">
          {formatClock(now)} · {formatDate(now)}
        </span>
      </div>
    </div>
  );
}

export function KioskScreenShell({
  mode,
  step,
  now,
  plate,
  children,
}: {
  mode: KioskMode;
  step: KioskStep;
  now: Date;
  plate?: string;
  children: ReactNode;
}) {
  const isEntry = mode === "entry";

  return (
    <div className="flex min-h-full flex-1 flex-col bg-page text-fg">
      <header className="flex min-h-20 items-center justify-between gap-4 border-b border-line bg-surface px-10 py-4.5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary text-on-primary">
            <SquareParking size={26} aria-hidden />
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-h2 font-bold text-fg">{siteConfig.brandName}</h1>
            <p className="truncate text-caption text-fg-3">
              {isEntry ? "ทางเข้า · ประตู 1" : "ทางออก · ประตู 1"}
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-h2 font-bold tabular-nums leading-none text-fg">
            {formatClock(now)}
          </p>
          <p className="mt-1 text-caption text-fg-3">{formatDate(now)}</p>
        </div>
      </header>

      <main className="grid flex-1 grid-cols-2 items-start gap-8 p-8 portrait:grid-cols-1 portrait:content-start portrait:p-6">
        <section className="flex min-w-0 flex-col gap-3">
          <h2 className="text-control font-semibold text-fg">
            {isEntry ? "กล้อง CCTV · ทางเข้า ประตู 1" : "กล้อง CCTV · ทางออก ประตู 1"}
          </h2>
          <CameraArea mode={mode} step={step} now={now} />
          {step === "edit" && (
            <div className="rounded-xl border border-line bg-surface p-4">
              <p className="text-caption text-fg-3">สถานะการอ่านทะเบียน</p>
              <p className="mt-1 text-title font-semibold text-fg">
                {isEntry ? "อ่านทะเบียนแล้ว" : "รถอยู่ที่ทางออก"}
              </p>
              <p className="mt-1 text-h3 font-bold tabular-nums text-fg">
                {plate || "—"}
              </p>
            </div>
          )}
        </section>

        <section className="flex min-w-0 flex-col gap-4">{children}</section>
      </main>
    </div>
  );
}

export function KioskWaitingPanel({
  title,
  description,
  nextHref,
}: {
  title: string;
  description: string;
  nextHref: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-line bg-surface p-6 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-subtle text-fg-2">
        <CarFront size={30} aria-hidden />
      </span>
      <div>
        <h2 className="text-title font-bold text-fg">{title}</h2>
        <p className="mt-2 text-body text-fg-2">{description}</p>
      </div>
      <Link
        href={nextHref}
        aria-label="ไปหน้าถัดไป"
        className={cn(buttonVariants({ variant: "secondary", size: "md" }), "size-12 p-0")}
      >
        <ArrowRight size={20} aria-hidden />
      </Link>
    </div>
  );
}

export function KioskBackLink({ href }: { href: string }) {
  return (
    <Link
      href={href}
      aria-label="กลับหน้าแรก"
      className={cn(buttonVariants({ variant: "secondary", size: "md" }), "size-12 p-0")}
    >
      <ArrowLeft size={20} aria-hidden />
    </Link>
  );
}

export function KioskSuccessPanel({
  title,
  description,
  href,
  onClick,
}: {
  title: string;
  description: string;
  href: string;
  onClick: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-line bg-surface p-6 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-success-soft text-success">
        <CheckCircle2 size={32} aria-hidden />
      </span>
      <div>
        <h2 className="text-title font-bold text-fg">{title}</h2>
        <p className="mt-2 text-body text-fg-2">{description}</p>
      </div>
      <Link
        href={href}
        onClick={onClick}
        className={buttonVariants({ variant: "primary", size: "md" })}
      >
        กลับหน้าแรก
      </Link>
    </div>
  );
}
