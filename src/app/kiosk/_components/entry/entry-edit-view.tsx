import type { FormEventHandler } from "react";
import { CheckCircle2 } from "lucide-react";

import { Button } from "@/components/tailgrids/core/button";
import { Input } from "@/components/tailgrids/core/input";
import { THAI_PROVINCES } from "@/components/functions";
import { KioskBackLink, KioskScreenShell } from "../kiosk-screen-shell";

export function EntryEditView({
  now,
  plate,
  onPlateChange,
  province,
  onProvinceChange,
  entryTime,
  onEntryTimeChange,
  error,
  isSaving,
  onSubmit,
}: {
  now: Date;
  plate: string;
  onPlateChange: (value: string) => void;
  province: string;
  onProvinceChange: (value: string) => void;
  entryTime: string;
  onEntryTimeChange: (value: string) => void;
  error: string;
  isSaving: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
}) {
  return (
    <KioskScreenShell mode="entry" step="edit" now={now} plate={plate}>
      <form
        onSubmit={onSubmit}
        className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-6"
      >
        <div>
          <h2 className="text-title font-bold text-fg">ตรวจสอบข้อมูลรถเข้า</h2>
          <p className="mt-1 text-body text-fg-2">
            แก้ไขทะเบียน จังหวัด และเวลาเข้าได้ก่อนบันทึก
          </p>
        </div>

        <label className="flex flex-col gap-1.5 text-body font-medium text-fg">
          ทะเบียนรถ
          <Input
            value={plate}
            onChange={(event) => onPlateChange(event.target.value)}
            placeholder="เช่น ผบ 9371"
            autoComplete="off"
            required
          />
        </label>
        <label className="flex flex-col gap-1.5 text-body font-medium text-fg">
          จังหวัด
          <select
            value={province}
            onChange={(event) => onProvinceChange(event.target.value)}
            className="h-10 w-full rounded-md border border-line bg-surface px-3 text-control text-fg focus:border-focus focus:outline-none focus:ring-1 focus:ring-focus"
          >
            {THAI_PROVINCES.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-body font-medium text-fg">
          เวลาเข้า
          <Input
            type="datetime-local"
            value={entryTime}
            onChange={(event) => onEntryTimeChange(event.target.value)}
            required
          />
        </label>

        {error && <p role="alert" className="text-body text-danger">{error}</p>}

        <div className="mt-2 flex items-center justify-between gap-3">
          <KioskBackLink href="/kiosk/entry" />
          <Button type="submit" disabled={isSaving} icon={CheckCircle2}>
            {isSaving ? "กำลังบันทึก..." : "บันทึก"}
          </Button>
        </div>
      </form>
    </KioskScreenShell>
  );
}
