"use client";

import { CarFront, ScanLine, Timer } from "lucide-react";

import { useSettings } from "@/db/settings/settings";

import { EntryScreenShell } from "./entry-screen-shell";

export function EntryWaitingView({ now }: { now: Date }) {
  const settings = useSettings();
  const hourlyRate = new Intl.NumberFormat("th-TH", {
    maximumFractionDigits: 2,
  }).format(settings.pricePerHour);

  return (
    <EntryScreenShell now={now} status="waiting">
      <section className="rounded-2xl border border-line bg-surface p-5 xl:p-6">
        <p className="text-control text-fg-3">ทะเบียนรถ</p>
        <div className="mt-3 flex items-center gap-4">
          <div className="grid h-28 w-2/5 shrink-0 place-items-center rounded-xl border border-dashed border-line-strong bg-page text-fg-3 sm:h-32">
            <ScanLine size={28} aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-h3 font-bold text-fg">รอรถเข้าจอดหน้าป้าย</h2>
            <p className="mt-2 text-body text-fg-3">
              กรุณาหยุดรถก่อนเส้นหยุด ระบบจะอ่านป้ายทะเบียนเมื่อรถเข้ามา
            </p>
          </div>
        </div>
        <div className="my-4 border-t border-line" />
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="inline-flex items-center gap-2 text-control text-fg-3">
              <Timer size={16} aria-hidden />
              เวลาเข้า
            </p>
            <p className="mt-1 text-title font-semibold tabular-nums text-fg-3">ยังไม่เกิด</p>
          </div>
          <div>
            <p className="text-control text-fg-3">อัตราค่าจอด</p>
            <p className="mt-1 text-title font-semibold tabular-nums text-fg">
              {hourlyRate} บาท/ชม.
            </p>
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between rounded-lg bg-page px-4 py-3">
          <span className="text-control text-fg-2">เริ่มนับเวลาจอด</span>
          <span className="text-title font-semibold tabular-nums text-fg-3">เมื่ออ่านป้ายได้</span>
        </div>
      </section>

      <section className="flex min-h-28 items-center gap-4 rounded-2xl border border-line bg-surface px-5 py-4">
        <CarFront size={32} className="shrink-0 text-fg-3" aria-hidden />
        <div className="min-w-0 flex-1">
          <h2 className="text-h3 font-semibold text-fg-2">ยินดีต้อนรับ</h2>
          <p className="mt-1 text-body text-fg-3">
            ไม่ต้องรับบัตรจอด ระบบใช้ป้ายทะเบียนแทนบัตร · ชำระได้ทางเว็บหรือที่ทางออก
          </p>
        </div>
      </section>
    </EntryScreenShell>
  );
}
